// =====================================================================
// utils/sql.js - small helpers for building database queries.
// Used by routes/parts.js and routes/inventory.js (the search boxes).
//
// Use: const { escapeLike } = require("../utils/sql");
//      const pattern = `%${escapeLike(text)}%`;   // "contains text"
// =====================================================================

// In a LIKE search, % means "any text" and _ means "any one character".
// This puts a \ before %, _ and \ in the user's text, so they are searched for
// as normal characters instead of acting as wildcards.
// Example: "50%" -> "50\%"
function escapeLike(text) {
  return text.replace(/[\\%_]/g, "\\$&");
}

module.exports = { escapeLike };