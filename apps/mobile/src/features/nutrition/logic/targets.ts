/**
 * Works out a daily calorie and macro goal from a person's goal and body
 * stats. Carried over from the calorie goal code on the main branch
 * (apps/mobile/src/domain/targets.ts there), with the same rules:
 *  - maintenance energy: 2023 Dietary Reference Intakes adult EER equations;
 *  - weight goal: about 7,700 kcal per kg, capped at 15% of maintenance;
 *  - macros: 18% protein, 30% fat, 52% carbohydrate;
 *  - adults (19+) only; no weight-loss goal below a BMI of 18.5.
 * These are general estimates, not medical advice. A doctor's numbers win.
 */
import type {
  ActivityLevel,
  Direction,
  GoalPlan,
  Pace,
  Sex,
  Units,
} from "../../../api/types";

export type { Direction, GoalPlan, Pace, Sex, Units };
export type Activity = ActivityLevel;

export const FORMULA_VERSION = "DRI_EER_2023_v1";
export const paces = [0.25, 0.5, 0.75] as const satisfies readonly Pace[];
/** The paces a person can pick today (0.75 still reads from older goals). */
export const choosablePaces = [0.25, 0.5] as const satisfies readonly Pace[];

export type PlanTargets = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  maintenance: number;
  /** Negative for a deficit, positive for a surplus. */
  dailyAdjustment: number;
  direction: Direction;
  /** Estimated kg a week after the cap; 0 when keeping weight. */
  weeklyChangeKg: number;
  weeksToGoal: number | null;
  /** YYYY-MM-DD, or null when keeping weight. */
  goalDate: string | null;
  bmi: number;
  notes: string[];
  capped: boolean;
};

export type PlanOutcome =
  | { status: "ok"; targets: PlanTargets }
  | { status: "not-for-you"; message: string }
  | { status: "check"; message: string };

export const KCAL_PER_KG = 7700;
export const MAINTAIN_TOLERANCE_KG = 0.5;
const MAX_GOAL_SHARE = 0.15;
const ADULT_MIN_AGE = 19;
const BMI_FLOOR = 18.5;
const PROTEIN_SHARE = 0.18;
const FAT_SHARE = 0.3;
const CARB_SHARE = 0.52;
const FIBER_G_PER_1000_KCAL = 14;
/** The same daily range the server accepts for a goal. */
const MIN_KCAL = 800;
const MAX_KCAL = 6000;

export const limits = {
  ageYears: [19, 100],
  heightCm: [120, 230],
  weightKg: [30, 300],
} as const;

type Coefficients = readonly [number, number, number, number];
/** [intercept, age, height cm, weight kg]; DRI 2023 adult EER, kcal a day. */
const EER: Record<Sex, Record<Activity, Coefficients>> = {
  male: {
    sitting: [753.07, -10.83, 6.5, 14.1],
    light: [581.47, -10.83, 8.3, 14.94],
    moderate: [1004.82, -10.83, 6.52, 15.91],
    very: [-517.88, -10.83, 15.61, 19.11],
  },
  female: {
    sitting: [584.9, -7.01, 5.72, 11.71],
    light: [575.77, -7.01, 6.6, 12.14],
    moderate: [710.25, -7.01, 6.54, 12.34],
    very: [511.83, -7.01, 9.07, 12.56],
  },
};

export const activityOptions: { key: Activity; label: string; hint: string }[] =
  [
    {
      key: "sitting",
      label: "Mostly sitting",
      hint: "Desk work, little walking",
    },
    { key: "light", label: "Lightly active", hint: "Some walking most days" },
    {
      key: "moderate",
      label: "Active",
      hint: "On your feet, or exercise most days",
    },
    {
      key: "very",
      label: "Very active",
      hint: "Hard physical work or training",
    },
  ];

export const directionOptions: { key: Direction; label: string }[] = [
  { key: "lose", label: "Lose weight" },
  { key: "maintain", label: "Keep my weight" },
  { key: "gain", label: "Gain weight" },
];

/** Maintenance energy, kcal a day, full precision. */
export function eer(
  sex: Sex,
  activity: Activity,
  ageYears: number,
  heightCm: number,
  weightKg: number,
): number {
  const [a, b, h, w] = EER[sex][activity];
  return a + b * ageYears + h * heightCm + w * weightKg;
}

const inRange = (n: number, [min, max]: readonly [number, number]) =>
  Number.isFinite(n) && n >= min && n <= max;

function addDaysTo(day: Date, days: number): string {
  const d = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() + days,
    12,
  );
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export type PlanOptions = {
  /**
   * Keep weight instead of aiming to lose or gain. Used when a health
   * condition means some needs should be set by the person's care team.
   */
  blockWeightGoal?: boolean;
  /**
   * Set protein from body weight (grams per kg) instead of the general 18%
   * share. Fat stays at 30% of calories and carbs take the rest.
   */
  proteinGPerKg?: number;
};

export const WEIGHT_GOAL_BLOCKED_NOTE =
  "Because a condition you shared means some of your needs should be set by your care team, this shows the calories to keep your weight, not a weight-change goal.";

/**
 * The daily goal for a plan, or why no number is given. Pure: the same plan,
 * date and options always give the same result.
 */
export function planTargets(
  plan: GoalPlan,
  now = new Date(),
  options: PlanOptions = {},
): PlanOutcome {
  if (plan.ageYears < ADULT_MIN_AGE)
    return {
      status: "not-for-you",
      message:
        "This calculator is for adults 19 and over. Please use the numbers your doctor gives you.",
    };
  if (
    !inRange(plan.ageYears, limits.ageYears) ||
    !inRange(plan.heightCm, limits.heightCm) ||
    !inRange(plan.weightKg, limits.weightKg) ||
    !inRange(plan.targetWeightKg, limits.weightKg)
  )
    return {
      status: "check",
      message: "Check your age, height and weights. One looks out of range.",
    };

  const maintenance = eer(
    plan.sex,
    plan.activity,
    plan.ageYears,
    plan.heightCm,
    plan.weightKg,
  );
  const metres = plan.heightCm / 100;
  const bmi = plan.weightKg / metres ** 2;
  const change = plan.targetWeightKg - plan.weightKg;
  const notes: string[] = [];

  let direction: Direction = plan.direction;
  if (direction !== "maintain" && Math.abs(change) <= MAINTAIN_TOLERANCE_KG)
    direction = "maintain";
  if (
    (direction === "lose" && change > 0) ||
    (direction === "gain" && change < 0)
  )
    return {
      status: "check",
      message:
        direction === "lose"
          ? "Your target weight is above your current weight. Lower it, or pick Gain weight."
          : "Your target weight is below your current weight. Raise it, or pick Lose weight.",
    };
  if (direction === "lose" && bmi < BMI_FLOOR) {
    direction = "maintain";
    notes.push(
      "Your weight is already below a typical healthy range for your height, so this shows the calories to keep your weight. Please talk to your doctor before trying to lose weight.",
    );
  }
  if (options.blockWeightGoal && direction !== "maintain") {
    direction = "maintain";
    notes.push(WEIGHT_GOAL_BLOCKED_NOTE);
  }

  let delta = 0;
  let capped = false;
  if (direction !== "maintain") {
    const requested =
      (direction === "lose" ? -1 : 1) * ((plan.pace * KCAL_PER_KG) / 7);
    const limit = maintenance * MAX_GOAL_SHARE;
    delta = Math.max(-limit, Math.min(limit, requested));
    capped = delta !== requested;
  }
  const energy = maintenance + delta;
  if (energy < MIN_KCAL || energy > MAX_KCAL)
    return {
      status: "check",
      message:
        "These details give a goal outside what this plan supports. Please ask your doctor for your numbers.",
    };
  const weeklyChangeKg =
    direction === "maintain"
      ? 0
      : Math.round(((Math.abs(delta) * 7) / KCAL_PER_KG) * 100) / 100;
  if (capped)
    notes.push(
      `That pace was slowed to about ${paceText(weeklyChangeKg, plan.units)}, the most this plan supports.`,
    );
  const weeksToGoal =
    weeklyChangeKg > 0 ? Math.ceil(Math.abs(change) / weeklyChangeKg) : null;
  if (direction === "lose" && plan.targetWeightKg / metres ** 2 < BMI_FLOOR)
    notes.push(
      "Your target weight is below a typical healthy range for your height. Talk it over with your doctor.",
    );

  // Grams come from the unrounded energy; only the display is rounded.
  const proteinGrams = options.proteinGPerKg
    ? options.proteinGPerKg * plan.weightKg
    : (energy * PROTEIN_SHARE) / 4;
  const carbGrams = options.proteinGPerKg
    ? (energy - proteinGrams * 4 - energy * FAT_SHARE) / 4
    : (energy * CARB_SHARE) / 4;
  return {
    status: "ok",
    targets: {
      kcal: Math.round(energy),
      proteinG: Math.round(proteinGrams),
      carbsG: Math.round(carbGrams),
      fatG: Math.round((energy * FAT_SHARE) / 9),
      fiberG: Math.round((energy * FIBER_G_PER_1000_KCAL) / 1000),
      maintenance: Math.round(maintenance),
      dailyAdjustment: Math.round(delta),
      direction,
      weeklyChangeKg,
      weeksToGoal,
      goalDate: weeksToGoal === null ? null : addDaysTo(now, weeksToGoal * 7),
      bmi: Math.round(bmi * 10) / 10,
      notes,
      capped,
    },
  };
}

// ---- Units -----------------------------------------------------------------
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg: number) => Math.round(kg / KG_PER_LB);
export const lbToKg = (lb: number) => Math.round(lb * KG_PER_LB * 10) / 10;
export function cmToFtIn(cm: number): { ft: number; in: number } {
  const total = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(total / 12), in: total % 12 };
}
export const ftInToCm = (ft: number, inches: number) =>
  Math.round((ft * 12 + inches) * CM_PER_IN);

/** A weight for people to read, in their units. */
export function weightText(kg: number, units: Units): string {
  return units === "us" ? `${kgToLb(kg)} lb` : `${Math.round(kg * 10) / 10} kg`;
}

/** A weekly pace for people to read, in their units. */
export function paceText(kgPerWeek: number, units: Units): string {
  if (units === "metric") return `${kgPerWeek} kg a week`;
  const exact = kgPerWeek / KG_PER_LB;
  // Round to a friendly half pound when that's close; otherwise show one
  // decimal, so a slowed pace (say 0.7 lb) isn't shown as 0.5.
  const half = Math.round(exact * 2) / 2;
  const lb = Math.abs(exact - half) <= 0.2 ? half : Math.round(exact * 10) / 10;
  return `${lb} lb a week`;
}

/** One line on what the goal aims for, like "Lose about 1 lb a week". */
export function directionText(
  direction: Direction,
  weeklyChangeKg: number,
  units: Units,
): string {
  if (direction === "maintain" || weeklyChangeKg <= 0)
    return "Keep your weight steady";
  return `${direction === "lose" ? "Lose" : "Gain"} about ${paceText(weeklyChangeKg, units)}`;
}

/** A sensible starting plan for the goal screen. */
export const startingPlan: GoalPlan = {
  direction: "maintain",
  sex: "female",
  ageYears: 35,
  heightCm: 165,
  weightKg: 70,
  targetWeightKg: 70,
  activity: "light",
  pace: 0.5,
  units: "us",
};

/** Default target weight when someone switches goal: about 10 lb (4.5 kg) away. */
export function targetFor(direction: Direction, weightKg: number): number {
  const step = 4.5;
  if (direction === "lose") return Math.round((weightKg - step) * 10) / 10;
  if (direction === "gain") return Math.round((weightKg + step) * 10) / 10;
  return weightKg;
}

/** One line on the goal behind a plan, or null when there is no plan. */
export function planLine(
  plan: GoalPlan | null | undefined,
  options: PlanOptions = {},
): string | null {
  if (!plan) return null;
  const out = planTargets(plan, new Date(), options);
  if (out.status !== "ok") return null;
  const t = out.targets;
  return directionText(t.direction, t.weeklyChangeKg, plan.units);
}

/** True when a stored plan has the expected shape and sensible values. */
export function isPlan(p: unknown): p is GoalPlan {
  if (!p || typeof p !== "object") return false;
  const x = p as Record<string, unknown>;
  const num = (k: string, [min, max]: readonly [number, number]) =>
    typeof x[k] === "number" && inRange(x[k] as number, [min, max]);
  return (
    directionOptions.some((d) => d.key === x.direction) &&
    (x.sex === "female" || x.sex === "male") &&
    num("ageYears", [18, limits.ageYears[1]]) &&
    num("heightCm", limits.heightCm) &&
    num("weightKg", limits.weightKg) &&
    num("targetWeightKg", limits.weightKg) &&
    activityOptions.some((a) => a.key === x.activity) &&
    paces.includes(x.pace as Pace) &&
    (x.units === "us" || x.units === "metric")
  );
}
