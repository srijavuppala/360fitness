/**
 * The shapes the server sends and accepts. Feature code imports them from
 * here, so the data layer never depends on a feature.
 */

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type Sex = "female" | "male";
export type ActivityLevel = "sitting" | "light" | "moderate" | "very";
export type Direction = "lose" | "maintain" | "gain";
export type Units = "us" | "metric";
/** kg a week, when losing or gaining. */
export type Pace = 0.25 | 0.5 | 0.75;

/** What a person tells us; weights and heights are always stored in kg and cm. */
export type GoalPlan = {
  direction: Direction;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  /** kg a week, when losing or gaining. */
  pace: Pace;
  units: Units;
};

export type Muscle =
  "Legs" | "Glutes" | "Core" | "Chest" | "Back" | "Shoulders" | "Arms";
export type Place = "home" | "gym" | "outdoors";
export type WorkoutGoal = "build-muscle" | "get-stronger" | "move-unwind";

export type Exercise = {
  name: string;
  muscle?: Muscle | string;
  sets: number;
  reps?: number;
  seconds?: number;
  tip?: string;
  /** Seconds of rest between this move's sets (default 45, 0 for none). */
  rest?: number;
  /** What to do during that rest, e.g. "Walk easy" or "Switch sides". */
  restNote?: string;
};

export type User = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  /** False for accounts that sign in without a password (Google, or the demo sample). */
  hasPassword?: boolean;
};

/** One line of "who opened or changed my record". */
export type AccessEvent = {
  at: string;
  action: string;
  target: string | null;
  status: number | string;
  by: string;
};

/** Everything stored about a person, as the download file holds it. */
export type MyData = Record<string, unknown>;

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
  /**
   * When the goal was last saved. Null until a new account saves its first
   * goal, which is how the app knows to show onboarding.
   */
  updatedAt?: string | null;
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
  goal: WorkoutGoal;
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

/** Health conditions a person may share (the same list the server accepts). */
export type Condition =
  | "Kidney-related condition"
  | "Diabetes (Type 1 / Type 2)"
  | "High blood pressure (Hypertension)"
  | "Liver-related condition"
  | "Thyroid-related condition"
  | "Heart-related condition"
  | "Other health condition"
  | "None of the above"
  | "Prefer not to disclose";

/** What a person chose to tell us about their health. */
export type HealthAnswers = {
  conditions: Condition[];
  /** A short note, only with "Other health condition". */
  conditionOther: string | null;
};

export type HealthProfile = HealthAnswers & {
  /** When the person first agreed to share these answers. */
  consentGivenAt: string;
  updatedAt: string;
};
