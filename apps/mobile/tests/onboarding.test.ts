import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPlan,
  directionFor,
  directionOf,
  emptyForm,
  justOnboarded,
  markOnboarded,
  needsOnboarding,
  parseNumber,
  stepErrors,
  switchUnits,
  type OnboardingForm,
} from "../src/features/onboarding/logic/onboarding";
import { demoApi, setDemoToken } from "../src/api/demoApi";
import { healthGoal } from "../src/features/health/logic/healthGoal";
import { planTargets } from "../src/features/nutrition/logic/targets";

// The demo keeps its data in browser storage; tests use a plain map instead.
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

/** Metric answers that match the guide's first test case (C01). */
const metric: OnboardingForm = {
  ...emptyForm("metric"),
  sex: "female",
  age: "30",
  heightCm: "155",
  weight: "50",
  target: "50",
  activity: "sitting",
};

test("parseNumber reads typed numbers and refuses the rest", () => {
  assert.equal(parseNumber("70"), 70);
  assert.equal(parseNumber(" 70.5 "), 70.5);
  assert.equal(parseNumber("70,5"), 70.5);
  for (const bad of ["", "abc", "-5", "1e3", "70 kg", "1234", "7.123"])
    assert.equal(parseNumber(bad), null, bad);
});

test("about you: sex is required and the age must be a whole adult age", () => {
  const ok = stepErrors("about", { ...metric });
  assert.deepEqual(ok, {});
  assert.ok(stepErrors("about", { ...metric, sex: null }).sex);
  assert.match(
    stepErrors("about", { ...metric, age: "18" }).age,
    /19 and over/,
  );
  assert.match(
    stepErrors("about", { ...metric, age: "30.5" }).age,
    /whole years/,
  );
  assert.ok(stepErrors("about", { ...metric, age: "" }).age);
  assert.ok(stepErrors("about", { ...metric, age: "130" }).age);
});

test("your body: height and both weights must be sensible", () => {
  assert.deepEqual(stepErrors("body", metric), {});
  assert.ok(stepErrors("body", { ...metric, heightCm: "" }).height);
  assert.ok(stepErrors("body", { ...metric, heightCm: "90" }).height);
  assert.ok(stepErrors("body", { ...metric, weight: "20" }).weight);
  assert.ok(stepErrors("body", { ...metric, target: "" }).target);
  const us = { ...emptyForm("us"), heightFt: "5", heightIn: "6" };
  assert.deepEqual(
    stepErrors("body", { ...us, weight: "155", target: "145" }),
    {},
  );
  assert.ok(
    stepErrors("body", { ...us, heightIn: "12", weight: "155", target: "145" })
      .height,
  );
  assert.ok(
    stepErrors("body", { ...us, heightFt: "", weight: "155", target: "145" })
      .height,
  );
});

test("activity must be picked", () => {
  assert.ok(stepErrors("activity", { ...metric, activity: null }).activity);
  assert.deepEqual(stepErrors("activity", metric), {});
});

test("the direction comes from the two weights, with a half-kilo tolerance", () => {
  assert.equal(directionFor(70, 65), "lose");
  assert.equal(directionFor(70, 75), "gain");
  assert.equal(directionFor(70, 70.4), "maintain");
  assert.equal(directionFor(70, 69.5), "maintain");
  assert.equal(directionOf({ ...metric, weight: "70", target: "65" }), "lose");
  assert.equal(directionOf({ ...metric, weight: "70", target: "" }), null);
});

test("answers become a plan in kg and cm", () => {
  const built = buildPlan({
    ...emptyForm("us"),
    sex: "male",
    age: "40",
    heightFt: "5",
    heightIn: "10",
    weight: "200",
    target: "180",
    activity: "light",
    pace: 0.5,
  });
  assert.ok(built.ok);
  if (!built.ok) return;
  assert.equal(built.plan.heightCm, 178);
  assert.equal(built.plan.weightKg, 90.7);
  assert.equal(built.plan.targetWeightKg, 81.6);
  assert.equal(built.plan.direction, "lose");
  assert.equal(built.plan.units, "us");
});

test("keeping weight makes the goal weight today's weight", () => {
  const built = buildPlan({ ...metric, target: "50.3" });
  assert.ok(built.ok);
  if (built.ok) {
    assert.equal(built.plan.direction, "maintain");
    assert.equal(built.plan.targetWeightKg, built.plan.weightKg);
  }
});

test("missing answers give errors and no plan", () => {
  const built = buildPlan({ ...metric, sex: null, activity: null, age: "" });
  assert.equal(built.ok, false);
  if (!built.ok)
    assert.deepEqual(Object.keys(built.errors).sort(), [
      "activity",
      "age",
      "sex",
    ]);
});

test("the estimate matches the nutrition guide (female, 30, 155 cm, 50 kg, mostly sitting)", () => {
  const built = buildPlan(metric);
  assert.ok(built.ok);
  if (!built.ok) return;
  const out = planTargets(built.plan);
  assert.equal(out.status, "ok");
  if (out.status === "ok") assert.equal(out.targets.kcal, 1847);
});

test("a kidney condition keeps weight steady and lowers protein", () => {
  const built = buildPlan({ ...metric, weight: "80", target: "70" });
  assert.ok(built.ok);
  if (!built.ok) return;
  const without = healthGoal(built.plan, {
    conditions: ["None of the above"],
    conditionOther: null,
  });
  const kidney = healthGoal(built.plan, {
    conditions: ["Kidney-related condition"],
    conditionOther: null,
  });
  assert.equal(without.outcome.status, "ok");
  assert.equal(kidney.outcome.status, "ok");
  if (without.outcome.status === "ok" && kidney.outcome.status === "ok") {
    assert.equal(without.outcome.targets.direction, "lose");
    assert.equal(kidney.outcome.targets.direction, "maintain");
    assert.ok(kidney.outcome.targets.kcal > without.outcome.targets.kcal);
  }
  // Protein is a lower number (0.8 g per kg), not flagged with a *.
  assert.deepEqual(kidney.flagged, []);
  if (without.outcome.status === "ok" && kidney.outcome.status === "ok")
    assert.ok(
      kidney.outcome.targets.proteinG < without.outcome.targets.proteinG,
    );
});

test("switching units converts what is typed", () => {
  const us = switchUnits(
    { ...metric, heightCm: "170", weight: "70", target: "65" },
    "us",
  );
  assert.equal(us.units, "us");
  assert.equal(us.heightFt, "5");
  assert.equal(us.heightIn, "7");
  assert.equal(us.weight, "154");
  assert.equal(us.target, "143");
  const back = switchUnits(us, "metric");
  assert.equal(back.heightCm, "170");
  assert.equal(switchUnits(metric, "metric"), metric);
});

test("a goal that was never saved means onboarding is next", () => {
  assert.equal(needsOnboarding({ updatedAt: null }), true);
  assert.equal(needsOnboarding({}), true);
  assert.equal(needsOnboarding({ updatedAt: "2026-12-22T10:00:00Z" }), false);
});

test("a returning person who signs in again skips onboarding (demo account)", async () => {
  const email = "returning@example.com";
  const password = "made-up-pass";
  const created = await demoApi.auth.register({
    name: "Riya",
    email,
    password,
  });
  setDemoToken(created.token);

  // Brand new: nothing saved, so onboarding is next.
  assert.equal(needsOnboarding(await demoApi.goals.get()), true);

  // They finish onboarding.
  const built = buildPlan(metric);
  if (!built.ok) throw new Error("the answers should build a plan");
  const goal = healthGoal(built.plan, null);
  if (goal.outcome.status !== "ok") throw new Error("expected targets");
  const t = goal.outcome.targets;
  await demoApi.goals.save({
    kcal: t.kcal,
    proteinG: t.proteinG,
    carbsG: t.carbsG,
    fatG: t.fatG,
    workoutsPerWeek: 3,
    note: null,
    plan: built.plan,
  });
  assert.equal(needsOnboarding(await demoApi.goals.get()), false);

  // Sign out, sign in again: the goal is still saved, so no onboarding.
  await demoApi.auth.logout();
  setDemoToken(null);
  const again = await demoApi.auth.login({ email, password });
  setDemoToken(again.token);
  const goals = await demoApi.goals.get();
  assert.equal(needsOnboarding(goals), false);
  assert.equal(goals.kcal, t.kcal);
});

test("finishing onboarding is remembered for that person only", () => {
  assert.equal(justOnboarded("a"), false);
  markOnboarded("a");
  assert.equal(justOnboarded("a"), true);
  assert.equal(justOnboarded("b"), false);
});

test("each question is checked on its own screen", () => {
  assert.ok(stepErrors("gender", { ...metric, sex: null }).sex);
  assert.deepEqual(stepErrors("gender", { ...metric, age: "" }), {});
  assert.ok(stepErrors("age", { ...metric, age: "18" }).age);
  assert.ok(stepErrors("height", { ...metric, heightCm: "" }).height);
  assert.ok(stepErrors("weight", { ...metric, weight: "" }).weight);
  assert.ok(stepErrors("goal", { ...metric, target: "" }).target);
  assert.deepEqual(stepErrors("goal", metric), {});
});
