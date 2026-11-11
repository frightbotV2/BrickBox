// =====================================================================
// routes/auth.js - creating accounts and logging in.
// (Not to be confused with middleware/auth.js, the login check.)
//
// Routes (all under /api/auth):
//   POST /register   create an account   { username, email, password }
//   POST /login      log in               { username, password } -> { token, username }
//   GET  /me         who am I             (needs a valid token)
//
// Rules: username 3-30 characters, valid email, password 8-72 characters,
//        username and email must not be in use already.
// The token holds { id, username } and is valid for 8 hours.
// =====================================================================

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// ---------- Helpers ----------

// Creates a signed token that contains the user's id and username
function makeToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
}

// True if every value given is a piece of text (a string)
function allText(...values) {
  return values.every((value) => typeof value === "string");
}

// ---------- Routes ----------

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { username, email, password } = req.body ?? {};

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Username, email and password are required" });
  }
  if (!allText(username, email, password)) {
    return res.status(400).json({ error: "Username, email and password must be text" });
  }
  if (username.trim().length < 3 || username.trim().length > 30) {
    return res.status(400).json({ error: "Username must be 3 to 30 characters" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Email is not valid" });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: "Password must be 8 to 72 characters" });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [username.trim(), email.trim().toLowerCase(), hash]
    );
    res.status(201).json({ message: "Account created" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Username or email is already in use" });
    }
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  if (!allText(username, password)) {
    return res.status(400).json({ error: "Username and password must be text" });
  }

  try {
    const [rows] = await db.query(
      "SELECT id, username, password_hash FROM users WHERE username = ?",
      [username.trim()]
    );
    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    res.json({ token: makeToken(user), username: user.username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/auth/me  (protected: needs a valid token)
router.get("/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, username: req.user.username });
});

module.exports = router;