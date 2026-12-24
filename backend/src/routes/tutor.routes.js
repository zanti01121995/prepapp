const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { limitUse } = require("../middleware/limit");
const { ask } = require("../controllers/tutor.controller");

const router = Router();
router.use(requireAuth);
router.post("/ask", limitUse("tutor"), ask);

module.exports = router;