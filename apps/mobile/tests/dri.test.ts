import assert from "node:assert/strict";
import { test } from "node:test";
import {
  eer,
  KCAL_PER_KG,
  planTargets,
  type Activity,
  type GoalPlan,
  type Sex,
} from "../src/features/nutrition/logic/targets";

/**
 * Worked examples from the 2023 Dietary Reference Intakes for Energy
 * (National Academies), Appendix M: estimated energy requirements for
 * reference adults at normal and overweight body weights. Each row is
 * [sex, age, height cm, weight kg, [inactive, low active, active, very
 * active] kcal a day]. The tables give age groups (19-30, 31-50, 51-70,
 * 71+); the ages 25, 40, 60 and 80 are inferred, as the ages that
 * reproduce every published value.
 */
type Row = [Sex, number, number, number, [number, number, number, number]];
const appendixM: Row[] = [
  // Men, normal weight
  ["male", 25, 176.1, 68.5, [2593, 2796, 2972, 3269]],
  ["male", 40, 175.9, 71, [2464, 2669, 2848, 3152]],
  ["male", 60, 174.2, 69.9, [2221, 2422, 2603, 2887]],
  ["male", 80, 170.5, 65.8, [1923, 2113, 2297, 2535]],
  // Men, overweight
  ["male", 25, 176.1, 83.3, [2802, 3017, 3208, 3552]],
  ["male", 40, 175.7, 84.9, [2659, 2875, 3068, 3414]],
  ["male", 60, 174.6, 83, [2408, 2621, 2814, 3144]],
  ["male", 80, 171.3, 80.1, [2130, 2334, 2530, 2820]],
  // Women, normal weight
  ["female", 25, 162.8, 57.6, [2015, 2174, 2310, 2536]],
  ["female", 40, 162.9, 59.5, [1933, 2093, 2230, 2457]],
  ["female", 60, 161.3, 59.2, [1780, 1938, 2075, 2298]],
  ["female", 80, 157.2, 54.8, [1565, 1717, 1854, 2065]],
  // Women, overweight
  ["female", 25, 162.8, 71.1, [2173, 2338, 2477, 2706]],
  ["female", 40, 162.1, 71.6, [2070, 2234, 2374, 2601]],
  ["female", 60, 160.9, 70.9, [1915, 2078, 2217, 2441]],
  ["female", 80, 156.7, 67.3, [1709, 1866, 2005, 2218]],
];
const levels: Activity[] = ["sitting", "light", "moderate", "very"];

test("maintenance matches all 64 worked examples in the DRI 2023 report within 1 kcal", () => {
  let checked = 0;
  for (const [sex, age, cm, kg, expected] of appendixM)
    levels.forEach((activity, i) => {
      const got = eer(sex, activity, age, cm, kg);
      assert.ok(
        Math.abs(got - expected[i]) <= 1,
        `${sex} ${age}y ${activity}: ${got.toFixed(1)} vs ${expected[i]}`,
      );
      checked++;
    });
  assert.equal(checked, 64);
});

const NOW = new Date(2026, 11, 7, 12);
const plan = (patch: Partial<GoalPlan>): GoalPlan => ({
  direction: "maintain",
  sex: "female",
  ageYears: 40,
  heightCm: 163,
  weightKg: 70,
  targetWeightKg: 70,
  activity: "light",
  pace: 0.5,
  units: "metric",
  ...patch,
});
const ok = (p: GoalPlan) => {
  const out = planTargets(p, NOW);
  assert.equal(out.status, "ok");
  return out.targets;
};

test("every goal splits calories inside the adult ranges (AMDR) and gives 14 g fiber per 1,000 kcal", () => {
  for (const sex of ["female", "male"] as const)
    for (const activity of levels)
      for (const direction of ["lose", "maintain", "gain"] as const) {
        const t = ok(
          plan({
            sex,
            activity,
            direction,
            targetWeightKg:
              direction === "lose" ? 62 : direction === "gain" ? 78 : 70,
          }),
        );
        const share = (grams: number, kcalPerGram: number) =>
          (grams * kcalPerGram) / t.kcal;
        // Rounding to whole grams moves a share by well under 1%.
        assert.ok(Math.abs(share(t.proteinG, 4) - 0.18) < 0.01);
        assert.ok(Math.abs(share(t.carbsG, 4) - 0.52) < 0.01);
        assert.ok(Math.abs(share(t.fatG, 9) - 0.3) < 0.01);
        // Adult ranges: protein 10-35%, carbs 45-65%, fat 20-35%.
        assert.ok(share(t.proteinG, 4) >= 0.1 && share(t.proteinG, 4) <= 0.35);
        assert.ok(share(t.carbsG, 4) >= 0.45 && share(t.carbsG, 4) <= 0.65);
        assert.ok(share(t.fatG, 9) >= 0.2 && share(t.fatG, 9) <= 0.35);
        assert.ok(Math.abs(t.fiberG - (t.kcal * 14) / 1000) <= 1);
      }
});

test("a weight goal uses 7,700 kcal per kg and never moves more than 15% from maintenance", () => {
  assert.equal(KCAL_PER_KG, 7700);
  for (const pace of [0.25, 0.5, 0.75] as const)
    for (const direction of ["lose", "gain"] as const) {
      const t = ok(
        plan({
          direction,
          pace,
          targetWeightKg: direction === "lose" ? 60 : 80,
        }),
      );
      const asked = (pace * 7700) / 7;
      const limit = eer("female", "light", 40, 163, 70) * 0.15;
      assert.equal(
        Math.abs(t.dailyAdjustment),
        Math.round(Math.min(asked, limit)),
      );
      assert.equal(t.capped, asked > limit);
      // Each number is rounded on its own, so they may differ by 1.
      assert.ok(Math.abs(t.kcal - (t.maintenance + t.dailyAdjustment)) <= 1);
    }
});

test("results stay inside the range the server accepts (800 to 6,000 kcal)", () => {
  for (const sex of ["female", "male"] as const)
    for (const activity of levels)
      for (const [ageYears, heightCm, weightKg] of [
        [19, 150, 45],
        [100, 150, 45],
        [19, 230, 300],
        [60, 170, 120],
      ]) {
        const out = planTargets(
          plan({
            sex,
            activity,
            ageYears,
            heightCm,
            weightKg,
            targetWeightKg: weightKg,
          }),
          NOW,
        );
        if (out.status === "ok")
          assert.ok(out.targets.kcal >= 800 && out.targets.kcal <= 6000);
        else assert.equal(out.status, "check");
      }
});
