// Make a topic quiz with the LangChain chain and print it. Saves nothing.
// Usage: node scripts/langchain-quiz.js <uid> <bookId> "topic"
require("dotenv").config();
const { searchBookLC } = require("../src/services/lc.retrieve.service");
const { writeQuestionsLC } = require("../src/services/lc.quiz.service");

async function main() {
  const [uid, bookId, topic] = process.argv.slice(2);
  if (!uid || !bookId || !topic) throw new Error('Usage: node scripts/langchain-quiz.js <uid> <bookId> "topic"');
  const found = await searchBookLC(uid, bookId, topic, 5);
  const passages = found.filter((p) => p.score >= 0.6);
  console.log("Passages used:", passages.map((p) => `${p.pageStart}-${p.pageEnd} @ ${p.score}`).join(" | "));
  if (!passages.length) return console.log("Nothing matches that topic.");

  const t0 = Date.now();
  const r = await writeQuestionsLC({ topic, passages, count: 3, difficulty: "easy" });
  console.log(`${r.questions.length} questions, ${r.dropped} dropped, ${r.tokens} tokens, ${Date.now() - t0} ms`);
  console.log(JSON.stringify(r.questions, null, 2));
}
main().catch((e) => console.error("Failed:", e.status, e.message));