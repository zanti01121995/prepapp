const { FieldValue } = require("firebase-admin/firestore");
const { initFirebase } = require("../config/firebase");

async function recordUpload(uid, pageCount) {
  const { db } = initFirebase();
  await db.collection("usage").doc(uid).set(
    {
      uploads: FieldValue.increment(1),
      pagesProcessed: FieldValue.increment(pageCount),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

async function recordTokens(uid, tokens) {
  const { db } = initFirebase();
  await db
    .collection("usage")
    .doc(uid)
    .set(
      { tokensUsed: FieldValue.increment(tokens), updatedAt: new Date().toISOString() },
      { merge: true }
    );
}

async function getUsage(uid) {
  const { db } = initFirebase();
  const snap = await db.collection("usage").doc(uid).get();
  const data = snap.exists ? snap.data() : {};
  return { uploads: data.uploads || 0, pagesProcessed: data.pagesProcessed || 0 ,    tokensUsed: data.tokensUsed || 0
  };
}

module.exports = { recordUpload, recordTokens, getUsage };