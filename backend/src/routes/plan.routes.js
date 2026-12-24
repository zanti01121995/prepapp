const { Router } = require("express");
const { requireAuth } = require("../middleware/auth");
const { getPlanStatus } = require("../services/plan.service");
const { PLANS, PRODUCTS } = require("../config/plans");

const router = Router();
router.use(requireAuth);
router.get("/", async (req, res, next) => {
  try {
    res.json({ success: true, plan: await getPlanStatus(req.user.uid) });
  } catch (err) {
    next(err);
  }
});

// What every plan offers, for the pricing page.
router.get("/all", (req, res) => {
  const plans = Object.entries(PLANS).map(([id, p]) => ({ id, ...p }));
  const products = Object.entries(PRODUCTS).map(([id, p]) => ({ id, ...p }));
  res.json({ success: true, plans, products });
});

module.exports = router;
