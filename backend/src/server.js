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

const HOST = process.env.HOST || "0.0.0.0";
const FRONTEND_URL = (process.env.FRONTEND_URL || "").trim();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        /^https:\/\/.*\.(vercel\.app|netlify\.app|amplifyapp\.com|onrender\.com)$/.test(origin) ||
        (FRONTEND_URL && origin === FRONTEND_URL)
      ) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"));
    },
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
  app.listen(PORT, HOST, () => {
    console.log(`[API] ShopPulse E-Commerce server running on http://${HOST}:${PORT} (DB: ${getDbMode()})`);
  });
}

if (require.main === module) {
  start();
}

module.exports = { app, initDatabase };
