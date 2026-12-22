/**
 * Every call the app makes, in one typed contract. The server client and the
 * on-device demo both implement it, so screens never know which one they use.
 */
import type { Page, PageRequest } from "./pagination";
import type {
  Goals,
  HealthAnswers,
  HealthProfile,
  Meal,
  NewMeal,
  RecentFood,
  SavedWorkout,
  AccessEvent,
  MyData,
  Summary,
  User,
  WorkoutLog,
} from "./types";

export type AuthResult = { token: string; user: User };
export type NewWorkout = Omit<SavedWorkout, "id">;
export type NewWorkoutLog = Omit<WorkoutLog, "id" | "doneAt">;
export type WorkoutLogChange = Partial<
  Pick<WorkoutLog, "status" | "date" | "minutes" | "title">
>;
export type LogHistoryRequest = PageRequest & {
  status?: WorkoutLog["status"];
};

export type Api = {
  auth: {
    register(body: {
      email: string;
      password: string;
      name: string;
    }): Promise<AuthResult>;
    login(body: { email: string; password: string }): Promise<AuthResult>;
    google(body: { idToken: string }): Promise<AuthResult>;
    logout(): Promise<void>;
  };
  account: {
    me(): Promise<User>;
    update(body: { name: string }): Promise<User>;
    remove(password: string): Promise<void>;
    /** Everything stored about this person, to download. */
    exportData(): Promise<MyData>;
    /** Who opened or changed this person's record, newest first. */
    activity(req?: PageRequest): Promise<Page<AccessEvent>>;
  };
  goals: {
    get(): Promise<Goals>;
    save(body: Goals): Promise<Goals>;
  };
  health: {
    /** The health conditions this person shared, or null if none yet. */
    get(): Promise<HealthProfile | null>;
    save(body: HealthAnswers): Promise<HealthProfile>;
    /** Removes every health answer. Goals, meals and workouts stay. */
    remove(): Promise<void>;
  };
  summary: {
    /** The day's totals and its week, for Today and Diary. */
    forDay(date: string): Promise<Summary>;
  };
  meals: {
    onDay(date: string): Promise<Meal[]>;
    /** Every meal, newest day first, a page at a time. */
    history(req?: PageRequest): Promise<Page<Meal>>;
    recent(): Promise<RecentFood[]>;
    add(body: NewMeal): Promise<Meal>;
    update(id: string, body: Partial<NewMeal>): Promise<Meal>;
    remove(id: string): Promise<void>;
  };
  workouts: {
    /** Saved workouts, newest first, a page at a time. */
    list(req?: PageRequest): Promise<Page<SavedWorkout>>;
    get(id: string): Promise<SavedWorkout>;
    save(body: NewWorkout): Promise<SavedWorkout>;
    remove(id: string): Promise<void>;
  };
  workoutLogs: {
    /** Sessions between two dates, oldest first (at most 92 days). */
    inRange(from: string, to: string): Promise<WorkoutLog[]>;
    /** Past sessions, newest first, a page at a time. */
    history(req?: LogHistoryRequest): Promise<Page<WorkoutLog>>;
    add(body: NewWorkoutLog): Promise<WorkoutLog>;
    update(id: string, body: WorkoutLogChange): Promise<WorkoutLog>;
    remove(id: string): Promise<void>;
  };
};
