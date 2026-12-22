const { test } = require("node:test");
const assert = require("node:assert");
const app = require("../src/app");

function withServer(fn) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, async () => {
      try {
        await fn(`http://127.0.0.1:${server.address().port}`);
        resolve();
      } catch (e) {
        reject(e);
      } finally {
        server.close();
      }
    });
  });
}

test("GET /api/health reports the API is running", () =>
  withServer(async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.success, true);
  }));

test("GET /api/users/me without Firebase config returns 503", () =>
  withServer(async (base) => {
    const res = await fetch(`${base}/api/users/me`);
    assert.strictEqual(res.status, 503);
  }));
