const test = require("node:test");
const assert = require("node:assert");

// A tiny fake Firestore: just enough for the revision code.
function makeDb({ books, attempts, quizzes }) {
  const saved = [];
  const snapOf = (rows) => ({ docs: rows.map((r) => ({ data: () => r })) });
  return {
    saved,
    collection(name) {
      return {
        doc(id) {
          return {
            get: async () => {
              const row = name === "books" ? books[id] : quizzes[id];
              return { exists: !!row, data: () => row };
            },
            set: async (d) => saved.push(d),
          };
        },
        where() {
          return { where: () => ({ get: async () => snapOf(attempts) }) };
        },
      };
    },
  };
}

function load(db) {
  const path = require.resolve("../src/config/firebase");
  require.cache[path] = { id: path, filename: path, loaded: true, exports: { initFirebase: () => ({ db }) } };
  delete require.cache[require.resolve("../src/services/revision.service")];
  return require("../src/services/revision.service");
}

const q = (text, page) => ({ question: text, options: ["a", "b"], correctIndex: 0, explanation: "because", page, type: "mcq" });

test("revises wrong and skipped questions, not fixed ones", async () => {
  const db = makeDb({
    books: { b1: { userId: "u" } },
    quizzes: { q1: { questions: [q("Q one", 5), q("Q two", 7), q("Q three", 9)] }, q2: { questions: [q("Q one", 5)] } },
    attempts: [
      // older: Q one wrong, Q two right, Q three skipped
      { quizId: "q1", answers: [1, 0, null], createdAt: "2026-01-01" },
      // newer: Q one answered correctly in a revision, so it is fixed
      { quizId: "q2", answers: [0], createdAt: "2026-01-02" },
    ],
  });
  const { createRevisionQuiz } = load(db);
  const quiz = await createRevisionQuiz("u", { bookId: "b1", count: 10 });
  assert.deepStrictEqual(quiz.questions.map((x) => x.question), ["Q three"]);
  assert.strictEqual(quiz.kind, "revision");
  assert.strictEqual(db.saved.length, 1);
});

test("says so when there is nothing to revise", async () => {
  const db = makeDb({ books: { b1: { userId: "u" } }, quizzes: {}, attempts: [] });
  const { createRevisionQuiz } = load(db);
  await assert.rejects(() => createRevisionQuiz("u", { bookId: "b1" }), { status: 422 });
});

test("hides someone else's book", async () => {
  const db = makeDb({ books: { b1: { userId: "other" } }, quizzes: {}, attempts: [] });
  const { createRevisionQuiz } = load(db);
  await assert.rejects(() => createRevisionQuiz("u", { bookId: "b1" }), { status: 404 });
});
