const { test } = require("node:test");
const assert = require("node:assert");
const { buildReview, checkAnswers } = require("../src/services/attempt.service");

const quiz = {
  questions: [
    { question: "Q1", options: ["a", "b", "c", "d"], correctIndex: 2, explanation: "e1", page: 4 },
    { question: "Q2", options: ["True", "False"], correctIndex: 0, explanation: "e2", page: 5 },
  ],
};

test("marks correct and wrong answers", () => {
  const review = buildReview(quiz, [2, 1]);
  assert.strictEqual(review[0].correct, true);
  assert.strictEqual(review[1].correct, false);
  assert.strictEqual(review[1].correctIndex, 0);
});

test("a skipped question is wrong, not an error", () => {
  const review = buildReview(quiz, [null, 0]);
  assert.strictEqual(review[0].correct, false);
  assert.strictEqual(review[1].correct, true);
});

test("rejects the wrong number of answers", () => {
  assert.throws(() => checkAnswers([1], quiz));
});

test("rejects an option that does not exist", () => {
  assert.throws(() => checkAnswers([2, 5], quiz));
});

test("accepts null for skipped questions", () => {
  assert.doesNotThrow(() => checkAnswers([null, 1], quiz));
});