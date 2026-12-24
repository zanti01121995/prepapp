const { test } = require("node:test");
const assert = require("node:assert");
const { buildTopicQuizMessages } = require("../src/services/quiz.prompt");

const passages = [
  { text: "Ind AS applies to listed companies.", pageStart: 26, pageEnd: 28 },
  { text: "ICAI formed a task force.", pageStart: 21, pageEnd: 21 },
];

test("topic prompt names the topic and labels page ranges", () => {
  const msgs = buildTopicQuizMessages({ topic: "who must apply Ind AS", passages, count: 3, difficulty: "easy" });
  assert.match(msgs[1].content, /who must apply Ind AS/);
  assert.match(msgs[1].content, /\[Pages 26-28\]/);
  assert.match(msgs[1].content, /\[Page 21\]/);
  assert.match(msgs[1].content, /Write 3 easy questions/);
});
