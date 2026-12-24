const { createOrder, verifyPayment, handleWebhook } = require("../services/payment.service");

async function startPayment(req, res, next) {
  try {
    const result = await createOrder(req.user.uid, req.body.productId);
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function confirmPayment(req, res, next) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const result = await verifyPayment(req.user.uid, {
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

// Razorpay calls this, not a logged-in user. The signature is the proof.
// req.body is the raw text here (see app.js), which the signature needs.
async function razorpayWebhook(req, res, next) {
  try {
    await handleWebhook(req.body.toString("utf8"), req.get("x-razorpay-signature"));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { startPayment, confirmPayment, razorpayWebhook };
