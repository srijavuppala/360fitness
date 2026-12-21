import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { createApp } from "../../src/app.ts";
import { openDb } from "../../src/db.ts";
import { decodeCursor, encodeCursor, toPage } from "../../src/pagination.ts";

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

async function signUp(email: string) {
  const res = await call("POST", "/auth/register", {
    body: { email, password: "correct horse", name: "Pat" },
  });
  assert.equal(res.status, 201);
  return res.body.token as string;
}

/** Follows nextCursor until the end, returning every page's items. */
async function allPages(path: string, token: string) {
  const pages: { id: string }[][] = [];
  let cursor: string | null = null;
  do {
    const sep = path.includes("?") ? "&" : "?";
    const url: string = cursor
      ? `${path}${sep}cursor=${encodeURIComponent(cursor)}`
      : path;
    const res = await call("GET", url, { token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    pages.push(res.body.items);
    cursor = res.body.nextCursor;
  } while (cursor && pages.length < 50);
  return pages;
}

const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}`;

describe("cursor helpers", () => {
  it("round-trips a key and refuses one of the wrong shape", () => {
    const c = encodeCursor(["2026-12-01", 3]);
    assert.deepEqual(decodeCursor(c, ["s", "n"]), ["2026-12-01", 3]);
    assert.throws(() => decodeCursor(c, ["s", "s"]));
    assert.throws(() => decodeCursor("not a cursor", ["n"]));
  });

  it("uses the extra row only to say there is more", () => {
    const rows = [1, 2, 3];
    const page = toPage(
      rows,
      2,
      (r) => [r],
      (r) => r * 10,
    );
    assert.deepEqual(page.items, [10, 20]);
    assert.deepEqual(decodeCursor(page.nextCursor as string, ["n"]), [2]);
    assert.equal(
      toPage(
        rows,
        3,
        (r) => [r],
        (r) => r,
      ).nextCursor,
      null,
    );
  });
});

describe("meal history", () => {
  it("pages through every meal, newest day first, with no repeats", async () => {
    const token = await signUp("history@example.com");
    // 45 meals over 15 days; several share the same creation instant.
    for (let d = 1; d <= 15; d++)
      for (const mealType of ["breakfast", "lunch", "dinner"])
        await call("POST", "/meals", {
          token,
          body: { date: day(d), mealType, name: `${mealType} ${d}`, kcal: 300 },
        });

    const pages = await allPages("/meals/history?limit=20", token);
    assert.deepEqual(
      pages.map((p) => p.length),
      [20, 20, 5],
    );
    const items = pages.flat() as unknown as { id: string; date: string }[];
    assert.equal(new Set(items.map((m) => m.id)).size, 45);
    assert.equal(items[0].date, day(15));
    assert.equal(items[44].date, day(1));
    const dates = items.map((m) => m.date);
    assert.deepEqual(dates, [...dates].sort().reverse());
  });

  it("doesn't skip or repeat when a meal is added between pages", async () => {
    const token = await signUp("scroll@example.com");
    for (let d = 1; d <= 6; d++)
      await call("POST", "/meals", {
        token,
        body: {
          date: day(d),
          mealType: "lunch",
          name: `Lunch ${d}`,
          kcal: 400,
        },
      });
    const first = await call("GET", "/meals/history?limit=3", { token });
    // A new meal on a newer day lands before the cursor, so the next page
    // carries on exactly where the first one stopped.
    await call("POST", "/meals", {
      token,
      body: { date: day(20), mealType: "lunch", name: "New", kcal: 400 },
    });
    const second = await call(
      "GET",
      `/meals/history?limit=3&cursor=${encodeURIComponent(first.body.nextCursor)}`,
      { token },
    );
    assert.deepEqual(
      [...first.body.items, ...second.body.items].map(
        (m: { name: string }) => m.name,
      ),
      ["Lunch 6", "Lunch 5", "Lunch 4", "Lunch 3", "Lunch 2", "Lunch 1"],
    );
    assert.equal(second.body.nextCursor, null);
  });

  it("only ever shows the signed-in person's meals", async () => {
    const mine = await signUp("mine@example.com");
    const theirs = await signUp("theirs@example.com");
    await call("POST", "/meals", {
      token: theirs,
      body: { date: day(2), mealType: "snack", name: "Not yours", kcal: 100 },
    });
    const page = await call("GET", "/meals/history", { token: mine });
    assert.deepEqual(page.body, { items: [], nextCursor: null });
  });

  it("refuses a bad cursor or an oversized page", async () => {
    const token = await signUp("strict@example.com");
    assert.equal(
      (await call("GET", "/meals/history?cursor=abc", { token })).status,
      400,
    );
    assert.equal(
      (await call("GET", "/meals/history?limit=500", { token })).status,
      400,
    );
    assert.equal(
      (await call("GET", "/meals/history?limit=0", { token })).status,
      400,
    );
  });
});

describe("workout history and saved workouts", () => {
  it("pages finished sessions and can leave out planned ones", async () => {
    const token = await signUp("sessions@example.com");
    for (let d = 1; d <= 7; d++)
      await call("POST", "/workout-logs", {
        token,
        body: {
          date: day(d),
          title: `Walk ${d}`,
          minutes: 20,
          source: "quick",
          status: d % 2 ? "done" : "planned",
        },
      });
    const done = (
      await allPages("/workout-logs/history?status=done&limit=2", token)
    ).flat() as unknown as {
      title: string;
      status: string;
    }[];
    assert.deepEqual(
      done.map((l) => l.title),
      ["Walk 7", "Walk 5", "Walk 3", "Walk 1"],
    );
    const all = (await allPages("/workout-logs/history?limit=5", token)).flat();
    assert.equal(all.length, 7);
  });

  it("pages saved workouts and opens one by id, only for its owner", async () => {
    const token = await signUp("builder@example.com");
    const other = await signUp("nosy@example.com");
    const ids: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const res = await call("POST", "/workouts", {
        token,
        body: {
          name: `Plan ${i}`,
          goal: "get-stronger",
          place: "home",
          minutes: 20,
          exercises: [{ name: "Squat", sets: 3, reps: 10 }],
        },
      });
      assert.equal(res.status, 201, JSON.stringify(res.body));
      ids.push(res.body.id);
    }
    const pages = await allPages("/workouts?limit=2", token);
    assert.deepEqual(
      pages.map((p) => p.length),
      [2, 2, 1],
    );
    assert.equal(new Set(pages.flat().map((w) => w.id)).size, 5);

    const one = await call("GET", `/workouts/${ids[2]}`, { token });
    assert.equal(one.body.name, "Plan 3");
    assert.equal(
      (await call("GET", `/workouts/${ids[2]}`, { token: other })).status,
      404,
    );
  });

  it("caps a from/to list at 92 days and wants them in order", async () => {
    const token = await signUp("range@example.com");
    const ask = (from: string, to: string) =>
      call("GET", `/workout-logs?from=${from}&to=${to}`, { token });
    assert.equal((await ask("2026-01-01", "2026-04-01")).status, 200);
    assert.equal((await ask("2026-01-01", "2026-04-03")).status, 400);
    assert.equal((await ask("2026-02-10", "2026-02-01")).status, 400);
  });
});

describe("audit trail", () => {
  it("pages the person's own access history, newest first", async () => {
    const token = await signUp("trail-pages@example.com");
    for (let i = 0; i < 7; i++) await call("GET", "/goals", { token });
    const pages = await allPages("/me/audit?limit=3", token);
    const entries = pages.flat() as unknown as { action: string }[];
    assert.ok(pages.length >= 3);
    assert.equal(entries[entries.length - 1].action, "account created");
  });
});
