import type { MealType } from "../../../api/types";

export type { MealType };

export const mealTypes: { key: MealType; label: string }[] = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snack" },
];

export const mealTypeLabel = (t: MealType) =>
  mealTypes.find((m) => m.key === t)?.label ?? "Meal";

/** "at breakfast", "at dinner", "for a snack": reads well after "your goal". */
export const mealPhrase = (t: MealType) =>
  t === "snack" ? "for a snack" : `at ${mealTypeLabel(t).toLowerCase()}`;

/**
 * A day's meals in the order people eat them (breakfast, lunch, dinner,
 * snacks), keeping the order they were logged within each meal.
 */
export function byMealType<T extends { mealType: MealType }>(meals: T[]): T[] {
  const rank = (t: MealType) => mealTypes.findIndex((m) => m.key === t);
  return meals
    .map((meal, i) => ({ meal, i }))
    .sort((a, b) => rank(a.meal.mealType) - rank(b.meal.mealType) || a.i - b.i)
    .map((x) => x.meal);
}

/** Picks a sensible meal slot from the time of day, so logging needs one less tap. */
export function defaultMealType(
  hour: number = new Date().getHours(),
): MealType {
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 22) return "dinner";
  return "snack";
}

/** Share of a goal reached, clamped to 0..1 (0 when there is no goal). */
export function progress(value: number, goal: number): number {
  if (!goal || goal <= 0) return 0;
  return Math.max(0, Math.min(1, value / goal));
}

/** Calories left today; negative means over the goal. */
export function remaining(eaten: number, goal: number): number {
  return Math.round(goal - eaten);
}

/**
 * Reads a whole number typed by a person. Spaces, thousands commas and a
 * unit ("kcal", "calories", "g", "grams", "min") are fine; a decimal is
 * rounded.
 */
export function parseWhole(text: string): number | null {
  const cleaned = text
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/k?cal(orie)?s?|grams?|minutes?|mins?|g/g, "")
    .trim();
  if (!/^\d{1,5}(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned));
}

/** Optional grams: empty means unknown (null), not zero. */
export function parseGrams(text: string): number | null | "invalid" {
  const cleaned = text
    .toLowerCase()
    .replace(/grams?|gms?|g/g, "")
    .trim();
  if (!cleaned) return null;
  if (!/^\d{1,4}(\.\d)?$/.test(cleaned)) return "invalid";
  return Number(cleaned);
}

export type Suggestion = {
  name: string;
  kcal: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  /** Set when it comes from the common foods list. */
  foodId?: string | null;
  servings?: number | null;
};

/** Rough share of the day's calories for each meal, to plan a day around. */
export const mealShare: Record<MealType, number> = {
  breakfast: 0.25,
  lunch: 0.35,
  dinner: 0.3,
  snack: 0.1,
};

/** About how many calories one meal can take, rounded to 10. */
export function mealBudget(goalKcal: number, mealType: MealType): number {
  return Math.round((goalKcal * mealShare[mealType]) / 10) * 10;
}

/** A calorie count written the same way everywhere: 1,030 not 1030. */
export const num = (n: number) => Math.round(n).toLocaleString("en-US");

/** "420 kcal left today", or "150 kcal over the goal today". */
export function leftText(left: number, when = "today"): string {
  const n = Math.round(left);
  return n >= 0
    ? `${num(n)} kcal left ${when}`
    : `${num(-n)} kcal over the goal ${when}`;
}

/** What one portion does to the day, said plainly. */
export function afterText(
  left: number,
  portionKcal: number,
  when = "today",
): string {
  const after = Math.round(left - portionKcal);
  return after >= 0
    ? `Leaves ${num(after)} kcal ${when === "today" ? "for today" : when}`
    : `Puts you ${num(-after)} kcal over the goal ${when}`;
}
