const test = require("node:test");
const assert = require("node:assert");

// A tiny fake Firestore with just the calls the plan code makes.
function makeDb({ plan, bookCount = 0, monthly = {} }) {
  const writes = [];
  return {
    writes,
    collection(name) {
      if (name === "users") {
        return { doc: () => ({ get: async () => ({ exists: plan !== undefined, data: () => ({ plan }) }) }) };
      }
      if (name === "books") {
        return { where: () => ({ get: async () => ({ size: bookCount }) }) };
      }
      return {
        doc: () => ({
          collection: () => ({
            doc: () => ({
              get: async () => ({ exists: true, data: () => monthly }),
              set: async (d) => writes.push(d),
            }),
          }),
        }),
      };
    },
  };
}

function load(db) {
  const fb = require.resolve("../src/config/firebase");
  require.cache[fb] = { id: fb, filename: fb, loaded: true, exports: { initFirebase: () => ({ db }) } };
  delete require.cache[require.resolve("../src/services/plan.service")];
  return require("../src/services/plan.service");
}

test("free user under the limit is allowed", async () => {
  const { assertWithinLimit } = load(makeDb({ plan: "free", monthly: { quizzes: 4 } }));
  await assertWithinLimit("u", "quizzes");
});

test("free user at the quiz limit gets a 403 with a clear message", async () => {
  const { assertWithinLimit } = load(makeDb({ plan: "free", monthly: { quizzes: 5 } }));
  await assert.rejects(() => assertWithinLimit("u", "quizzes"), (err) => {
    assert.strictEqual(err.status, 403);
    assert.match(err.message, /Free plan limit reached: 5 quizzes this month/);
    return true;
  });
});

test("book limit is counted from the books", async () => {
  const { assertWithinLimit } = load(makeDb({ plan: "free", bookCount: 2 }));
  await assert.rejects(() => assertWithinLimit("u", "books"), { status: 403 });
});

test("a paid plan has more room", async () => {
  const { assertWithinLimit } = load(makeDb({ plan: "plus", monthly: { quizzes: 5 }, bookCount: 2 }));
  await assertWithinLimit("u", "quizzes");
  await assertWithinLimit("u", "books");
});

test("an unknown plan name falls back to free", async () => {
  const { getPlanStatus } = load(makeDb({ plan: "gold", monthly: {} }));
  const s = await getPlanStatus("u");
  assert.strictEqual(s.plan, "free");
  assert.strictEqual(s.limits.quizzes.max, 5);
});

test("recordUse counts quizzes but not books", async () => {
  const db = makeDb({ plan: "free" });
  const { recordUse } = load(db);
  await recordUse("u", "quizzes");
  await recordUse("u", "books");
  assert.strictEqual(db.writes.length, 1);
});

test("a plan that has expired counts as free", async () => {
  const db = {
    collection: (name) => ({
      doc: () => ({
        get: async () => ({ exists: true, data: () => ({ plan: "pro", planExpiresAt: "2020-01-01T00:00:00.000Z" }) }),
        collection: () => ({ doc: () => ({ get: async () => ({ exists: false }) }) }),
      }),
      where: () => ({ get: async () => ({ size: 0 }) }),
    }),
  };
  const { getPlanStatus } = load(db);
  const s = await getPlanStatus("u");
  assert.strictEqual(s.plan, "free");
});
