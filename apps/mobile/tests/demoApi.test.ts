import assert from "node:assert/strict";
import { test } from "node:test";
import { demoApi, setDemoToken, signInToSample } from "../src/api/demoApi";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

test("demo mode: sign up, log a meal and a workout, see the day's summary", async () => {
  const { token, user } = await demoApi.auth.register({
    name: "Alex",
    email: "Alex@Example.com",
    password: "made-up-pass",
  });
  assert.equal(user.email, "alex@example.com");
  setDemoToken(token);

  await demoApi.meals.add({
    date: "2026-12-07",
    mealType: "breakfast",
    name: "Oatmeal",
    kcal: 300,
    proteinG: 10,
    carbsG: 50,
    fatG: 5,
  });
  await demoApi.workoutLogs.add({
    date: "2026-12-07",
    title: "Brisk walk",
    minutes: 15,
    source: "quick",
    refId: null,
    status: "done",
  });

  const s = await demoApi.summary.forDay("2026-12-07");
  assert.equal(s.eaten.kcal, 300);
  assert.equal(s.mealsCount, 1);
  assert.equal(s.workoutsDone, 1);
  assert.equal((await demoApi.meals.recent())[0].name, "Oatmeal");

  await demoApi.auth.logout();
  setDemoToken(null);
  await assert.rejects(
    demoApi.auth.login({ email: "alex@example.com", password: "wrong-pass" }),
  );
  const again = await demoApi.auth.login({
    email: "alex@example.com",
    password: "made-up-pass",
  });
  setDemoToken(again.token);
  assert.equal((await demoApi.meals.onDay("2026-12-07")).length, 1);
});

test("demo mode keeps each account's logs apart", async () => {
  const other = await demoApi.auth.register({
    name: "Sam",
    email: "sam@example.com",
    password: "another-pass",
  });
  setDemoToken(other.token);
  assert.equal((await demoApi.meals.onDay("2026-12-07")).length, 0);
  await assert.rejects(
    demoApi.auth.register({
      name: "Sam",
      email: "sam@example.com",
      password: "another-pass",
    }),
  );
});

test("demo mode: the sample account opens with a fresh made-up week each time", async () => {
  const first = await signInToSample();
  assert.equal(first.user.hasPassword, false);
  setDemoToken(first.token);
  const day = (await import("../src/shared/lib/dates")).today();
  const s = await demoApi.summary.forDay(day);
  assert.equal(s.eaten.kcal, 570);
  // The sample patient has a goal worked out from a plan, not typed numbers.
  assert.equal(s.goals.plan?.direction, "lose");
  const { planTargets } =
    await import("../src/features/nutrition/logic/targets");
  const t = planTargets(s.goals.plan!);
  assert.equal(t.status, "ok");
  if (t.status === "ok") assert.equal(s.goals.kcal, t.targets.kcal);
  assert.ok(s.week.days.some((d) => d.kcal > 0));
  assert.ok((await demoApi.meals.recent()).length >= 4);
  await demoApi.auth.logout();
  // Signing out of the sample leaves no made-up data behind.
  setDemoToken(first.token);
  await assert.rejects(async () => demoApi.account.me());

  const second = await signInToSample();
  assert.notEqual(second.user.id, first.user.id);
  setDemoToken(second.token);
  assert.equal((await demoApi.summary.forDay(day)).eaten.kcal, 570);
  await assert.rejects(demoApi.account.remove("wrong"));
  await demoApi.account.remove("DELETE");
  setDemoToken(null);
});

test("demo mode: a logged meal can be edited, and only by its owner", async () => {
  const a = await demoApi.auth.register({
    name: "Rae",
    email: "rae@example.com",
    password: "made-up-pass",
  });
  setDemoToken(a.token);
  assert.equal(a.user.hasPassword, true);
  const meal = await demoApi.meals.add({
    date: "2026-12-07",
    mealType: "lunch",
    name: "Soup",
    kcal: 200,
    proteinG: null,
    carbsG: null,
    fatG: null,
  });
  const edited = await demoApi.meals.update(meal.id, {
    name: "Tomato soup",
    kcal: 240,
    mealType: "dinner",
  });
  assert.equal(edited.name, "Tomato soup");
  assert.equal(edited.mealType, "dinner");
  assert.equal((await demoApi.summary.forDay("2026-12-07")).eaten.kcal, 240);
  await assert.rejects(demoApi.meals.update(meal.id, { name: " " }));

  const b = await demoApi.auth.register({
    name: "Kit",
    email: "kit@example.com",
    password: "made-up-pass",
  });
  setDemoToken(b.token);
  await assert.rejects(demoApi.meals.update(meal.id, { kcal: 1 }));
  setDemoToken(null);
});

test("demo mode remembers the common food and portion, like the server", async () => {
  const { token } = await demoApi.auth.register({
    name: "Priya",
    email: "priya@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);
  const roti = await demoApi.meals.add({
    date: "2026-12-09",
    mealType: "dinner",
    name: "Roti",
    kcal: 240,
    proteinG: 6,
    carbsG: 36,
    fatG: 7.4,
    foodId: "roti",
    servings: 2,
  });
  assert.equal(roti.foodId, "roti");
  assert.equal(roti.servings, 2);

  const half = await demoApi.meals.update(roti.id, {
    servings: 1.5,
    kcal: 180,
  });
  assert.equal(half.servings, 1.5);
  assert.equal(half.foodId, "roti");
  assert.equal((await demoApi.summary.forDay("2026-12-09")).eaten.kcal, 180);

  const recent = await demoApi.meals.recent();
  assert.equal(recent[0].foodId, "roti");
  assert.equal(recent[0].servings, 1.5);

  await assert.rejects(
    async () =>
      demoApi.meals.add({
        date: "2026-12-09",
        mealType: "lunch",
        name: "Dal",
        kcal: 220,
        proteinG: null,
        carbsG: null,
        fatG: null,
        servings: 0,
      }),
    /check the highlighted fields/,
  );
  await assert.rejects(
    async () => demoApi.meals.update(roti.id, { servings: 11 }),
    /check the highlighted fields/,
  );
  assert.equal((await demoApi.meals.onDay("2026-12-09"))[0].servings, 1.5);
});

test("demo mode saves a goal plan and refuses odd goals, like the server", async () => {
  const { token } = await demoApi.auth.register({
    name: "Goal Tester",
    email: "goal@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);
  const { planTargets, startingPlan } =
    await import("../src/features/nutrition/logic/targets");
  const plan = {
    ...startingPlan,
    direction: "lose" as const,
    targetWeightKg: 65,
  };
  const t = planTargets(plan);
  assert.equal(t.status, "ok");
  if (t.status !== "ok") return;
  const saved = await demoApi.goals.save({
    kcal: t.targets.kcal,
    proteinG: t.targets.proteinG,
    carbsG: t.targets.carbsG,
    fatG: t.targets.fatG,
    workoutsPerWeek: 3,
    note: null,
    plan,
  });
  assert.deepEqual(saved.plan, plan);
  assert.deepEqual((await demoApi.goals.get()).plan, plan);

  // Numbers from a doctor: no plan.
  const typed = await demoApi.goals.save({
    kcal: 1600,
    proteinG: 80,
    carbsG: 180,
    fatG: 55,
    workoutsPerWeek: 2,
    note: "From my doctor",
    plan: null,
  });
  assert.equal(typed.plan, null);

  await assert.rejects(
    demoApi.goals.save({ ...typed, kcal: 300 }),
    /check the highlighted/i,
  );
  await assert.rejects(
    demoApi.goals.save({
      ...typed,
      plan: { ...plan, pace: 2 } as unknown as typeof plan,
    }),
    /check the highlighted/i,
  );
  await demoApi.account.remove("made-up-pass");
});

test("demo mode pages history the same way the server does", async () => {
  const { token } = await demoApi.auth.register({
    name: "Pia",
    email: "pages@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);

  // 25 meals over 5 days, five a day.
  for (let d = 1; d <= 5; d++)
    for (let n = 1; n <= 5; n++)
      await demoApi.meals.add({
        date: `2026-11-0${d}`,
        mealType: "snack",
        name: `Snack ${d}.${n}`,
        kcal: 100,
        proteinG: null,
        carbsG: null,
        fatG: null,
      });

  const first = await demoApi.meals.history({ limit: 10 });
  assert.equal(first.items.length, 10);
  assert.equal(first.items[0].date, "2026-11-05");
  assert.ok(first.nextCursor);

  // A meal logged while scrolling lands above the cursor: no repeats, no gaps.
  await demoApi.meals.add({
    date: "2026-11-30",
    mealType: "snack",
    name: "New",
    kcal: 100,
    proteinG: null,
    carbsG: null,
    fatG: null,
  });
  const second = await demoApi.meals.history({
    limit: 10,
    cursor: first.nextCursor,
  });
  const third = await demoApi.meals.history({
    limit: 10,
    cursor: second.nextCursor,
  });
  const names = [...first.items, ...second.items, ...third.items].map(
    (m) => m.name,
  );
  assert.equal(names.length, 25);
  assert.equal(new Set(names).size, 25);
  assert.equal(third.nextCursor, null);
  assert.ok(!("createdAt" in first.items[0]));

  // Saved workouts: newest first, a page at a time, and one by id.
  const ids: string[] = [];
  for (let i = 1; i <= 3; i++)
    ids.push(
      (
        await demoApi.workouts.save({
          name: `Plan ${i}`,
          goal: "get-stronger",
          place: "home",
          minutes: 20,
          exercises: [{ name: "Squat", sets: 3, reps: 10 }],
        })
      ).id,
    );
  const plans = await demoApi.workouts.list({ limit: 2 });
  assert.equal(plans.items.length, 2);
  const rest = await demoApi.workouts.list({
    limit: 2,
    cursor: plans.nextCursor,
  });
  assert.equal(rest.items.length, 1);
  assert.equal(rest.nextCursor, null);
  assert.equal((await demoApi.workouts.get(ids[1])).name, "Plan 2");
  await assert.rejects(demoApi.workouts.get("nope"), /not found/i);

  // Session history can leave out planned sessions.
  for (const status of ["done", "planned", "done"] as const)
    await demoApi.workoutLogs.add({
      date: "2026-11-10",
      title: `Walk (${status})`,
      minutes: 20,
      source: "quick",
      refId: null,
      status,
    });
  const doneOnly = await demoApi.workoutLogs.history({ status: "done" });
  assert.equal(doneOnly.items.length, 2);
  assert.ok(doneOnly.items.every((l) => l.status === "done"));

  await demoApi.account.remove("made-up-pass");
});

test("demo mode keeps health answers like the server: checked, private and deleted with the account", async () => {
  const { token } = await demoApi.auth.register({
    name: "Hana",
    email: "hana@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);
  assert.equal(await demoApi.health.get(), null);

  const first = await demoApi.health.save({
    conditions: ["Kidney-related condition"],
    conditionOther: null,
  });
  assert.deepEqual(first.conditions, ["Kidney-related condition"]);
  const second = await demoApi.health.save({
    conditions: ["Other health condition"],
    conditionOther: " Gout ",
  });
  assert.equal(second.conditionOther, "Gout");
  assert.equal(second.consentGivenAt, first.consentGivenAt);

  await assert.rejects(
    demoApi.health.save({
      conditions: ["None of the above", "Kidney-related condition"],
      conditionOther: null,
    }),
    (e: { fields?: Record<string, string> }) => Boolean(e.fields?.conditions),
  );
  assert.equal((await demoApi.health.get())?.conditionOther, "Gout");

  // Another account can't see them.
  const other = await demoApi.auth.register({
    name: "Ivo",
    email: "ivo@example.com",
    password: "made-up-pass",
  });
  setDemoToken(other.token);
  assert.equal(await demoApi.health.get(), null);

  setDemoToken(token);
  await demoApi.health.remove();
  assert.equal(await demoApi.health.get(), null);
  await demoApi.health.save({
    conditions: ["Heart-related condition"],
    conditionOther: null,
  });
  await demoApi.account.remove("made-up-pass");
  assert.ok(!(store.get("fitness360.demo.v1") ?? "").includes("Heart-related"));
});

const meal = {
  date: "2026-12-08",
  mealType: "lunch" as const,
  name: "Rice and dal",
  kcal: 450,
  proteinG: 15,
  carbsG: 70,
  fatG: 8,
};

test("meal logging, good and bad cases: add, edit, remove, and refuse nonsense", async () => {
  const { token } = await demoApi.auth.register({
    name: "Mia",
    email: "mia@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);

  // Good: it is added, shows in the day, and can be removed.
  const added = await demoApi.meals.add(meal);
  assert.equal((await demoApi.meals.onDay(meal.date)).length, 1);
  await demoApi.meals.remove(added.id);
  assert.equal((await demoApi.meals.onDay(meal.date)).length, 0);

  // Bad: no name, negative or huge calories, a silly portion, a bad food id.
  await assert.rejects(demoApi.meals.add({ ...meal, name: "  " }));
  await assert.rejects(demoApi.meals.add({ ...meal, kcal: -5 }));
  await assert.rejects(demoApi.meals.add({ ...meal, kcal: 9000 }));
  await assert.rejects(demoApi.meals.add({ ...meal, servings: 50 }));
  await assert.rejects(demoApi.meals.add({ ...meal, foodId: "Bad Id!" }));
  assert.equal((await demoApi.meals.onDay(meal.date)).length, 0);

  // Bad: removing a meal that isn't there.
  await assert.rejects(demoApi.meals.remove("nope"));
});

test("train tab and diary: log, change and remove a workout, and find it by date", async () => {
  const { token } = await demoApi.auth.register({
    name: "Noor",
    email: "noor@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);

  const log = await demoApi.workoutLogs.add({
    date: "2026-12-09",
    title: "Run",
    minutes: 30,
    source: "quick",
    refId: null,
    status: "done",
  });
  assert.equal(
    (await demoApi.workoutLogs.inRange("2026-12-07", "2026-12-13")).length,
    1,
  );
  // Outside the week: not listed.
  assert.equal(
    (await demoApi.workoutLogs.inRange("2026-12-14", "2026-12-20")).length,
    0,
  );
  const changed = await demoApi.workoutLogs.update(log.id, { minutes: 45 });
  assert.equal(changed.minutes, 45);

  // Bad: change or remove one that doesn't exist.
  await assert.rejects(demoApi.workoutLogs.update("nope", { minutes: 5 }));
  await assert.rejects(demoApi.workoutLogs.remove("nope"));

  await demoApi.workoutLogs.remove(log.id);
  assert.equal((await demoApi.workoutLogs.history()).items.length, 0);
});

test("account deletion: a wrong password is refused, the right one deletes everything", async () => {
  const { token } = await demoApi.auth.register({
    name: "Omar",
    email: "omar@example.com",
    password: "made-up-pass",
  });
  setDemoToken(token);
  await demoApi.meals.add(meal);

  // Bad: wrong password. Nothing is deleted.
  await assert.rejects(demoApi.account.remove("wrong-pass"));
  assert.equal((await demoApi.meals.onDay(meal.date)).length, 1);

  // Good: the right password deletes the account.
  await demoApi.account.remove("made-up-pass");
  setDemoToken(null);
  await assert.rejects(
    demoApi.auth.login({ email: "omar@example.com", password: "made-up-pass" }),
  );
});

test("sign in: a wrong password and an unknown email are refused", async () => {
  await demoApi.auth.register({
    name: "Pia",
    email: "pia@example.com",
    password: "made-up-pass",
  });
  await assert.rejects(
    demoApi.auth.login({ email: "pia@example.com", password: "nope-nope" }),
  );
  await assert.rejects(
    demoApi.auth.login({
      email: "nobody@example.com",
      password: "made-up-pass",
    }),
  );
});
