const express = require("express");
const { getDbMode, getPool, readStore, writeStore } = require("../config/db");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { search = "", category = "", sort = "newest" } = req.query;

    if (getDbMode() === "mysql") {
      const conditions = [];
      const params = [];
      if (search.trim()) {
        conditions.push("(name LIKE ? OR description LIKE ?)");
        params.push(`%${search.trim()}%`, `%${search.trim()}%`);
      }
      if (category && category !== "All") {
        conditions.push("category = ?");
        params.push(category);
      }
      const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      let orderClause = "ORDER BY id DESC";
      if (sort === "price_asc") orderClause = "ORDER BY price ASC";
      else if (sort === "price_desc") orderClause = "ORDER BY price DESC";
      else if (sort === "rating") orderClause = "ORDER BY rating DESC";

      const [rows] = await getPool().query(`SELECT * FROM products ${whereClause} ${orderClause}`, params);
      return res.json(rows);
    }

    const store = readStore();
    let items = [...store.products];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (p) => p.name.toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q)
      );
    }
    if (category && category !== "All") {
      items = items.filter((p) => p.category === category);
    }
    if (sort === "price_asc") items.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === "price_desc") items.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sort === "rating") items.sort((a, b) => Number(b.rating) - Number(a.rating));
    else items.sort((a, b) => b.id - a.id);

    return res.json(items);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (getDbMode() === "mysql") {
      const [rows] = await getPool().query("SELECT * FROM products WHERE id = ?", [id]);
      if (!rows[0]) return res.status(404).json({ message: "Product not found" });
      return res.json(rows[0]);
    }
    const store = readStore();
    const product = store.products.find((p) => p.id === id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, description = "", category, price, stock = 0, rating = 4.5, image_url = "" } = req.body;
    if (!name || !category || price === undefined) {
      return res.status(400).json({ message: "Name, category, and price are required" });
    }

    if (getDbMode() === "mysql") {
      const [result] = await getPool().query(
        "INSERT INTO products (name, description, category, price, stock, rating, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [name, description, category, Number(price), Number(stock), Number(rating), image_url]
      );
      const [rows] = await getPool().query("SELECT * FROM products WHERE id = ?", [result.insertId]);
      return res.status(201).json(rows[0]);
    }

    const store = readStore();
    store.counters.products += 1;
    const newProduct = {
      id: store.counters.products,
      name,
      description,
      category,
      price: Number(price),
      stock: Number(stock),
      rating: Number(rating),
      image_url,
      created_at: new Date().toISOString(),
    };
    store.products.push(newProduct);
    writeStore(store);
    return res.status(201).json(newProduct);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.put("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, description, category, price, stock, rating, image_url } = req.body;

    if (getDbMode() === "mysql") {
      const [existing] = await getPool().query("SELECT * FROM products WHERE id = ?", [id]);
      if (!existing[0]) return res.status(404).json({ message: "Product not found" });
      const prev = existing[0];
      await getPool().query(
        "UPDATE products SET name=?, description=?, category=?, price=?, stock=?, rating=?, image_url=? WHERE id=?",
        [
          name ?? prev.name,
          description ?? prev.description,
          category ?? prev.category,
          price !== undefined ? Number(price) : prev.price,
          stock !== undefined ? Number(stock) : prev.stock,
          rating !== undefined ? Number(rating) : prev.rating,
          image_url ?? prev.image_url,
          id,
        ]
      );
      const [rows] = await getPool().query("SELECT * FROM products WHERE id = ?", [id]);
      return res.json(rows[0]);
    }

    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ message: "Product not found" });

    store.products[idx] = {
      ...store.products[idx],
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(price !== undefined ? { price: Number(price) } : {}),
      ...(stock !== undefined ? { stock: Number(stock) } : {}),
      ...(rating !== undefined ? { rating: Number(rating) } : {}),
      ...(image_url !== undefined ? { image_url } : {}),
    };
    writeStore(store);
    return res.json(store.products[idx]);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (getDbMode() === "mysql") {
      const [result] = await getPool().query("DELETE FROM products WHERE id = ?", [id]);
      if (result.affectedRows === 0) return res.status(404).json({ message: "Product not found" });
      return res.json({ status: "deleted", id });
    }
    const store = readStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) return res.status(404).json({ message: "Product not found" });
    store.cart_items = store.cart_items.filter((c) => c.product_id !== id);
    store.wishlist_items = store.wishlist_items.filter((w) => w.product_id !== id);
    writeStore(store);
    return res.json({ status: "deleted", id });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
