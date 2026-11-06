require("dotenv").config();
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BrickBox API running on port ${PORT}`));