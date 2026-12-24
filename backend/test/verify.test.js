const test = require("node:test");
const assert = require("node:assert");
const crypto = require("node:crypto");

// A small fake Firestore that supports documents and transactions.
function makeDb(initial) {
  const store = { ...initial }; // "collection/id" -> data
  const snap = (key) => ({ exists: key in store, data: () => store[key] });
  const ref = (col, id) => ({ key: `${col}/${id}`, get: async () => snap(`${col}/${id}`) });
  return {
    store,
    collection: (col) => ({ doc: (id) => ref(col, id) }),
    runTransaction: async (fn) =>
      fn({
        get: async (r) => snap(r.key),
        set: (r, data) => {
          store[r.key] = { ...(store[r.key] || {}), ...data };
        },
      }),
  };
}

function loadWith(db) {
  const fb = require.resolve("../src/config/firebase");
  require.cache[fb] = { id: fb, filename: fb, loaded: true, exports: { initFirebase: () => ({ db }) } };
  const rz = require.resolve("../src/config/razorpay");
  require.cache[rz] = { id: rz, filename: rz, loaded: true, exports: { getRazorpay: () => ({}) } };
  delete require.cache[require.resolve("../src/services/payment.service")];
  return require("../src/services/payment.service");
}

const sign = (text, secret) => crypto.createHmac("sha256", secret).update(text).digest("hex");
process.env.RAZORPAY_KEY_SECRET = "keysecret";
process.env.RAZORPAY_WEBHOOK_SECRET = "hooksecret";

const freshDb = () =>
  makeDb({
    "payments/order_1": { userId: "u1", plan: "plus", days: 30, amountPaise: 9900, status: "created" },
    "users/u1": { plan: "free" },
  });

test("a correct signature switches the plan on", async () => {
  const db = freshDb();
  const { verifyPayment } = loadWith(db);
  const r = await verifyPayment("u1", {
    orderId: "order_1",
    paymentId: "pay_1",
    signature: sign("order_1|pay_1", "keysecret"),
  });
  assert.strictEqual(r.plan, "plus");
  assert.ok(Date.parse(r.planExpiresAt) > Date.now() + 29 * 86400000);
  assert.strictEqual(db.store["users/u1"].plan, "plus");
  assert.strictEqual(db.store["payments/order_1"].status, "paid");
});

test("a wrong signature changes nothing", async () => {
  const db = freshDb();
  const { verifyPayment } = loadWith(db);
  await assert.rejects(
    () => verifyPayment("u1", { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1", "wrong") }),
    { status: 400 }
  );
  assert.strictEqual(db.store["users/u1"].plan, "free");
  assert.strictEqual(db.store["payments/order_1"].status, "created");
});

test("someone else's order looks like it does not exist", async () => {
  const { verifyPayment } = loadWith(freshDb());
  await assert.rejects(
    () => verifyPayment("intruder", { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1", "keysecret") }),
    { status: 404 }
  );
});

test("confirming twice does not add time twice", async () => {
  const db = freshDb();
  const { verifyPayment } = loadWith(db);
  const args = { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1", "keysecret") };
  const first = await verifyPayment("u1", args);
  const second = await verifyPayment("u1", args);
  assert.strictEqual(second.alreadyActive, true);
  assert.strictEqual(second.planExpiresAt, first.planExpiresAt);
});

test("a signed webhook switches the plan on, a forged one is refused", async () => {
  const db = freshDb();
  const { handleWebhook } = loadWith(db);
  const body = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_1", order_id: "order_1" } } },
  });
  await assert.rejects(() => handleWebhook(body, sign(body, "not-the-secret")), { status: 400 });
  assert.strictEqual(db.store["users/u1"].plan, "free");
  await handleWebhook(body, sign(body, "hooksecret"));
  assert.strictEqual(db.store["users/u1"].plan, "plus");
});
