import assert from "node:assert/strict";
import { test } from "node:test";
import { localApi, setLocalToken } from "../src/api/demoApi";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

test("demo mode: sign up, log a meal and a workout, see the day's summary", async () => {
  const { token, user } = await localApi.register({
    name: "Alex",
    email: "Alex@Example.com",
    password: "made-up-pass",
  });
  assert.equal(user.email, "alex@example.com");
  setLocalToken(token);

  await localApi.addMeal({
    date: "2026-12-07",
    mealType: "breakfast",
    name: "Oatmeal",
    kcal: 300,
    proteinG: 10,
    carbsG: 50,
    fatG: 5,
  });
  await localApi.addWorkoutLog({
    date: "2026-12-07",
    title: "Brisk walk",
    minutes: 15,
    source: "quick",
    refId: null,
    status: "done",
  });

  const s = await localApi.summary("2026-12-07");
  assert.equal(s.eaten.kcal, 300);
  assert.equal(s.mealsCount, 1);
  assert.equal(s.workoutsDone, 1);
  assert.equal((await localApi.recentFoods())[0].name, "Oatmeal");

  await localApi.logout();
  setLocalToken(null);
  await assert.rejects(
    localApi.login({ email: "alex@example.com", password: "wrong-pass" }),
  );
  const again = await localApi.login({
    email: "alex@example.com",
    password: "made-up-pass",
  });
  setLocalToken(again.token);
  assert.equal((await localApi.meals("2026-12-07")).length, 1);
});

test("demo mode keeps each account's logs apart", async () => {
  const other = await localApi.register({
    name: "Sam",
    email: "sam@example.com",
    password: "another-pass",
  });
  setLocalToken(other.token);
  assert.equal((await localApi.meals("2026-12-07")).length, 0);
  await assert.rejects(
    localApi.register({
      name: "Sam",
      email: "sam@example.com",
      password: "another-pass",
    }),
  );
});

test("demo mode: the sample account opens with a fresh made-up week each time", async () => {
  const first = await localApi.sample();
  assert.equal(first.user.hasPassword, false);
  setLocalToken(first.token);
  const day = (await import("../src/shared/lib/dates")).today();
  const s = await localApi.summary(day);
  assert.equal(s.eaten.kcal, 570);
  // The sample patient has a goal worked out from a plan, not typed numbers.
  assert.equal(s.goals.plan?.direction, "lose");
  const { planTargets } = await import("../src/features/nutrition/logic/targets");
  const t = planTargets(s.goals.plan!);
  assert.equal(t.status, "ok");
  if (t.status === "ok") assert.equal(s.goals.kcal, t.targets.kcal);
  assert.ok(s.week.days.some((d) => d.kcal > 0));
  assert.ok((await localApi.recentFoods()).length >= 4);
  await localApi.logout();
  // Signing out of the sample leaves no made-up data behind.
  setLocalToken(first.token);
  await assert.rejects(async () => localApi.me());

  const second = await localApi.sample();
  assert.notEqual(second.user.id, first.user.id);
  setLocalToken(second.token);
  assert.equal((await localApi.summary(day)).eaten.kcal, 570);
  await assert.rejects(localApi.deleteAccount("wrong"));
  await localApi.deleteAccount("DELETE");
  setLocalToken(null);
});

test("demo mode: a logged meal can be edited, and only by its owner", async () => {
  const a = await localApi.register({
    name: "Rae",
    email: "rae@example.com",
    password: "made-up-pass",
  });
  setLocalToken(a.token);
  assert.equal(a.user.hasPassword, true);
  const meal = await localApi.addMeal({
    date: "2026-12-07",
    mealType: "lunch",
    name: "Soup",
    kcal: 200,
    proteinG: null,
    carbsG: null,
    fatG: null,
  });
  const edited = await localApi.updateMeal(meal.id, {
    name: "Tomato soup",
    kcal: 240,
    mealType: "dinner",
  });
  assert.equal(edited.name, "Tomato soup");
  assert.equal(edited.mealType, "dinner");
  assert.equal((await localApi.summary("2026-12-07")).eaten.kcal, 240);
  await assert.rejects(localApi.updateMeal(meal.id, { name: " " }));

  const b = await localApi.register({
    name: "Kit",
    email: "kit@example.com",
    password: "made-up-pass",
  });
  setLocalToken(b.token);
  await assert.rejects(localApi.updateMeal(meal.id, { kcal: 1 }));
  setLocalToken(null);
});

test("demo mode remembers the common food and portion, like the server", async () => {
  const { token } = await localApi.register({
    name: "Priya",
    email: "priya@example.com",
    password: "made-up-pass",
  });
  setLocalToken(token);
  const roti = await localApi.addMeal({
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

  const half = await localApi.updateMeal(roti.id, { servings: 1.5, kcal: 180 });
  assert.equal(half.servings, 1.5);
  assert.equal(half.foodId, "roti");
  assert.equal((await localApi.summary("2026-12-09")).eaten.kcal, 180);

  const recent = await localApi.recentFoods();
  assert.equal(recent[0].foodId, "roti");
  assert.equal(recent[0].servings, 1.5);

  await assert.rejects(
    async () =>
      localApi.addMeal({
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
    async () => localApi.updateMeal(roti.id, { servings: 11 }),
    /check the highlighted fields/,
  );
  assert.equal((await localApi.meals("2026-12-09"))[0].servings, 1.5);
});

test("demo mode saves a goal plan and refuses odd goals, like the server", async () => {
  const { token } = await localApi.register({
    name: "Goal Tester",
    email: "goal@example.com",
    password: "made-up-pass",
  });
  setLocalToken(token);
  const { planTargets, startingPlan } = await import("../src/features/nutrition/logic/targets");
  const plan = {
    ...startingPlan,
    direction: "lose" as const,
    targetWeightKg: 65,
  };
  const t = planTargets(plan);
  assert.equal(t.status, "ok");
  if (t.status !== "ok") return;
  const saved = await localApi.saveGoals({
    kcal: t.targets.kcal,
    proteinG: t.targets.proteinG,
    carbsG: t.targets.carbsG,
    fatG: t.targets.fatG,
    workoutsPerWeek: 3,
    note: null,
    plan,
  });
  assert.deepEqual(saved.plan, plan);
  assert.deepEqual((await localApi.goals()).plan, plan);

  // Numbers from a doctor: no plan.
  const typed = await localApi.saveGoals({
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
    localApi.saveGoals({ ...typed, kcal: 300 }),
    /check the highlighted/i,
  );
  await assert.rejects(
    localApi.saveGoals({
      ...typed,
      plan: { ...plan, pace: 2 } as unknown as typeof plan,
    }),
    /check the highlighted/i,
  );
  await localApi.deleteAccount("made-up-pass");
});
