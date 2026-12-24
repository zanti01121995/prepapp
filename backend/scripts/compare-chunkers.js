// Compare our hand-written chunker with LangChain's on one real book.
// Usage: node scripts/compare-chunkers.js <bookId>
require("dotenv").config();
const { initFirebase } = require("../src/config/firebase");
const { chunkPages } = require("../src/services/chunk.service");
const { chunkPagesLC } = require("../src/services/lc.chunk.service");

async function main() {
  const bookId = process.argv[2];
  if (!bookId) throw new Error("Usage: node scripts/compare-chunkers.js <bookId>");
  const { db } = initFirebase();
  const snap = await db.collection("books").doc(bookId).collection("pages").orderBy("page").get();
  const pages = snap.docs.map((d) => d.data());

  const mine = chunkPages(pages);
  const lc = await chunkPagesLC(pages);

  for (const [name, list] of [["mine", mine], ["langchain", lc]]) {
    const lens = list.map((c) => c.text.length);
    const avg = Math.round(lens.reduce((a, b) => a + b, 0) / lens.length);
    console.log(`${name}: ${list.length} chunks, avg ${avg} chars, min ${Math.min(...lens)}, max ${Math.max(...lens)}`);
    console.log(`  chunk 3: pages ${list[3].pageStart}-${list[3].pageEnd}, starts: "${list[3].text.slice(0, 60).replace(/\n/g, " ")}"`);
  }
}
main().catch((e) => console.error("Failed:", e.message));