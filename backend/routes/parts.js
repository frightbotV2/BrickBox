const express = require("express");
const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// Every route in this file requires a logged-in user.
router.use(requireAuth);

// How many pieces one search returns
const MAX_RESULTS = 10;

// GET /api/parts/search?q=text
// -> { total, results } : the first 10 catalog pieces whose name or design ID contains the text,
//    plus how many match in total (for "Showing 10 of N results").
// Order: exact design ID first, then design IDs starting with the text, then shorter names first.
router.get("/search", async (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) {
    return res.status(400).json({ error: "Type a name or design ID to search" });
  }
  if (q.length > 100) {
    return res.status(400).json({ error: "Search text is too long (max 100 characters)" });
  }

  // % and _ are wildcards in LIKE, so escape them to search for them literally
  const safe = q.replace(/[\\%_]/g, "\\$&");
  const contains = `%${safe}%`;
  const startsWith = `${safe}%`;

  // WEEK 2: when hand-entered private pieces exist, also hide other users' private pieces here.
  const where = "WHERE p.name LIKE ? OR p.part_num LIKE ?";

  try {
    const [countRows] = await db.query(`SELECT COUNT(*) AS total FROM parts p ${where}`, [
      contains,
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
      [contains, contains, q, startsWith, MAX_RESULTS]
    );

    res.json({ total, results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not search pieces" });
  }
});

module.exports = router;