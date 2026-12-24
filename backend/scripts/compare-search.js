// Run the same question through our search and LangChain's. Scores should match.
// Usage: node scripts/compare-search.js <uid> <bookId> "your question"
require("dotenv").config();
const { searchBook } = require("../src/services/retrieve.service");
const { searchBookLC } = require("../src/services/lc.retrieve.service");

async function main() {
  const [uid, bookId, query] = process.argv.slice(2);
  if (!uid || !bookId || !query) throw new Error('Usage: node scripts/compare-search.js <uid> <bookId> "question"');
  const mine = await searchBook(uid, bookId, query, 3);
  const lc = await searchBookLC(uid, bookId, query, 3);
  console.log("mine     :", mine.map((r) => `${r.pageStart}-${r.pageEnd} @ ${r.score}`).join(" | "));
  console.log("langchain:", lc.map((r) => `${r.pageStart}-${r.pageEnd} @ ${r.score}`).join(" | "));
}
main().catch((e) => console.error("Failed:", e.message));