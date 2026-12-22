/** Short lines for the two Today cards that open the Train and Meals tabs. */
import type { Meal } from "../../../api/types";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** e.g. "2 of 3 workouts this week". */
export function workoutsLine(done: number, target: number): string {
  return `${done} of ${plural(target, "workout", "workouts")} this week`;
}

/** What is logged for the day, e.g. "3 foods logged, 640 kcal". */
export function mealsLine(
  meals: Pick<Meal, "kcal">[],
  isToday: boolean,
): string {
  if (meals.length === 0)
    return isToday
      ? "Nothing logged yet today."
      : "Nothing logged for this day.";
  const kcal = Math.round(meals.reduce((sum, m) => sum + m.kcal, 0));
  return `${plural(meals.length, "food", "foods")} logged, ${kcal.toLocaleString("en-US")} kcal`;
}
