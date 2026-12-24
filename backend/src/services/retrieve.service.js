const { initFirebase } = require("../config/firebase");
const { embedOne } = require("./embed.service");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// Our vectors have length 1, so "how similar" is just multiply-and-add.
function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

// Score every chunk against the question, return the best k (highest first).
function topK(queryVector, chunks, k) {
  return chunks
    .map((c) => ({ ...c, score: dot(queryVector, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// Reading every chunk from Firestore on each search is slow and costs reads.
// Keep them in memory, and reload only if the book was re-indexed.
const cache = new Map(); // bookId -> { indexedAt, chunks }

async function loadChunks(db, bookRef, indexedAt) {
  const hit = cache.get(bookRef.id);
  if (hit && hit.indexedAt === indexedAt) return hit.chunks;

  const snap = await bookRef.collection("chunks").get();
  const chunks = snap.docs.map((d) => {
    const data = d.data();
    // Firestore returns a vector field as an object; turn it back into plain numbers.
    const embedding = Array.isArray(data.embedding) ? data.embedding : data.embedding.toArray();
    return { ...data, embedding };
  });
  cache.set(bookRef.id, { indexedAt, chunks });
  return chunks;
}

async function searchBook(uid, bookId, query, k = 5) {
  if (typeof query !== "string" || query.trim().length < 3) {
    throw httpError(400, "Type what you are looking for");
  }
  const topN = Math.min(Math.max(Number(k) || 5, 1), 10);

  const { db } = initFirebase();
  const bookRef = db.collection("books").doc(bookId);
  const bookSnap = await bookRef.get();
  if (!bookSnap.exists || bookSnap.data().userId !== uid) {
    throw httpError(404, "Book not found");
  }
  const book = bookSnap.data();
  if (book.indexStatus !== "indexed") {
    throw httpError(409, "Index this book first");
  }

  const chunks = await loadChunks(db, bookRef, book.indexedAt);
  const queryVector = await embedOne(query);
  return topK(queryVector, chunks, topN).map((c) => ({
    text: c.text,
    pageStart: c.pageStart,
    pageEnd: c.pageEnd,
    score: Number(c.score.toFixed(3)),
  }));
}

module.exports = { searchBook, topK, dot };