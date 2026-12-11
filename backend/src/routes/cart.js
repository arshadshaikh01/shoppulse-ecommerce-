const express = require("express");
const { getDbMode, getPool, readStore, writeStore } = require("../config/db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

async function getHydratedCart(userId) {
  if (getDbMode() === "mysql") {
    const [rows] = await getPool().query(
      `SELECT c.id, c.product_id, c.quantity, p.name, p.price, p.stock, p.category, p.image_url
       FROM cart_items c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?
       ORDER BY c.id DESC`,
      [userId]
    );
    return rows;
  }
  const store = readStore();
  return store.cart_items
    .filter((c) => c.user_id === userId)
    .map((c) => {
      const p = store.products.find((prod) => prod.id === c.product_id);
      if (!p) return null;
      return {
        id: c.id,
        product_id: c.product_id,
        quantity: c.quantity,
        name: p.name,
        price: p.price,
        stock: p.stock,
        category: p.category,
        image_url: p.image_url,
      };
    })
    .filter(Boolean);
}

router.get("/", requireAuth, async (req, res) => {
  try {
    return res.json(await getHydratedCart(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.body.product_id);
    const qty = Math.max(1, Number(req.body.quantity || 1));

    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [prod] = await pool.query("SELECT id, stock FROM products WHERE id = ?", [productId]);
      if (!prod[0]) return res.status(404).json({ message: "Product not found" });
      if (prod[0].stock < 1) return res.status(400).json({ message: "Product out of stock" });

      await pool.query(
        `INSERT INTO cart_items (user_id, product_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = LEAST(?, quantity + VALUES(quantity))`,
        [req.user.id, productId, Math.min(qty, prod[0].stock), prod[0].stock]
      );
      return res.json(await getHydratedCart(req.user.id));
    }

    const store = readStore();
    const product = store.products.find((p) => p.id === productId);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (product.stock < 1) return res.status(400).json({ message: "Product out of stock" });

    const existing = store.cart_items.find((c) => c.user_id === req.user.id && c.product_id === productId);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + qty);
    } else {
      store.counters.cart_items += 1;
      store.cart_items.push({
        id: store.counters.cart_items,
        user_id: req.user.id,
        product_id: productId,
        quantity: Math.min(qty, product.stock),
      });
    }
    writeStore(store);
    return res.json(await getHydratedCart(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.put("/:productId", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    const quantity = Number(req.body.quantity);
    if (quantity < 1) {
      return res.status(400).json({ message: "Quantity must be at least 1" });
    }

    if (getDbMode() === "mysql") {
      await getPool().query("UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?", [
        quantity,
        req.user.id,
        productId,
      ]);
      return res.json(await getHydratedCart(req.user.id));
    }

    const store = readStore();
    const item = store.cart_items.find((c) => c.user_id === req.user.id && c.product_id === productId);
    if (item) {
      const prod = store.products.find((p) => p.id === productId);
      item.quantity = prod ? Math.min(quantity, prod.stock) : quantity;
      writeStore(store);
    }
    return res.json(await getHydratedCart(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.delete("/:productId", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    if (getDbMode() === "mysql") {
      await getPool().query("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?", [req.user.id, productId]);
      return res.json(await getHydratedCart(req.user.id));
    }

    const store = readStore();
    store.cart_items = store.cart_items.filter((c) => !(c.user_id === req.user.id && c.product_id === productId));
    writeStore(store);
    return res.json(await getHydratedCart(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
