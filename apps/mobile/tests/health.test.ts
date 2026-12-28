import assert from "node:assert/strict";
import { test } from "node:test";
import type { Goals, HealthAnswers } from "../src/api/types";
import {
  answersFrom,
  checkHealthAnswers,
  conditionOptions,
  conditionsLine,
  DIABETES,
  HealthInputError,
  KIDNEY,
  NONE,
  OTHER_CONDITION,
  PREFER_NOT,
  toggleCondition,
} from "../src/features/health/logic/health";
import {
  conditionRules,
  evaluateHealthContext,
  mergeConditionRules,
  type ConditionRule,
} from "../src/features/health/logic/healthContext";
import { noticeText } from "../src/features/health/logic/healthCopy";
import {
  flaggedFor,
  goalLine,
  goalsAfterHealthChange,
  healthGoal,
  KIDNEY_PROTEIN_G_PER_KG,
} from "../src/features/health/logic/healthGoal";
import {
  planTargets,
  WEIGHT_GOAL_BLOCKED_NOTE,
  type GoalPlan,
} from "../src/features/nutrition/logic/targets";

const NOW = new Date(2026, 11, 7, 12);
const plan: GoalPlan = {
  direction: "lose",
  sex: "female",
  ageYears: 45,
  heightCm: 165,
  weightKg: 82,
  targetWeightKg: 72,
  activity: "light",
  pace: 0.5,
  units: "us",
};
const answers = (
  ...conditions: HealthAnswers["conditions"]
): HealthAnswers => ({
  conditions,
  conditionOther: null,
});
const general = planTargets(plan, NOW);
const maintenance = planTargets({ ...plan, direction: "maintain" }, NOW);
assert.equal(general.status, "ok");
assert.equal(maintenance.status, "ok");

test("picking None or Prefer not to say clears the other answers, and the other way round", () => {
  let picked = toggleCondition([], KIDNEY);
  picked = toggleCondition(picked, DIABETES);
  assert.deepEqual(picked, [KIDNEY, DIABETES]);
  assert.deepEqual(toggleCondition(picked, NONE), [NONE]);
  assert.deepEqual(toggleCondition([NONE], KIDNEY), [KIDNEY]);
  assert.deepEqual(toggleCondition([NONE], PREFER_NOT), [PREFER_NOT]);
  assert.deepEqual(toggleCondition([KIDNEY], KIDNEY), []);
});

test("the note is kept only with Other, trimmed, and answers keep the list order", () => {
  assert.deepEqual(answersFrom([OTHER_CONDITION, KIDNEY], "  Gout "), {
    conditions: [KIDNEY, OTHER_CONDITION],
    conditionOther: "Gout",
  });
  assert.deepEqual(answersFrom([KIDNEY], "Gout"), answers(KIDNEY));
  assert.deepEqual(
    answersFrom([OTHER_CONDITION], "   "),
    answers(OTHER_CONDITION),
  );
});

test("answers are checked like the server, and errors never repeat them", () => {
  assert.deepEqual(
    checkHealthAnswers({
      conditions: [OTHER_CONDITION],
      conditionOther: " Gout ",
    }),
    { conditions: [OTHER_CONDITION], conditionOther: "Gout" },
  );
  const bad: unknown[] = [
    null,
    [],
    { conditions: [] },
    { conditions: [NONE, KIDNEY] },
    { conditions: [KIDNEY, KIDNEY] },
    { conditions: [KIDNEY], conditionOther: "Gout" },
    { conditions: [OTHER_CONDITION], conditionOther: "x".repeat(101) },
    { conditions: [OTHER_CONDITION], conditionOther: "  " },
    { conditions: [NONE], extra: true },
    { conditions: ["Secret rare syndrome"] },
  ];
  for (const value of bad)
    assert.throws(
      () => checkHealthAnswers(value),
      (e: unknown) =>
        e instanceof HealthInputError &&
        !e.message.includes("Secret") &&
        !e.message.includes("Gout"),
    );
});

test("a one-line summary for the More tab and the goal screen", () => {
  assert.equal(conditionsLine(null), "Not shared");
  assert.equal(conditionsLine(answers(NONE)), "None");
  assert.equal(conditionsLine(answers(PREFER_NOT)), "Prefer not to say");
  assert.equal(
    conditionsLine(answers(KIDNEY, DIABETES, OTHER_CONDITION)),
    "Kidney, Diabetes and Other",
  );
});

test("every condition but None and Prefer not to say has a rule and a notice", () => {
  for (const c of conditionOptions) {
    if (c === NONE || c === PREFER_NOT)
      assert.equal(conditionRules[c], undefined);
    else if (conditionRules[c]!.notice !== "general-condition")
      assert.ok(noticeText[conditionRules[c]!.notice]);
  }
});

test("no health answers: a general estimate, not read as 'no conditions'", () => {
  const goal = healthGoal(plan, null, NOW);
  assert.equal(goal.status, "GENERAL_ESTIMATE");
  assert.equal(goal.assessment, "NOT_ASSESSED");
  assert.deepEqual(goal.notices, ["unknown"]);
  assert.deepEqual(goal.flagged, []);
  assert.deepEqual(goal.outcome, general);
});

test("None of the above gives the general estimate with no notice", () => {
  const goal = healthGoal(plan, answers(NONE), NOW);
  assert.equal(goal.status, "GENERAL_ESTIMATE");
  assert.equal(goal.assessment, "NO_CONDITIONS_DECLARED");
  assert.deepEqual(goal.notices, []);
  assert.deepEqual(goal.outcome, general);
});

test("Prefer not to say gives the general estimate and says health isn't taken into account", () => {
  const goal = healthGoal(plan, answers(PREFER_NOT), NOW);
  assert.equal(goal.status, "GENERAL_ESTIMATE");
  assert.equal(goal.assessment, "UNDETERMINED");
  assert.deepEqual(goal.notices, ["unknown"]);
  assert.deepEqual(goal.outcome, general);
});

test("kidney: protein is set lower with no *, and the goal keeps weight steady", () => {
  const goal = healthGoal(plan, answers(KIDNEY), NOW);
  assert.equal(goal.status, "CONDITION_SENSITIVE");
  assert.deepEqual(goal.flagged, []);
  assert.ok(goal.weightGoalBlocked);
  assert.ok(goal.notices.includes("kidney"));
  assert.equal(goal.outcome.status, "ok");
  if (goal.outcome.status !== "ok" || maintenance.status !== "ok") return;
  assert.equal(goal.outcome.targets.direction, "maintain");
  assert.equal(goal.outcome.targets.kcal, maintenance.targets.kcal);
  // 0.8 g for each kg of body weight, lower than the general 18% share.
  assert.equal(
    goal.outcome.targets.proteinG,
    Math.round(KIDNEY_PROTEIN_G_PER_KG * plan.weightKg),
  );
  assert.ok(goal.outcome.targets.proteinG < maintenance.targets.proteinG);
  // Calories and fat stay the same; carbs take the protein that was removed.
  assert.equal(goal.outcome.targets.fatG, maintenance.targets.fatG);
  assert.ok(goal.outcome.targets.carbsG > maintenance.targets.carbsG);
  assert.ok(goal.outcome.targets.notes.includes(WEIGHT_GOAL_BLOCKED_NOTE));
});

test("diabetes: the usual numbers are shown with a note, and the weight goal stays", () => {
  const goal = healthGoal(plan, answers(DIABETES), NOW);
  assert.equal(goal.status, "CONDITION_SENSITIVE");
  assert.deepEqual(goal.flagged, []);
  assert.deepEqual(goal.notices, ["sensitive"]);
  assert.equal(goal.weightGoalBlocked, false);
  assert.deepEqual(goal.outcome, general);
});

test("kidney and diabetes: protein is lowered, nothing is flagged", () => {
  const goal = healthGoal(plan, answers(KIDNEY, DIABETES), NOW);
  assert.equal(goal.status, "CONDITION_SENSITIVE");
  assert.deepEqual(goal.flagged, []);
  assert.deepEqual(goal.notices, ["kidney", "sensitive"]);
  if (goal.outcome.status !== "ok" || maintenance.status !== "ok") return;
  assert.equal(
    goal.outcome.targets.proteinG,
    Math.round(KIDNEY_PROTEIN_G_PER_KG * plan.weightKg),
  );
});

test("conditions without a rule for a number leave the numbers alone", () => {
  for (const c of [
    "High blood pressure (Hypertension)",
    "Liver-related condition",
    "Thyroid-related condition",
    "Heart-related condition",
    OTHER_CONDITION,
  ] as const) {
    const goal = healthGoal(plan, answers(c), NOW);
    assert.equal(goal.status, "CONDITION_SENSITIVE");
    assert.deepEqual(goal.flagged, []);
    assert.deepEqual(goal.notices, ["general-condition"]);
    assert.deepEqual(goal.outcome, general);
  }
});

test("rules that disagree on a nutrient are a conflict, left to the care team", () => {
  const a: ConditionRule = {
    impacts: { fat: "CONDITION_SENSITIVE" },
    notice: "sensitive",
  };
  const b: ConditionRule = {
    impacts: { fat: "CLINICIAN_DEFINED" },
    notice: "kidney",
  };
  const merged = mergeConditionRules([a, b]);
  assert.deepEqual(merged.conflicts, ["fat"]);
  assert.equal(merged.impact.fat, "CLINICIAN_DEFINED");
  assert.ok(merged.notices.includes("conflict"));
  const context = evaluateHealthContext(answers(KIDNEY, DIABETES), {
    [KIDNEY]: a,
    [DIABETES]: b,
  });
  assert.deepEqual(context.conflicts, ["fat"]);
  assert.deepEqual(context.clinicianDefined, ["fat"]);
});

test("the health rules hold no numbers, only which nutrients a condition touches", () => {
  for (const rule of Object.values(conditionRules))
    for (const level of Object.values(rule!.impacts))
      assert.ok(
        level === "CONDITION_SENSITIVE" || level === "CLINICIAN_DEFINED",
      );
});

const fromPlan: Goals = {
  kcal: 1700,
  proteinG: 77,
  carbsG: 221,
  fatG: 57,
  workoutsPerWeek: 4,
  note: null,
  plan,
};
const fromDoctor: Goals = {
  kcal: 1600,
  proteinG: 50,
  carbsG: 200,
  fatG: 55,
  workoutsPerWeek: 2,
  note: "From my nephrologist",
  plan: null,
};

test("saved goals show the right line and flags, and a doctor's numbers are never flagged", () => {
  assert.match(goalLine(fromPlan, null) ?? "", /^Lose about/);
  assert.equal(goalLine(fromPlan, answers(KIDNEY)), "Keep your weight steady");
  assert.deepEqual(flaggedFor(fromPlan, answers(KIDNEY, DIABETES)), []);
  assert.deepEqual(flaggedFor(fromPlan, answers(KIDNEY)), []);
  assert.deepEqual(flaggedFor(fromDoctor, answers(KIDNEY, DIABETES)), []);
  assert.equal(goalLine(fromDoctor, answers(KIDNEY)), null);
});

test("changing health answers works the goal out again, but leaves a doctor's numbers alone", () => {
  if (general.status !== "ok" || maintenance.status !== "ok") return;
  const kidney = goalsAfterHealthChange(fromPlan, answers(KIDNEY), NOW);
  assert.equal(kidney?.kcal, maintenance.targets.kcal);
  assert.equal(
    kidney?.proteinG,
    Math.round(KIDNEY_PROTEIN_G_PER_KG * plan.weightKg),
  );
  assert.equal(kidney?.workoutsPerWeek, 4);
  assert.deepEqual(kidney?.plan, plan);
  const cleared = goalsAfterHealthChange(fromPlan, null, NOW);
  assert.equal(cleared?.kcal, general.targets.kcal);
  assert.equal(goalsAfterHealthChange(fromDoctor, answers(KIDNEY), NOW), null);
});
