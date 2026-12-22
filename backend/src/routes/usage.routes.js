const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { getMyUsage } = require("../controllers/usage.controller");

const router = Router();
router.get("/", requireAuth, getMyUsage);

module.exports = router;