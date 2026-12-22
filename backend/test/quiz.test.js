const { test } = require("node:test");
const assert = require("node:assert");
const { parseQuiz } = require("../src/services/quiz.schema");
const { buildQuizMessages } = require("../src/services/quiz.prompt");

const good = {
  type: "mcq",
  question: "Where does photosynthesis happen?",
  options: ["Chloroplast", "Nucleus", "Ribosome", "Vacuole"],
  correctIndex: 0,
  explanation: "The text says it happens in chloroplasts.",
  page: 2,
};
const range = { minPage: 1, maxPage: 5 };

test("keeps a valid question", () => {
  const out = parseQuiz(JSON.stringify({ questions: [good] }), range);
  assert.strictEqual(out.questions.length, 1);
  assert.strictEqual(out.dropped, 0);
});

test("accepts JSON wrapped in a code fence", () => {
  const text = "```json\n" + JSON.stringify({ questions: [good] }) + "\n```";
  assert.strictEqual(parseQuiz(text, range).questions.length, 1);
});

test("drops a question whose correctIndex is out of range", () => {
  const bad = { ...good, correctIndex: 9 };
  const out = parseQuiz(JSON.stringify({ questions: [good, bad] }), range);
  assert.strictEqual(out.questions.length, 1);
  assert.strictEqual(out.dropped, 1);
});

test("drops a question citing a page we did not send", () => {
  const bad = { ...good, page: 99 };
  const out = parseQuiz(JSON.stringify({ questions: [bad] }), range);
  assert.strictEqual(out.questions.length, 0);
  assert.strictEqual(out.dropped, 1);
});

test("throws when the model returns text that is not JSON", () => {
  assert.throws(() => parseQuiz("Sorry, I cannot do that", range));
});

test("prompt contains the page markers and the count", () => {
  const msgs = buildQuizMessages({
    pages: [{ page: 3, text: "Cells make energy." }],
    count: 4,
    difficulty: "easy",
  });
  assert.match(msgs[1].content, /\[Page 3\]/);
  assert.match(msgs[1].content, /Write 4 easy questions/);
});