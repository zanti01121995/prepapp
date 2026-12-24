const {
  generateQuiz,
  generateTopicQuiz,
  getQuiz,
  toPublicQuiz,
} = require("../services/quiz.service");
const { createRevisionQuiz } = require("../services/revision.service");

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

async function createTopicQuiz(req, res, next) {
  try {
    const { bookId, topic, count = 10, difficulty = "medium" } = req.body;
    const quiz = await generateTopicQuiz(req.user.uid, { bookId, topic, count, difficulty });
       res.status(201).json({
      success: true,
      quiz: toPublicQuiz(quiz),
      stats: { engine: quiz.engine, ms: quiz.ms, tokens: quiz.tokens },
    });
  } catch (err) {
    next(err);
  }
}

async function createRevision(req, res, next) {
  try {
    const { bookId, count } = req.body;
    const quiz = await createRevisionQuiz(req.user.uid, { bookId, count });
    res.status(201).json({ success: true, quiz: toPublicQuiz(quiz), remaining: quiz.remaining });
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

module.exports = { createQuiz, createTopicQuiz, createRevision, getQuizById };
