const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/health.routes");
const userRoutes = require("./routes/user.routes");
const bookRoutes = require("./routes/book.routes");
const usageRoutes = require("./routes/usage.routes");
const quizRoutes = require("./routes/quiz.routes");
const attemptRoutes = require("./routes/attempt.routes");
const tutorRoutes = require("./routes/tutor.routes");
const planRoutes = require("./routes/plan.routes");
const paymentRoutes = require("./routes/payment.routes");
const { razorpayWebhook } = require("./controllers/payment.controller");

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  })
);
// The webhook needs the raw text to check Razorpay's signature, so it goes BEFORE express.json().
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), razorpayWebhook);
app.use(express.json());

app.use("/api/health", healthRoutes);
app.use("/api/users", userRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/usage", usageRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/attempts", attemptRoutes);
app.use("/api/tutor", tutorRoutes);
app.use("/api/plan", planRoutes);
app.use("/api/payments", paymentRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ success: false, message: err.expose ? err.message : "Server error" });
});

module.exports = app;
