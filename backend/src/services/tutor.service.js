// The tutor: answer a question using only passages found in the student's book,
// and say which pages the answer came from. Follow-up questions work too.
const { ChatOpenAI } = require("@langchain/openai");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { searchBookLC } = require("./lc.retrieve.service");
const { recordTokens } = require("./usage.service");

const MIN_SCORE = Number(process.env.RAG_MIN_SCORE) || 0.6;
const MAX_HISTORY = 6; // the last 6 messages (3 exchanges) are plenty

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// Step A: a follow-up like "explain that more simply" can't be searched on its own.
// This chain rewrites it into a full question using the chat so far.
const condensePrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "Rewrite the student's last message as one standalone question that makes sense " +
      "without the chat. Keep the meaning. Reply with the question only.",
  ],
  new MessagesPlaceholder("history"),
  ["human", "{question}"],
]);

// Step B: answer from the passages, with the chat history for tone and context.
const answerPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "You are a patient tutor. Answer the student's question using ONLY the passages given. " +
      "After each fact, cite the page like (p. 27). " +
      "If the passages do not contain the answer, say you could not find it in this book. " +
      "Never use outside knowledge. Keep the answer short and clear. " +
      "If the student asks for it simpler, shorter or with an example, do that: plain words, short sentences, " +
      "and a small example, still only from the passages.",
  ],
  new MessagesPlaceholder("history"),
  ["human", "PASSAGES:\n{passages}\n\nQUESTION: {question}"],
]);

let model = null;
function getModel() {
  if (!model) {
    model = new ChatOpenAI({
      model: process.env.LLM_MODEL,
      apiKey: process.env.LLM_API_KEY,
      configuration: { baseURL: process.env.LLM_BASE_URL },
      temperature: 0.2,
      maxRetries: 2,
      timeout: 60000,
    });
  }
  return model;
}

function label(p) {
  return p.pageStart === p.pageEnd ? `Page ${p.pageStart}` : `Pages ${p.pageStart}-${p.pageEnd}`;
}

// The browser sends the chat so far. Never trust it: check shape and size.
function cleanHistory(history) {
  if (history === undefined) return [];
  if (!Array.isArray(history)) throw httpError(400, "history must be a list");
  return history.slice(-MAX_HISTORY).map((m) => {
    const ok = m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string";
    if (!ok) throw httpError(400, "Each history item needs a role and content");
    const text = m.content.slice(0, 1500);
    return m.role === "user" ? new HumanMessage(text) : new AIMessage(text);
  });
}

async function askTutor(uid, { bookId, question, history }) {
  if (typeof question !== "string" || question.trim().length < 3 || question.length > 500) {
    throw httpError(400, "Ask your question in a sentence (3 to 500 characters)");
  }
  const past = cleanHistory(history);

  let tokens = 0;
  try {
    // Only rewrite when there is a chat to look back at.
    let searchText = question;
    if (past.length > 0) {
      const msg = await condensePrompt.pipe(getModel()).invoke({ history: past, question });
      tokens += msg.usage_metadata?.total_tokens || 0;
      const rewritten = typeof msg.content === "string" ? msg.content.trim() : "";
      if (rewritten.length >= 3) searchText = rewritten.slice(0, 500);
    }

    const found = await searchBookLC(uid, bookId, searchText, 5); // checks ownership + indexing
    const passages = found.filter((p) => p.score >= MIN_SCORE);
    if (passages.length === 0) {
      return { answer: "I could not find that in this book.", sources: [], searchedFor: searchText, tokens };
    }

    const reply = await answerPrompt.pipe(getModel()).invoke({
      history: past,
      question,
      passages: passages.map((p) => `[${label(p)}]\n${p.text}`).join("\n\n"),
    });
    tokens += reply.usage_metadata?.total_tokens || 0;
    await recordTokens(uid, tokens);

    const answer = typeof reply.content === "string" ? reply.content : JSON.stringify(reply.content);
    return {
      answer: answer.trim(),
      sources: passages.map((p) => ({ pageStart: p.pageStart, pageEnd: p.pageEnd, score: p.score })),
      searchedFor: searchText,
      tokens,
    };
  } catch (err) {
    if (err.expose) throw err; // our own 400/404/409 from the search
    if (err.status === 429) throw httpError(429, "The free AI limit was reached. Try again in a minute.");
    console.error("Tutor call failed:", err.status, err.message);
    throw httpError(502, "The AI service failed. Try again.");
  }
}

module.exports = { askTutor };