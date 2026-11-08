const express = require("express");
const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// Every route in this file requires a logged-in user.
router.use(requireAuth);

// GET /api/colors -> every color: [{ id, name, rgb, is_trans }]
// Uncategorized (id -1) always comes first, then alphabetical.
// rgb is the hex code without "#" (for example "C91A09"), or null.
router.get("/", async (req, res) => {
  try {
    const [colors] = await db.query(
      `SELECT id, name, rgb, is_trans
       FROM colors
       ORDER BY (id = -1) DESC, name`
    );
    res.json(colors);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load colors" });
  }
});

module.exports = router;