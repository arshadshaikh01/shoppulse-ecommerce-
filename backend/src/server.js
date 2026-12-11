require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { initDatabase, getDbMode } = require("./config/db");

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const cartRoutes = require("./routes/cart");
const wishlistRoutes = require("./routes/wishlist");
const orderRoutes = require("./routes/orders");

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "ShopPulse E-Commerce API",
    database_mode: getDbMode(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);

async function start() {
  await initDatabase();
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`[API] ShopPulse E-Commerce server running on http://127.0.0.1:${PORT} (DB: ${getDbMode()})`);
  });
}

if (require.main === module) {
  start();
}

module.exports = { app, initDatabase };
