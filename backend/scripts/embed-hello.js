require("dotenv").config();
const { getLlm } = require("../src/config/llm");

const model = process.env.EMBED_MODEL || "gemini-embedding-001";

// An embedding turns text into a list of numbers (a vector).
// Texts with similar meaning get vectors that point the same way.
async function embed(text) {
  const res = await getLlm().embeddings.create({ model, input: text });
  return res.data[0].embedding;
}

// 1 = same direction (same meaning), 0 = unrelated, -1 = opposite.
function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function main() {
  const sentences = [
    "Green leaves turn light into energy",
    "Green leaves turn light into energy",
    "The stock market fell on Monday.",
  ];
  const vectors = [];
  for (const s of sentences) vectors.push(await embed(s));

  console.log("model:", model);
  console.log("vector length:", vectors[0].length);
  console.log("first 3 numbers:", vectors[0].slice(0, 3));
  console.log("sunlight vs chloroplasts:", cosine(vectors[0], vectors[1]).toFixed(3));
  console.log("sunlight vs stock market:", cosine(vectors[0], vectors[2]).toFixed(3));
}

main().catch((err) => console.error("Failed:", err.status, err.message));