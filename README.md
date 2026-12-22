# PrepApp

AI Learning & Practice Platform: upload a book or PDF, get practice quizzes with explanations and page references, and see your weak topics.

**Stack:** React (Vite) · Node.js + Express · Firebase (Auth, Firestore, Storage) · OpenAI

## Status

- [x] Phase 1: project setup (React + Express + Firebase wiring, health check, login/register, protected dashboard)
- [ ] PDF upload and text extraction
- [ ] AI question generation (MCQ, True/False)
- [ ] Quiz engine, scores and history
- [ ] Weak-topic analysis and usage limits

## Requirements

- Node.js 20.19+ or 22.12+ (`node --version`)
- A Firebase project

## 1. Firebase setup (one time)

1. Go to the [Firebase console](https://console.firebase.google.com/) and create a project.
2. **Build > Authentication > Get started**, enable **Email/Password**.
3. **Build > Firestore Database > Create database** (start in production mode).
4. **Build > Storage > Get started**.
5. **Project settings > Your apps > Web (</>)**, register an app and copy its config.
6. Paste `firestore.rules` and `storage.rules` from this repo into the **Rules** tabs of Firestore and Storage.
7. **Project settings > Service accounts > Generate new private key** and save the file as `backend/serviceAccountKey.json`. Never commit it.

## 2. Backend

```bash
cd backend
cp .env.example .env      # set FIREBASE_STORAGE_BUCKET
npm install
npm run dev               # http://localhost:5000/api/health
npm test
```

## 3. Frontend

```bash
cd frontend
cp .env.example .env      # paste the Firebase web config
npm install
npm run dev               # http://localhost:5173
```

In development Vite forwards `/api` requests to the backend on port 5000.

## Project structure

```text
backend/
  server.js               entry point
  src/app.js              express app, routes, error handling
  src/config/firebase.js  firebase-admin setup
  src/middleware/auth.js  verifies Firebase ID tokens
  src/routes, controllers, services
frontend/
  src/lib/firebase.js     firebase web SDK
  src/lib/api.js          axios client that sends the user's token
  src/context/AuthContext.jsx
  src/pages/              login/register, dashboard
```

The OpenAI API key will live only in `backend/.env`, never in the frontend.
