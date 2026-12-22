require("dotenv").config();
const { getLlm, getModel } = require("./src/config/llm");

async function main() {
  const llm = getLlm();
  const res = await llm.chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: "You are a friendly study coach." },
      { role: "user", content: "In one sentence, what is photosynthesis?" },
    ],
  });
  console.log("Answer:", res.choices[0].message.content);
  console.log("Tokens used:", res.usage);
}

main().catch((err) => console.error("Failed:", err.status, err.message));