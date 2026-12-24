// Revision quiz: re-ask the questions this student got wrong and has not fixed yet.
// No AI call is needed, because the questions are already saved. It is instant and free.
const { initFirebase } = require("../config/firebase");

const MAX_ATTEMPTS_LOOKED_AT = 15;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// Two questions are "the same" if their text matches, so a re-asked question counts.
const keyOf = (q) => q.question.trim().toLowerCase();

async function createRevisionQuiz(uid, { bookId, count }) {
  if (!bookId) throw httpError(400, "bookId is required");
  const wanted = Number.isInteger(count) && count >= 1 && count <= 15 ? count : 10;
  const { db } = initFirebase();

  const bookSnap = await db.collection("books").doc(bookId).get();
  if (!bookSnap.exists || bookSnap.data().userId !== uid) throw httpError(404, "Book not found");

  // Equality filters only, so no special Firestore index is needed. Newest first.
  const snap = await db
    .collection("attempts")
    .where("userId", "==", uid)
    .where("bookId", "==", bookId)
    .get();
  const attempts = snap.docs
    .map((d) => d.data())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_ATTEMPTS_LOOKED_AT);

  // Walk from newest to oldest. The FIRST time we see a question decides it:
  // wrong -> needs revision, correct -> already fixed (so skip it in older attempts).
  const seen = new Set();
  const toRevise = [];
  const quizCache = new Map();
  for (const attempt of attempts) {
    if (!quizCache.has(attempt.quizId)) {
      const quizSnap = await db.collection("quizzes").doc(attempt.quizId).get();
      quizCache.set(attempt.quizId, quizSnap.exists ? quizSnap.data() : null);
    }
    const quiz = quizCache.get(attempt.quizId);
    if (!quiz) continue;
    quiz.questions.forEach((q, i) => {
      const key = keyOf(q);
      if (seen.has(key)) return;
      seen.add(key);
      if (attempt.answers[i] !== q.correctIndex) toRevise.push(q);
    });
  }

  if (toRevise.length === 0) {
    throw httpError(422, "No mistakes to revise yet. Take a quiz first, or you have fixed them all!");
  }

  const questions = toRevise.slice(0, wanted);
  const pages = questions.map((q) => q.page);
  const quizRef = db.collection("quizzes").doc();
  const quiz = {
    userId: uid,
    bookId,
    kind: "revision",
    fromPage: Math.min(...pages),
    toPage: Math.max(...pages),
    difficulty: "mixed",
    questions,
    remaining: toRevise.length - questions.length,
    createdAt: new Date().toISOString(),
  };
  await quizRef.set(quiz);
  return { id: quizRef.id, ...quiz };
}

module.exports = { createRevisionQuiz };
