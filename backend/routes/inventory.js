// =====================================================================
// routes/inventory.js - the user's brick boxes (the BACKEND file).
// (Not to be confused with frontend/js/inventory.js, the inventory page.)
//
// Routes (all under /api/inventory, login required, a user only sees their own boxes):
//   GET    /          all my boxes
//   GET    /?q=text   only boxes whose name, alias or design ID contains the text
//                    (sizes typed without spaces also match names: "2x4" finds "Brick 2 x 4")
//   GET    /:id       one of my boxes
//   POST   /          add a box      { part_id, alias, comments, colors }
//                    409 { error, existing_id } if I already have that piece
//   PUT    /:id       change a box   { alias, comments, colors } (replaces all three)
//   DELETE /:id       delete a box
//
// "colors" is a list: [{ color_id, quantity }] (sent) / [{ color_id, color_name, rgb, quantity }] (returned).
// Rules: at least one color, each quantity 1 to 99,999, no color twice,
//        alias at most 50 characters, comments at most 500.
// Another user's box always answers 404, as if it didn't exist.
// =====================================================================

const express = require("express");
const db = require("../db");
const requireAuth = require("../middleware/auth");
const { escapeLike, spaceSizes } = require("../utils/sql");

const router = express.Router();

// Every route in this file requires a logged-in user.
router.use(requireAuth);

// ---------- Settings ----------

// Highest amount allowed for one color in one box
const MAX_QUANTITY = 99999;

// The SELECT used by every route that returns boxes:
// box data + piece data + system + category name.
// LEFT JOIN keeps the box even if a piece has no category.
const ITEM_SELECT = `
  SELECT ii.id, ii.alias, ii.comments, ii.created_at,
         p.id AS part_id, p.part_num, p.name, p.image_url, p.part_system,
         cat.name AS category_name
  FROM inventory_items ii
  JOIN parts p ON p.id = ii.part_id
  LEFT JOIN categories cat ON cat.id = p.category_id`;

// ---------- Helpers: reading boxes ----------

// Adds a "colors" list to each box: [{ color_id, color_name, rgb, quantity }]
// rgb is the hex code without "#" (for example "C91A09"), used for the swatches.
async function attachColors(items) {
  if (items.length === 0) return;

  const ids = items.map((item) => item.id);
  const [colorRows] = await db.query(
    `SELECT iic.inventory_item_id, c.id AS color_id, c.name AS color_name, c.rgb, iic.quantity
     FROM inventory_item_colors iic
     JOIN colors c ON c.id = iic.color_id
     WHERE iic.inventory_item_id IN (?)
     ORDER BY c.name`,
    [ids]
  );

  for (const item of items) {
    item.colors = colorRows
      .filter((row) => row.inventory_item_id === item.id)
      .map((row) => ({
        color_id: row.color_id,
        color_name: row.color_name,
        rgb: row.rgb,
        quantity: row.quantity,
      }));
  }
}

// ---------- Helpers: checking what the browser sent ----------

// Turns the :id from the URL into a positive whole number, or null if it isn't one
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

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
    if (!Number.isInteger(c.quantity) || c.quantity < 1 || c.quantity > MAX_QUANTITY) {
      return "Each quantity must be a whole number from 1 to 99,999";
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

// ---------- Helpers: saving colors (used by POST and PUT) ----------

// True if every color_id in the list exists in the colors table
async function allColorsExist(conn, colors) {
  const colorIds = colors.map((c) => c.color_id);
  const [found] = await conn.query("SELECT id FROM colors WHERE id IN (?)", [colorIds]);
  return found.length === colorIds.length;
}

// Saves the color amounts of one box (used by POST and PUT, inside their transactions)
async function insertColors(conn, itemId, colors) {
  const rows = colors.map((c) => [itemId, c.color_id, c.quantity]);
  await conn.query(
    "INSERT INTO inventory_item_colors (inventory_item_id, color_id, quantity) VALUES ?",
    [rows]
  );
}

// ---------- Routes ----------

// GET /api/inventory         -> all of my pieces
// GET /api/inventory?q=text  -> only pieces whose name, alias or design ID contains the text
router.get("/", async (req, res) => {
  try {
    const q = (req.query.q || "").trim();

    let sql = ITEM_SELECT + " WHERE ii.user_id = ?";
    const params = [req.user.id];

    if (q) {
      if (q.length > 100) {
        return res.status(400).json({ error: "Search text is too long (max 100 characters)" });
      }
      const pattern = `%${escapeLike(q)}%`;                      // alias and design ID: as typed
      const namePattern = `%${escapeLike(spaceSizes(q))}%`;     // name: "2x4" becomes "2 x 4"
      sql += " AND (p.name LIKE ? OR ii.alias LIKE ? OR p.part_num LIKE ?)";
      params.push(namePattern, pattern, pattern);
    }

    sql += " ORDER BY p.name";

    const [items] = await db.query(sql, params);
    await attachColors(items);
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load inventory" });
  }
});

// GET /api/inventory/:id -> one of my boxes, with its colors
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid id" });
  }
  try {
    // "AND ii.user_id = ?" means another user's box is simply never found
    const [items] = await db.query(ITEM_SELECT + " WHERE ii.id = ? AND ii.user_id = ?", [
      id,
      req.user.id,
    ]);
    if (items.length === 0) {
      return res.status(404).json({ error: "Piece not found" });
    }
    await attachColors(items);
    res.json(items[0]); // one box, not a list
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load the piece" });
  }
});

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

    // Already have this piece? Send back that box's id so the frontend can offer to open it
    const [existing] = await conn.query(
      "SELECT id FROM inventory_items WHERE user_id = ? AND part_id = ?",
      [req.user.id, partId]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        error: "You already have this piece",
        existing_id: existing[0].id,
      });
    }

    if (!(await allColorsExist(conn, colors))) {
      return res.status(400).json({ error: "One or more colors do not exist" });
    }

    // Both inserts succeed together, or neither is saved
    await conn.beginTransaction();

    const [result] = await conn.query(
      "INSERT INTO inventory_items (user_id, part_id, alias, comments) VALUES (?, ?, ?, ?)",
      [req.user.id, partId, cleanText(req.body.alias), cleanText(req.body.comments)]
    );
    const itemId = result.insertId;
    await insertColors(conn, itemId, colors);

    await conn.commit();
    res.status(201).json({ id: itemId, message: "Piece added to inventory" });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    // Safety net: two "add" clicks at the same moment can both pass the check above
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "You already have this piece" });
    }
    console.error(err);
    res.status(500).json({ error: "Could not add the piece" });
  } finally {
    if (conn) conn.release();
  }
});

// PUT /api/inventory/:id -> save changes to one of my boxes.
// Replaces alias, comments and the full color list. The piece itself (part_id) never changes.
router.put("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid id" });
  }
  const problem = validateItemFields(req.body);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const colors = req.body.colors;
  let conn;
  try {
    conn = await db.getConnection();

    const [owned] = await conn.query(
      "SELECT id FROM inventory_items WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );
    if (owned.length === 0) {
      return res.status(404).json({ error: "Piece not found" });
    }

    if (!(await allColorsExist(conn, colors))) {
      return res.status(400).json({ error: "One or more colors do not exist" });
    }

    // Update the box, throw away its old colors, save the new list: all or nothing
    await conn.beginTransaction();

    await conn.query("UPDATE inventory_items SET alias = ?, comments = ? WHERE id = ?", [
      cleanText(req.body.alias),
      cleanText(req.body.comments),
      id,
    ]);
    await conn.query("DELETE FROM inventory_item_colors WHERE inventory_item_id = ?", [id]);
    await insertColors(conn, id, colors);

    await conn.commit();
    res.json({ id, message: "Piece updated" });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ error: "Could not update the piece" });
  } finally {
    if (conn) conn.release();
  }
});

// DELETE /api/inventory/:id -> delete one of my boxes.
// Its color rows are removed automatically by the database (ON DELETE CASCADE).
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid id" });
  }
  try {
    const [result] = await db.query(
      "DELETE FROM inventory_items WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Piece not found" });
    }
    res.json({ id, message: "Piece deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not delete the piece" });
  }
});

module.exports = router;