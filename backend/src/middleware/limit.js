const { assertWithinLimit, recordUse } = require("../services/plan.service");

// Put this in front of a route. It refuses the request when the plan limit is used up,
// and counts one use when the request finishes successfully.
function limitUse(kind) {
  return async (req, res, next) => {
    try {
      await assertWithinLimit(req.user.uid, kind);
    } catch (err) {
      return next(err);
    }
    res.on("finish", () => {
      if (res.statusCode < 400) {
        recordUse(req.user.uid, kind).catch((err) => console.error("recordUse failed:", err.message));
      }
    });
    next();
  };
}

module.exports = { limitUse };
