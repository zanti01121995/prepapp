const test = require("node:test");
const assert = require("node:assert");

function inject(file, exports) {
  const path = require.resolve(file);
  require.cache[path] = { id: path, filename: path, loaded: true, exports };
}

const created = [];
const saved = [];
inject("../src/config/razorpay", {
  getRazorpay: () => ({
    orders: {
      create: async (opts) => {
        created.push(opts);
        return { id: "order_TEST1", amount: opts.amount, currency: opts.currency };
      },
    },
  }),
});
inject("../src/config/firebase", {
  initFirebase: () => ({
    db: { collection: () => ({ doc: (id) => ({ set: async (d) => saved.push({ id, ...d }) }) }) },
  }),
});
process.env.RAZORPAY_KEY_ID = "rzp_test_abc";

const { createOrder } = require("../src/services/payment.service");

test("the price comes from the server, in paise", async () => {
  const r = await createOrder("user1234567890", "plus_monthly");
  assert.strictEqual(created[0].amount, 9900);
  assert.strictEqual(created[0].currency, "INR");
  assert.ok(created[0].receipt.length <= 40);
  assert.strictEqual(r.orderId, "order_TEST1");
  assert.strictEqual(r.keyId, "rzp_test_abc");
});

test("the expected payment is saved before the customer pays", async () => {
  assert.strictEqual(saved[0].id, "order_TEST1");
  assert.strictEqual(saved[0].plan, "plus");
  assert.strictEqual(saved[0].status, "created");
  assert.strictEqual(saved[0].userId, "user1234567890");
});

test("an unknown product is rejected", async () => {
  await assert.rejects(() => createOrder("u", "free_forever"), { status: 400 });
});
