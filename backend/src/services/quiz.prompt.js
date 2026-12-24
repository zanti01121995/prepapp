// Builds the messages we send to the model. The prompt is the product:
// small changes here change question quality more than any code does.
function buildQuizMessages({ pages, count, difficulty }) {
  const bookText = pages
    .map((p) => `[Page ${p.page}]\n${p.text}`)
    .join("\n\n");

  const system = [
    "You write exam practice questions from a book excerpt.",
    "Use ONLY facts stated in the excerpt. Never use outside knowledge.",
    "Reply with JSON only, no other text.",
  ].join(" ");

  const user = `Write ${count} ${difficulty} questions from the excerpt below.

Rules:
- Mix "mcq" (4 options) and "true_false" (options exactly ["True", "False"]).
- "correctIndex" is the 0-based position of the right option.
- "explanation" says why the answer is right, in one or two sentences.
- "page" is the page number (from the [Page N] markers) where the answer is found.
- Do not ask about page numbers, headings or the book itself.

Return exactly this JSON shape:
{"questions":[{"type":"mcq","question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","page":1}]}

EXCERPT:
${bookText}`;

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

// Same idea, but the excerpts are the passages RAG found for a topic.
function buildTopicQuizMessages({ topic, passages, count, difficulty }) {
  const label = (p) =>
    p.pageStart === p.pageEnd ? `Page ${p.pageStart}` : `Pages ${p.pageStart}-${p.pageEnd}`;
  const bookText = passages.map((p) => `[${label(p)}]\n${p.text}`).join("\n\n");

  const system = [
    "You write exam practice questions from book passages.",
    "Use ONLY facts stated in the passages. Never use outside knowledge.",
    "Reply with JSON only, no other text.",
  ].join(" ");

  const user = `Write ${count} ${difficulty} questions about this topic: "${topic}".
Use the passages below.

Rules:
- Mix "mcq" (4 options) and "true_false" (options exactly ["True", "False"]).
- "correctIndex" is the 0-based position of the right option.
- "explanation" says why the answer is right, in one or two sentences.
- "page" is ONE page number, inside the page range of the passage where the answer is found.
- Do not ask about page numbers, headings or the book itself.

Return exactly this JSON shape:
{"questions":[{"type":"mcq","question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","page":1}]}

PASSAGES:
${bookText}`;

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

module.exports = { buildQuizMessages, buildTopicQuizMessages };
