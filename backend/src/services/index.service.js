const { FieldValue } = require("firebase-admin/firestore");
const { initFirebase } = require("../config/firebase");
const { chunkPages } = require("./chunk.service");
const { embedTexts } = require("./embed.service");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// Turns a book into searchable chunks: split, embed, store.
async function indexBook(uid, bookId) {
  const { db } = initFirebase();
  const bookRef = db.collection("books").doc(bookId);
  const bookSnap = await bookRef.get();
  if (!bookSnap.exists || bookSnap.data().userId !== uid) {
    throw httpError(404, "Book not found");
  }

  const pageSnap = await bookRef.collection("pages").orderBy("page").get();
  const pages = pageSnap.docs.map((d) => d.data());
  const chunks = chunkPages(pages);
  if (chunks.length === 0) throw httpError(422, "This book has no text to index");

  console.log(`Indexing ${bookId}: ${chunks.length} chunks`);
  const vectors = await embedTexts(
    chunks.map((c) => c.text),
    (done, total) => console.log(`  embedded ${done}/${total}`)
  );

  // Remove chunks from an earlier run, then store the new ones.
  const chunksRef = bookRef.collection("chunks");
  const old = await chunksRef.get();
  for (let i = 0; i < old.docs.length; i += 400) {
    const batch = db.batch();
    old.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  // Small batches: each chunk carries 768 numbers. FieldValue.vector() stores them as a
  // Firestore "vector" field, which is not put in the normal indexes (an array of 768
  // numbers would create large, useless index entries).
  for (let i = 0; i < chunks.length; i += 50) {
    const batch = db.batch();
    chunks.slice(i, i + 50).forEach((c, j) => {
      batch.set(chunksRef.doc(String(c.index)), {
        ...c,
        embedding: FieldValue.vector(vectors[i + j]),
      });
    });
    await batch.commit();
  }

  await bookRef.set(
    { indexStatus: "indexed", chunkCount: chunks.length, indexedAt: new Date().toISOString() },
    { merge: true }
  );
  return { chunkCount: chunks.length };
}

module.exports = { indexBook };
