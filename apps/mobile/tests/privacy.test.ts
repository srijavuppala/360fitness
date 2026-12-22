import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fileNameFor,
  readableAction,
} from "../src/features/account/logic/privacy";
import { demoApi, setDemoToken } from "../src/api/demoApi";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

test("the download file is named with the day", () => {
  assert.equal(
    fileNameFor(new Date("2026-12-22T10:00:00Z")),
    "360fitness-my-data-2026-12-22.json",
  );
});

test("audit actions become plain lines", () => {
  assert.equal(readableAction("GET /me/export"), "Your data was downloaded");
  assert.equal(readableAction("DELETE /me/health"), "Health answers removed");
  assert.equal(readableAction("signed out (idle)"), "Signed out");
  assert.equal(readableAction("POST /meals"), "Meals changed");
  assert.equal(readableAction("GET /meals/:id"), "Meals opened");
});

test("the demo can download and lists nobody else opening the record", async () => {
  const auth = await demoApi.auth.register({
    email: "privacy@example.com",
    password: "correct horse 9",
    name: "Pat",
  });
  setDemoToken(auth.token);
  const data = await demoApi.account.exportData();
  assert.equal(
    (data.account as { email: string }).email,
    "privacy@example.com",
  );
  assert.ok(Array.isArray(data.meals));
  const page = await demoApi.account.activity();
  assert.deepEqual(page.items, []);
});
