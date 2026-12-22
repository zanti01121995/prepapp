const {
  submitAttempt,
  getAttemptReview,
  listAttempts,
} = require("../services/attempt.service");

async function createAttempt(req, res, next) {
  try {
    const { quizId, answers } = req.body;
    const result = await submitAttempt(req.user.uid, quizId, answers);
    res.status(201).json({ success: true, attempt: result });
  } catch (err) {
    next(err);
  }
}

async function getAttempt(req, res, next) {
  try {
    const attempt = await getAttemptReview(req.user.uid, req.params.id);
    res.json({ success: true, attempt });
  } catch (err) {
    next(err);
  }
}

async function getAttempts(req, res, next) {
  try {
    const attempts = await listAttempts(req.user.uid);
    res.json({ success: true, attempts });
  } catch (err) {
    next(err);
  }
}

module.exports = { createAttempt, getAttempt, getAttempts };