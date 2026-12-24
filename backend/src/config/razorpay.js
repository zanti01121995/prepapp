// Razorpay client. Test keys start with rzp_test_ and move no real money.
let client = null;

function getRazorpay() {
  if (client) return client;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const err = new Error("Payments are not set up yet");
    err.status = 503;
    err.expose = true;
    throw err;
  }
  const Razorpay = require("razorpay"); // loaded only when needed
  client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return client;
}

module.exports = { getRazorpay };
