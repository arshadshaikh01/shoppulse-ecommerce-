const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

let mysqlPool = null;
let dbMode = "json_fallback";

const SEED_PRODUCTS = [
  {
    name: "ProBook Aero 14 Ultrabook",
    description: "14-inch FHD IPS display, Intel Core Ultra 5, 16GB RAM, 512GB NVMe SSD, aluminum chassis for developers.",
    category: "Electronics",
    price: 58999,
    stock: 18,
    rating: 4.8,
    image_url: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "SonicPulse ANC Wireless Headphones",
    description: "Hybrid active noise cancellation, 40-hour battery life, USB-C fast charge, and multipoint Bluetooth 5.3.",
    category: "Electronics",
    price: 4999,
    stock: 35,
    rating: 4.6,
    image_url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "KeyChron Tactile Mechanical Keyboard",
    description: "75% hot-swappable mechanical keyboard with white backlight, PBT keycaps, and Mac/Windows layout.",
    category: "Accessories",
    price: 5499,
    stock: 22,
    rating: 4.7,
    image_url: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "UrbanStride Minimalist Backpack",
    description: "Water-resistant 22L tech backpack with padded 16-inch laptop sleeve and hidden anti-theft pocket.",
    category: "Fashion",
    price: 2299,
    stock: 42,
    rating: 4.5,
    image_url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "ChronoFit AMOLED Smartwatch",
    description: "1.43-inch AMOLED display, SpO2 & heart rate tracking, GPS, 10-day battery, and 5ATM water resistance.",
    category: "Wearables",
    price: 6999,
    stock: 15,
    rating: 4.4,
    image_url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "ErgoRest Mesh Office Chair",
    description: "Ergonomic lumbar support, breathable mesh backrest, adjustable armrests, and 360-degree swivel.",
    category: "Home & Office",
    price: 11499,
    stock: 9,
    rating: 4.6,
    image_url: "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "BrewMaster Pour-Over Kettle",
    description: "Gooseneck stainless steel temperature-controlled electric kettle for precision coffee brewing.",
    category: "Home & Office",
    price: 3299,
    stock: 28,
    rating: 4.7,
    image_url: "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Velocity Running Sneakers",
    description: "Lightweight breathable knit upper with responsive EVA midsole cushioning for daily road runs.",
    category: "Fashion",
    price: 3599,
    stock: 4,
    rating: 4.5,
    image_url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80",
  },
];

function ensureJsonStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const adminHash = bcrypt.hashSync("admin123", 10);
    const userHash = bcrypt.hashSync("demo123", 10);
    const initial = {
      counters: { users: 2, products: SEED_PRODUCTS.length, cart_items: 0, wishlist_items: 0, orders: 0, order_items: 0 },
      users: [
        { id: 1, name: "Admin Manager", email: "admin@shoppulse.dev", password_hash: adminHash, role: "admin", created_at: new Date().toISOString() },
        { id: 2, name: "Arshad Customer", email: "demo@shoppulse.dev", password_hash: userHash, role: "customer", created_at: new Date().toISOString() },
      ],
      products: SEED_PRODUCTS.map((p, i) => ({ id: i + 1, ...p, created_at: new Date().toISOString() })),
      cart_items: [],
      wishlist_items: [],
      orders: [],
      order_items: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
  }
}

function readStore() {
  ensureJsonStore();
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
}

function writeStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
}

async function initDatabase() {
  const host = process.env.MYSQL_HOST || "127.0.0.1";
  const port = Number(process.env.MYSQL_PORT || 3306);
  const user = process.env.MYSQL_USER || "root";
  const password = process.env.MYSQL_PASSWORD || "";
  const database = process.env.MYSQL_DATABASE || "shoppulse_db";

  try {
    const bootstrapConn = await mysql.createConnection({ host, port, user, password, connectTimeout: 2500 });
    await bootstrapConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
    await bootstrapConn.end();

    mysqlPool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      multipleStatements: true,
    });

    const schemaSql = fs.readFileSync(path.join(__dirname, "..", "..", "sql", "schema.sql"), "utf-8")
      .replace(/CREATE DATABASE[\s\S]*?USE\s+[^;]+;/i, "");
    await mysqlPool.query(schemaSql);

    // Seed initial users & products if empty
    const [userRows] = await mysqlPool.query("SELECT COUNT(*) AS cnt FROM users");
    if (userRows[0].cnt === 0) {
      const adminHash = await bcrypt.hash("admin123", 10);
      const userHash = await bcrypt.hash("demo123", 10);
      await mysqlPool.query(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?), (?, ?, ?, ?)",
        ["Admin Manager", "admin@shoppulse.dev", adminHash, "admin", "Arshad Customer", "demo@shoppulse.dev", userHash, "customer"]
      );
    }

    const [prodRows] = await mysqlPool.query("SELECT COUNT(*) AS cnt FROM products");
    if (prodRows[0].cnt === 0) {
      for (const p of SEED_PRODUCTS) {
        await mysqlPool.query(
          "INSERT INTO products (name, description, category, price, stock, rating, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [p.name, p.description, p.category, p.price, p.stock, p.rating, p.image_url]
        );
      }
    }

    dbMode = "mysql";
    console.log(`[DB] Connected to MySQL (${host}:${port}/${database})`);
  } catch (err) {
    mysqlPool = null;
    dbMode = "json_fallback";
    ensureJsonStore();
    console.warn(`[DB] MySQL unavailable (${err.message}). Running persistent JSON fallback store at backend/data/store.json`);
  }
}

function getDbMode() {
  return dbMode;
}

function getPool() {
  return mysqlPool;
}

module.exports = {
  initDatabase,
  getDbMode,
  getPool,
  readStore,
  writeStore,
};
