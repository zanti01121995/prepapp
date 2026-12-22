const { getUsage } = require("../services/usage.service");

async function getMyUsage(req, res, next) {
  try {
    const usage = await getUsage(req.user.uid);
    res.json({ success: true, usage });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyUsage };