import * as v from "./validation.ts";

/** A database row as node:sqlite returns it. */
export type Row = Record<string, unknown>;

/** Goals for an account that has never saved any. */
export const DEFAULT_GOALS = {
  kcal: 2000,
  proteinG: 100,
  carbsG: 250,
  fatG: 67,
  workoutsPerWeek: 3,
  note: null as string | null,
  plan: null,
};

/**
 * Turns database rows (snake_case, sealed text) into API objects
 * (camelCase, readable text). The only place that knows both shapes.
 */
export function mappers(open: (value: unknown) => string) {
  const openOrNull = (value: unknown) =>
    value === null || value === undefined ? null : open(value);
  /** The saved plan, or null if there is none or it can't be read. */
  const readPlan = (raw: unknown) => {
    if (typeof raw !== "string") return null;
    try {
      const parsed = v.goalPlan.safeParse(JSON.parse(open(raw)));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };
  return {
    toUser: (r: Row) => ({
      id: r.id,
      email: open(r.email),
      name: open(r.name),
      role: r.role ?? "patient",
      createdAt: r.created_at,
      hasPassword: true,
    }),
    toGoals: (r: Row | undefined) =>
      r
        ? {
            kcal: r.kcal,
            proteinG: r.protein_g,
            carbsG: r.carbs_g,
            fatG: r.fat_g,
            workoutsPerWeek: r.workouts_per_week,
            note: openOrNull(r.note),
            plan: readPlan(r.plan_json),
            updatedAt: r.updated_at,
          }
        : { ...DEFAULT_GOALS, updatedAt: null },
    toMeal: (r: Row) => ({
      id: r.id,
      date: r.date,
      mealType: r.meal_type,
      name: open(r.name),
      kcal: r.kcal,
      proteinG: r.protein_g ?? null,
      carbsG: r.carbs_g ?? null,
      fatG: r.fat_g ?? null,
      foodId: r.food_id ?? null,
      servings: r.servings ?? null,
      createdAt: r.created_at,
    }),
    toWorkout: (r: Row) => ({
      id: r.id,
      name: open(r.name),
      goal: r.goal,
      place: r.place,
      minutes: r.minutes,
      exercises: JSON.parse(open(r.exercises_json)),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }),
    toLog: (r: Row) => ({
      id: r.id,
      date: r.date,
      title: open(r.title),
      minutes: r.minutes,
      source: r.source,
      refId: r.ref_id ?? null,
      status: r.status,
      doneAt: r.done_at ?? null,
      createdAt: r.created_at,
    }),
  };
}

export type Mappers = ReturnType<typeof mappers>;
