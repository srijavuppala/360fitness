import type { MealType } from "./nutrition";
import type { Exercise, Goal, Place } from "./workouts";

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
};

export type NewMeal = Omit<Meal, "id">;
export type RecentFood = Pick<
  Meal,
  "name" | "kcal" | "proteinG" | "carbsG" | "fatG"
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
