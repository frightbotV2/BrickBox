// =====================================================================
// middleware/auth.js - the login check for protected routes.
// (Not to be confused with routes/auth.js, which handles register and login.)
//
// Runs before a protected route. Checks the token sent by the browser and rejects
// the request if it is missing, forged, or expired. If the token is fine, the
// user's { id, username } is put in req.user for the route to use.
//
// Needs: JWT_SECRET from .env.
// Use:   router.use(requireAuth);            -> every route in that file is protected
//        router.get("/me", requireAuth, ...) -> only that route is protected
// =====================================================================

const jwt = require("jsonwebtoken");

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