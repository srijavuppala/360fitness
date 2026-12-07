export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export const mealTypes: { key: MealType; label: string }[] = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snack" },
];

export const mealTypeLabel = (t: MealType) =>
  mealTypes.find((m) => m.key === t)?.label ?? "Meal";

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

/** Reads a whole number typed by a person, ignoring spaces and "kcal". */
export function parseWhole(text: string): number | null {
  const cleaned = text.replace(/kcal|g/gi, "").trim();
  if (!/^\d{1,5}$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Optional grams: empty means unknown (null), not zero. */
export function parseGrams(text: string): number | null | "invalid" {
  const cleaned = text.replace(/g/gi, "").trim();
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
};

/** Starter ideas from the Lovable layout. Calories are rough; macros stay unknown until the person adds them. */
export const starterSuggestions: Suggestion[] = [
  { name: "Chickpea & avocado bowl", kcal: 420 },
  { name: "Homestyle dal & rice", kcal: 510 },
  { name: "Greek yogurt & honey", kcal: 220 },
  { name: "Protein shake", kcal: 180 },
];
