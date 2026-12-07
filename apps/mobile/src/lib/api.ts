import Constants from "expo-constants";
import { Platform } from "react-native";
import { createClient } from "./http";
import {
  localApi,
  setLocalToken,
  setLocalUnauthorizedHandler,
} from "./localApi";
import type {
  Goals,
  Meal,
  NewMeal,
  RecentFood,
  SavedWorkout,
  Summary,
  User,
  WorkoutLog,
} from "./types";

/**
 * Where the API runs. Set EXPO_PUBLIC_API_URL for a deployed server.
 * In development we reuse the computer address Expo is already serving from,
 * so a phone on the same Wi-Fi finds the API on port 4000 without setup.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
  if (devHost) return `http://${devHost}:4000`;
  if (Platform.OS === "web" && typeof window !== "undefined")
    return `http://${window.location.hostname}:4000`;
  return "http://localhost:4000";
}

export const API_URL = resolveApiUrl();

let token: string | null = null;
let onUnauthorized: ((message?: string) => void) | undefined;

/** Demo mode keeps every account and log on this device, for the public demo link. */
export const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO_MODE === "1";

export function setSessionToken(value: string | null) {
  token = value;
  setLocalToken(value);
}
export function setUnauthorizedHandler(handler: (message?: string) => void) {
  onUnauthorized = handler;
  setLocalUnauthorizedHandler(handler);
}

const request = createClient({
  baseUrl: API_URL,
  getToken: () => token,
  onUnauthorized: (message) => onUnauthorized?.(message),
});

type AuthResult = { token: string; user: User };

const serverApi = {
  register: (body: { email: string; password: string; name: string }) =>
    request<AuthResult>("POST", "/auth/register", body),
  login: (body: { email: string; password: string }) =>
    request<AuthResult>("POST", "/auth/login", body),
  google: (body: { idToken: string }) =>
    request<AuthResult>("POST", "/auth/google", body),
  logout: () => request<void>("POST", "/auth/logout"),
  me: () => request<User>("GET", "/me"),
  updateMe: (body: { name: string }) => request<User>("PATCH", "/me", body),
  deleteAccount: (password: string) =>
    request<void>("DELETE", "/me", { password }),

  goals: () => request<Goals>("GET", "/goals"),
  saveGoals: (body: Goals) => request<Goals>("PUT", "/goals", body),
  summary: (date: string) => request<Summary>("GET", `/summary?date=${date}`),

  meals: (date: string) => request<Meal[]>("GET", `/meals?date=${date}`),
  recentFoods: () => request<RecentFood[]>("GET", "/meals/recent"),
  addMeal: (body: NewMeal) => request<Meal>("POST", "/meals", body),
  updateMeal: (id: string, body: Partial<NewMeal>) =>
    request<Meal>("PATCH", `/meals/${id}`, body),
  deleteMeal: (id: string) => request<void>("DELETE", `/meals/${id}`),

  workouts: () => request<SavedWorkout[]>("GET", "/workouts"),
  saveWorkout: (body: Omit<SavedWorkout, "id">) =>
    request<SavedWorkout>("POST", "/workouts", body),
  deleteWorkout: (id: string) => request<void>("DELETE", `/workouts/${id}`),

  workoutLogs: (from: string, to: string) =>
    request<WorkoutLog[]>("GET", `/workout-logs?from=${from}&to=${to}`),
  addWorkoutLog: (body: Omit<WorkoutLog, "id" | "doneAt">) =>
    request<WorkoutLog>("POST", "/workout-logs", body),
  updateWorkoutLog: (
    id: string,
    body: Partial<Pick<WorkoutLog, "status" | "date" | "minutes" | "title">>,
  ) => request<WorkoutLog>("PATCH", `/workout-logs/${id}`, body),
  deleteWorkoutLog: (id: string) =>
    request<void>("DELETE", `/workout-logs/${id}`),
};

export const api: typeof serverApi = DEMO_MODE ? localApi : serverApi;
