/** The contract, answered by the 360 Fitness API over HTTP. */
import type { Api, AuthResult } from "./contract";
import type { Client } from "./http";
import { pageQuery, type Page } from "./pagination";
import type {
  Goals,
  HealthProfile,
  Meal,
  RecentFood,
  SavedWorkout,
  AccessEvent,
  MyData,
  Summary,
  User,
  WorkoutLog,
} from "./types";

export function createServerApi(request: Client): Api {
  const id = encodeURIComponent;
  return {
    auth: {
      register: (body) => request<AuthResult>("POST", "/auth/register", body),
      login: (body) => request<AuthResult>("POST", "/auth/login", body),
      google: (body) => request<AuthResult>("POST", "/auth/google", body),
      logout: () => request<void>("POST", "/auth/logout"),
    },
    account: {
      me: () => request<User>("GET", "/me"),
      update: (body) => request<User>("PATCH", "/me", body),
      remove: (password) => request<void>("DELETE", "/me", { password }),
      exportData: () => request<MyData>("GET", "/me/export"),
      activity: (req) =>
        request<Page<AccessEvent>>("GET", `/me/audit${pageQuery(req)}`),
    },
    goals: {
      get: () => request<Goals>("GET", "/goals"),
      save: (body) => request<Goals>("PUT", "/goals", body),
    },
    health: {
      get: () => request<HealthProfile | null>("GET", "/me/health"),
      save: (body) => request<HealthProfile>("PUT", "/me/health", body),
      remove: () => request<void>("DELETE", "/me/health"),
    },
    summary: {
      forDay: (date) => request<Summary>("GET", `/summary?date=${id(date)}`),
    },
    meals: {
      onDay: (date) => request<Meal[]>("GET", `/meals?date=${id(date)}`),
      history: (req) =>
        request<Page<Meal>>("GET", `/meals/history${pageQuery(req)}`),
      recent: () => request<RecentFood[]>("GET", "/meals/recent"),
      add: (body) => request<Meal>("POST", "/meals", body),
      update: (mealId, body) =>
        request<Meal>("PATCH", `/meals/${id(mealId)}`, body),
      remove: (mealId) => request<void>("DELETE", `/meals/${id(mealId)}`),
    },
    workouts: {
      list: (req) =>
        request<Page<SavedWorkout>>("GET", `/workouts${pageQuery(req)}`),
      get: (workoutId) =>
        request<SavedWorkout>("GET", `/workouts/${id(workoutId)}`),
      save: (body) => request<SavedWorkout>("POST", "/workouts", body),
      remove: (workoutId) =>
        request<void>("DELETE", `/workouts/${id(workoutId)}`),
    },
    workoutLogs: {
      inRange: (from, to) =>
        request<WorkoutLog[]>(
          "GET",
          `/workout-logs?from=${id(from)}&to=${id(to)}`,
        ),
      history: ({ status, ...req } = {}) =>
        request<Page<WorkoutLog>>(
          "GET",
          `/workout-logs/history${pageQuery(req, { status })}`,
        ),
      add: (body) => request<WorkoutLog>("POST", "/workout-logs", body),
      update: (logId, body) =>
        request<WorkoutLog>("PATCH", `/workout-logs/${id(logId)}`, body),
      remove: (logId) => request<void>("DELETE", `/workout-logs/${id(logId)}`),
    },
  };
}
