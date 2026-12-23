import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { createApp, weekOf } from "../../src/app.ts";
import { openDb } from "../../src/db.ts";

const db = openDb(":memory:");
const server = createApp(db, { authLimit: 1000 }).listen(0);
let base = "";

before(() => {
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.close();
  db.close();
});

async function call(
  method: string,
  path: string,
  { token, body }: { token?: string; body?: unknown } = {},
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
}

async function signUp(email: string, name = "Test") {
  const res = await call("POST", "/auth/register", {
    body: { email, password: "correct horse", name },
  });
  assert.equal(res.status, 201);
  return res.body.token as string;
}

describe("accounts", () => {
  it("registers, signs in and signs out", async () => {
    const token = await signUp("Sam@Example.com", "Sam");
    const me = await call("GET", "/me", { token });
    assert.equal(me.body.email, "sam@example.com");

    const dup = await call("POST", "/auth/register", {
      body: { email: "sam@example.com", password: "another one", name: "Sam" },
    });
    assert.equal(dup.status, 409);

    const bad = await call("POST", "/auth/login", {
      body: { email: "sam@example.com", password: "wrong pass" },
    });
    assert.equal(bad.status, 401);

    const login = await call("POST", "/auth/login", {
      body: { email: "SAM@example.com", password: "correct horse" },
    });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.name, "Sam");

    assert.equal((await call("POST", "/auth/logout", { token })).status, 204);
    assert.equal((await call("GET", "/me", { token })).status, 401);
    assert.equal(
      (await call("GET", "/me", { token: login.body.token })).status,
      200,
    );
  });

  it("rejects requests without a token and bad input", async () => {
    assert.equal((await call("GET", "/goals")).status, 401);
    const weak = await call("POST", "/auth/register", {
      body: { email: "not-an-email", password: "short", name: "" },
    });
    assert.equal(weak.status, 400);
    assert.ok(weak.body.fields.email);
    assert.ok(weak.body.fields.password);
  });

  it("stores passwords and tokens only as hashes", async () => {
    const token = await signUp("hash@example.com");
    const me = await call("GET", "/me", { token });
    const user = db
      .prepare("SELECT password_hash FROM users WHERE id = ?")
      .get(me.body.id) as { password_hash: string };
    assert.ok(user.password_hash.startsWith("scrypt$"));
    assert.ok(!user.password_hash.includes("correct horse"));
    const tokens = db.prepare("SELECT token_hash FROM auth_tokens").all() as {
      token_hash: string;
    }[];
    assert.ok(tokens.every((t) => t.token_hash !== token));
  });
});

describe("goals, meals and summary", () => {
  it("starts with default goals and saves new ones", async () => {
    const token = await signUp("goals@example.com");
    const goals = await call("GET", "/goals", { token });
    assert.equal(goals.body.kcal, 2000);
    // Never saved: the app uses this to show onboarding first.
    assert.equal(goals.body.updatedAt, null);
    const saved = await call("PUT", "/goals", {
      token,
      body: {
        kcal: 1800,
        proteinG: 120,
        carbsG: 180,
        fatG: 60,
        workoutsPerWeek: 4,
        note: "Set with Dr. Rao",
      },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.workoutsPerWeek, 4);
    assert.equal(saved.body.note, "Set with Dr. Rao");
    assert.equal(saved.body.plan, null);
    // After the first save, onboarding is over.
    assert.ok(saved.body.updatedAt);
  });

  it("a returning person skips onboarding and keeps their goal and health answers", async () => {
    const email = "returning@example.com";
    const first = await signUp(email);
    // New account: onboarding is next.
    assert.equal(
      (await call("GET", "/goals", { token: first })).body.updatedAt,
      null,
    );

    // They finish onboarding: health answers, then the goal.
    const health = await call("PUT", "/me/health", {
      token: first,
      body: { conditions: ["Diabetes (Type 1 / Type 2)"] },
    });
    assert.equal(health.status, 200);
    const saved = await call("PUT", "/goals", {
      token: first,
      body: {
        kcal: 1700,
        proteinG: 90,
        carbsG: 200,
        fatG: 60,
        workoutsPerWeek: 3,
        note: null,
      },
    });
    assert.equal(saved.status, 200);

    // They sign out. The old session no longer works.
    assert.equal(
      (await call("POST", "/auth/logout", { token: first })).status,
      204,
    );
    assert.equal((await call("GET", "/goals", { token: first })).status, 401);

    // They sign in again and everything is still there, so no onboarding.
    const login = await call("POST", "/auth/login", {
      body: { email, password: "correct horse" },
    });
    assert.equal(login.status, 200);
    const token = login.body.token as string;
    const goals = await call("GET", "/goals", { token });
    assert.equal(goals.body.kcal, 1700);
    assert.ok(goals.body.updatedAt);
    const again = await call("GET", "/me/health", { token });
    assert.deepEqual(again.body.conditions, ["Diabetes (Type 1 / Type 2)"]);
  });

  it("keeps the plan behind a worked-out goal and refuses odd plans", async () => {
    const token = await signUp("plan@example.com");
    const plan = {
      direction: "lose",
      sex: "female",
      ageYears: 42,
      heightCm: 163,
      weightKg: 79.4,
      targetWeightKg: 72.6,
      activity: "light",
      pace: 0.25,
      units: "us",
    };
    const body = {
      kcal: 2046,
      proteinG: 92,
      carbsG: 266,
      fatG: 68,
      workoutsPerWeek: 3,
      note: null,
      plan,
    };
    const saved = await call("PUT", "/goals", { token, body });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.plan, plan);
    assert.deepEqual((await call("GET", "/goals", { token })).body.plan, plan);

    for (const bad of [
      { ...plan, pace: 2 },
      { ...plan, ageYears: 15 },
      { ...plan, direction: "bulk" },
      { ...plan, heightCm: 20 },
      { ...plan, extra: "nope" },
    ]) {
      const res = await call("PUT", "/goals", {
        token,
        body: { ...body, plan: bad },
      });
      assert.equal(res.status, 400, JSON.stringify(bad));
    }
    // The bad tries changed nothing.
    assert.deepEqual((await call("GET", "/goals", { token })).body.plan, plan);

    // Switching to a doctor's numbers clears the plan.
    const typed = await call("PUT", "/goals", {
      token,
      body: { ...body, note: "From my doctor", plan: null },
    });
    assert.equal(typed.body.plan, null);
  });

  it("logs meals per day and totals them for Today", async () => {
    const token = await signUp("meals@example.com");
    const date = "2026-12-07";
    const a = await call("POST", "/meals", {
      token,
      body: {
        date,
        mealType: "lunch",
        name: "Dal & rice",
        kcal: 510,
        proteinG: 18,
      },
    });
    assert.equal(a.status, 201);
    await call("POST", "/meals", {
      token,
      body: {
        date,
        mealType: "snack",
        name: "Greek yogurt",
        kcal: 220,
        proteinG: 15.5,
      },
    });
    await call("POST", "/meals", {
      token,
      body: {
        date: "2026-12-08",
        mealType: "breakfast",
        name: "Oats",
        kcal: 300,
      },
    });

    const list = await call("GET", `/meals?date=${date}`, { token });
    assert.deepEqual(
      list.body.map((m: { name: string }) => m.name),
      ["Dal & rice", "Greek yogurt"],
    );

    const edited = await call("PATCH", `/meals/${a.body.id}`, {
      token,
      body: { kcal: 480 },
    });
    assert.equal(edited.body.kcal, 480);
    assert.equal(edited.body.name, "Dal & rice");

    const summary = await call("GET", `/summary?date=${date}`, { token });
    assert.equal(summary.body.eaten.kcal, 700);
    assert.equal(summary.body.eaten.proteinG, 33.5);
    assert.equal(summary.body.mealsCount, 2);
    assert.equal(summary.body.week.from, "2026-12-07");
    assert.equal(summary.body.week.days[1].kcal, 300);

    const recent = await call("GET", "/meals/recent", { token });
    assert.equal(recent.body.length, 3);

    assert.equal(
      (await call("DELETE", `/meals/${a.body.id}`, { token })).status,
      204,
    );
    const after = await call("GET", `/meals?date=${date}`, { token });
    assert.equal(after.body.length, 1);
  });

  it("remembers which common food a meal came from and how many portions", async () => {
    const token = await signUp("foods@example.com");
    const date = "2026-12-09";
    const roti = await call("POST", "/meals", {
      token,
      body: {
        date,
        mealType: "dinner",
        name: "Roti",
        kcal: 240,
        proteinG: 6,
        carbsG: 36,
        fatG: 7.4,
        foodId: "roti",
        servings: 2,
      },
    });
    assert.equal(roti.status, 201);
    assert.equal(roti.body.foodId, "roti");
    assert.equal(roti.body.servings, 2);

    const typed = await call("POST", "/meals", {
      token,
      body: { date, mealType: "snack", name: "Mom's ladoo", kcal: 180 },
    });
    assert.equal(typed.body.foodId, null);
    assert.equal(typed.body.servings, null);

    const half = await call("PATCH", `/meals/${roti.body.id}`, {
      token,
      body: { servings: 1.5, kcal: 180 },
    });
    assert.equal(half.body.servings, 1.5);
    assert.equal(half.body.kcal, 180);
    assert.equal(half.body.foodId, "roti");

    const recent = await call("GET", "/meals/recent", { token });
    const again = recent.body.find((r: { name: string }) => r.name === "Roti");
    assert.equal(again.foodId, "roti");
    assert.equal(again.servings, 1.5);

    const summary = await call("GET", `/summary?date=${date}`, { token });
    assert.equal(summary.body.eaten.kcal, 360);

    const cleared = await call("PATCH", `/meals/${roti.body.id}`, {
      token,
      body: { foodId: null, servings: null, name: "Roti (homemade)" },
    });
    assert.equal(cleared.body.foodId, null);
    assert.equal(cleared.body.servings, null);
    assert.equal(cleared.body.kcal, 180);
  });

  it("rejects odd portions and food ids", async () => {
    const token = await signUp("portions@example.com");
    const base = {
      date: "2026-12-09",
      mealType: "lunch",
      name: "Dal",
      kcal: 220,
    };
    for (const servings of [0, 0.1, 11]) {
      const res = await call("POST", "/meals", {
        token,
        body: { ...base, foodId: "dal", servings },
      });
      assert.equal(res.status, 400, `servings ${servings}`);
      assert.ok(res.body.fields.servings);
    }
    const badId = await call("POST", "/meals", {
      token,
      body: { ...base, foodId: "Dal; DROP TABLE meals" },
    });
    assert.equal(badId.status, 400);
    assert.ok(badId.body.fields.foodId);
  });

  it("rejects bad dates and meal types", async () => {
    const token = await signUp("bad@example.com");
    const res = await call("POST", "/meals", {
      token,
      body: { date: "2026-02-30", mealType: "brunch", name: "x", kcal: 1 },
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.fields.date);
    assert.ok(res.body.fields.mealType);
  });
});

describe("workouts", () => {
  it("saves custom workouts and tracks planned and done sessions", async () => {
    const token = await signUp("train@example.com");
    const created = await call("POST", "/workouts", {
      token,
      body: {
        name: "Lunch break strength",
        goal: "build-muscle",
        place: "home",
        minutes: 25,
        exercises: [
          { name: "Chair squat", muscle: "Legs", sets: 3, reps: 10 },
          { name: "Plank", muscle: "Core", sets: 2, seconds: 30 },
        ],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.exercises.length, 2);
    assert.equal(
      (await call("GET", "/workouts", { token })).body.items.length,
      1,
    );

    const planned = await call("POST", "/workout-logs", {
      token,
      body: {
        date: "2026-12-09",
        title: "Lunch break strength",
        minutes: 25,
        source: "custom",
        refId: created.body.id,
        status: "planned",
      },
    });
    assert.equal(planned.body.doneAt, null);
    const done = await call("PATCH", `/workout-logs/${planned.body.id}`, {
      token,
      body: { status: "done" },
    });
    assert.equal(done.body.status, "done");
    assert.ok(done.body.doneAt);

    await call("POST", "/workout-logs", {
      token,
      body: {
        date: "2026-12-10",
        title: "Walk",
        minutes: 30,
        source: "quick",
        status: "planned",
      },
    });
    const range = await call(
      "GET",
      "/workout-logs?from=2026-12-07&to=2026-12-13",
      { token },
    );
    assert.equal(range.body.length, 2);

    const summary = await call("GET", "/summary?date=2026-12-09", { token });
    assert.equal(summary.body.workoutsDone, 1);
    assert.equal(summary.body.week.workoutsDone, 1);
    assert.equal(summary.body.week.workoutsPlanned, 1);
    assert.equal(summary.body.week.target, 3);
  });
});

describe("health conditions", () => {
  it("saves, reads and removes the person's own answers", async () => {
    const token = await signUp("health@example.com");
    assert.equal((await call("GET", "/me/health", { token })).body, null);

    const first = await call("PUT", "/me/health", {
      token,
      body: { conditions: ["Kidney-related condition"] },
    });
    assert.equal(first.status, 200);
    assert.deepEqual(first.body.conditions, ["Kidney-related condition"]);
    assert.equal(first.body.conditionOther, null);
    assert.ok(first.body.consentGivenAt);

    const second = await call("PUT", "/me/health", {
      token,
      body: {
        conditions: ["Diabetes (Type 1 / Type 2)", "Other health condition"],
        conditionOther: "  Gout  ",
      },
    });
    assert.deepEqual(second.body.conditions, [
      "Diabetes (Type 1 / Type 2)",
      "Other health condition",
    ]);
    assert.equal(second.body.conditionOther, "Gout");
    // Consent is recorded once, on the first save.
    assert.equal(second.body.consentGivenAt, first.body.consentGivenAt);

    const read = await call("GET", "/me/health", { token });
    assert.deepEqual(read.body, second.body);

    // Removing health answers leaves goals alone.
    await call("PUT", "/goals", {
      token,
      body: {
        kcal: 1900,
        proteinG: 90,
        carbsG: 240,
        fatG: 60,
        workoutsPerWeek: 3,
      },
    });
    assert.equal((await call("DELETE", "/me/health", { token })).status, 204);
    assert.equal((await call("GET", "/me/health", { token })).body, null);
    assert.equal((await call("GET", "/goals", { token })).body.kcal, 1900);
  });

  it("refuses mixed or unknown answers without repeating them", async () => {
    const token = await signUp("health-bad@example.com");
    const put = (body: unknown) => call("PUT", "/me/health", { token, body });

    const mixed = await put({
      conditions: ["None of the above", "Kidney-related condition"],
    });
    assert.equal(mixed.status, 400);
    assert.ok(mixed.body.fields.conditions);

    const hidden = await put({
      conditions: ["Prefer not to disclose", "None of the above"],
    });
    assert.equal(hidden.status, 400);

    const strayNote = await put({
      conditions: ["Kidney-related condition"],
      conditionOther: "Gout",
    });
    assert.equal(strayNote.status, 400);
    assert.ok(strayNote.body.fields.conditionOther);

    const longNote = await put({
      conditions: ["Other health condition"],
      conditionOther: "x".repeat(101),
    });
    assert.equal(longNote.status, 400);

    assert.equal((await put({ conditions: [] })).status, 400);
    assert.equal(
      (
        await put({
          conditions: ["Kidney-related condition", "Kidney-related condition"],
        })
      ).status,
      400,
    );
    assert.equal(
      (await put({ conditions: ["None of the above"], extra: 1 })).status,
      400,
    );

    const unknown = await put({ conditions: ["Secret rare syndrome"] });
    assert.equal(unknown.status, 400);
    assert.ok(!JSON.stringify(unknown.body).includes("Secret rare syndrome"));

    assert.equal((await call("GET", "/me/health", { token })).body, null);
    assert.equal(
      (
        await call("PUT", "/me/health", {
          body: { conditions: ["None of the above"] },
        })
      ).status,
      401,
    );
  });

  it("keeps answers private to their owner", async () => {
    const cleo = await signUp("cleo@example.com");
    const dev = await signUp("dev@example.com");
    await call("PUT", "/me/health", {
      token: cleo,
      body: { conditions: ["Heart-related condition"] },
    });
    assert.equal((await call("GET", "/me/health", { token: dev })).body, null);
    await call("DELETE", "/me/health", { token: dev });
    assert.deepEqual(
      (await call("GET", "/me/health", { token: cleo })).body.conditions,
      ["Heart-related condition"],
    );
  });
});

describe("privacy between accounts", () => {
  it("never shows or changes another person's data", async () => {
    const ana = await signUp("ana@example.com", "Ana");
    const ben = await signUp("ben@example.com", "Ben");
    const meal = await call("POST", "/meals", {
      token: ana,
      body: { date: "2026-12-07", mealType: "dinner", name: "Soup", kcal: 350 },
    });
    assert.equal(
      (await call("GET", "/meals?date=2026-12-07", { token: ben })).body.length,
      0,
    );
    assert.equal(
      (
        await call("PATCH", `/meals/${meal.body.id}`, {
          token: ben,
          body: { kcal: 1 },
        })
      ).status,
      404,
    );
    assert.equal(
      (await call("DELETE", `/meals/${meal.body.id}`, { token: ben })).status,
      404,
    );
    assert.equal(
      (await call("GET", "/summary?date=2026-12-07", { token: ben })).body.eaten
        .kcal,
      0,
    );
    assert.equal(
      (await call("GET", "/meals?date=2026-12-07", { token: ana })).body.length,
      1,
    );
  });

  it("deletes an account and all of its data", async () => {
    const token = await signUp("leaving@example.com");
    await call("POST", "/meals", {
      token,
      body: {
        date: "2026-12-07",
        mealType: "dinner",
        name: "Pasta",
        kcal: 600,
      },
    });
    await call("PUT", "/me/health", {
      token,
      body: { conditions: ["Liver-related condition"] },
    });
    const wrong = await call("DELETE", "/me", {
      token,
      body: { password: "nope nope" },
    });
    assert.equal(wrong.status, 403);
    const gone = await call("DELETE", "/me", {
      token,
      body: { password: "correct horse" },
    });
    assert.equal(gone.status, 204);
    assert.equal((await call("GET", "/me", { token })).status, 401);
    const left = db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM meals m JOIN users u ON u.id = m.user_id WHERE u.email = ?) AS n",
      )
      .get("leaving@example.com") as { n: number };
    assert.equal(left.n, 0);
    const orphans = db
      .prepare(
        "SELECT COUNT(*) AS n FROM meals WHERE user_id NOT IN (SELECT id FROM users)",
      )
      .get() as { n: number };
    assert.equal(orphans.n, 0);
    const health = db
      .prepare(
        "SELECT COUNT(*) AS n FROM health_profiles WHERE user_id NOT IN (SELECT id FROM users)",
      )
      .get() as { n: number };
    assert.equal(health.n, 0);
  });
});

describe("weekOf", () => {
  it("returns the Monday-to-Sunday week", () => {
    assert.deepEqual(weekOf("2026-12-07"), {
      from: "2026-12-07",
      to: "2026-12-13",
      days: [
        "2026-12-07",
        "2026-12-08",
        "2026-12-09",
        "2026-12-10",
        "2026-12-11",
        "2026-12-12",
        "2026-12-13",
      ],
    });
    assert.equal(weekOf("2026-12-13").from, "2026-12-07");
    assert.equal(weekOf("2027-01-01").from, "2026-12-28");
  });
});

describe("database upgrades", () => {
  it("adds the food, portion and goal plan columns to older tables", async () => {
    const { mkdtempSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { DatabaseSync } = await import("node:sqlite");
    const dir = mkdtempSync(join(tmpdir(), "fitness360-"));
    const file = join(dir, "old.db");
    try {
      const old = new DatabaseSync(file);
      old.exec(`
        CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
          password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE meals (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          date TEXT NOT NULL, meal_type TEXT NOT NULL, name TEXT NOT NULL, kcal INTEGER NOT NULL,
          protein_g REAL, carbs_g REAL, fat_g REAL, created_at TEXT NOT NULL);
        INSERT INTO users VALUES ('u1', 'old@example.com', 'Old', 'x', '2026-01-01');
        INSERT INTO meals VALUES ('m1', 'u1', '2026-01-01', 'lunch', 'Soup', 200, NULL, NULL, NULL, '2026-01-01');
        CREATE TABLE goals (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          kcal INTEGER NOT NULL, protein_g INTEGER NOT NULL, carbs_g INTEGER NOT NULL,
          fat_g INTEGER NOT NULL, workouts_per_week INTEGER NOT NULL, note TEXT, updated_at TEXT NOT NULL);
        INSERT INTO goals VALUES ('u1', 1800, 90, 200, 60, 3, 'Old note', '2026-01-01');
      `);
      old.close();

      const upgraded = openDb(file);
      const cols = (
        upgraded.prepare("PRAGMA table_info(meals)").all() as { name: string }[]
      ).map((c) => c.name);
      assert.ok(cols.includes("food_id"));
      assert.ok(cols.includes("servings"));
      const kept = upgraded.prepare("SELECT * FROM meals").get() as Record<
        string,
        unknown
      >;
      assert.equal(kept.name, "Soup");
      assert.equal(kept.food_id, null);
      // The app seals the old rows the first time it starts with a key.
      createApp(upgraded, { dataKey: Buffer.alloc(32, 7) });
      const sealed = upgraded.prepare("SELECT name FROM meals").get() as {
        name: string;
      };
      assert.ok(sealed.name.startsWith("enc:v1:"));
      const goalCols = (
        upgraded.prepare("PRAGMA table_info(goals)").all() as { name: string }[]
      ).map((c) => c.name);
      assert.ok(goalCols.includes("plan_json"));
      const oldGoal = upgraded.prepare("SELECT * FROM goals").get() as Record<
        string,
        unknown
      >;
      assert.equal(oldGoal.kcal, 1800);
      assert.equal(oldGoal.plan_json, null);
      upgraded.close();
      // Opening again must not try to add the columns twice.
      openDb(file).close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
