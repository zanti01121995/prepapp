const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { createQuiz, getQuizById } = require("../controllers/quiz.controller");

const router = Router();
router.use(requireAuth);
router.post("/", createQuiz);
router.get("/:id", getQuizById);

module.exports = router;