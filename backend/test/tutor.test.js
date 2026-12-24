const test = require("node:test");
const assert = require("node:assert");

// Replace the search and usage code with fakes, so no AI or database is needed.
function inject(file, exports) {
  const path = require.resolve(file);
  require.cache[path] = { id: path, filename: path, loaded: true, exports };
}
inject("../src/services/lc.retrieve.service", {
  searchBookLC: async () => [{ text: "x", pageStart: 1, pageEnd: 1, score: 0.4 }],
});
inject("../src/services/usage.service", { recordTokens: async () => {} });

const { askTutor } = require("../src/services/tutor.service");

test("rejects a too-short question", async () => {
  await assert.rejects(() => askTutor("u", { bookId: "b", question: "hi" }), { status: 400 });
});

test("says it cannot find an answer when nothing matches well", async () => {
  const r = await askTutor("u", { bookId: "b", question: "rules of cricket" });
  assert.strictEqual(r.sources.length, 0);
  assert.match(r.answer, /could not find/i);
});

test("rejects a malformed history", async () => {
  await assert.rejects(
    () => askTutor("u", { bookId: "b", question: "explain that", history: [{ role: "robot", content: "x" }] }),
    { status: 400 }
  );
  await assert.rejects(
    () => askTutor("u", { bookId: "b", question: "explain that", history: "nope" }),
    { status: 400 }
  );
});