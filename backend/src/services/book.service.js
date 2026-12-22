const fs = require("fs");
const { initFirebase } = require("../config/firebase");
const { extractPages } = require("./pdf.service");
const { recordUpload } = require("./usage.service");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

async function createBook(uid, file) {
  const { db } = initFirebase();

  let pages;
  try {
    pages = await extractPages(file.path);

  } catch {
    fs.unlink(file.path, () => {});
    throw httpError(422, "Could not read this PDF");
  }

  const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);
  if (totalChars === 0) {
    fs.unlink(file.path, () => {});
    throw httpError(422, "No text found. Scanned PDFs are not supported yet.");
  }

  const bookRef = db.collection("books").doc();

  // Save the pages first, so a book that shows up in the library always has its text.
  for (let i = 0; i < pages.length; i += 400) {
    const batch = db.batch();
    for (const p of pages.slice(i, i + 400)) {
      batch.set(bookRef.collection("pages").doc(String(p.page)), p);
    }
    await batch.commit();
  }

  const book = {
    userId: uid,
    title: file.originalname.replace(/\.pdf$/i, ""),
    fileName: file.filename,
    pageCount: pages.length,
    status: "ready",
    uploadedAt: new Date().toISOString(),
  };
  await bookRef.set(book);
  await recordUpload(uid, pages.length);

  return { id: bookRef.id, ...book };
}

async function listBooks(uid) {
  const { db } = initFirebase();
  const snap = await db.collection("books").where("userId", "==", uid).get();
  return snap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

module.exports = { createBook, listBooks };