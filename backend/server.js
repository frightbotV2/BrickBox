require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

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

// Serve the website from the frontend folder (only that folder, so .env and .git stay private)
const frontendDir = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendDir));

// Anything not found: JSON for API calls, the 404 page for everything else.
// Must stay after all other routes, because Express checks them top to bottom.
app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found" });
  }
  res.status(404).sendFile(path.join(frontendDir, "404.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BrickBox API running on port ${PORT}`));