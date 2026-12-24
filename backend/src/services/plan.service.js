// Plan limits: what is this user allowed, and how much have they used?
const { FieldValue } = require("firebase-admin/firestore");
const { initFirebase } = require("../config/firebase");
const { PLANS, LIMITS } = require("../config/plans");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

const monthKey = () => new Date().toISOString().slice(0, 7); // e.g. "2026-12"

async function getPlanName(db, uid) {
  const snap = await db.collection("users").doc(uid).get();
  const data = snap.exists ? snap.data() : {};
  // A paid plan that has run out falls back to free. No expiry date means it never expires.
  if (data.planExpiresAt && Date.parse(data.planExpiresAt) < Date.now()) return "free";
  return PLANS[data.plan] ? data.plan : "free";
}

async function getUsed(db, uid, kind) {
  if (kind === "books") {
    const snap = await db.collection("books").where("userId", "==", uid).get();
    return snap.size;
  }
  const snap = await db.collection("usage").doc(uid).collection("months").doc(monthKey()).get();
  return snap.exists ? snap.data()[kind] || 0 : 0;
}

// Throws a 403 with a friendly message when the user is at the limit.
async function assertWithinLimit(uid, kind) {
  const rule = LIMITS[kind];
  if (!rule) throw new Error(`Unknown limit: ${kind}`);
  const { db } = initFirebase();
  const planName = await getPlanName(db, uid);
  const max = PLANS[planName][rule.key];
  const used = await getUsed(db, uid, kind);
  if (used >= max) {
    throw httpError(
      403,
      `${PLANS[planName].label} plan limit reached: ${max} ${rule.noun}. Upgrade to continue.`
    );
  }
}

// Called after a successful quiz or tutor answer. Books are counted by looking at the books.
async function recordUse(uid, kind) {
  if (!LIMITS[kind]?.monthly) return;
  const { db } = initFirebase();
  await db
    .collection("usage")
    .doc(uid)
    .collection("months")
    .doc(monthKey())
    .set({ [kind]: FieldValue.increment(1) }, { merge: true });
}

// For the app to show "3 of 5 quizzes used".
async function getPlanStatus(uid) {
  const { db } = initFirebase();
  const planName = await getPlanName(db, uid);
  const plan = PLANS[planName];
  const userSnap = await db.collection("users").doc(uid).get();
  const expires = userSnap.exists && planName !== "free" ? userSnap.data().planExpiresAt || null : null;
  const out = { plan: planName, label: plan.label, priceInr: plan.priceInr, expiresAt: expires, limits: {} };
  for (const kind of Object.keys(LIMITS)) {
    out.limits[kind] = { used: await getUsed(db, uid, kind), max: plan[LIMITS[kind].key] };
  }
  return out;
}

module.exports = { assertWithinLimit, recordUse, getPlanStatus };
