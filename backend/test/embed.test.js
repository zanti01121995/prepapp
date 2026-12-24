const { test } = require("node:test");
const assert = require("node:assert");
const { shrink } = require("../src/services/embed.service");

test("shrink keeps the first N numbers", () => {
  process.env.EMBED_DIMS = "4";
  const out = shrink([3, 4, 0, 0, 9, 9, 9]);
  assert.strictEqual(out.length, 4);
});

test("shrink rescales the vector to length 1", () => {
  process.env.EMBED_DIMS = "2";
  const out = shrink([3, 4, 100]);
  const length = Math.sqrt(out[0] ** 2 + out[1] ** 2);
  assert.ok(Math.abs(length - 1) < 1e-5);
  assert.ok(Math.abs(out[0] - 0.6) < 1e-5);
});