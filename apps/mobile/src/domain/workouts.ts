import { localDate, newId } from "./local-records";
import { validateFitnessTracking, type FitnessTracking } from "./fitness-goals";
import {
  catalogExercise,
  equipmentLevels,
  type Equipment,
} from "./exercise-catalog";

export type WeightUnit = "kg" | "lb";
export type WorkoutSet = {
  id: string;
  reps: number | null;
  weight: number | null;
  seconds: number | null;
  completed: boolean;
};
export type WorkoutExercise = {
  id: string;
  name: string;
  kind: "strength" | "duration";
  restSeconds: number;
  sets: WorkoutSet[];
};
export type WorkoutRoutine = {
  id: string;
  name: string;
  unit: WeightUnit;
  exercises: WorkoutExercise[];
};
export type WorkoutSchedule = {
  id: string;
  routineId: string;
  date: string;
  skipped: boolean;
};
type SessionBase = WorkoutRoutine & {
  routineId?: string;
  scheduleId?: string;
  date: string;
  startedAt: string;
  durationSeconds: number;
};
export type ActiveWorkout = SessionBase & {
  runningSince: string | null;
  restEndsAt: string | null;
  pausedRestSeconds: number;
};
export type WorkoutSession = SessionBase & { finishedAt: string };
export const coachGoals = ["strength", "muscle", "general"] as const;
export const coachLevels = ["beginner", "intermediate", "advanced"] as const;
export const coachFocuses = [
  "auto",
  "push",
  "pull",
  "legs",
  "upper",
  "lower",
  "full",
] as const;
export const coachMinutes = [20, 30, 45, 60, 75] as const;
export type CoachGoal = (typeof coachGoals)[number];
export type CoachLevel = (typeof coachLevels)[number];
export type CoachFocus = (typeof coachFocuses)[number];
export type PlanFocus = Exclude<CoachFocus, "auto">;
export type CoachNote = {
  reason: string;
  catalogId?: string;
  calibrating: boolean;
};
/** Today's generated workout. A plan, never a completed record. */
export type CoachPlan = {
  date: string;
  focus: PlanFocus;
  routine: WorkoutRoutine;
  notes: Record<string, CoachNote>;
  /** Set once the plan has been started as a session. */
  sessionId?: string;
};
export type CoachData = {
  version: 1;
  minutes: number;
  equipment: Equipment;
  level: CoachLevel;
  goal: CoachGoal;
  focus: CoachFocus;
  daysPerWeek: number;
  /** Catalog ids the person asked not to be recommended. */
  excluded: string[];
  plan?: CoachPlan;
};
export type WorkoutData = {
  version: 1;
  unit: WeightUnit;
  routines: WorkoutRoutine[];
  schedule: WorkoutSchedule[];
  sessions: WorkoutSession[];
  active?: ActiveWorkout;
  tracking?: FitnessTracking;
  coach?: CoachData;
};

export function emptyWorkouts(): WorkoutData {
  return { version: 1, unit: "kg", routines: [], schedule: [], sessions: [] };
}
function fail(message: string): never {
  throw new Error(message);
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function text(value: unknown, max = 100): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= max;
}
function id(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}
function number(value: unknown, max: number, integer = false): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= max &&
    (!integer || Number.isInteger(value))
  );
}
function timestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}
export function validWorkoutDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T12:00:00`);
  return (
    Number.isFinite(date.getTime()) &&
    localDate(date) === value &&
    value >= "1900-01-01" &&
    value <= "2200-12-31"
  );
}
function unique(items: { id: string }[]) {
  if (new Set(items.map((item) => item.id)).size !== items.length)
    fail("Duplicate workout records could not be opened.");
}
function list(value: unknown, max: number): value is unknown[] {
  return Array.isArray(value) && value.length <= max;
}
function validateExercise(value: unknown): asserts value is WorkoutExercise {
  if (
    !object(value) ||
    !id(value.id) ||
    !text(value.name) ||
    !["strength", "duration"].includes(String(value.kind)) ||
    !number(value.restSeconds, 600, true) ||
    !list(value.sets, 50) ||
    !value.sets.length
  )
    fail("Each exercise needs a name, 1–50 sets and 0–600 seconds rest.");
  for (const set of value.sets) {
    if (
      !object(set) ||
      !id(set.id) ||
      typeof set.completed !== "boolean" ||
      (set.reps !== null && !number(set.reps, 1000, true)) ||
      (set.weight !== null && !number(set.weight, 10000)) ||
      (set.seconds !== null && !number(set.seconds, 86400, true))
    )
      fail(
        "Use whole reps (1–1,000), a load from 0–10,000 or a duration up to 24 hours.",
      );
    if (value.kind === "strength" && set.seconds !== null)
      fail("Strength exercises use reps and load.");
    if (value.kind === "duration" && (set.reps !== null || set.weight !== null))
      fail("Timed exercises use duration only.");
    if (
      set.completed &&
      !(value.kind === "strength"
        ? typeof set.reps === "number" && set.reps > 0
        : typeof set.seconds === "number" && set.seconds > 0)
    )
      fail("Enter reps or a duration before completing this set.");
  }
  unique(value.sets as WorkoutSet[]);
}
export function validateRoutine(
  value: unknown,
): asserts value is WorkoutRoutine {
  if (
    !object(value) ||
    !id(value.id) ||
    !text(value.name) ||
    !["kg", "lb"].includes(String(value.unit)) ||
    !list(value.exercises, 40) ||
    !value.exercises.length
  )
    fail("Name your workout and add 1–40 exercises.");
  value.exercises.forEach(validateExercise);
  unique(value.exercises as WorkoutExercise[]);
}
function validateSession(value: unknown, active: boolean) {
  validateRoutine(value);
  const session = value as unknown as Record<string, unknown>;
  if (
    !validWorkoutDate(session.date) ||
    !timestamp(session.startedAt) ||
    !number(session.durationSeconds, 604800, true) ||
    (session.routineId !== undefined && !id(session.routineId)) ||
    (session.scheduleId !== undefined && !id(session.scheduleId))
  )
    fail("This saved workout has an invalid date or duration.");
  if (active) {
    if (
      (session.runningSince !== null && !timestamp(session.runningSince)) ||
      (session.restEndsAt !== null && !timestamp(session.restEndsAt)) ||
      !number(session.pausedRestSeconds, 600, true) ||
      (session.runningSince === null && session.restEndsAt !== null) ||
      (session.runningSince !== null && session.pausedRestSeconds !== 0)
    )
      fail("This workout timer could not be opened.");
  } else if (
    !timestamp(session.finishedAt) ||
    Date.parse(session.finishedAt) < Date.parse(session.startedAt) ||
    session.durationSeconds <= 0 ||
    !workoutSummary(value).sets
  )
    fail("This completed workout has no completed sets or duration.");
}
export function validateCoach(value: unknown): asserts value is CoachData {
  if (
    !object(value) ||
    value.version !== 1 ||
    !(coachMinutes as readonly unknown[]).includes(value.minutes) ||
    !(equipmentLevels as readonly unknown[]).includes(value.equipment) ||
    !(coachLevels as readonly unknown[]).includes(value.level) ||
    !(coachGoals as readonly unknown[]).includes(value.goal) ||
    !(coachFocuses as readonly unknown[]).includes(value.focus) ||
    !number(value.daysPerWeek, 7, true) ||
    value.daysPerWeek < 1 ||
    !list(value.excluded, 100) ||
    value.excluded.some((item) => !id(item) || !catalogExercise(item as string))
  )
    fail("Saved coach settings could not be opened.");
  if (value.plan === undefined) return;
  const plan = value.plan;
  if (
    !object(plan) ||
    !validWorkoutDate(plan.date) ||
    !(coachFocuses as readonly unknown[]).includes(plan.focus) ||
    plan.focus === "auto" ||
    (plan.sessionId !== undefined && !id(plan.sessionId)) ||
    !object(plan.notes)
  )
    fail("Today’s planned workout could not be opened.");
  validateRoutine(plan.routine);
  const routine = plan.routine as WorkoutRoutine;
  if (routine.exercises.some((e) => e.sets.some((set) => set.completed)))
    fail("A planned workout cannot contain completed sets.");
  const notes = plan.notes as Record<string, unknown>;
  for (const [key, note] of Object.entries(notes))
    if (
      !routine.exercises.some((exercise) => exercise.id === key) ||
      !object(note) ||
      typeof note.reason !== "string" ||
      note.reason.length > 200 ||
      typeof note.calibrating !== "boolean" ||
      (note.catalogId !== undefined && !catalogExercise(String(note.catalogId)))
    )
      fail("Today’s planned workout could not be opened.");
}
export function validateWorkouts(value: unknown): asserts value is WorkoutData {
  if (
    !object(value) ||
    value.version !== 1 ||
    !["kg", "lb"].includes(String(value.unit)) ||
    !list(value.routines, 100) ||
    !list(value.schedule, 3000) ||
    !list(value.sessions, 5000)
  )
    fail(
      "Saved workouts could not be opened. Your data has not been replaced.",
    );
  value.routines.forEach(validateRoutine);
  if (value.tracking !== undefined) validateFitnessTracking(value.tracking);
  if (value.coach !== undefined) validateCoach(value.coach);
  unique(value.routines as WorkoutRoutine[]);
  for (const routine of value.routines as WorkoutRoutine[]) {
    if (
      routine.exercises.some((exercise) =>
        exercise.sets.some((set) => set.completed),
      )
    )
      fail("A routine is a plan, not a completed workout.");
  }
  for (const slot of value.schedule) {
    if (
      !object(slot) ||
      !id(slot.id) ||
      !id(slot.routineId) ||
      !validWorkoutDate(slot.date) ||
      typeof slot.skipped !== "boolean" ||
      !(value.routines as WorkoutRoutine[]).some(
        (routine) => routine.id === slot.routineId,
      )
    )
      fail("This planned workout could not be opened.");
  }
  unique(value.schedule as WorkoutSchedule[]);
  value.sessions.forEach((session) => validateSession(session, false));
  unique(value.sessions as WorkoutSession[]);
  const scheduled = (value.sessions as WorkoutSession[]).flatMap((session) =>
    session.scheduleId ? [session.scheduleId] : [],
  );
  if (new Set(scheduled).size !== scheduled.length)
    fail("A planned workout has duplicate completed sessions.");
  if (value.active !== undefined) {
    validateSession(value.active, true);
    const active = value.active as ActiveWorkout;
    if (
      (value.sessions as WorkoutSession[]).some(
        (session) =>
          session.id === active.id ||
          (!!active.scheduleId && active.scheduleId === session.scheduleId),
      )
    )
      fail("This workout has already been completed.");
  }
}
function checked(data: WorkoutData): WorkoutData {
  validateWorkouts(data);
  return data;
}
function copyExercises(
  exercises: WorkoutExercise[],
  reset = false,
): WorkoutExercise[] {
  return exercises.map((exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => ({
      ...set,
      completed: reset ? false : set.completed,
    })),
  }));
}
export function saveRoutine(
  data: WorkoutData,
  routine: WorkoutRoutine,
): WorkoutData {
  validateRoutine(routine);
  const saved = {
    ...routine,
    exercises: copyExercises(routine.exercises, true),
  };
  return checked({
    ...data,
    unit: routine.unit,
    routines: [
      ...data.routines.filter((item) => item.id !== routine.id),
      saved,
    ],
  });
}
export function duplicateRoutine(
  data: WorkoutData,
  routineId: string,
): WorkoutData {
  const routine =
    data.routines.find((item) => item.id === routineId) ??
    fail("This routine is no longer available.");
  return saveRoutine(data, {
    ...routine,
    id: newId(),
    name: `${routine.name.slice(0, 90)} copy`,
    exercises: routine.exercises.map((exercise) => ({
      ...exercise,
      id: newId(),
      sets: exercise.sets.map((set) => ({ ...set, id: newId() })),
    })),
  });
}
export function deleteRoutine(
  data: WorkoutData,
  routineId: string,
): WorkoutData {
  const removed = data.schedule
    .filter((slot) => slot.routineId === routineId)
    .map((slot) => slot.id);
  return checked({
    ...data,
    routines: data.routines.filter((item) => item.id !== routineId),
    schedule: data.schedule.filter((slot) => slot.routineId !== routineId),
    active:
      data.active && removed.includes(data.active.scheduleId ?? "")
        ? { ...data.active, scheduleId: undefined }
        : data.active,
  });
}
export function scheduleWorkout(
  data: WorkoutData,
  routineId: string,
  date: string,
  operationId = newId(),
): WorkoutData {
  if (!validWorkoutDate(date)) fail("Choose a valid date.");
  const existing = data.schedule.find((slot) => slot.id === operationId);
  if (existing) {
    if (existing.routineId !== routineId || existing.date !== date)
      fail("This calendar save has already been used. Open the plan again.");
    return data;
  }
  return checked({
    ...data,
    schedule: [
      ...data.schedule,
      { id: operationId, routineId, date, skipped: false },
    ],
  });
}
function editableSchedule(
  data: WorkoutData,
  scheduleId: string,
): WorkoutSchedule {
  if (
    data.active?.scheduleId === scheduleId ||
    data.sessions.some((session) => session.scheduleId === scheduleId)
  )
    fail("This workout has started. Review its session instead.");
  return (
    data.schedule.find((slot) => slot.id === scheduleId) ??
    fail("This planned workout is no longer available.")
  );
}
export function rescheduleWorkout(
  data: WorkoutData,
  scheduleId: string,
  date: string,
): WorkoutData {
  editableSchedule(data, scheduleId);
  return checked({
    ...data,
    schedule: data.schedule.map((slot) =>
      slot.id === scheduleId ? { ...slot, date } : slot,
    ),
  });
}
export function skipSchedule(
  data: WorkoutData,
  scheduleId: string,
  skipped: boolean,
): WorkoutData {
  editableSchedule(data, scheduleId);
  return checked({
    ...data,
    schedule: data.schedule.map((slot) =>
      slot.id === scheduleId ? { ...slot, skipped } : slot,
    ),
  });
}
export function removeSchedule(
  data: WorkoutData,
  scheduleId: string,
): WorkoutData {
  editableSchedule(data, scheduleId);
  return checked({
    ...data,
    schedule: data.schedule.filter((slot) => slot.id !== scheduleId),
  });
}
export function startWorkout(
  data: WorkoutData,
  routineId: string,
  date: string,
  now = new Date(),
  scheduleId?: string,
): WorkoutData {
  if (data.active) fail("Resume or discard your current workout first.");
  const routine =
    data.routines.find((item) => item.id === routineId) ??
    fail("Choose a saved routine.");
  if (scheduleId) {
    const slot = editableSchedule(data, scheduleId);
    if (slot.skipped || slot.routineId !== routineId || slot.date !== date)
      fail("Choose an available planned workout.");
  }
  return checked({
    ...data,
    active: {
      ...routine,
      exercises: copyExercises(routine.exercises, true),
      id: newId(),
      routineId,
      ...(scheduleId ? { scheduleId } : {}),
      date,
      startedAt: now.toISOString(),
      runningSince: now.toISOString(),
      durationSeconds: 0,
      restEndsAt: null,
      pausedRestSeconds: 0,
    },
  });
}
export function updateActive(
  data: WorkoutData,
  session: ActiveWorkout,
): WorkoutData {
  if (!data.active || data.active.id !== session.id)
    fail("This workout is no longer active.");
  return checked({
    ...data,
    active: {
      ...data.active,
      name: session.name,
      exercises: copyExercises(session.exercises),
    },
  });
}
export function elapsedSeconds(
  session: ActiveWorkout,
  now = new Date(),
): number {
  return (
    session.durationSeconds +
    (session.runningSince
      ? Math.max(
          0,
          Math.floor((now.getTime() - Date.parse(session.runningSince)) / 1000),
        )
      : 0)
  );
}
export function restSecondsLeft(
  session: ActiveWorkout,
  now = new Date(),
): number {
  return session.runningSince === null
    ? session.pausedRestSeconds
    : session.restEndsAt
      ? Math.max(
          0,
          Math.ceil((Date.parse(session.restEndsAt) - now.getTime()) / 1000),
        )
      : 0;
}
export function pauseWorkout(data: WorkoutData, now = new Date()): WorkoutData {
  const active = data.active ?? fail("There is no active workout.");
  if (active.runningSince === null) return data;
  return checked({
    ...data,
    active: {
      ...active,
      durationSeconds: elapsedSeconds(active, now),
      pausedRestSeconds: restSecondsLeft(active, now),
      runningSince: null,
      restEndsAt: null,
    },
  });
}
export function resumeWorkout(
  data: WorkoutData,
  now = new Date(),
): WorkoutData {
  const active = data.active ?? fail("There is no active workout.");
  if (active.runningSince !== null) return data;
  return checked({
    ...data,
    active: {
      ...active,
      runningSince: now.toISOString(),
      restEndsAt: active.pausedRestSeconds
        ? new Date(
            now.getTime() + active.pausedRestSeconds * 1000,
          ).toISOString()
        : null,
      pausedRestSeconds: 0,
    },
  });
}
export function completeSet(
  data: WorkoutData,
  exerciseId: string,
  setId: string,
  completed: boolean,
  now = new Date(),
): WorkoutData {
  const active = data.active ?? fail("There is no active workout.");
  const exercise =
    active.exercises.find((item) => item.id === exerciseId) ??
    fail("Exercise no longer exists.");
  if (!exercise.sets.some((set) => set.id === setId))
    fail("Set no longer exists.");
  const next = updateActive(data, {
    ...active,
    exercises: active.exercises.map((item) =>
      item.id === exerciseId
        ? {
            ...item,
            sets: item.sets.map((set) =>
              set.id === setId ? { ...set, completed } : set,
            ),
          }
        : item,
    ),
  });
  if (!completed) return next;
  return checked({
    ...next,
    active: {
      ...next.active!,
      restEndsAt:
        active.runningSince && exercise.restSeconds
          ? new Date(now.getTime() + exercise.restSeconds * 1000).toISOString()
          : null,
      pausedRestSeconds:
        active.runningSince === null ? exercise.restSeconds : 0,
    },
  });
}
export function clearRest(data: WorkoutData): WorkoutData {
  if (!data.active) return data;
  return {
    ...data,
    active: { ...data.active, restEndsAt: null, pausedRestSeconds: 0 },
  };
}
export function finishWorkout(
  data: WorkoutData,
  sessionId: string,
  duration: number,
  now = new Date(),
): WorkoutData {
  if (data.sessions.some((session) => session.id === sessionId)) return data;
  const active = data.active;
  if (!active || active.id !== sessionId)
    fail("This workout is no longer active.");
  if (!workoutSummary(active).sets)
    fail(
      "Complete at least one set before finishing, or discard this workout.",
    );
  if (!number(duration, 604800, true) || duration <= 0)
    fail("Enter an actual duration greater than zero, up to 10,080 minutes.");
  const {
    runningSince: _running,
    restEndsAt: _rest,
    pausedRestSeconds: _paused,
    ...snapshot
  } = active;
  return checked({
    ...data,
    active: undefined,
    sessions: [
      {
        ...snapshot,
        exercises: copyExercises(active.exercises),
        durationSeconds: duration,
        finishedAt: now.toISOString(),
      },
      ...data.sessions,
    ],
  });
}
export function discardWorkout(data: WorkoutData): WorkoutData {
  return { ...data, active: undefined };
}
export function deleteSession(
  data: WorkoutData,
  sessionId: string,
): WorkoutData {
  return checked({
    ...data,
    sessions: data.sessions.filter((session) => session.id !== sessionId),
  });
}
export function setWorkoutUnit(
  data: WorkoutData,
  unit: WeightUnit,
): WorkoutData {
  return checked({
    ...data,
    unit,
    routines: data.routines.map((routine) => convertRoutineUnit(routine, unit)),
    active: data.active ? convertRoutineUnit(data.active, unit) : undefined,
  });
}
export function convertRoutineUnit<T extends WorkoutRoutine>(
  routine: T,
  unit: WeightUnit,
): T {
  if (routine.unit === unit) return routine;
  return {
    ...routine,
    unit,
    exercises: routine.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({
        ...set,
        weight:
          set.weight === null
            ? null
            : Math.round(
                set.weight *
                  (unit === "lb" ? 2.2046226218 : 1 / 2.2046226218) *
                  100,
              ) / 100,
      })),
    })),
  };
}
export function repeatWorkout(
  data: WorkoutData,
  sessionId: string,
  date: string,
  now = new Date(),
): WorkoutData {
  if (data.active) fail("Resume or discard your current workout first.");
  const session =
    data.sessions.find((item) => item.id === sessionId) ??
    fail("Choose an available workout log.");
  return checked({
    ...data,
    active: {
      id: newId(),
      name: session.name,
      unit: session.unit,
      exercises: copyExercises(session.exercises, true),
      ...(session.routineId ? { routineId: session.routineId } : {}),
      date,
      startedAt: now.toISOString(),
      durationSeconds: 0,
      runningSince: now.toISOString(),
      restEndsAt: null,
      pausedRestSeconds: 0,
    },
  });
}
export function workoutSummary(workout: WorkoutRoutine) {
  let sets = 0,
    reps = 0,
    volume = 0,
    timedSeconds = 0;
  for (const exercise of workout.exercises)
    for (const set of exercise.sets) {
      if (!set.completed) continue;
      sets++;
      if (exercise.kind === "strength") {
        reps += set.reps ?? 0;
        volume += (set.reps ?? 0) * (set.weight ?? 0);
      } else timedSeconds += set.seconds ?? 0;
    }
  return { sets, reps, volume: Math.round(volume * 100) / 100, timedSeconds };
}
export function workoutWeek(date: string): string[] {
  if (!validWorkoutDate(date)) fail("Choose a valid date.");
  const day = new Date(`${date}T12:00:00`);
  const monday = day.getDate() - ((day.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, offset) =>
    localDate(new Date(day.getFullYear(), day.getMonth(), monday + offset, 12)),
  );
}
export function changeWeek(date: string, direction: number): string {
  if (!validWorkoutDate(date)) fail("Choose a valid date.");
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() + direction * 7);
  return localDate(day);
}
export function newExercise(
  name = "",
  kind: WorkoutExercise["kind"] = "strength",
): WorkoutExercise {
  return {
    id: newId(),
    name,
    kind,
    restSeconds: kind === "strength" ? 60 : 0,
    sets: [
      {
        id: newId(),
        reps: kind === "strength" ? 10 : null,
        weight: null,
        seconds: kind === "duration" ? 60 : null,
        completed: false,
      },
    ],
  };
}
/** Empty means unknown; reject malformed numeric strings instead of coercing them. */
export function workoutNumber(value: string, integer = false): number | null {
  if (!value.trim()) return null;
  if (!(integer ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(value.trim()))
    fail(
      integer
        ? "Enter a whole number."
        : "Enter a positive number with up to two decimal places.",
    );
  return Number(value.trim());
}
export function formatWorkoutTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
