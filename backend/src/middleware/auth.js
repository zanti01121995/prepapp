const { initFirebase } = require("../config/firebase");

// Verifies the Firebase ID token sent as "Authorization: Bearer <token>"
// and puts the decoded user on req.user.
async function requireAuth(req, res, next) {
  let firebase;
  try {
    firebase = initFirebase();
  } catch (err) {
    console.error(err.message);
  }
  if (!firebase) {
    return res
      .status(503)
      .json({ success: false, message: "Firebase Admin is not configured on the server" });
  }

  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ success: false, message: "Missing auth token" });
  }

  try {
    req.user = await firebase.auth.verifyIdToken(token);
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
}

module.exports = { requireAuth };
