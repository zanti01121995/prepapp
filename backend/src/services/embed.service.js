const { getLlm } = require("../config/llm");

const BATCH_SIZE = 20;

function model() {
  return process.env.EMBED_MODEL || "gemini-embedding-001";
}
function dims() {
  return Number(process.env.EMBED_DIMS) || 768;
}

// Keep the first N numbers and rescale so the vector has length 1.
// Smaller vectors = less storage and faster search. With length 1,
// "how similar are two vectors" is just a dot product.
function shrink(vector) {
  const v = vector.slice(0, dims());
  const norm = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0)) || 1;
  return v.map((x) => Number((x / norm).toFixed(6)));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Free tiers have rate limits (429). Wait and try again instead of failing.
async function withRetry(fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err.status !== 429 || attempt >= 4) throw err;
      console.log(`Rate limited, waiting ${15 * attempt}s...`);
      await sleep(15000 * attempt);
    }
  }
}

async function embedBatch(texts) {
  const res = await withRetry(() =>
    getLlm().embeddings.create({ model: model(), input: texts })
  );
  return res.data.map((d) => shrink(d.embedding));
}

// Embeds many texts. Sends them in batches; if the provider refuses a batch (400),
// falls back to one text at a time.
async function embedTexts(texts, onProgress = () => {}) {
  const out = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    try {
      out.push(...(await embedBatch(batch)));
    } catch (err) {
      if (err.status !== 400 || batch.length === 1) throw err;
      for (const text of batch) out.push((await embedBatch([text]))[0]);
    }
    onProgress(out.length, texts.length);
  }
  return out;
}

async function embedOne(text) {
  return (await embedBatch([text]))[0];
}

module.exports = { embedTexts, embedOne, shrink };