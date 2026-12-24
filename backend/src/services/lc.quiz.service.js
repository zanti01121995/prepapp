// The quiz writer, built as a LangChain chain: prompt -> model -> structured output.
const { z } = require("zod");
const { ChatOpenAI } = require("@langchain/openai");
const { ChatPromptTemplate } = require("@langchain/core/prompts");
const { QuestionSchema } = require("./quiz.schema");

// What we ask the model to fill in. Kept loose on purpose: the strict rules
// (QuestionSchema) are applied per question afterwards, so one bad question
// is dropped instead of failing the whole quiz.
const ModelOutput = z.object({
  questions: z.array(
    z.object({
      type: z.enum(["mcq", "true_false"]),
      question: z.string(),
      options: z.array(z.string()),
      correctIndex: z.number(),
      explanation: z.string(),
      page: z.number(),
    })
  ),
});

const prompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "You write exam practice questions from book passages. " +
      "Use ONLY facts stated in the passages. Never use outside knowledge.",
  ],
  [
    "human",
    `Write {count} {difficulty} questions about this topic: "{topic}".

Rules:
- Mix "mcq" (4 options) and "true_false" (options exactly ["True", "False"]).
- "correctIndex" is the 0-based position of the right option.
- "explanation" says why the answer is right, in one or two sentences.
- "page" is ONE page number, inside the page range of the passage where the answer is found.
- Do not ask about page numbers, headings or the book itself.

PASSAGES:
{passages}`,
  ],
]);

let chain = null;
function getChain() {
  if (chain) return chain;
  const model = new ChatOpenAI({
    model: process.env.LLM_MODEL,
    apiKey: process.env.LLM_API_KEY,
    configuration: { baseURL: process.env.LLM_BASE_URL },
    temperature: 0.4,
    maxRetries: 2,
    timeout: 60000,
  });
  // withStructuredOutput makes the model call a "function" whose arguments match the
  // schema, and LangChain hands back a checked object. No JSON text to clean up.
  const structured = model.withStructuredOutput(ModelOutput, {
    name: "write_quiz",
    method: "functionCalling",
    includeRaw: true,
  });
  chain = prompt.pipe(structured); // the "chain": fill the prompt, then call the model
  return chain;
}

function labelPassages(passages) {
  const label = (p) => (p.pageStart === p.pageEnd ? `Page ${p.pageStart}` : `Pages ${p.pageStart}-${p.pageEnd}`);
  return passages.map((p) => `[${label(p)}]\n${p.text}`).join("\n\n");
}

async function writeQuestionsLC({ topic, passages, count, difficulty }) {
  const minPage = Math.min(...passages.map((p) => p.pageStart));
  const maxPage = Math.max(...passages.map((p) => p.pageEnd));

  const out = await getChain().invoke({
    topic,
    count,
    difficulty,
    passages: labelPassages(passages),
  });

  const questions = [];
  let dropped = 0;
  for (const item of out.parsed?.questions || []) {
    const r = QuestionSchema.safeParse(item);
    if (r.success && r.data.page >= minPage && r.data.page <= maxPage) questions.push(r.data);
    else dropped += 1;
  }
  const tokens = out.raw?.usage_metadata?.total_tokens || 0;
  return { questions, dropped, tokens, range: { minPage, maxPage } };
}

module.exports = { writeQuestionsLC };