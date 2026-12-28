import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { API_VERSION } from "../../src/app.ts";
import { startTestServer } from "../support/server.ts";

const { base, call, signUp, stop } = startTestServer();
after(stop);

const workout = {
  name: "Push day",
  goal: "build-muscle",
  place: "gym",
  minutes: 45,
  exercises: [{ name: "Push-ups", sets: 3, reps: 12 }],
};

describe("server basics", () => {
  it("reports health, the database and the version without a sign-in", async () => {
    const res = await call("GET", "/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.status, "healthy");
    assert.equal(res.body.database, "ok");
    assert.equal(res.body.version, API_VERSION);
    assert.ok(!Number.isNaN(Date.parse(res.body.timestamp)));
  });

  it("says what it is at the root", async () => {
    const res = await call("GET", "/");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      name: "360 Fitness API",
      version: API_VERSION,
      health: "/health",
    });
  });

  it("answers unknown routes and unreadable bodies with plain errors", async () => {
    const missing = await call("GET", "/nonexistent");
    assert.equal(missing.status, 404);
    assert.deepEqual(missing.body, { error: "Not found." });

    const token = await signUp("body@example.com");
    const bad = await fetch(base() + "/meals", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: "{not json",
    });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), {
      error: "That request could not be read.",
    });
  });

  it("sends security headers and no framework banner", async () => {
    const res = await call("GET", "/health");
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });
});

describe("saved workouts", () => {
  it("edits and removes a saved workout, only for its owner", async () => {
    const mine = await signUp("lifter@example.com");
    const other = await signUp("other-lifter@example.com");
    const made = await call("POST", "/workouts", {
      token: mine,
      body: workout,
    });
    assert.equal(made.status, 201);
    const id = made.body.id as string;

    const edited = await call("PUT", `/workouts/${id}`, {
      token: mine,
      body: { ...workout, name: "Push day v2", minutes: 50 },
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.name, "Push day v2");
    assert.equal(edited.body.minutes, 50);

    const theirs = await call("PUT", `/workouts/${id}`, {
      token: other,
      body: workout,
    });
    assert.equal(theirs.status, 404);
    assert.equal(
      (await call("DELETE", `/workouts/${id}`, { token: other })).status,
      404,
    );

    assert.equal(
      (await call("DELETE", `/workouts/${id}`, { token: mine })).status,
      204,
    );
    assert.equal(
      (await call("GET", `/workouts/${id}`, { token: mine })).status,
      404,
    );
  });

  it("refuses a workout with no exercises", async () => {
    const token = await signUp("empty-workout@example.com");
    const res = await call("POST", "/workouts", {
      token,
      body: { ...workout, exercises: [] },
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.fields.exercises);
  });
});

describe("workout sessions", () => {
  it("answers 404 for a session that isn't yours or doesn't exist", async () => {
    const mine = await signUp("sessions@example.com");
    const other = await signUp("other-sessions@example.com");
    const log = await call("POST", "/workout-logs", {
      token: mine,
      body: {
        date: "2026-12-21",
        title: "Walk",
        minutes: 30,
        source: "quick",
        status: "planned",
      },
    });
    assert.equal(log.status, 201);
    const id = log.body.id as string;

    assert.equal(
      (
        await call("PATCH", `/workout-logs/${id}`, {
          token: other,
          body: { status: "done" },
        })
      ).status,
      404,
    );
    assert.equal(
      (await call("DELETE", `/workout-logs/${id}`, { token: other })).status,
      404,
    );
    assert.equal(
      (await call("DELETE", "/workout-logs/no-such-id", { token: mine }))
        .status,
      404,
    );
    assert.equal(
      (await call("DELETE", `/workout-logs/${id}`, { token: mine })).status,
      204,
    );
  });
});

describe("profile", () => {
  it("renames the signed-in person", async () => {
    const token = await signUp("rename@example.com", "Old Name");
    const res = await call("PATCH", "/me", {
      token,
      body: { name: "New Name" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.name, "New Name");
    assert.equal((await call("GET", "/me", { token })).body.name, "New Name");
  });
});

describe("health check when the database is gone", () => {
  it("answers 503 so the host restarts the server", async () => {
    const broken = startTestServer();
    broken.db.close();
    try {
      const res = await broken.call("GET", "/health");
      assert.equal(res.status, 503);
      assert.equal(res.body.ok, false);
      assert.equal(res.body.status, "unhealthy");
      assert.equal(res.body.database, "unavailable");
    } finally {
      await broken.stop();
    }
  });
});
