import assert from "node:assert/strict";
import { test } from "node:test";
import { localApi, setLocalToken } from "../src/lib/localApi";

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
