/**
 * How the daily calorie estimate changes when an answer changes.
 * Each test changes ONE answer from the same starting person and checks
 * which way the calories move, and by how much when that is fixed by rules.
 * The starting person is the nutrition guide's test case C01:
 * female, 30, 155 cm, 50 kg, mostly sitting, keeping weight = 1,847 kcal.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emptyForm,
  buildPlan,
} from "../src/features/onboarding/logic/onboarding";
import type { OnboardingForm } from "../src/features/onboarding/logic/onboarding";
import { answersFrom } from "../src/features/health/logic/health";
import type { Condition } from "../src/features/health/logic/health";
import { healthGoal } from "../src/features/health/logic/healthGoal";
import {
  choosablePaces,
  isPlan,
  paces,
} from "../src/features/nutrition/logic/targets";

const base: OnboardingForm = {
  ...emptyForm("metric"),
  sex: "female",
  age: "30",
  heightCm: "155",
  weight: "50",
  target: "50",
  activity: "sitting",
};

/** The estimate for the base person with some answers changed. */
function estimate(
  change: Partial<OnboardingForm> = {},
  conditions: Condition[] = ["None of the above"],
) {
  const built = buildPlan({ ...base, ...change });
  if (!built.ok) throw new Error("answers should build a plan");
  const goal = healthGoal(built.plan, answersFrom(conditions, ""));
  if (goal.outcome.status !== "ok")
    return { status: goal.outcome.status, goal } as const;
  return { status: "ok", t: goal.outcome.targets, goal } as const;
}
const kcal = (change: Partial<OnboardingForm> = {}, c?: Condition[]) => {
  const e = estimate(change, c);
  if (e.status !== "ok") throw new Error(`no estimate: ${e.status}`);
  return e.t.kcal;
};

const BASE_KCAL = 1847;

test("starting point: the guide's person keeping weight gets 1,847 kcal", () => {
  assert.equal(kcal(), BASE_KCAL);
});

// ---- Weight goal: current weight against target weight ----------------------

test("a lower goal weight than today means fewer calories (losing)", () => {
  const e = estimate({ weight: "70", target: "62", heightCm: "165" });
  const keep = estimate({ weight: "70", target: "70", heightCm: "165" });
  assert.ok(e.status === "ok" && keep.status === "ok");
  if (e.status !== "ok" || keep.status !== "ok") return;
  assert.equal(e.t.direction, "lose");
  assert.ok(e.t.kcal < keep.t.kcal);
  assert.ok(e.t.weeklyChangeKg > 0);
});

test("a higher goal weight than today means more calories (gaining)", () => {
  const e = estimate({ weight: "50", target: "56" });
  if (e.status !== "ok") throw new Error("expected estimate");
  assert.equal(e.t.direction, "gain");
  assert.ok(e.t.kcal > BASE_KCAL);
});

test("the same goal weight as today means keeping weight, at maintenance", () => {
  const e = estimate({ target: "50" });
  if (e.status !== "ok") throw new Error("expected estimate");
  assert.equal(e.t.direction, "maintain");
  assert.equal(e.t.kcal, BASE_KCAL);
  assert.equal(e.t.weeklyChangeKg, 0);
  assert.equal(e.t.weeksToGoal, null);
});

test("a goal within half a kilo of today still counts as keeping weight", () => {
  assert.equal(kcal({ target: "50.4" }), BASE_KCAL);
  assert.equal(kcal({ target: "49.6" }), BASE_KCAL);
  assert.ok(kcal({ target: "51" }) > BASE_KCAL);
});

test("steady pace changes calories more than gentle, in both directions", () => {
  const lose = { weight: "70", target: "60", heightCm: "165" } as const;
  assert.ok(kcal({ ...lose, pace: 0.5 }) < kcal({ ...lose, pace: 0.25 }));
  const gain = { weight: "50", target: "58" } as const;
  assert.ok(kcal({ ...gain, pace: 0.5 }) > kcal({ ...gain, pace: 0.25 }));
});

test("a gentle loss takes about 275 kcal a day off maintenance", () => {
  const keep = kcal({ weight: "70", target: "70", heightCm: "165" });
  const gentle = kcal({
    weight: "70",
    target: "60",
    heightCm: "165",
    pace: 0.25,
  });
  // 0.25 kg a week x 7,700 kcal per kg / 7 days = 275
  assert.equal(keep - gentle, 275);
});

test("a very fast goal is held to 15% below or above maintenance", () => {
  const keep = kcal({ weight: "70", target: "70", heightCm: "165" });
  const e = estimate({
    weight: "70",
    target: "50",
    heightCm: "165",
    pace: 0.5,
  });
  if (e.status !== "ok") throw new Error("expected estimate");
  assert.ok(e.t.kcal >= Math.floor(keep * 0.85) - 1);
  const up = estimate({ weight: "50", target: "70", pace: 0.5 });
  if (up.status !== "ok") throw new Error("expected estimate");
  assert.ok(up.t.kcal <= Math.ceil(BASE_KCAL * 1.15) + 1);
});

test("a longer way to go takes longer, at the same pace", () => {
  const near = estimate({
    weight: "70",
    target: "66",
    heightCm: "165",
    pace: 0.25,
  });
  const far = estimate({
    weight: "70",
    target: "60",
    heightCm: "165",
    pace: 0.25,
  });
  if (near.status !== "ok" || far.status !== "ok") throw new Error("estimate");
  assert.ok((far.t.weeksToGoal ?? 0) > (near.t.weeksToGoal ?? 0));
});

test("someone already underweight cannot be given a weight loss goal, only keeping weight with a doctor note", () => {
  const keep = estimate({ weight: "45", target: "45", heightCm: "165" });
  const e = estimate({ weight: "45", target: "40", heightCm: "165" });
  if (e.status !== "ok" || keep.status !== "ok") throw new Error("estimate");
  assert.equal(e.t.direction, "maintain");
  assert.equal(e.t.kcal, keep.t.kcal);
  assert.match(e.t.notes.join(" "), /doctor/);
});

test("children are refused, and out-of-range answers are asked to be checked", () => {
  assert.equal(estimate({ age: "19" }).status, "ok");
  assert.throws(() => estimate({ age: "18" })); // buildPlan refuses under 19
  assert.throws(() => estimate({ heightCm: "90" }));
  assert.throws(() => estimate({ weight: "20", target: "20" }));
});

// ---- Other answers ----------------------------------------------------------

test("more active days mean more calories, one step at a time", () => {
  const order = ["sitting", "light", "moderate", "very"] as const;
  const values = order.map((a) => kcal({ activity: a }));
  for (let i = 1; i < values.length; i++)
    assert.ok(
      values[i] > values[i - 1],
      `${order[i]} should beat ${order[i - 1]}`,
    );
});

test("being older lowers the estimate, and being younger raises it", () => {
  assert.ok(kcal({ age: "50" }) < BASE_KCAL);
  assert.ok(kcal({ age: "22" }) > BASE_KCAL);
});

test("being heavier or taller raises the estimate", () => {
  assert.ok(kcal({ weight: "60", target: "60" }) > BASE_KCAL);
  assert.ok(kcal({ heightCm: "170" }) > BASE_KCAL);
});

test("male and female get different estimates for the same body", () => {
  assert.notEqual(kcal({ sex: "male" }), BASE_KCAL);
});

test("the same person gets the same estimate in pounds and feet or kilos and cm", () => {
  const us = kcal({
    ...emptyForm("us"),
    sex: "female",
    age: "30",
    heightFt: "5",
    heightIn: "1",
    weight: "110",
    target: "110",
    activity: "sitting",
  });
  // 110 lb is about 49.9 kg and 5 ft 1 in is about 155 cm.
  assert.ok(Math.abs(us - BASE_KCAL) <= 25, `got ${us}`);
});

test("the same answers always give the same estimate", () => {
  assert.equal(
    kcal({ age: "41", weight: "80", target: "75", heightCm: "172" }),
    kcal({ age: "41", weight: "80", target: "75", heightCm: "172" }),
  );
});

test("nutrient grams add up to about the calories (4 kcal per g protein and carbs, 9 per g fat)", () => {
  const e = estimate({ weight: "70", target: "62", heightCm: "165" });
  if (e.status !== "ok") throw new Error("expected estimate");
  const sum = e.t.proteinG * 4 + e.t.carbsG * 4 + e.t.fatG * 9;
  assert.ok(Math.abs(sum - e.t.kcal) <= 15, `${sum} vs ${e.t.kcal}`);
});

// ---- Health answers ---------------------------------------------------------

test("None of the above, or preferring not to say, leaves the estimate alone", () => {
  assert.equal(kcal({}, ["None of the above"]), BASE_KCAL);
  assert.equal(kcal({}, ["Prefer not to disclose"]), BASE_KCAL);
});

test("diabetes keeps calories, the weight goal and the usual numbers, with a note and no *", () => {
  const lose = { weight: "70", target: "62", heightCm: "165" } as const;
  const plain = estimate(lose);
  const diabetes = estimate(lose, ["Diabetes (Type 1 / Type 2)"]);
  if (plain.status !== "ok" || diabetes.status !== "ok")
    throw new Error("estimate");
  assert.equal(diabetes.t.kcal, plain.t.kcal);
  assert.equal(diabetes.t.direction, "lose");
  assert.deepEqual(diabetes.goal.flagged, []);
  assert.deepEqual(diabetes.goal.notices, ["sensitive"]);
});

test("high blood pressure, liver, thyroid, heart and other only add a note", () => {
  for (const c of [
    "High blood pressure (Hypertension)",
    "Liver-related condition",
    "Thyroid-related condition",
    "Heart-related condition",
    "Other health condition",
  ] as const) {
    assert.equal(kcal({}, [c]), BASE_KCAL, c);
    assert.deepEqual(estimate({}, [c]).goal.flagged, [], c);
  }
});

test("a kidney condition turns a loss goal into keeping weight, with lower protein and no *", () => {
  const lose = { weight: "70", target: "62", heightCm: "165" } as const;
  const keep = estimate({ ...lose, target: "70" });
  const normal = estimate(lose);
  const kidney = estimate(lose, ["Kidney-related condition"]);
  if (keep.status !== "ok" || normal.status !== "ok" || kidney.status !== "ok")
    throw new Error("estimate");
  assert.equal(kidney.t.direction, "maintain");
  assert.equal(kidney.t.kcal, keep.t.kcal);
  assert.ok(kidney.t.kcal > normal.t.kcal);
  assert.equal(kidney.t.proteinG, Math.round(0.8 * 70));
  assert.ok(kidney.t.proteinG < keep.t.proteinG);
  assert.deepEqual(kidney.goal.flagged, []);
});

test("a kidney condition also stops a weight gain goal", () => {
  const e = estimate({ weight: "50", target: "58" }, [
    "Kidney-related condition",
  ]);
  if (e.status !== "ok") throw new Error("expected estimate");
  assert.equal(e.t.direction, "maintain");
  assert.equal(e.t.kcal, BASE_KCAL);
});

test("kidney with diabetes lowers protein and shows no *", () => {
  const e = estimate({ weight: "70", target: "62", heightCm: "165" }, [
    "Kidney-related condition",
    "Diabetes (Type 1 / Type 2)",
  ]);
  if (e.status !== "ok") throw new Error("expected estimate");
  assert.equal(e.t.proteinG, Math.round(0.8 * 70));
  assert.deepEqual(e.goal.flagged, []);
});

test("changing the health answers changes the result, and taking them away goes back", () => {
  const lose = { weight: "70", target: "62", heightCm: "165" } as const;
  const before = kcal(lose);
  const withKidney = kcal(lose, ["Kidney-related condition"]);
  const after = kcal(lose, ["None of the above"]);
  assert.notEqual(before, withKidney);
  assert.equal(before, after);
});

test("no health answer ever marks a number with *, and every nutrient is a number", () => {
  const all: Condition[] = [
    "Kidney-related condition",
    "Diabetes (Type 1 / Type 2)",
    "High blood pressure (Hypertension)",
    "Liver-related condition",
    "Thyroid-related condition",
    "Heart-related condition",
    "Other health condition",
  ];
  for (const set of [...all.map((c) => [c]), all]) {
    const e = estimate({ weight: "70", target: "62", heightCm: "165" }, set);
    if (e.status !== "ok") throw new Error("expected estimate");
    assert.deepEqual(e.goal.flagged, [], set.join());
    for (const n of [e.t.kcal, e.t.proteinG, e.t.carbsG, e.t.fatG])
      assert.ok(Number.isFinite(n) && n > 0, set.join());
  }
});

test("only the gentle and steady paces can be chosen, but an older faster goal still reads", () => {
  assert.deepEqual([...choosablePaces], [0.25, 0.5]);
  for (const p of choosablePaces) assert.ok(paces.includes(p));
  const built = buildPlan({
    ...base,
    weight: "70",
    target: "60",
    heightCm: "165",
  });
  if (!built.ok) throw new Error("plan");
  assert.equal(isPlan({ ...built.plan, pace: 0.75 }), true);
  assert.equal(isPlan({ ...built.plan, pace: 1.5 }), false);
});

test("kidney protein follows body weight: heavier means more, lighter means less", () => {
  const protein = (w: string) => {
    const e = estimate({ weight: w, target: w, heightCm: "165" }, [
      "Kidney-related condition",
    ]);
    if (e.status !== "ok") throw new Error("estimate");
    return e.t.proteinG;
  };
  assert.equal(protein("50"), 40);
  assert.equal(protein("80"), 64);
  assert.ok(protein("90") > protein("60"));
});

test("every combination of conditions gives a full set of numbers and no *", () => {
  const options: Condition[] = [
    "Kidney-related condition",
    "Diabetes (Type 1 / Type 2)",
    "High blood pressure (Hypertension)",
    "Liver-related condition",
    "Thyroid-related condition",
    "Heart-related condition",
    "Other health condition",
  ];
  for (let mask = 1; mask < 1 << options.length; mask++) {
    const picked = options.filter((_, i) => mask & (1 << i));
    const e = estimate({ weight: "70", target: "62", heightCm: "165" }, picked);
    if (e.status !== "ok") throw new Error(picked.join());
    assert.deepEqual(e.goal.flagged, [], picked.join());
    assert.ok(
      e.t.kcal > 0 && e.t.proteinG > 0 && e.t.carbsG > 0 && e.t.fatG > 0,
      picked.join(),
    );
    const kidney = picked.includes("Kidney-related condition");
    assert.equal(e.t.direction === "maintain", kidney, picked.join());
  }
});
