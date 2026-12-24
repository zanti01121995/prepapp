const { initFirebase } = require("../config/firebase");
const { getLlm, getModel } = require("../config/llm");
const { buildQuizMessages, buildTopicQuizMessages } = require("./quiz.prompt");
const { parseQuiz } = require("./quiz.schema");
const { recordTokens } = require("./usage.service");
const { searchBook } = require("./retrieve.service");
const { searchBookLC } = require("./lc.retrieve.service");
const { writeQuestionsLC } = require("./lc.quiz.service");

const MAX_PAGES = 10; // keeps each call small, cheap and inside free limits
const MAX_QUESTIONS = 15;
const DIFFICULTIES = ["easy", "medium", "hard"];
// Search scores: off-topic text scored about 0.48, a real match about 0.75.
const MIN_SCORE = Number(process.env.RAG_MIN_SCORE) || 0.6;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

function checkCountAndDifficulty({ count, difficulty }) {
  if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
    throw httpError(400, `Choose 1 to ${MAX_QUESTIONS} questions`);
  }
  if (!DIFFICULTIES.includes(difficulty)) {
    throw httpError(400, "Difficulty must be easy, medium or hard");
  }
}

function checkInput(input) {
  const { bookId, fromPage, toPage } = input;
  if (!bookId) throw httpError(400, "bookId is required");
  if (!Number.isInteger(fromPage) || !Number.isInteger(toPage) || fromPage < 1 || toPage < fromPage) {
    throw httpError(400, "Choose a valid page range");
  }
  if (toPage - fromPage + 1 > MAX_PAGES) {
    throw httpError(400, `Choose at most ${MAX_PAGES} pages at a time`);
  }
  checkCountAndDifficulty(input);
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
      // Optional speed knob: "low" makes Gemini think less (see .env).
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

// Sends the messages to the model, checks the answer, and retries once.
async function produceQuestions(messages, range) {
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
  return { result, tokens };
}

async function generateQuiz(uid, input) {
  checkInput(input);
  const startedAt = Date.now();
  const { bookId, fromPage, toPage, count, difficulty } = input;
  const { db } = initFirebase();

  const bookSnap = await db.collection("books").doc(bookId).get();
  // Same answer for "missing" and "someone else's", so ids can't be probed.
  if (!bookSnap.exists || bookSnap.data().userId !== uid) {
    throw httpError(404, "Book not found");
  }

  const pages = await loadPages(db, bookId, fromPage, toPage);
  if (pages.every((p) => p.text.length === 0)) {
    throw httpError(422, "Those pages have no text");
  }

  const messages = buildQuizMessages({ pages, count, difficulty });
  const range = { minPage: fromPage, maxPage: toPage };

  const { result, tokens } = await produceQuestions(messages, range);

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

// What the browser may see before answering: no correct answers, no explanations.
// RAG quiz: find the best passages for a topic anywhere in the book, then write
// questions only from them.
async function generateTopicQuiz(uid, { bookId, topic, count, difficulty }) {
  checkCountAndDifficulty({ count, difficulty });
  if (typeof topic !== "string" || topic.trim().length < 3 || topic.length > 200) {
    throw httpError(400, "Describe the topic in a few words");
  }
  const startedAt = Date.now();

   // USE_LANGCHAIN=1 in .env switches to the LangChain version of search + quiz writing.
  const useLC = process.env.USE_LANGCHAIN === "1";
  const search = useLC ? searchBookLC : searchBook;
  const found = await search(uid, bookId, topic, 5); // also checks ownership and indexing
  const passages = found.filter((p) => p.score >= MIN_SCORE);
  if (passages.length === 0) {
    throw httpError(422, "Nothing in this book matches that topic well enough");
  }

  let range, result, tokens;
  if (useLC) {
    const lc = await writeQuestionsLC({ topic, passages, count, difficulty }).catch((err) => {
      if (err.status === 429) throw httpError(429, "The free AI limit was reached. Try again in a minute.");
      console.error("LangChain call failed:", err.status, err.message);
      throw httpError(502, "The AI service failed. Try again.");
    });
    if (lc.questions.length === 0) throw httpError(502, "The AI returned unusable questions. Try again.");
    range = lc.range;
    result = { questions: lc.questions, dropped: lc.dropped };
    tokens = lc.tokens;
  } else {
    range = {
      minPage: Math.min(...passages.map((p) => p.pageStart)),
      maxPage: Math.max(...passages.map((p) => p.pageEnd)),
    };
    const messages = buildTopicQuizMessages({ topic, passages, count, difficulty });
    ({ result, tokens } = await produceQuestions(messages, range));
  }

  const { db } = initFirebase();
  const quizRef = db.collection("quizzes").doc();
  const quiz = {
    userId: uid,
    bookId,
    topic,
    fromPage: range.minPage,
    toPage: range.maxPage,
    difficulty,
    questions: result.questions,
    dropped: result.dropped,
    sources: passages.map((p) => ({ pageStart: p.pageStart, pageEnd: p.pageEnd, score: p.score })),
    tokens,
    model: getModel(),
    engine: useLC ? "langchain" : "manual",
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

module.exports = { generateQuiz, generateTopicQuiz, getQuiz, toPublicQuiz };
