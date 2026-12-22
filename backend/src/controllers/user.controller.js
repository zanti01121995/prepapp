const { getOrCreateUser } = require("../services/user.service");

async function getMe(req, res, next) {
  try {
    const { uid, email, name } = req.user;
    const user = await getOrCreateUser({ uid, email, name });
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMe };
