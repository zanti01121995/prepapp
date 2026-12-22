const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const {
  createAttempt,
  getAttempt,
  getAttempts,
} = require("../controllers/attempt.controller");

const router = Router();
router.use(requireAuth);
router.post("/", createAttempt);
router.get("/", getAttempts);
router.get("/:id", getAttempt);

module.exports = router;