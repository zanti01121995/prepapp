const OpenAI = require("openai");

function getLlm() {
  if (!process.env.LLM_API_KEY) {
    throw new Error("LLM_API_KEY is missing in backend/.env");
  }
   return new OpenAI({
    apiKey: process.env.LLM_API_KEY,
    baseURL: process.env.LLM_BASE_URL,
    // timeout: 60 * 1000,
    maxRetries: 2,
  });
}

function getModel() {
  return process.env.LLM_MODEL || "gemini-3.8-flash";
}

module.exports = { getLlm, getModel };