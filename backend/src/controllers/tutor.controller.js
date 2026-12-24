const { askTutor } = require("../services/tutor.service");

async function ask(req, res, next) {
  try {
    const { bookId, question, history } = req.body;
    const result = await askTutor(req.user.uid, { bookId, question, history });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { ask };