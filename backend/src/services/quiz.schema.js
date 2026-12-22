const { z } = require("zod");

const QuestionSchema = z
  .object({
    type: z.enum(["mcq", "true_false"]),
    question: z.string().min(5),
    options: z.array(z.string().min(1)).min(2).max(4),
    correctIndex: z.number().int().min(0),
    explanation: z.string().min(5),
    page: z.number().int().min(1),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "correctIndex is outside the options",
  })
  .refine((q) => q.type !== "true_false" || q.options.length === 2, {
    message: "true_false needs exactly 2 options",
  });

// One bad question is dropped; the rest of the quiz is kept.
function parseQuiz(text, { minPage, maxPage }) {
  // Models often wrap JSON in a code fence, so remove it.
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  let data;
  try {
    data = JSON.parse(cleaned);
  } catch {
    throw new Error("Model did not return valid JSON");
  }

  const raw = Array.isArray(data) ? data : data.questions;
  if (!Array.isArray(raw)) {
    throw new Error("Model JSON has no questions list");
  }

  const questions = [];
  let dropped = 0;
  for (const item of raw) {
    const result = QuestionSchema.safeParse(item);
    const pageOk =
      result.success && result.data.page >= minPage && result.data.page <= maxPage;
    if (pageOk) questions.push(result.data);
    else dropped += 1;
  }
  return { questions, dropped };
}

module.exports = { QuestionSchema, parseQuiz };