require("dotenv").config();
const { ChatOpenAI, OpenAIEmbeddings } = require("@langchain/openai");

const baseURL = process.env.LLM_BASE_URL;
const apiKey = process.env.LLM_API_KEY;

// LangChain wraps the same provider we already use. Same key, same base URL.
const chat = new ChatOpenAI({
  model: process.env.LLM_MODEL || "gemini-3.8-flash",
  apiKey,
  configuration: { baseURL },
  maxRetries: 2,
  timeout: 60000,
});

const embeddings = new OpenAIEmbeddings({
  model: process.env.EMBED_MODEL || "gemini-embedding-001",
  apiKey,
  configuration: { baseURL },
  batchSize: 20,
});

async function main() {
  const answer = await chat.invoke("In one sentence, what is photosynthesis?");
  console.log("Chat answer:", answer.content);
  console.log("Tokens:", answer.usage_metadata);

  const vectors = await embeddings.embedDocuments([
    "Plants make food using sunlight.",
    "The stock market fell on Monday.",
  ]);
  console.log("Embedded", vectors.length, "texts, vector length", vectors[0].length);

  const q = await embeddings.embedQuery("How do plants use light?");
  console.log("Query vector length", q.length);
}

main().catch((err) => console.error("Failed:", err.status, err.message));