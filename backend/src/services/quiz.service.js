const { initFirebase } = require("../config/firebase");
const { getLlm, getModel } = require("../config/llm");
const { buildQuizMessages } = require("./quiz.prompt");
const { parseQuiz } = require("./quiz.schema");
const { recordTokens } = require("./usage.service");

const MAX_PAGES = 10;
const MAX_QUESTIONS = 15;
const DIFFICULTIES = ["easy", "medium", "hard"];

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

function checkInput({ bookId, fromPage, toPage, count, difficulty }) {
  if (!bookId) throw httpError(400, "bookId is required");
  if (!Number.isInteger(fromPage) || !Number.isInteger(toPage) || fromPage < 1 || toPage < fromPage) {
    throw httpError(400, "Choose a valid page range");
  }
  if (toPage - fromPage + 1 > MAX_PAGES) {
    throw httpError(400, `Choose at most ${MAX_PAGES} pages at a time`);
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
    throw httpError(400, `Choose 1 to ${MAX_QUESTIONS} questions`);
  }
  if (!DIFFICULTIES.includes(difficulty)) {
    throw httpError(400, "Difficulty must be easy, medium or hard");
  }
}

async function loadPages(db, bookId, fromPage, toPage) {
  const snap = await db
    .collection("books")
    .doc(bookId)
    .collection("pages")
    .where("page", ">=", fromPage)
    .where("page", "<=", toPage)
    .orderBy("page")
    .get();
  return snap.docs.map((d) => d.data());
}

async function askModel(messages) {
  try {
    const res = await getLlm().chat.completions.create({
      model: getModel(),
      messages,
      temperature: 0.4,
      ...(process.env.LLM_REASONING
        ? { reasoning_effort: process.env.LLM_REASONING }   
        : {}),
    });
    return {
      text: res.choices[0].message.content || "",
      tokens: res.usage?.total_tokens || 0,
    };
  } catch (err) {
    if (err.status === 429) {
      throw httpError(429, "The free AI limit was reached. Try again in a minute.");
    }
    console.error("LLM call failed:", err.status, err.message);
    throw httpError(502, "The AI service failed. Try again.");
  }
}

async function generateQuiz(uid, input) {
  checkInput(input);
  const startedAt = Date.now();
  const { bookId, fromPage, toPage, count, difficulty } = input;
  const { db } = initFirebase();

  const bookSnap = await db.collection("books").doc(bookId).get();
  // Same answer for "missing" and "someone else's" book.
  if (!bookSnap.exists || bookSnap.data().userId !== uid) {
    throw httpError(404, "Book not found");
  }

  const pages = await loadPages(db, bookId, fromPage, toPage);
  if (pages.every((p) => p.text.length === 0)) {
    throw httpError(422, "Those pages have no text");
  }

  const messages = buildQuizMessages({ pages, count, difficulty });
  const range = { minPage: fromPage, maxPage: toPage };

  let tokens = 0;
  let result = null;
  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    const answer = await askModel(messages);
    tokens += answer.tokens;
    try {
      const parsed = parseQuiz(answer.text, range);
      if (parsed.questions.length > 0) result = parsed;
    } catch {
      // bad JSON: loop and try once more
    }
  }
  if (!result) throw httpError(502, "The AI returned unusable questions. Try again.");

  const quizRef = db.collection("quizzes").doc();
  const quiz = {
    userId: uid,
    bookId,
    fromPage,
    toPage,
    difficulty,
    questions: result.questions,
    dropped: result.dropped,
    tokens,
    model: getModel(),
    ms: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  };
  await quizRef.set(quiz);
  await recordTokens(uid, tokens);
  return { id: quizRef.id, ...quiz };
}

function toPublicQuiz(quiz) {
  return {
    id: quiz.id,
    bookId: quiz.bookId,
    fromPage: quiz.fromPage,
    toPage: quiz.toPage,
    difficulty: quiz.difficulty,
    createdAt: quiz.createdAt,
    questions: quiz.questions.map((q) => ({
      type: q.type,
      question: q.question,
      options: q.options,
    })),
  };
}

async function getQuiz(uid, quizId) {
  const { db } = initFirebase();
  const snap = await db.collection("quizzes").doc(quizId).get();
  if (!snap.exists || snap.data().userId !== uid) {
    throw httpError(404, "Quiz not found");
  }
  return { id: snap.id, ...snap.data() };
}

module.exports = { generateQuiz, getQuiz, toPublicQuiz };