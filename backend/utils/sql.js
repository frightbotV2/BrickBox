// =====================================================================
// utils/sql.js - small helpers for building database queries.
// Used by routes/parts.js and routes/inventory.js (the search boxes).
//
// Use: const { escapeLike, spaceSizes } = require("../utils/sql");
//      const pattern = `%${escapeLike(text)}%`;   // "contains text"
//      const nameText = spaceSizes(text);         // "2x4" -> "2 x 4" (for searching names)
// =====================================================================

// In a LIKE search, % means "any text" and _ means "any one character".
// This puts a \ before %, _ and \ in the user's text, so they are searched for
// as normal characters instead of acting as wildcards.
// Example: "50%" -> "50\%"
function escapeLike(text) {
  return text.replace(/[\\%_]/g, "\\$&");
}

// Piece names always write sizes with spaces ("Brick 2 x 4"), but people often type "2x4".
// This adds the spaces: "2x4" -> "2 x 4", "1x2x3" -> "1 x 2 x 3", "2 x4" -> "2 x 4".
// An x only counts between two numbers, so words like "box" are left alone.
// Only used for names: design IDs are searched with the text exactly as typed.
function spaceSizes(text) {
  return text.replace(/(\d)\s*x\s*(?=\d)/gi, "$1 x ");
}

module.exports = { escapeLike, spaceSizes };