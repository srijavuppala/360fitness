import { z } from "zod";

const isRealDate = (value: string) => {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

/** A calendar day in the person's own time zone, as YYYY-MM-DD. */
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date")
  .refine(isRealDate, "Use a real date");

const text = (max: number) => z.string().trim().min(1).max(max);
const grams = z.number().min(0).max(1000).nullable().optional();

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const password = z.string().min(8, "Use at least 8 characters").max(200);

export const registerBody = z.object({
  email,
  password,
  name: text(60),
});
export const loginBody = z.object({
  email,
  password: z.string().min(1).max(200),
});
export const deleteAccountBody = z.object({
  password: z.string().min(1).max(200),
});
export const profileBody = z.object({ name: text(60) });

/** The inputs behind a worked-out goal. Same ranges as the app's planner. */
export const goalPlan = z
  .object({
    direction: z.enum(["lose", "maintain", "gain"]),
    sex: z.enum(["female", "male"]),
    ageYears: z.number().min(18).max(100),
    heightCm: z.number().min(120).max(230),
    weightKg: z.number().min(30).max(300),
    targetWeightKg: z.number().min(30).max(300),
    activity: z.enum(["sitting", "light", "moderate", "very"]),
    pace: z.union([z.literal(0.25), z.literal(0.5), z.literal(0.75)]),
    units: z.enum(["us", "metric"]),
  })
  .strict();

export const goalsBody = z.object({
  kcal: z.number().int().min(800).max(6000),
  proteinG: z.number().int().min(0).max(400),
  carbsG: z.number().int().min(0).max(800),
  fatG: z.number().int().min(0).max(300),
  workoutsPerWeek: z.number().int().min(0).max(14),
  note: z.string().trim().max(280).nullable().optional(),
  plan: goalPlan.nullable().optional(),
});

/**
 * Health conditions that may affect nutrition (same list as the app).
 * Only the answers a rule uses are kept; see apps/mobile/src/features/health.
 */
export const conditionOptions = [
  "Kidney-related condition",
  "Diabetes (Type 1 / Type 2)",
  "High blood pressure (Hypertension)",
  "Liver-related condition",
  "Thyroid-related condition",
  "Heart-related condition",
  "Other health condition",
  "None of the above",
  "Prefer not to disclose",
] as const;
const exclusiveConditions: readonly string[] = [
  "None of the above",
  "Prefer not to disclose",
];
const OTHER_CONDITION = "Other health condition";

/**
 * A person's health answers. Error messages never repeat what was sent,
 * so health answers can't leak into logs or error text.
 */
export const healthBody = z
  .object({
    conditions: z
      .array(z.enum(conditionOptions, { error: "Pick from the list" }), {
        error: "Pick from the list",
      })
      .min(1, "Pick at least one answer")
      .max(conditionOptions.length, "Pick each answer once"),
    conditionOther: z
      .string({ error: "Use a short note" })
      .trim()
      .min(1, "Use a short note")
      .max(100, "Keep the note under 100 characters")
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    const list = body.conditions;
    if (new Set(list).size !== list.length)
      ctx.addIssue({
        code: "custom",
        path: ["conditions"],
        message: "Pick each answer once",
      });
    if (list.length > 1 && list.some((c) => exclusiveConditions.includes(c)))
      ctx.addIssue({
        code: "custom",
        path: ["conditions"],
        message:
          "“None of the above” and “Prefer not to disclose” can't be picked with other answers",
      });
    if (body.conditionOther && !list.includes(OTHER_CONDITION))
      ctx.addIssue({
        code: "custom",
        path: ["conditionOther"],
        message: "Add a note only with “Other health condition”",
      });
  });

export const mealTypes = ["breakfast", "lunch", "dinner", "snack"] as const;
export const mealBody = z.object({
  date: day,
  mealType: z.enum(mealTypes),
  name: text(80),
  kcal: z.number().int().min(0).max(5000),
  proteinG: grams,
  carbsG: grams,
  fatG: grams,
  /** Id of the common food it came from, when picked from the app's list. */
  foodId: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{1,40}$/, "Use a food id from the list")
    .nullable()
    .optional(),
  /** Portions of that food, from a quarter to ten. */
  servings: z.number().min(0.25).max(10).nullable().optional(),
});
export const mealPatch = mealBody.partial();

export const exercise = z.object({
  name: text(80),
  muscle: z.string().trim().max(40).optional(),
  sets: z.number().int().min(1).max(20),
  reps: z.number().int().min(1).max(200).optional(),
  seconds: z.number().int().min(5).max(7200).optional(),
  tip: z.string().trim().max(200).optional(),
});
export const workoutBody = z.object({
  name: text(60),
  goal: z.enum(["build-muscle", "get-stronger", "move-unwind"]),
  place: z.enum(["home", "gym", "outdoors"]),
  minutes: z.number().int().min(5).max(240),
  exercises: z.array(exercise).min(1).max(20),
});

export const workoutLogBody = z.object({
  date: day,
  title: text(80),
  minutes: z.number().int().min(1).max(600),
  source: z.enum(["template", "custom", "quick"]),
  refId: z.string().trim().max(80).nullable().optional(),
  status: z.enum(["planned", "done"]),
});
export const workoutLogPatch = workoutLogBody
  .pick({ date: true, title: true, minutes: true, status: true })
  .partial();

export const careTeamBody = z.object({ email });
export const auditQuery = z.object({
  userId: z.string().trim().max(80).optional(),
});

export const dateQuery = z.object({ date: day });
/** Longest span a from/to list may cover; longer views page through history. */
export const MAX_RANGE_DAYS = 92;
const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
  86_400_000;
export const rangeQuery = z
  .object({ from: day, to: day })
  .refine((r) => r.to >= r.from, {
    message: "End on or after the start",
    path: ["to"],
  })
  .refine((r) => daysBetween(r.from, r.to) < MAX_RANGE_DAYS, {
    message: `Ask for ${MAX_RANGE_DAYS} days or fewer`,
    path: ["to"],
  });

/** Optional filter for the workout history list. */
export const logStatusQuery = z.object({
  status: z.enum(["planned", "done"]).optional(),
});
