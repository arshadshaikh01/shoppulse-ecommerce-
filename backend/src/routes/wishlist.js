const express = require("express");
const { getDbMode, getPool, readStore, writeStore } = require("../config/db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

async function getHydratedWishlist(userId) {
  if (getDbMode() === "mysql") {
    const [rows] = await getPool().query(
      `SELECT w.id, w.product_id, p.name, p.price, p.stock, p.category, p.rating, p.image_url
       FROM wishlist_items w
       JOIN products p ON w.product_id = p.id
       WHERE w.user_id = ?
       ORDER BY w.id DESC`,
      [userId]
    );
    return rows;
  }
  const store = readStore();
  return store.wishlist_items
    .filter((w) => w.user_id === userId)
    .map((w) => {
      const p = store.products.find((prod) => prod.id === w.product_id);
      if (!p) return null;
      return {
        id: w.id,
        product_id: w.product_id,
        name: p.name,
        price: p.price,
        stock: p.stock,
        category: p.category,
        rating: p.rating,
        image_url: p.image_url,
      };
    })
    .filter(Boolean);
}

router.get("/", requireAuth, async (req, res) => {
  try {
    return res.json(await getHydratedWishlist(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post("/toggle", requireAuth, async (req, res) => {
  try {
    const productId = Number(req.body.product_id);
    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [existing] = await pool.query(
        "SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?",
        [req.user.id, productId]
      );
      if (existing.length > 0) {
        await pool.query("DELETE FROM wishlist_items WHERE id = ?", [existing[0].id]);
      } else {
        await pool.query("INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)", [req.user.id, productId]);
      }
      return res.json(await getHydratedWishlist(req.user.id));
    }

    const store = readStore();
    const exists = store.wishlist_items.some((w) => w.user_id === req.user.id && w.product_id === productId);
    if (exists) {
      store.wishlist_items = store.wishlist_items.filter(
        (w) => !(w.user_id === req.user.id && w.product_id === productId)
      );
    } else {
      store.counters.wishlist_items += 1;
      store.wishlist_items.push({ id: store.counters.wishlist_items, user_id: req.user.id, product_id: productId });
    }
    writeStore(store);
    return res.json(await getHydratedWishlist(req.user.id));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
