import type { MealType } from "../features/nutrition/logic/nutrition";
import type { GoalPlan } from "../features/nutrition/logic/targets";
import type { Exercise, Goal, Place } from "../features/workouts/logic/workouts";

export type User = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  /** False for accounts that sign in without a password (Google, or the demo sample). */
  hasPassword?: boolean;
};

export type Goals = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  workoutsPerWeek: number;
  /** Optional note, for example a target agreed with a doctor. */
  note: string | null;
  /**
   * The goal the numbers were worked out from, or null when the person typed
   * them in (for example numbers from their doctor).
   */
  plan?: GoalPlan | null;
};

export type Meal = {
  id: string;
  date: string;
  mealType: MealType;
  name: string;
  kcal: number;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  /** The common food it was picked from, if any, so an edit can rescale it. */
  foodId?: string | null;
  /** How many portions of that food (1 = one serving as listed). */
  servings?: number | null;
};

export type NewMeal = Omit<Meal, "id">;
export type RecentFood = Pick<
  Meal,
  "name" | "kcal" | "proteinG" | "carbsG" | "fatG" | "foodId" | "servings"
>;

export type SavedWorkout = {
  id: string;
  name: string;
  goal: Goal;
  place: Place;
  minutes: number;
  exercises: Exercise[];
};

export type WorkoutLog = {
  id: string;
  date: string;
  title: string;
  minutes: number;
  source: "template" | "custom" | "quick";
  refId: string | null;
  status: "planned" | "done";
  doneAt: string | null;
};

export type Summary = {
  date: string;
  goals: Goals;
  eaten: { kcal: number; proteinG: number; carbsG: number; fatG: number };
  mealsCount: number;
  workoutsDone: number;
  week: {
    from: string;
    to: string;
    workoutsDone: number;
    workoutsPlanned: number;
    target: number;
    days: { date: string; kcal: number; workoutsDone: number }[];
  };
};
