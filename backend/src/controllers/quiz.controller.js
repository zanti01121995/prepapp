const { generateQuiz, getQuiz, toPublicQuiz } = require("../services/quiz.service");

async function createQuiz(req, res, next) {
  try {
    const { bookId, fromPage, toPage, count = 10, difficulty = "medium" } = req.body;
    const quiz = await generateQuiz(req.user.uid, {
      bookId,
      fromPage,
      toPage,
      count,
      difficulty,
    });
    res.status(201).json({ success: true, quiz: toPublicQuiz(quiz) });
  } catch (err) {
    next(err);
  }
}

async function getQuizById(req, res, next) {
  try {
    const quiz = await getQuiz(req.user.uid, req.params.id);
    res.json({ success: true, quiz: toPublicQuiz(quiz) });
  } catch (err) {
    next(err);
  }
}

module.exports = { createQuiz, getQuizById };