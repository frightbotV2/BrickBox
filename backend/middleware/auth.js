const jwt = require("jsonwebtoken");

// Runs before a protected route. Checks the token and rejects the
// request if it is missing, forged, or expired.
module.exports = function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Login required" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ error: "Session expired or invalid, please log in again" });
  }
};