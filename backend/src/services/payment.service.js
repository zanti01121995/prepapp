// Payments: start a purchase (create an order), then confirm it and switch the plan on.
const crypto = require("crypto");
const { initFirebase } = require("../config/firebase");
const { getRazorpay } = require("../config/razorpay");
const { PRODUCTS } = require("../config/plans");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// HMAC-SHA256 of some text with a secret. Razorpay signs with this, and so do we to compare.
function hmac(text, secret) {
  return crypto.createHmac("sha256", secret).update(text).digest("hex");
}

// Compare two hex signatures without leaking timing information.
function sameSignature(a, b) {
  const x = Buffer.from(String(a || ""), "utf8");
  const y = Buffer.from(String(b || ""), "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function createOrder(uid, productId) {
  const product = PRODUCTS[productId];
  if (!product) throw httpError(400, "Unknown plan");

  const razorpay = getRazorpay();
  let order;
  try {
    order = await razorpay.orders.create({
      amount: product.priceInr * 100, // Razorpay wants paise: Rs 99 is 9900
      currency: "INR",
      receipt: `${uid.slice(0, 10)}_${Date.now()}`, // max 40 characters
      notes: { uid, productId },
    });
  } catch (err) {
    console.error("Razorpay order failed:", err.statusCode, err.error?.description || err.message);
    throw httpError(502, "Could not start the payment. Try again.");
  }

  // Remember what we expect to be paid, so we can check it later.
  const { db } = initFirebase();
  await db.collection("payments").doc(order.id).set({
    userId: uid,
    productId,
    plan: product.plan,
    days: product.days,
    amountPaise: order.amount,
    status: "created",
    createdAt: new Date().toISOString(),
  });

  return {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID, // the public key is meant for the browser
    label: product.label,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Switch the plan on. Safe to call twice (the browser AND the webhook both call it):
// a transaction makes sure only the first call does anything.
async function activate(orderId, paymentId) {
  const { db } = initFirebase();
  const payRef = db.collection("payments").doc(orderId);

  return db.runTransaction(async (tx) => {
    const paySnap = await tx.get(payRef);
    if (!paySnap.exists) throw httpError(404, "Payment not found");
    const pay = paySnap.data();
    const userRef = db.collection("users").doc(pay.userId);
    const userSnap = await tx.get(userRef);
    const user = userSnap.exists ? userSnap.data() : {};

    if (pay.status === "paid") {
      return { plan: user.plan, planExpiresAt: user.planExpiresAt, alreadyActive: true };
    }

    // Renewing the same plan before it ends adds time on top; otherwise start from now.
    const now = Date.now();
    const stillActive = user.plan === pay.plan && user.planExpiresAt && Date.parse(user.planExpiresAt) > now;
    const start = stillActive ? Date.parse(user.planExpiresAt) : now;
    const planExpiresAt = new Date(start + pay.days * DAY_MS).toISOString();

    tx.set(userRef, { plan: pay.plan, planExpiresAt }, { merge: true });
    tx.set(
      payRef,
      { status: "paid", paymentId, paidAt: new Date(now).toISOString() },
      { merge: true }
    );
    return { plan: pay.plan, planExpiresAt, alreadyActive: false };
  });
}

// The browser says "I paid". We do not believe it until the signature checks out.
async function verifyPayment(uid, { orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) throw httpError(400, "Missing payment details");

  const { db } = initFirebase();
  const paySnap = await db.collection("payments").doc(orderId).get();
  // Same answer for "missing" and "someone else's", so order ids can't be probed.
  if (!paySnap.exists || paySnap.data().userId !== uid) throw httpError(404, "Payment not found");

  const secret = process.env.RAZORPAY_KEY_SECRET;
  const expected = hmac(`${orderId}|${paymentId}`, secret);
  if (!sameSignature(expected, signature)) {
    throw httpError(400, "Payment could not be verified");
  }

  return activate(orderId, paymentId);
}

// Razorpay calls us directly when a payment succeeds, even if the browser tab was closed.
async function handleWebhook(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw httpError(503, "Webhook is not set up");
  if (!sameSignature(hmac(rawBody, secret), signature)) throw httpError(400, "Bad signature");

  const event = JSON.parse(rawBody);
  if (event.event !== "payment.captured" && event.event !== "order.paid") return { ignored: true };
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id || !payment?.id) return { ignored: true };
  await activate(payment.order_id, payment.id);
  return { ok: true };
}

module.exports = { createOrder, verifyPayment, handleWebhook, activate };
