import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cmToFtIn,
  directionText,
  eer,
  ftInToCm,
  isPlan,
  kgToLb,
  lbToKg,
  paceText,
  planLine,
  planTargets,
  startingPlan,
  targetFor,
  type GoalPlan,
} from "../src/features/nutrition/logic/targets";

const NOW = new Date(2026, 11, 7, 12);
const base: GoalPlan = {
  direction: "lose",
  sex: "female",
  ageYears: 30,
  heightCm: 165,
  weightKg: 72.5,
  targetWeightKg: 65,
  activity: "moderate",
  pace: 0.25,
  units: "metric",
};

test("maintenance follows the DRI 2023 adult equations, as on main", () => {
  const cases: [GoalPlan["sex"], GoalPlan["activity"], number][] = [
    ["male", "sitting", 753.07 - 10.83 * 30 + 6.5 * 170 + 14.1 * 70],
    ["male", "light", 581.47 - 10.83 * 30 + 8.3 * 170 + 14.94 * 70],
    ["male", "moderate", 1004.82 - 10.83 * 30 + 6.52 * 170 + 15.91 * 70],
    ["male", "very", -517.88 - 10.83 * 30 + 15.61 * 170 + 19.11 * 70],
    ["female", "sitting", 584.9 - 7.01 * 30 + 5.72 * 170 + 11.71 * 70],
    ["female", "light", 575.77 - 7.01 * 30 + 6.6 * 170 + 12.14 * 70],
    ["female", "moderate", 710.25 - 7.01 * 30 + 6.54 * 170 + 12.34 * 70],
    ["female", "very", 511.83 - 7.01 * 30 + 9.07 * 170 + 12.56 * 70],
  ];
  for (const [sex, activity, expected] of cases)
    assert.ok(Math.abs(eer(sex, activity, 30, 170, 70) - expected) < 1e-9);
});

test("a gentle loss takes about 275 kcal a day off maintenance", () => {
  const out = planTargets(base, NOW);
  assert.equal(out.status, "ok");
  if (out.status !== "ok") return;
  const t = out.targets;
  const maintenance = eer("female", "moderate", 30, 165, 72.5);
  assert.equal(t.maintenance, Math.round(maintenance));
  assert.equal(t.dailyAdjustment, -275);
  assert.equal(t.kcal, Math.round(maintenance - 275));
  assert.equal(t.direction, "lose");
  assert.equal(t.weeklyChangeKg, 0.25);
  assert.equal(t.weeksToGoal, 30);
  assert.equal(t.goalDate, "2027-07-05");
  assert.equal(t.capped, false);
  // Macros follow 18% protein, 52% carbs, 30% fat.
  const energy = maintenance - 275;
  assert.equal(t.proteinG, Math.round((energy * 0.18) / 4));
  assert.equal(t.carbsG, Math.round((energy * 0.52) / 4));
  assert.equal(t.fatG, Math.round((energy * 0.3) / 9));
  const fromMacros = 4 * t.proteinG + 4 * t.carbsG + 9 * t.fatG;
  assert.ok(Math.abs(fromMacros - t.kcal) <= Math.max(10, t.kcal * 0.01));
});

test("a fast pace is capped at 15% of maintenance, and says so", () => {
  const out = planTargets({ ...base, pace: 0.75 }, NOW);
  assert.equal(out.status, "ok");
  if (out.status !== "ok") return;
  assert.equal(out.targets.capped, true);
  assert.equal(
    out.targets.kcal,
    Math.round(eer("female", "moderate", 30, 165, 72.5) * 0.85),
  );
  assert.match(out.targets.notes.join(" "), /slowed/);
  // The note uses the person's units.
  const us = planTargets({ ...base, pace: 0.75, units: "us" }, NOW);
  if (us.status !== "ok") return assert.fail("expected ok");
  assert.match(us.targets.notes.join(" "), /slowed to about [\d.]+ lb a week/);
  const metric = planTargets({ ...base, pace: 0.75, units: "metric" }, NOW);
  if (metric.status !== "ok") return assert.fail("expected ok");
  assert.match(
    metric.targets.notes.join(" "),
    /slowed to about [\d.]+ kg a week/,
  );
});

test("gaining adds calories; keeping weight gives maintenance", () => {
  const gain = planTargets(
    { ...base, direction: "gain", targetWeightKg: 76 },
    NOW,
  );
  const keep = planTargets(
    { ...base, direction: "maintain", targetWeightKg: 72.5 },
    NOW,
  );
  assert.ok(gain.status === "ok" && keep.status === "ok");
  if (gain.status !== "ok" || keep.status !== "ok") return;
  assert.equal(gain.targets.dailyAdjustment, 275);
  assert.equal(keep.targets.dailyAdjustment, 0);
  assert.equal(keep.targets.weeksToGoal, null);
  assert.ok(gain.targets.kcal > keep.targets.kcal);
});

test("a target within half a kilo counts as keeping weight", () => {
  const out = planTargets({ ...base, targetWeightKg: 72.2 }, NOW);
  assert.ok(out.status === "ok" && out.targets.direction === "maintain");
});

test("no weight-loss goal for someone already underweight", () => {
  const out = planTargets({ ...base, weightKg: 48, targetWeightKg: 45 }, NOW);
  assert.equal(out.status, "ok");
  if (out.status !== "ok") return;
  assert.equal(out.targets.direction, "maintain");
  assert.match(out.targets.notes[0], /doctor/);
});

test("adults only, and mixed-up goals are caught", () => {
  assert.equal(
    planTargets({ ...base, ageYears: 18 }, NOW).status,
    "not-for-you",
  );
  const wrongWay = planTargets({ ...base, targetWeightKg: 80 }, NOW);
  assert.equal(wrongWay.status, "check");
  const badHeight = planTargets({ ...base, heightCm: 90 }, NOW);
  assert.equal(badHeight.status, "check");
});

test("the same plan always gives the same goal", () => {
  assert.deepEqual(planTargets(base, NOW), planTargets({ ...base }, NOW));
});

test("pounds, feet and inches convert both ways", () => {
  assert.equal(kgToLb(70), 154);
  assert.equal(kgToLb(lbToKg(154)), 154);
  assert.deepEqual(cmToFtIn(165), { ft: 5, in: 5 });
  assert.equal(ftInToCm(5, 5), 165);
  assert.deepEqual(cmToFtIn(ftInToCm(6, 1)), { ft: 6, in: 1 });
  assert.equal(paceText(0.5, "us"), "1 lb a week");
  assert.equal(paceText(0.25, "us"), "0.5 lb a week");
  assert.equal(paceText(0.25, "metric"), "0.25 kg a week");
  assert.equal(paceText(0.75, "us"), "1.5 lb a week");
  // A slowed pace keeps its decimal rather than rounding to a half pound.
  assert.equal(paceText(0.32, "us"), "0.7 lb a week");
  assert.equal(directionText("lose", 0.5, "us"), "Lose about 1 lb a week");
  assert.equal(directionText("maintain", 0, "us"), "Keep your weight steady");
});

test("switching goal moves the target weight about 10 lb", () => {
  assert.equal(targetFor("lose", 70), 65.5);
  assert.equal(targetFor("gain", 70), 74.5);
  assert.equal(targetFor("maintain", 70), 70);
});

test("plan checks and the one-line summary", () => {
  assert.ok(isPlan(startingPlan));
  assert.ok(isPlan(base));
  assert.equal(isPlan({ ...base, pace: 2 }), false);
  assert.equal(isPlan({ ...base, sex: "other" }), false);
  assert.equal(isPlan(null), false);
  assert.equal(planLine(null), null);
  assert.equal(planLine({ ...base, units: "us" }), "Lose about 0.5 lb a week");
});
