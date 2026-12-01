// =====================================================================
// routes/auth.js - creating accounts and logging in.
// (Not to be confused with middleware/auth.js, the login check.)
//
// Routes (all under /api/auth):
//   POST /register   create an account   { username, email, password }
//   POST /login      log in               { username, password } -> { token, username }
//   GET  /me         who am I             (needs a valid token)
//   PUT  /password   change my password  { current_password, new_password }    (needs a valid token)
//   PUT  /username   change my username  { new_username, current_password }
//                                         -> { token, username }               (needs a valid token)
//
// Rules: username 3-30 characters, valid email, password 8-72 characters,
//        username and email must not be in use already.
// The token holds { id, username } and is valid for 8 hours.
// A wrong current password answers 400, not 401: in the browser, 401 means
// "logged out" and would send the user back to the login page.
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

// The same length rules as in register, used again by the account settings routes
function usernameProblem(username) {
  const length = username.trim().length;
  return length < 3 || length > 30 ? "Username must be 3 to 30 characters" : null;
}

function passwordProblem(password) {
  return password.length < 8 || password.length > 72
    ? "Password must be 8 to 72 characters"
    : null;
}

// True if the password is the logged-in user's current password
async function isCurrentPassword(userId, password) {
  const [rows] = await db.query("SELECT password_hash FROM users WHERE id = ?", [userId]);
  return rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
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
  if (usernameProblem(username)) {
    return res.status(400).json({ error: usernameProblem(username) });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Email is not valid" });
  }
  if (passwordProblem(password)) {
    return res.status(400).json({ error: passwordProblem(password) });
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

// PUT /api/auth/password  (protected: needs a valid token)
router.put("/password", requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body ?? {};

  if (!current_password || !new_password) {
    return res.status(400).json({ error: "Current and new password are required" });
  }
  if (!allText(current_password, new_password)) {
    return res.status(400).json({ error: "Passwords must be text" });
  }
  if (passwordProblem(new_password)) {
    return res.status(400).json({ error: passwordProblem(new_password) });
  }

  try {
    if (!(await isCurrentPassword(req.user.id, current_password))) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }
    const hash = await bcrypt.hash(new_password, 10);
    await db.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, req.user.id]);
    res.json({ message: "Password changed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /api/auth/username  (protected: needs a valid token)
// Answers with a new token, because the old one still holds the old username.
router.put("/username", requireAuth, async (req, res) => {
  const { new_username, current_password } = req.body ?? {};

  if (!new_username || !current_password) {
    return res.status(400).json({ error: "New username and current password are required" });
  }
  if (!allText(new_username, current_password)) {
    return res.status(400).json({ error: "Username and password must be text" });
  }
  if (usernameProblem(new_username)) {
    return res.status(400).json({ error: usernameProblem(new_username) });
  }

  const username = new_username.trim();
  try {
    if (!(await isCurrentPassword(req.user.id, current_password))) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }
    await db.query("UPDATE users SET username = ? WHERE id = ?", [username, req.user.id]);
    res.json({ token: makeToken({ id: req.user.id, username }), username });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "That username is already in use" });
    }
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;