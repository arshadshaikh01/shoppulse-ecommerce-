const express = require("express");
const { getDbMode, getPool, readStore, writeStore } = require("../config/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.post("/", requireAuth, async (req, res) => {
  const { shipping_address, payment_method = "Card" } = req.body;
  if (!shipping_address || !shipping_address.trim()) {
    return res.status(400).json({ message: "Shipping address is required" });
  }

  const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  if (getDbMode() === "mysql") {
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const [cartRows] = await conn.query(
        `SELECT c.product_id, c.quantity, p.name, p.price, p.stock
         FROM cart_items c
         JOIN products p ON c.product_id = p.id
         WHERE c.user_id = ? FOR UPDATE`,
        [req.user.id]
      );
      if (cartRows.length === 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Your cart is empty" });
      }

      let totalAmount = 0;
      for (const item of cartRows) {
        if (item.stock < item.quantity) {
          await conn.rollback();
          return res.status(400).json({ message: `Insufficient stock for ${item.name}` });
        }
        totalAmount += Number(item.price) * item.quantity;
      }

      const [orderResult] = await conn.query(
        "INSERT INTO orders (order_number, user_id, total_amount, shipping_address, payment_method, status) VALUES (?, ?, ?, ?, ?, 'Pending')",
        [orderNumber, req.user.id, totalAmount, shipping_address.trim(), payment_method]
      );
      const orderId = orderResult.insertId;

      for (const item of cartRows) {
        await conn.query(
          "INSERT INTO order_items (order_id, product_id, product_name, price_at_purchase, quantity) VALUES (?, ?, ?, ?, ?)",
          [orderId, item.product_id, item.name, item.price, item.quantity]
        );
        await conn.query("UPDATE products SET stock = stock - ? WHERE id = ?", [item.quantity, item.product_id]);
      }

      await conn.query("DELETE FROM cart_items WHERE user_id = ?", [req.user.id]);
      await conn.commit();

      return res.status(201).json({
        id: orderId,
        order_number: orderNumber,
        total_amount: totalAmount,
        status: "Pending",
        items: cartRows,
      });
    } catch (err) {
      await conn.rollback();
      return res.status(500).json({ message: err.message });
    } finally {
      conn.release();
    }
  }

  // Persistent JSON fallback transaction
  const store = readStore();
  const userCart = store.cart_items.filter((c) => c.user_id === req.user.id);
  if (userCart.length === 0) {
    return res.status(400).json({ message: "Your cart is empty" });
  }

  let totalAmount = 0;
  const orderItemsPayload = [];
  for (const c of userCart) {
    const prod = store.products.find((p) => p.id === c.product_id);
    if (!prod || prod.stock < c.quantity) {
      return res.status(400).json({ message: `Insufficient stock for ${prod?.name || "product"}` });
    }
    totalAmount += Number(prod.price) * c.quantity;
    orderItemsPayload.push({
      product_id: prod.id,
      product_name: prod.name,
      price_at_purchase: Number(prod.price),
      quantity: c.quantity,
    });
  }

  for (const item of orderItemsPayload) {
    const prod = store.products.find((p) => p.id === item.product_id);
    prod.stock -= item.quantity;
  }

  store.counters.orders += 1;
  const newOrder = {
    id: store.counters.orders,
    order_number: orderNumber,
    user_id: req.user.id,
    customer_name: req.user.name,
    total_amount: totalAmount,
    shipping_address: shipping_address.trim(),
    payment_method,
    status: "Pending",
    created_at: new Date().toISOString(),
  };
  store.orders.push(newOrder);

  for (const item of orderItemsPayload) {
    store.counters.order_items += 1;
    store.order_items.push({ id: store.counters.order_items, order_id: newOrder.id, ...item });
  }

  store.cart_items = store.cart_items.filter((c) => c.user_id !== req.user.id);
  writeStore(store);

  return res.status(201).json({ ...newOrder, items: orderItemsPayload });
});

router.get("/my", requireAuth, async (req, res) => {
  try {
    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [orders] = await pool.query("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC", [req.user.id]);
      for (const o of orders) {
        const [items] = await pool.query("SELECT * FROM order_items WHERE order_id = ?", [o.id]);
        o.items = items;
      }
      return res.json(orders);
    }

    const store = readStore();
    const orders = store.orders
      .filter((o) => o.user_id === req.user.id)
      .sort((a, b) => b.id - a.id)
      .map((o) => ({
        ...o,
        items: store.order_items.filter((oi) => oi.order_id === o.id),
      }));
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get("/admin/all", requireAuth, requireAdmin, async (req, res) => {
  try {
    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [orders] = await pool.query(
        `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o JOIN users u ON o.user_id = u.id
         ORDER BY o.id DESC`
      );
      for (const o of orders) {
        const [items] = await pool.query("SELECT * FROM order_items WHERE order_id = ?", [o.id]);
        o.items = items;
      }
      return res.json(orders);
    }

    const store = readStore();
    const orders = [...store.orders]
      .sort((a, b) => b.id - a.id)
      .map((o) => {
        const u = store.users.find((usr) => usr.id === o.user_id);
        return {
          ...o,
          customer_name: u?.name || o.customer_name,
          customer_email: u?.email || "",
          items: store.order_items.filter((oi) => oi.order_id === o.id),
        };
      });
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.patch("/:id/status", requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const valid = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
    if (!valid.includes(status)) {
      return res.status(400).json({ message: "Invalid order status" });
    }

    if (getDbMode() === "mysql") {
      const [result] = await getPool().query("UPDATE orders SET status = ? WHERE id = ?", [status, id]);
      if (result.affectedRows === 0) return res.status(404).json({ message: "Order not found" });
      return res.json({ id, status });
    }

    const store = readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    order.status = status;
    writeStore(store);
    return res.json({ id, status });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get("/admin/stats", requireAuth, requireAdmin, async (req, res) => {
  try {
    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [[p]] = await pool.query("SELECT COUNT(*) AS total_products, SUM(CASE WHEN stock <= 5 THEN 1 ELSE 0 END) AS low_stock FROM products");
      const [[o]] = await pool.query("SELECT COUNT(*) AS total_orders, COALESCE(SUM(total_amount), 0) AS total_revenue FROM orders WHERE status != 'Cancelled'");
      const [[u]] = await pool.query("SELECT COUNT(*) AS total_customers FROM users WHERE role = 'customer'");
      return res.json({
        total_products: Number(p.total_products || 0),
        low_stock: Number(p.low_stock || 0),
        total_orders: Number(o.total_orders || 0),
        total_revenue: Number(o.total_revenue || 0),
        total_customers: Number(u.total_customers || 0),
      });
    }

    const store = readStore();
    const total_products = store.products.length;
    const low_stock = store.products.filter((p) => p.stock <= 5).length;
    const activeOrders = store.orders.filter((o) => o.status !== "Cancelled");
    const total_orders = store.orders.length;
    const total_revenue = activeOrders.reduce((acc, o) => acc + Number(o.total_amount), 0);
    const total_customers = store.users.filter((u) => u.role === "customer").length;

    return res.json({ total_products, low_stock, total_orders, total_revenue, total_customers });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
