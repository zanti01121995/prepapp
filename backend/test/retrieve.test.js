const { test } = require("node:test");
const assert = require("node:assert");
const { topK, dot } = require("../src/services/retrieve.service");

test("dot of identical unit vectors is 1, of perpendicular ones is 0", () => {
  assert.strictEqual(dot([1, 0], [1, 0]), 1);
  assert.strictEqual(dot([1, 0], [0, 1]), 0);
});

test("topK returns the most similar chunks first", () => {
  const chunks = [
    { text: "stocks", embedding: [0, 1] },
    { text: "plants", embedding: [1, 0] },
    { text: "mixed", embedding: [0.6, 0.8] },
  ];
  const out = topK([1, 0], chunks, 2);
  assert.deepStrictEqual(out.map((c) => c.text), ["plants", "mixed"]);
});

test("topK never returns more than k", () => {
  const chunks = Array.from({ length: 10 }, (_, i) => ({ text: String(i), embedding: [1, 0] }));
  assert.strictEqual(topK([1, 0], chunks, 3).length, 3);
});