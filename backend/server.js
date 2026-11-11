// =====================================================================
// server.js - starts BrickBox: the API (/api/...) and the website (frontend folder).
// Start it from the backend folder:  node server.js   (or: npm start)
//
// Needs: .env in this folder (PORT, DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET)
//
// API routes (each lives in its own file in routes/):
//   /api/health      this file      server + database check
//   /api/auth        routes/auth.js       register, login, who am I
//   /api/inventory   routes/inventory.js  the user's boxes (add, read, change, delete)
//   /api/parts       routes/parts.js      search the piece catalog
//   /api/colors      routes/colors.js     the list of colors
// =====================================================================

// Load the settings from .env first, before any file that reads them (db.js, routes).
// This is the only place .env is loaded.
require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const db = require("./db");

// ---------- Setup ----------

const app = express();
app.use(cors());
app.use(express.json()); // reads JSON request bodies into req.body

// ---------- API routes ----------

// Test route: proves the server and the database are connected
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT COUNT(*) AS parts FROM parts");
    res.json({ status: "ok", parts: rows[0].parts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database connection failed" });
  }
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/inventory", require("./routes/inventory"));
app.use("/api/parts", require("./routes/parts"));
app.use("/api/colors", require("./routes/colors"));

// ---------- Website ----------

// Serve the website from the frontend folder (only that folder, so .env and .git stay private)
const frontendDir = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendDir));

// ---------- Not found ----------

// Anything not found: JSON for API calls, the 404 page for everything else.
// Must stay after all other routes, because Express checks them top to bottom.
app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found" });
  }
  res.status(404).sendFile(path.join(frontendDir, "404.html"));
});

// ---------- Start ----------

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BrickBox API running on port ${PORT}`));