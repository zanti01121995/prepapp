const fs = require("fs");
const path = require("path");
const { initializeApp, cert, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

// firebase-admin v13+ uses the modular API: import each service from its own
// path (firebase-admin/app, /auth, /firestore) instead of admin.auth().
//
// Firebase Admin is optional so the API can start before Firebase is set up.
// Provide credentials with FIREBASE_SERVICE_ACCOUNT_PATH (path to the
// service-account JSON) or GOOGLE_APPLICATION_CREDENTIALS.
let firebase = null;

function loadCredential() {
  const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (saPath) {
    const fullPath = path.resolve(saPath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(
        `Service account key not found at ${fullPath}. ` +
          "Check the file name (Windows may hide a second .json extension)."
      );
    }
    return cert(JSON.parse(fs.readFileSync(fullPath, "utf8")));
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) return applicationDefault();
  return null;
}

// Returns { auth, db } once configured, or null if no credentials are set.
function initFirebase() {
  if (firebase) return firebase;
  const credential = loadCredential();
  if (!credential) return null;

  const app = initializeApp({
    credential,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || undefined,
  });
  firebase = { app, auth: getAuth(app), db: getFirestore(app) };
  return firebase;
}

function isFirebaseConfigured() {
  return Boolean(initFirebase());
}

// For the health check: never throws, explains what is wrong instead.
function firebaseStatus() {
  try {
    return initFirebase() ? "configured" : "not configured";
  } catch (err) {
    return `error: ${err.message}`;
  }
}

module.exports = { initFirebase, isFirebaseConfigured, firebaseStatus };
