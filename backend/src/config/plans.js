// What each plan allows. Change the numbers here and the whole app follows.
// "books" is how many books you can keep; the others reset every calendar month.
const PLANS = {
  free: { label: "Free", priceInr: 0, books: 2, quizzesPerMonth: 5, tutorQuestionsPerMonth: 20 },
  plus: { label: "Plus", priceInr: 99, books: 10, quizzesPerMonth: 60, tutorQuestionsPerMonth: 300 },
  pro: { label: "Pro", priceInr: 199, books: 50, quizzesPerMonth: 300, tutorQuestionsPerMonth: 2000 },
};

// kind -> which limit applies, and what to call it in the message
const LIMITS = {
  books: { key: "books", noun: "books", monthly: false },
  quizzes: { key: "quizzesPerMonth", noun: "quizzes this month", monthly: true },
  tutor: { key: "tutorQuestionsPerMonth", noun: "tutor questions this month", monthly: true },
};

// What a customer can buy. One payment buys a fixed time on a plan (no auto-renewal yet).
// The price is decided HERE on the server, never by the browser.
const PRODUCTS = {
  plus_monthly: { plan: "plus", label: "Plus, 30 days", priceInr: 99, days: 30 },
  pro_monthly: { plan: "pro", label: "Pro, 30 days", priceInr: 199, days: 30 },
  pro_yearly: { plan: "pro", label: "Pro, 1 year", priceInr: 1499, days: 365 },
};

module.exports = { PLANS, LIMITS, PRODUCTS };
