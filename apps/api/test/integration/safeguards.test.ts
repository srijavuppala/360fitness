import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../../src/app.ts";
import { openDb } from "../../src/db.ts";
import { loadDataKey } from "../../src/security/keys.ts";
import { setRole } from "../../src/security/roles.ts";

// A clock the tests can move forward, for auto sign-out and lockout.
let clock = Date.parse("2026-12-07T12:00:00Z");
const tick = (minutes: number) => {
  clock += minutes * 60_000;
};

const key = Buffer.alloc(32, 42);
const db = openDb(":memory:");
const server = createApp(db, {
  authLimit: 1000,
  dataKey: key,
  session: { now: () => clock },
}).listen(0);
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
  {
    token,
    body,
    headers = {},
    to = base,
  }: {
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
    to?: string;
  } = {},
) {
  const res = await fetch(to + path, {
    method,
    headers: {
      ...headers,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    body: text ? JSON.parse(text) : undefined,
  };
}

const PASSWORD = "correct horse";
async function signUp(email: string, name = "Test") {
  const res = await call("POST", "/auth/register", {
    body: { email, password: PASSWORD, name },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { token: res.body.token as string, id: res.body.user.id as string };
}
const signIn = async (email: string, password = PASSWORD) =>
  call("POST", "/auth/login", { body: { email, password } });

/** Every text value stored anywhere in the database, joined. */
const everyStoredText = () =>
  (
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
      name: string;
    }[]
  )
    .flatMap(({ name }) => db.prepare(`SELECT * FROM ${name}`).all())
    .flatMap((row) => Object.values(row as Record<string, unknown>))
    .filter((v) => typeof v === "string")
    .join("\n");

describe("encryption at rest", () => {
  it("keeps names, emails, foods, notes and workouts unreadable in the database", async () => {
    const { token } = await signUp("Priya.Patient@Example.com", "Priya");
    await call("PUT", "/goals", {
      token,
      body: {
        kcal: 1800,
        proteinG: 110,
        carbsG: 190,
        fatG: 60,
        workoutsPerWeek: 4,
        note: "Dr Okafor: less sugar after the A1C result",
        plan: {
          direction: "lose",
          sex: "female",
          ageYears: 41,
          heightCm: 163,
          weightKg: 84,
          targetWeightKg: 74,
          activity: "light",
          pace: 0.5,
          units: "metric",
        },
      },
    });
    await call("POST", "/meals", {
      token,
      body: {
        date: "2026-12-07",
        mealType: "lunch",
        name: "Paneer tikka wrap",
        kcal: 520,
      },
    });
    await call("POST", "/workouts", {
      token,
      body: {
        name: "Knee-friendly circuit",
        goal: "move-unwind",
        place: "home",
        minutes: 20,
        exercises: [{ name: "Wall sit", sets: 3, seconds: 30 }],
      },
    });
    await call("POST", "/workout-logs", {
      token,
      body: {
        date: "2026-12-07",
        title: "Evening physio walk",
        minutes: 25,
        source: "quick",
        status: "done",
      },
    });

    await call("PUT", "/me/health", {
      token,
      body: {
        conditions: ["Kidney-related condition", "Other health condition"],
        conditionOther: "Gout",
      },
    });

    const stored = everyStoredText();
    for (const secret of [
      "Kidney",
      "Gout",
      "priya.patient@example.com",
      "Priya",
      "Okafor",
      "A1C",
      "Paneer",
      "Knee-friendly",
      "Wall sit",
      "physio",
      '"weightKg"',
    ])
      assert.ok(!stored.includes(secret), `${secret} is stored in the clear`);

    // The app still reads it all back.
    const me = await call("GET", "/me", { token });
    assert.equal(me.body.email, "priya.patient@example.com");
    assert.equal(me.body.name, "Priya");
    assert.equal(me.body.role, "patient");
    const goals = await call("GET", "/goals", { token });
    assert.equal(goals.body.note, "Dr Okafor: less sugar after the A1C result");
    assert.equal(goals.body.plan.weightKg, 84);
    const meals = await call("GET", "/meals?date=2026-12-07", { token });
    assert.equal(meals.body[0].name, "Paneer tikka wrap");
    const recent = await call("GET", "/meals/recent", { token });
    assert.equal(recent.body[0].name, "Paneer tikka wrap");
    const workouts = await call("GET", "/workouts", { token });
    assert.equal(workouts.body.items[0].exercises[0].name, "Wall sit");
    const summary = await call("GET", "/summary?date=2026-12-07", { token });
    assert.equal(summary.body.eaten.kcal, 520);
    const health = await call("GET", "/me/health", { token });
    assert.equal(health.body.conditionOther, "Gout");

    // Sign-in still finds the account by email, in any letter case.
    assert.equal((await signIn("PRIYA.patient@example.com")).status, 200);
  });

  it("refuses to start with a different key", () => {
    assert.throws(
      () => createApp(db, { dataKey: Buffer.alloc(32, 1) }),
      /does not match this database/,
    );
  });

  it("creates the data folder for the key on a fresh clone", () => {
    const dir = mkdtempSync(join(tmpdir(), "fitness360-key-"));
    try {
      const file = join(dir, "data", "app.db");
      const made = loadDataKey({ databaseFile: file, production: false });
      assert.equal(made.length, 32);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("makes a private development key, and requires one in production", () => {
    const dir = mkdtempSync(join(tmpdir(), "fitness360-key-"));
    try {
      const file = join(dir, "app.db");
      const first = loadDataKey({ databaseFile: file, production: false });
      assert.equal(first.length, 32);
      assert.equal(statSync(`${file}.key`).mode & 0o777, 0o600);
      assert.deepEqual(
        loadDataKey({ databaseFile: file, production: false }),
        first,
      );
      assert.throws(
        () => loadDataKey({ databaseFile: file, production: true }),
        /required in production/,
      );
      assert.throws(
        () =>
          loadDataKey({
            databaseFile: file,
            production: true,
            envKey: "c2hvcnQ=",
          }),
        /32 random bytes/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("auto sign-out", () => {
  it("signs out after 15 minutes without activity", async () => {
    const { token } = await signUp("idle@example.com");
    tick(14);
    assert.equal((await call("GET", "/me", { token })).status, 200);
    tick(14);
    assert.equal((await call("GET", "/me", { token })).status, 200);
    tick(16);
    const out = await call("GET", "/me", { token });
    assert.equal(out.status, 401);
    assert.equal(out.body.reason, "idle");
    assert.match(out.body.error, /15 minutes without activity/);
    // Ended for good, even if activity resumes.
    assert.equal((await call("GET", "/me", { token })).status, 401);
  });

  it("ends every sign-in after 12 hours, however active", async () => {
    const { token } = await signUp("long@example.com");
    for (let i = 0; i < 71; i++) {
      tick(10);
      assert.equal((await call("GET", "/me", { token })).status, 200);
    }
    tick(10); // 12 hours since signing in.
    assert.equal((await call("GET", "/me", { token })).status, 200);
    tick(10);
    assert.equal((await call("GET", "/me", { token })).status, 401);
  });
});

describe("wrong-password lockout", () => {
  it("locks an account for 15 minutes after 5 wrong passwords", async () => {
    await signUp("lock@example.com");
    for (let i = 0; i < 5; i++)
      assert.equal(
        (await signIn("lock@example.com", "wrong guess")).status,
        401,
      );
    const locked = await signIn("lock@example.com");
    assert.equal(locked.status, 429);
    assert.match(locked.body.error, /locked/);
    tick(16);
    assert.equal((await signIn("lock@example.com")).status, 200);
    // A good sign-in resets the count.
    for (let i = 0; i < 4; i++) await signIn("lock@example.com", "wrong guess");
    assert.equal((await signIn("lock@example.com")).status, 200);
  });
});

describe("roles and care team", () => {
  it("lets a clinician read only patients who shared with them, read-only", async () => {
    const patient = await signUp("pat@example.com", "Pat");
    const other = await signUp("other@example.com", "Olu");
    await signUp("dr.ng@clinic.example", "Dr Ng");
    setRole(db, key, "dr.ng@clinic.example", "clinician");
    const dr = (await signIn("dr.ng@clinic.example")).body;
    assert.equal(dr.user.role, "clinician");

    await call("POST", "/meals", {
      token: patient.token,
      body: { date: "2026-12-07", mealType: "dinner", name: "Dal", kcal: 400 },
    });

    // Patients can't use the clinician routes.
    assert.equal(
      (await call("GET", "/patients", { token: patient.token })).status,
      403,
    );
    // No sharing yet: nothing to see.
    const before = await call(
      "GET",
      `/patients/${patient.id}/summary?date=2026-12-07`,
      { token: dr.token },
    );
    assert.equal(before.status, 404);

    // Sharing only works with a clinician account.
    assert.equal(
      (
        await call("POST", "/me/care-team", {
          token: patient.token,
          body: { email: "other@example.com" },
        })
      ).status,
      404,
    );
    const shared = await call("POST", "/me/care-team", {
      token: patient.token,
      body: { email: "DR.NG@clinic.example" },
    });
    assert.equal(shared.status, 201);
    assert.equal(shared.body[0].name, "Dr Ng");

    // Health answers stay with the patient, even after sharing.
    await call("PUT", "/me/health", {
      token: patient.token,
      body: { conditions: ["Kidney-related condition"] },
    });
    assert.equal(
      (await call("GET", `/patients/${patient.id}/health`, { token: dr.token }))
        .status,
      404,
    );

    const list = await call("GET", "/patients", { token: dr.token });
    assert.deepEqual(
      list.body.items.map((p: { name: string }) => p.name),
      ["Pat"],
    );
    const summary = await call(
      "GET",
      `/patients/${patient.id}/summary?date=2026-12-07`,
      { token: dr.token },
    );
    assert.equal(summary.status, 200);
    assert.equal(summary.body.eaten.kcal, 400);
    const meals = await call(
      "GET",
      `/patients/${patient.id}/meals?date=2026-12-07`,
      { token: dr.token },
    );
    assert.equal(meals.body[0].name, "Dal");
    // Someone who didn't share stays hidden.
    assert.equal(
      (
        await call("GET", `/patients/${other.id}/meals?date=2026-12-07`, {
          token: dr.token,
        })
      ).status,
      404,
    );

    // The patient sees who looked.
    const log = await call("GET", "/me/audit", { token: patient.token });
    const read = log.body.items.find(
      (e: { action: string; status: number }) =>
        e.action === "GET /patients/:id/summary" && e.status === 200,
    );
    assert.equal(read.by, "Dr Ng");

    // Stopping sharing takes the access away at once.
    const drId = shared.body[0].id;
    assert.equal(
      (await call("DELETE", `/me/care-team/${drId}`, { token: patient.token }))
        .status,
      204,
    );
    assert.equal(
      (
        await call("GET", `/patients/${patient.id}/summary?date=2026-12-07`, {
          token: dr.token,
        })
      ).status,
      404,
    );
  });

  it("gives admins the audit log without health data, and nobody else", async () => {
    const patient = await signUp("audited@example.com");
    await signUp("admin@clinic.example", "Ada");
    setRole(db, key, "admin@clinic.example", "admin");
    const admin = (await signIn("admin@clinic.example")).body.token as string;
    assert.equal(
      (await call("GET", "/admin/audit", { token: patient.token })).status,
      403,
    );
    const entries = await call("GET", `/admin/audit?userId=${patient.id}`, {
      token: admin,
    });
    assert.equal(entries.status, 200);
    assert.ok(
      entries.body.items.some(
        (e: { action: string }) => e.action === "account created",
      ),
    );
    // An admin can't open anyone's meals.
    assert.equal(
      (
        await call("GET", `/patients/${patient.id}/meals?date=2026-12-07`, {
          token: admin,
        })
      ).status,
      403,
    );
  });
});

describe("audit log", () => {
  it("records reads and changes with ids only, and can't be edited", async () => {
    const { token, id } = await signUp("trail@example.com");
    const meal = await call("POST", "/meals", {
      token,
      body: {
        date: "2026-12-07",
        mealType: "snack",
        name: "Secret cookie",
        kcal: 150,
      },
    });
    await call("DELETE", `/meals/${meal.body.id}`, { token });
    await signIn("trail@example.com", "wrong guess");

    const log = await call("GET", "/me/audit", { token });
    const actions = log.body.items.map((e: { action: string }) => e.action);
    assert.ok(actions.includes("POST /meals"));
    assert.ok(actions.includes("DELETE /meals/:id"));
    assert.ok(actions.includes("sign-in"));
    const deleted = log.body.items.find(
      (e: { action: string }) => e.action === "DELETE /meals/:id",
    );
    assert.equal(deleted.target, meal.body.id);
    const failed = log.body.items.find(
      (e: { action: string; status: number }) =>
        e.action === "sign-in" && e.status === 401,
    );
    assert.equal(failed.by, "not signed in");

    const raw = JSON.stringify(
      db.prepare("SELECT * FROM audit_log WHERE subject_id = ?").all(id),
    );
    assert.ok(!raw.includes("cookie"));
    assert.ok(!raw.includes("trail@example.com"));

    assert.throws(
      () => db.prepare("UPDATE audit_log SET status = 200").run(),
      /append-only/,
    );
    assert.throws(
      () => db.prepare("DELETE FROM audit_log").run(),
      /append-only/,
    );
  });

  it("keeps the record after an account is deleted", async () => {
    const { token, id } = await signUp("gone@example.com");
    await call("DELETE", "/me", { token, body: { password: PASSWORD } });
    const left = db
      .prepare("SELECT action FROM audit_log WHERE subject_id = ?")
      .all(id) as { action: string }[];
    assert.ok(left.some((e) => e.action === "DELETE /me"));
    assert.equal(
      db.prepare("SELECT COUNT(*) AS n FROM users WHERE id = ?").get(id)?.n,
      0,
    );
  });
});

describe("your data", () => {
  it("exports everything about the person as a file", async () => {
    const { token } = await signUp("export@example.com", "Esi");
    await call("POST", "/meals", {
      token,
      body: {
        date: "2026-12-07",
        mealType: "breakfast",
        name: "Oats",
        kcal: 300,
      },
    });
    await call("PUT", "/me/health", {
      token,
      body: { conditions: ["Thyroid-related condition"] },
    });
    const res = await call("GET", "/me/export", { token });
    assert.equal(res.status, 200);
    assert.match(
      res.headers.get("content-disposition") ?? "",
      /attachment; filename="?360fitness-my-data\.json"?/,
    );
    assert.equal(res.body.account.name, "Esi");
    assert.equal(res.body.meals[0].name, "Oats");
    assert.ok(Array.isArray(res.body.careTeam));
    assert.deepEqual(res.body.health.conditions, ["Thyroid-related condition"]);
  });
});

describe("https only", () => {
  it("refuses plain http when asked to, except the health check", async () => {
    const httpsDb = openDb(":memory:");
    const httpsServer = createApp(httpsDb, {
      dataKey: key,
      requireHttps: true,
    }).listen(0);
    const to = `http://127.0.0.1:${(httpsServer.address() as AddressInfo).port}`;
    try {
      assert.equal((await call("GET", "/me", { to })).status, 403);
      assert.equal((await call("GET", "/health", { to })).status, 200);
      // A trusted proxy that ended HTTPS says so in X-Forwarded-Proto.
      const viaProxy = await call("GET", "/me", {
        to,
        headers: { "x-forwarded-proto": "https" },
      });
      assert.equal(viaProxy.status, 401);
    } finally {
      httpsServer.close();
      httpsDb.close();
    }
  });
});
