// =====================================================================
// routes/parts.js - searching the piece catalog (the "parts" table, 64,955 pieces).
//
// Routes (all under /api/parts, login required):
//   GET /search?q=text   -> { total, results }
//       results: the first 10 pieces whose name or design ID contains the text
//                (sizes typed without spaces also match: "2x4" finds "Brick 2 x 4")
//       total:   how many match in total (for "Showing 10 of N results")
//       Order:   exact design ID first, then design IDs starting with the text,
//                then shorter names first.
// =====================================================================

const express = require("express");
const db = require("../db");
const requireAuth = require("../middleware/auth");
const { escapeLike, spaceSizes } = require("../utils/sql");

const router = express.Router();

// Every route in this file requires a logged-in user.
router.use(requireAuth);

// ---------- Settings ----------

// How many pieces one search returns
const MAX_RESULTS = 10;

// ---------- Routes ----------

// GET /api/parts/search?q=text
router.get("/search", async (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Type a name or design ID to search" });
  }
  if (q.length > 100) {
    return res.status(400).json({ error: "Search text is too long (max 100 characters)" });
  }

  const safe = escapeLike(q);
  const contains = `%${safe}%`;                          // for design IDs: the text as typed
  const nameContains = `%${escapeLike(spaceSizes(q))}%`; // for names: "2x4" becomes "2 x 4"
  const startsWith = `${safe}%`;

  // Planned: when hand-entered private pieces exist, also hide other users' private pieces here.
  const where = "WHERE p.name LIKE ? OR p.part_num LIKE ?";

  try {
    const [countRows] = await db.query(`SELECT COUNT(*) AS total FROM parts p ${where}`, [
      nameContains,
      contains,
    ]);
    const total = countRows[0].total;

    const [results] = await db.query(
      `SELECT p.id, p.part_num, p.name, p.image_url, p.part_system,
              cat.name AS category_name
       FROM parts p
       LEFT JOIN categories cat ON cat.id = p.category_id
       ${where}
       ORDER BY (p.part_num = ?) DESC, (p.part_num LIKE ?) DESC, CHAR_LENGTH(p.name), p.name
       LIMIT ?`,
      [nameContains, contains, q, startsWith, MAX_RESULTS]
    );

    res.json({ total, results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not search pieces" });
  }
});

module.exports = router;