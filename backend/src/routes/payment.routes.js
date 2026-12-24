const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { startPayment, confirmPayment } = require("../controllers/payment.controller");

const router = Router();
router.use(requireAuth);
router.post("/order", startPayment);
router.post("/verify", confirmPayment);

module.exports = router;
