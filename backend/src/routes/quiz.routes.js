const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { limitUse } = require("../middleware/limit");
const {
  createQuiz,
  createTopicQuiz,
  createRevision,
  getQuizById,
} = require("../controllers/quiz.controller");

const router = Router();
router.use(requireAuth);
router.post("/", limitUse("quizzes"), createQuiz);
router.post("/topic", limitUse("quizzes"), createTopicQuiz);
router.post("/revision", createRevision);
router.get("/:id", getQuizById);

module.exports = router;
