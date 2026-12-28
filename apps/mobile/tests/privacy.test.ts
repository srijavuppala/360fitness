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

test("audit actions: every known action, unknown ones and odd input read sensibly", () => {
  assert.equal(readableAction("account created"), "Account created");
  assert.equal(readableAction("sign-in"), "Signed in");
  assert.equal(readableAction("PUT /me/health"), "Health answers saved");
  assert.equal(readableAction("GET /me/health"), "Health answers opened");
  assert.equal(readableAction("PUT /goals"), "Goals changed");
  assert.equal(readableAction("GET /summary"), "Daily summary opened");
  assert.equal(readableAction("POST /workout-logs"), "Workouts changed");
  assert.equal(readableAction("DELETE /something/else"), "Your record changed");
  assert.equal(readableAction(""), "Your record changed");
  assert.equal(readableAction("signed out (expired)"), "Signed out");
});

test("download file name: always the day, whatever the time", () => {
  assert.equal(
    fileNameFor(new Date("2026-01-02T00:00:00Z")),
    "360fitness-my-data-2026-01-02.json",
  );
  assert.equal(
    fileNameFor(new Date("2026-12-31T23:59:59Z")),
    "360fitness-my-data-2026-12-31.json",
  );
});

test("demo download holds the person's own data only, and nothing from others", async () => {
  const a = await demoApi.auth.register({
    name: "A",
    email: "a-priv@example.com",
    password: "made-up-pass",
  });
  setDemoToken(a.token);
  await demoApi.meals.add({
    date: "2026-12-08",
    mealType: "lunch",
    name: "Alpha lunch",
    kcal: 400,
    proteinG: 10,
    carbsG: 50,
    fatG: 10,
  });
  const b = await demoApi.auth.register({
    name: "B",
    email: "b-priv@example.com",
    password: "made-up-pass",
  });
  setDemoToken(b.token);
  const data = await demoApi.account.exportData();
  assert.equal((data.account as { email: string }).email, "b-priv@example.com");
  assert.deepEqual(data.meals, []);
  assert.doesNotMatch(JSON.stringify(data), /Alpha lunch|a-priv@example.com/);
});

test("demo: removing health answers clears them, and a second removal is harmless", async () => {
  const u = await demoApi.auth.register({
    name: "C",
    email: "c-priv@example.com",
    password: "made-up-pass",
  });
  setDemoToken(u.token);
  await demoApi.health.save({
    conditions: ["Diabetes (Type 1 / Type 2)"],
    conditionOther: null,
  });
  assert.ok(await demoApi.health.get());
  await demoApi.health.remove();
  assert.equal(await demoApi.health.get(), null);
  await demoApi.health.remove();
  assert.equal(await demoApi.health.get(), null);
});

test("demo: health answers that are mixed or unknown are refused", async () => {
  const u = await demoApi.auth.register({
    name: "D",
    email: "d-priv@example.com",
    password: "made-up-pass",
  });
  setDemoToken(u.token);
  await assert.rejects(
    demoApi.health.save({ conditions: [], conditionOther: null }),
  );
  await assert.rejects(
    demoApi.health.save({
      conditions: ["None of the above", "Diabetes (Type 1 / Type 2)"],
      conditionOther: null,
    }),
  );
  await assert.rejects(
    demoApi.health.save({
      conditions: ["Made up illness"] as never,
      conditionOther: null,
    }),
  );
});
