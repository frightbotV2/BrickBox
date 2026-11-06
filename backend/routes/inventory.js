const express = require("express");
const db = require("../db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// Every route in this file requires a logged-in user.
router.use(requireAuth);

// GET /api/inventory         -> all of my pieces
// GET /api/inventory?q=text  -> only pieces whose name, alias or design ID contains the text
router.get("/", async (req, res) => {
  try {
    const userId = req.user.id;
    const q = (req.query.q || "").trim();

    let sql = `
      SELECT ii.id, ii.alias, ii.comments,
             p.id AS part_id, p.part_num, p.name, p.image_url, p.category_id
      FROM inventory_items ii
      JOIN parts p ON p.id = ii.part_id
      WHERE ii.user_id = ?`;
    const params = [userId];

    if (q) {
      if (q.length > 100) {
        return res.status(400).json({ error: "Search text is too long (max 100 characters)" });
      }
      // % and _ are wildcards in LIKE, so escape them to search for them literally
      const safe = q.replace(/[\\%_]/g, "\\$&");
      const pattern = `%${safe}%`;
      sql += " AND (p.name LIKE ? OR ii.alias LIKE ? OR p.part_num LIKE ?)";
      params.push(pattern, pattern, pattern);
    }

    sql += " ORDER BY p.name";

    const [items] = await db.query(sql, params);

    if (items.length === 0) {
      return res.json([]);
    }

    // Second query: the color amounts for all the items found above
    const ids = items.map((item) => item.id);
    const [colorRows] = await db.query(
      `SELECT iic.inventory_item_id, c.id AS color_id, c.name AS color_name, iic.quantity
       FROM inventory_item_colors iic
       JOIN colors c ON c.id = iic.color_id
       WHERE iic.inventory_item_id IN (?)
       ORDER BY c.name`,
      [ids]
    );

    // Attach each item's colors to it
    for (const item of items) {
      item.colors = colorRows
        .filter((row) => row.inventory_item_id === item.id)
        .map((row) => ({
          color_id: row.color_id,
          color_name: row.color_name,
          quantity: row.quantity,
        }));
    }

    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load inventory" });
  }
});

module.exports = router;

// Checks alias, comments and colors sent by the frontend.
// Returns an error message, or null if everything is valid.
function validateItemFields(body) {
  const { alias, comments, colors } = body;

  if (alias !== undefined && alias !== null) {
    if (typeof alias !== "string" || alias.trim().length > 50) {
      return "Alias must be text of at most 50 characters";
    }
  }
  if (comments !== undefined && comments !== null) {
    if (typeof comments !== "string" || comments.trim().length > 500) {
      return "Comments must be text of at most 500 characters";
    }
  }
  if (!Array.isArray(colors) || colors.length === 0) {
    return "At least one color amount is required";
  }

  const seen = new Set();
  for (const c of colors) {
    if (!c || !Number.isInteger(c.color_id)) {
      return "Each color needs a whole-number color_id";
    }
    if (!Number.isInteger(c.quantity) || c.quantity < 1) {
      return "Each quantity must be a whole number of at least 1";
    }
    if (seen.has(c.color_id)) {
      return "The same color appears more than once";
    }
    seen.add(c.color_id);
  }
  return null;
}

// Turns empty or blank text into null, so the database stores "no value"
function cleanText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

// POST /api/inventory -> add a piece with its color amounts
router.post("/", async (req, res) => {
  const partId = req.body.part_id;
  if (!Number.isInteger(partId)) {
    return res.status(400).json({ error: "A valid part_id is required" });
  }
  const problem = validateItemFields(req.body);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const colors = req.body.colors;
  let conn;
  try {
    conn = await db.getConnection();

    const [parts] = await conn.query("SELECT id FROM parts WHERE id = ?", [partId]);
    if (parts.length === 0) {
      return res.status(404).json({ error: "Part not found" });
    }

    const colorIds = colors.map((c) => c.color_id);
    const [found] = await conn.query("SELECT id FROM colors WHERE id IN (?)", [colorIds]);
    if (found.length !== colorIds.length) {
      return res.status(400).json({ error: "One or more colors do not exist" });
    }

    // Both inserts succeed together, or neither is saved
    await conn.beginTransaction();

    const [result] = await conn.query(
      "INSERT INTO inventory_items (user_id, part_id, alias, comments) VALUES (?, ?, ?, ?)",
      [req.user.id, partId, cleanText(req.body.alias), cleanText(req.body.comments)]
    );
    const itemId = result.insertId;

    const rows = colors.map((c) => [itemId, c.color_id, c.quantity]);
    await conn.query(
      "INSERT INTO inventory_item_colors (inventory_item_id, color_id, quantity) VALUES ?",
      [rows]
    );

    await conn.commit();
    res.status(201).json({ id: itemId, message: "Piece added to inventory" });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "This piece is already in your inventory. Edit it instead." });
    }
    console.error(err);
    res.status(500).json({ error: "Could not add the piece" });
  } finally {
    if (conn) conn.release();
  }
});