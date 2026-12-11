const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getDbMode, getPool, readStore, writeStore } = require("../config/db");
const { requireAuth, JWT_SECRET } = require("../middleware/auth");

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }
    const cleanEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);

    if (getDbMode() === "mysql") {
      const pool = getPool();
      const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [cleanEmail]);
      if (existing.length > 0) {
        return res.status(409).json({ message: "Email already registered" });
      }
      const [result] = await pool.query(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')",
        [name.trim(), cleanEmail, passwordHash]
      );
      const user = { id: result.insertId, name: name.trim(), email: cleanEmail, role: "customer" };
      return res.status(201).json({ user, token: signToken(user) });
    }

    const store = readStore();
    if (store.users.some((u) => u.email === cleanEmail)) {
      return res.status(409).json({ message: "Email already registered" });
    }
    store.counters.users += 1;
    const newUser = {
      id: store.counters.users,
      name: name.trim(),
      email: cleanEmail,
      password_hash: passwordHash,
      role: "customer",
      created_at: new Date().toISOString(),
    };
    store.users.push(newUser);
    writeStore(store);

    const safeUser = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role };
    return res.status(201).json({ user: safeUser, token: signToken(safeUser) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const cleanEmail = email.trim().toLowerCase();

    let found = null;
    if (getDbMode() === "mysql") {
      const [rows] = await getPool().query("SELECT * FROM users WHERE email = ?", [cleanEmail]);
      found = rows[0] || null;
    } else {
      const store = readStore();
      found = store.users.find((u) => u.email === cleanEmail) || null;
    }

    if (!found || !(await bcrypt.compare(password, found.password_hash))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = { id: found.id, name: found.name, email: found.email, role: found.role };
    return res.json({ user, token: signToken(user) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
