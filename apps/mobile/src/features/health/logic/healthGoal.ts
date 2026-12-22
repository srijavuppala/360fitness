/**
 * A daily goal that takes the person's health answers into account. Carried
 * over from the main branch (apps/mobile/src/domain/nutrition-goal.ts there):
 *  1. the general calculation (planTargets, 2023 DRI equations);
 *  2. the health rules (evaluateHealthContext);
 *  3. the presentation rules here.
 * A number is always shown; one that may need a personal target is flagged.
 * When a nutrient should come from the care team (or rules disagree), the
 * goal keeps weight steady: a weight-change target isn't safe to automate.
 * Goals typed from a doctor's numbers are never flagged.
 */
import type { Goals, GoalPlan, HealthAnswers } from "../../../api/types";
import {
  planLine,
  planTargets,
  type PlanOutcome,
} from "../../nutrition/logic/targets";
import {
  evaluateHealthContext,
  nutrients,
  type Assessment,
  type HealthContext,
  type NoticeKey,
  type NutrientKey,
} from "./healthContext";

export type GoalStatus =
  /** No condition changes anything. */
  | "GENERAL_ESTIMATE"
  /** A condition may change some targets; they're flagged. */
  | "CONDITION_SENSITIVE"
  /** Some targets should come from the care team; flagged, weight kept. */
  | "CLINICIAN_DEFINED";

export type HealthGoal = {
  outcome: PlanOutcome;
  status: GoalStatus;
  /** Nutrients to mark "*": check with the care team. */
  flagged: NutrientKey[];
  notices: NoticeKey[];
  assessment: Assessment;
  weightGoalBlocked: boolean;
};

/**
 * Protein for a kidney condition, grams per kg of body weight a day. A general
 * product default, lower than the usual 18% share, and not medical advice. It
 * needs a registered dietitian's sign-off before real patients rely on it.
 */
export const KIDNEY_PROTEIN_G_PER_KG = 0.8;

export function blocksWeightGoal(context: HealthContext): boolean {
  return (
    context.clinicianDefined.length > 0 ||
    context.conflicts.length > 0 ||
    context.holdWeight
  );
}

function statusOf(context: HealthContext): GoalStatus {
  if (context.clinicianDefined.length) return "CLINICIAN_DEFINED";
  if (
    context.conditionSensitive.length ||
    context.assessment === "CONDITIONS_DECLARED"
  )
    return "CONDITION_SENSITIVE";
  return "GENERAL_ESTIMATE";
}

export function healthGoal(
  plan: GoalPlan,
  health: HealthAnswers | null | undefined,
  now = new Date(),
): HealthGoal {
  const context = evaluateHealthContext(health);
  const weightGoalBlocked = blocksWeightGoal(context);
  return {
    outcome: planTargets(plan, now, {
      blockWeightGoal: weightGoalBlocked,
      proteinGPerKg: context.lowerProtein ? KIDNEY_PROTEIN_G_PER_KG : undefined,
    }),
    status: statusOf(context),
    flagged: nutrients.filter((k) => context.impact[k] !== "UNAFFECTED"),
    notices: context.notices,
    assessment: context.assessment,
    weightGoalBlocked,
  };
}

/** Nutrients to mark "*" on saved goals; none for a doctor's numbers. */
export function flaggedFor(
  goals: Goals,
  health: HealthAnswers | null | undefined,
): NutrientKey[] {
  if (!goals.plan) return [];
  const context = evaluateHealthContext(health);
  return nutrients.filter((k) => context.impact[k] !== "UNAFFECTED");
}

/** The goal line for saved goals, like "Keep your weight steady". */
export function goalLine(
  goals: Goals,
  health: HealthAnswers | null | undefined,
): string | null {
  return planLine(goals.plan, {
    blockWeightGoal: blocksWeightGoal(evaluateHealthContext(health)),
  });
}

/**
 * The goals to save after health answers change, or null when they don't
 * come from a plan (a doctor's numbers stay exactly as typed) or the plan
 * gives no number.
 */
export function goalsAfterHealthChange(
  goals: Goals,
  health: HealthAnswers | null | undefined,
  now = new Date(),
): Goals | null {
  if (!goals.plan) return null;
  const { outcome } = healthGoal(goals.plan, health, now);
  if (outcome.status !== "ok") return null;
  const t = outcome.targets;
  return {
    kcal: t.kcal,
    proteinG: t.proteinG,
    carbsG: t.carbsG,
    fatG: t.fatG,
    workoutsPerWeek: goals.workoutsPerWeek,
    note: null,
    plan: goals.plan,
  };
}
