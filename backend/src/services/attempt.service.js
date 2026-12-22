const { initFirebase } = require("../config/firebase");
const { getQuiz } = require("./quiz.service");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// answers[i] is the option the user picked for question i, or null if skipped.
function checkAnswers(answers, quiz) {
  if (!Array.isArray(answers) || answers.length !== quiz.questions.length) {
    throw httpError(400, "Send one answer for every question");
  }
  answers.forEach((a, i) => {
    const ok = a === null || (Number.isInteger(a) && a >= 0 && a < quiz.questions[i].options.length);
    if (!ok) throw httpError(400, `Answer ${i + 1} is not a valid option`);
  });
}

// Only now do we reveal the right answers, the explanation and the page.
function buildReview(quiz, answers) {
  return quiz.questions.map((q, i) => ({
    question: q.question,
    options: q.options,
    yourIndex: answers[i],
    correctIndex: q.correctIndex,
    correct: answers[i] === q.correctIndex,
    explanation: q.explanation,
    page: q.page,
  }));
}

async function submitAttempt(uid, quizId, answers) {
  const quiz = await getQuiz(uid, quizId);
  checkAnswers(answers, quiz);

  const review = buildReview(quiz, answers);
  const score = review.filter((r) => r.correct).length;

  const { db } = initFirebase();
  const ref = db.collection("attempts").doc();
  const attempt = {
    userId: uid,
    quizId,
    bookId: quiz.bookId,
    fromPage: quiz.fromPage,
    toPage: quiz.toPage,
    difficulty: quiz.difficulty,
    answers,
    score,
    total: review.length,
    createdAt: new Date().toISOString(),
  };
  await ref.set(attempt);
  return { id: ref.id, score, total: review.length, review };
}

async function getAttemptReview(uid, attemptId) {
  const { db } = initFirebase();
  const snap = await db.collection("attempts").doc(attemptId).get();
  if (!snap.exists || snap.data().userId !== uid) {
    throw httpError(404, "Attempt not found");
  }
  const attempt = snap.data();
  const quiz = await getQuiz(uid, attempt.quizId);
  return {
    id: snap.id,
    score: attempt.score,
    total: attempt.total,
    createdAt: attempt.createdAt,
    review: buildReview(quiz, attempt.answers),
  };
}
async function listAttempts(uid) {
  const { db } = initFirebase();
  const snap = await db.collection("attempts").where("userId", "==", uid).get();
  return snap.docs
    .map((doc) => {
      const a = doc.data();
      return {
        id: doc.id,
        bookId: a.bookId,
        fromPage: a.fromPage,
        toPage: a.toPage,
        difficulty: a.difficulty,
        score: a.score,
        total: a.total,
        createdAt: a.createdAt,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);
}

module.exports = {
  submitAttempt,
  getAttemptReview,
  listAttempts,
  buildReview,
  checkAnswers,
};