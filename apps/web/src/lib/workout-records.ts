import {
  emptyWorkouts,
  validateWorkouts,
  type WorkoutData,
  type WorkoutRoutine,
  type WorkoutSession,
} from "../../../mobile/src/domain/workouts";
import { localDate } from "../../../mobile/src/domain/local-records";
import { validateState, type WebState } from "./model";

export function updateWorkouts(
  state: WebState,
  change: (data: WorkoutData) => WorkoutData,
): WebState {
  return validateState({
    ...state,
    workouts: change(state.workouts ?? emptyWorkouts()),
  });
}
export function recordFingerprint(value: unknown): string {
  if (value === undefined) return "undefined";
  if (Array.isArray(value))
    return `[${value.map(recordFingerprint).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => `${JSON.stringify(key)}:${recordFingerprint(item)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
/** Called inside the cloud transaction: a stale browser must not replace a newer session. */
export function assertRecordUnchanged(
  expected: unknown,
  actual: unknown,
): void {
  if (recordFingerprint(expected) !== recordFingerprint(actual))
    throw new Error(
      "This record changed on another device. Your edits are still here. Reload the latest workout before saving again.",
    );
}
export function correctWorkoutSession(
  data: WorkoutData,
  expected: WorkoutSession,
  routine: WorkoutRoutine,
  date: string,
  durationSeconds: number,
): WorkoutData {
  const current = data.sessions.find((session) => session.id === expected.id);
  assertRecordUnchanged(expected, current);
  if (date > localDate())
    throw new Error("A completed workout cannot be dated in the future.");
  const next = {
    ...data,
    sessions: data.sessions.map((session) =>
      session.id === expected.id
        ? {
            ...session,
            name: routine.name,
            unit: routine.unit,
            exercises: routine.exercises,
            date,
            durationSeconds,
          }
        : session,
    ),
  };
  validateWorkouts(next);
  return next;
}

export function assertActiveUnchanged(
  data: WorkoutData,
  id: string,
  base: string,
): void {
  if (
    !data.active ||
    data.active.id !== id ||
    recordFingerprint(data.active) !== base
  )
    throw new Error(
      "This session changed in another tab or device. Your entries are still here; review the saved session before continuing.",
    );
}
