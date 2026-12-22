const { initFirebase } = require("../config/firebase");

// Creates users/{uid} on first sign-in and returns the profile.
async function getOrCreateUser({ uid, email, name }) {
  const db = initFirebase().db;
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();
  if (snap.exists) return { id: uid, ...snap.data() };

  const profile = {
    name: name || "",
    email: email || "",
    plan: "free",
    createdAt: new Date().toISOString(),
  };
  await ref.set(profile);
  return { id: uid, ...profile };
}

module.exports = { getOrCreateUser };
