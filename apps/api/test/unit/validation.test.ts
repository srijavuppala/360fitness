import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as v from "../../src/validation.ts";

const plan = {
  direction: "lose",
  sex: "female",
  ageYears: 30,
  heightCm: 165,
  weightKg: 70,
  targetWeightKg: 64,
  activity: "light",
  pace: 0.5,
  units: "metric",
};

describe("dates", () => {
  it("takes real YYYY-MM-DD days only", () => {
    assert.equal(v.day.safeParse("2026-02-28").success, true);
    assert.equal(v.day.safeParse("2026-02-30").success, false);
    assert.equal(v.day.safeParse("2026-2-3").success, false);
  });

  it("keeps a from/to range in order and under 92 days", () => {
    const ok = v.rangeQuery.safeParse({ from: "2026-12-01", to: "2026-12-21" });
    assert.equal(ok.success, true);
    const backwards = v.rangeQuery.safeParse({
      from: "2026-12-21",
      to: "2026-12-01",
    });
    assert.equal(backwards.success, false);
    const long = v.rangeQuery.safeParse({
      from: "2026-01-01",
      to: "2026-12-01",
    });
    assert.equal(long.success, false);
  });
});

describe("accounts", () => {
  it("lower-cases emails and wants 8-character passwords", () => {
    const ok = v.registerBody.parse({
      email: " Sam@Example.COM ",
      password: "12345678",
      name: "Sam",
    });
    assert.equal(ok.email, "sam@example.com");
    assert.equal(
      v.registerBody.safeParse({
        email: "sam@example.com",
        password: "short",
        name: "Sam",
      }).success,
      false,
    );
  });
});

describe("goals", () => {
  const goal = {
    kcal: 2000,
    proteinG: 90,
    carbsG: 260,
    fatG: 67,
    workoutsPerWeek: 3,
  };

  it("keeps daily calories between 800 and 6,000", () => {
    assert.equal(v.goalsBody.safeParse(goal).success, true);
    assert.equal(v.goalsBody.safeParse({ ...goal, kcal: 799 }).success, false);
    assert.equal(v.goalsBody.safeParse({ ...goal, kcal: 6001 }).success, false);
  });

  it("takes a plan only in the planner's ranges and with no extra fields", () => {
    assert.equal(v.goalsBody.safeParse({ ...goal, plan }).success, true);
    assert.equal(
      v.goalsBody.safeParse({ ...goal, plan: { ...plan, pace: 1 } }).success,
      false,
    );
    assert.equal(
      v.goalsBody.safeParse({ ...goal, plan: { ...plan, bloodType: "O" } })
        .success,
      false,
    );
  });
});

describe("health answers", () => {
  it("allows any mix of conditions, but not with None or Prefer not to say", () => {
    assert.equal(
      v.healthBody.safeParse({
        conditions: ["Diabetes (Type 1 / Type 2)", "Kidney-related condition"],
      }).success,
      true,
    );
    assert.equal(
      v.healthBody.safeParse({
        conditions: ["None of the above", "Kidney-related condition"],
      }).success,
      false,
    );
  });

  it("takes a note only with Other, and never echoes the answers back", () => {
    const res = v.healthBody.safeParse({
      conditions: ["Thyroid-related condition"],
      conditionOther: "secret detail",
    });
    assert.equal(res.success, false);
    assert.ok(!JSON.stringify(res.error).includes("secret detail"));
  });
});

describe("meals and workouts", () => {
  it("checks meal types, calories and portions", () => {
    const meal = {
      date: "2026-12-21",
      mealType: "lunch",
      name: "Rice and dal",
      kcal: 520,
    };
    assert.equal(v.mealBody.safeParse(meal).success, true);
    assert.equal(
      v.mealBody.safeParse({ ...meal, mealType: "brunch" }).success,
      false,
    );
    assert.equal(v.mealBody.safeParse({ ...meal, kcal: -1 }).success, false);
    assert.equal(
      v.mealBody.safeParse({ ...meal, servings: 0.1 }).success,
      false,
    );
    assert.equal(
      v.mealBody.safeParse({ ...meal, foodId: "Rice!" }).success,
      false,
    );
  });

  it("wants at least one exercise in a workout", () => {
    const w = {
      name: "Legs",
      goal: "get-stronger",
      place: "home",
      minutes: 30,
      exercises: [{ name: "Squats", sets: 3, reps: 10 }],
    };
    assert.equal(v.workoutBody.safeParse(w).success, true);
    assert.equal(
      v.workoutBody.safeParse({ ...w, exercises: [] }).success,
      false,
    );
  });
});
