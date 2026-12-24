const { test } = require("node:test");
const assert = require("node:assert");
const { chunkPages } = require("../src/services/chunk.service");

const sentence = (n) => `This is sentence number ${n} about plants and light. `;
const makePage = (page, from, count) => ({
  page,
  text: Array.from({ length: count }, (_, i) => sentence(from + i)).join(""),
});

test("a short book becomes one chunk", () => {
  const chunks = chunkPages([{ page: 1, text: "Plants make food." }]);
  assert.strictEqual(chunks.length, 1);
  assert.strictEqual(chunks[0].pageStart, 1);
  assert.strictEqual(chunks[0].pageEnd, 1);
});

test("a long book is split and no chunk is longer than the size", () => {
  const pages = [makePage(1, 0, 60), makePage(2, 60, 60), makePage(3, 120, 60)];
  const chunks = chunkPages(pages, { size: 1000, overlap: 150 });
  assert.ok(chunks.length > 3);
  for (const c of chunks) assert.ok(c.text.length <= 1000);
});

test("chunks overlap, so the end of one is repeated at the start of the next", () => {
  const chunks = chunkPages([makePage(1, 0, 120)], { size: 1000, overlap: 200 });
  const tail = chunks[0].text.slice(-60);
  assert.ok(chunks[1].text.includes(tail.trim().split(" ").slice(-4).join(" ")));
});

test("every sentence appears in at least one chunk", () => {
  const pages = [makePage(1, 0, 40), makePage(2, 40, 40)];
  const chunks = chunkPages(pages, { size: 800, overlap: 100 });
  for (let n = 0; n < 80; n++) {
    assert.ok(chunks.some((c) => c.text.includes(`sentence number ${n} `)), `lost sentence ${n}`);
  }
});

test("page numbers follow the text", () => {
  const pages = [makePage(10, 0, 40), makePage(11, 40, 40)];
  const chunks = chunkPages(pages, { size: 800, overlap: 100 });
  assert.strictEqual(chunks[0].pageStart, 10);
  assert.strictEqual(chunks[chunks.length - 1].pageEnd, 11);
  for (const c of chunks) assert.ok(c.pageStart <= c.pageEnd);
});

test("empty pages are skipped", () => {
  const chunks = chunkPages([{ page: 1, text: "" }, { page: 2, text: "Cells make energy." }]);
  assert.strictEqual(chunks.length, 1);
  assert.strictEqual(chunks[0].pageStart, 2);
});