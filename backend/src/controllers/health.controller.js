const { firebaseStatus } = require("../config/firebase");

function getHealth(req, res) {
  res.json({
    success: true,
    message: "PrepApp API is running",
    firebase: firebaseStatus(),
  });
}

module.exports = { getHealth };
