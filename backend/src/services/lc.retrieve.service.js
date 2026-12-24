// The same job as retrieve.service.js, built from LangChain parts.
const { Embeddings } = require("@langchain/core/embeddings");
const { Document } = require("@langchain/core/documents");
const { MemoryVectorStore } = require("@langchain/classic/vectorstores/memory");
const { initFirebase } = require("../config/firebase");
const { embedTexts, embedOne } = require("./embed.service");

// LangChain only needs an object with two methods. We reuse our own embedding code,
// so queries get the same shrink-to-768-and-normalize treatment as the stored chunks.
class OurEmbeddings extends Embeddings {
  constructor() {
    super({});
  }
  async embedDocuments(texts) {
    return embedTexts(texts);
  }
  async embedQuery(text) {
    return embedOne(text);
  }
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// One vector store per book, rebuilt only when the book is re-indexed.
const stores = new Map(); // bookId -> { indexedAt, store }

async function getStore(bookRef, indexedAt) {
  const hit = stores.get(bookRef.id);
  if (hit && hit.indexedAt === indexedAt) return hit.store;

  const snap = await bookRef.collection("chunks").get();
  const vectors = [];
  const docs = [];
  for (const d of snap.docs) {
    const data = d.data();
    vectors.push(Array.isArray(data.embedding) ? data.embedding : data.embedding.toArray());
    docs.push(new Document({ pageContent: data.text, metadata: { pageStart: data.pageStart, pageEnd: data.pageEnd } }));
  }
  const store = new MemoryVectorStore(new OurEmbeddings());
  await store.addVectors(vectors, docs); // vectors already exist, so nothing is embedded here
  stores.set(bookRef.id, { indexedAt, store });
  return store;
}

async function searchBookLC(uid, bookId, query, k = 5) {
  if (typeof query !== "string" || query.trim().length < 3) {
    throw httpError(400, "Type what you are looking for");
  }
  const topN = Math.min(Math.max(Number(k) || 5, 1), 10);

  const { db } = initFirebase();
  const bookRef = db.collection("books").doc(bookId);
  const bookSnap = await bookRef.get();
  if (!bookSnap.exists || bookSnap.data().userId !== uid) throw httpError(404, "Book not found");
  const book = bookSnap.data();
  if (book.indexStatus !== "indexed") throw httpError(409, "Index this book first");

  const store = await getStore(bookRef, book.indexedAt);
  const results = await store.similaritySearchWithScore(query, topN);
  return results.map(([doc, score]) => ({
    text: doc.pageContent,
    pageStart: doc.metadata.pageStart,
    pageEnd: doc.metadata.pageEnd,
    score: Number(score.toFixed(3)),
  }));
}

module.exports = { searchBookLC, OurEmbeddings };