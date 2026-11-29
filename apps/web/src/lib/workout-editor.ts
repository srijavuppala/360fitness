import {
  validateRoutine,
  validateWorkouts,
  emptyWorkouts,
  workoutNumber,
  type WorkoutExercise,
  type WorkoutRoutine,
  type WorkoutSet,
  type ActiveWorkout,
} from "../../../mobile/src/domain/workouts";

type SetDraft = Omit<WorkoutSet, "reps" | "weight" | "seconds"> & {
  reps: string;
  weight: string;
  seconds: string;
};
export type ExerciseDraft = Omit<WorkoutExercise, "sets" | "restSeconds"> & {
  sets: SetDraft[];
  restSeconds: string;
};
export type WorkoutDraft = Omit<WorkoutRoutine, "exercises"> & {
  exercises: ExerciseDraft[];
};
export function toWorkoutDraft(routine: WorkoutRoutine): WorkoutDraft {
  const text = (value: number | null) => (value === null ? "" : String(value));
  return {
    ...routine,
    exercises: routine.exercises.map((exercise) => ({
      ...exercise,
      restSeconds: String(exercise.restSeconds),
      sets: exercise.sets.map((set) => ({
        ...set,
        reps: text(set.reps),
        weight: text(set.weight),
        seconds: text(set.seconds),
      })),
    })),
  };
}
export function readWorkoutDraft(
  draft: WorkoutDraft,
  validate = true,
): WorkoutRoutine {
  const routine: WorkoutRoutine = {
    ...draft,
    name: draft.name.trim(),
    exercises: draft.exercises.map((exercise) => {
      const rest = workoutNumber(exercise.restSeconds, true);
      if (rest === null || rest > 600)
        throw new Error("Enter rest from 0 to 600 seconds.");
      return {
        ...exercise,
        name: exercise.name.trim(),
        restSeconds: rest,
        sets: exercise.sets.map((set) => ({
          ...set,
          reps: workoutNumber(set.reps, true),
          weight: workoutNumber(set.weight),
          seconds: workoutNumber(set.seconds, true),
        })),
      };
    }),
  };
  if (validate) validateRoutine(routine);
  return routine;
}
export type SessionDraftCache = {
  version: 1;
  base: string;
  draft: WorkoutDraft;
};
/** Recover the original session snapshot even after it was finished elsewhere. */
export function recoverSessionBase(
  raw: string,
  sessionId: string,
): ActiveWorkout {
  const cache = parseSessionDraft(raw, sessionId);
  const active: unknown = JSON.parse(cache.base);
  const data = { ...emptyWorkouts(), active };
  validateWorkouts(data);
  if (data.active?.id !== sessionId)
    throw new Error("Draft session does not match.");
  return data.active;
}
export function parseSessionDraft(
  raw: string,
  sessionId: string,
): SessionDraftCache {
  if (raw.length > 500_000) throw new Error("This workout draft is too large.");
  const value = JSON.parse(raw) as SessionDraftCache;
  const d = value?.draft;
  const string = (v: unknown, max = 100): v is string =>
    typeof v === "string" && v.length <= max;
  if (
    value.version !== 1 ||
    !string(value.base, 500_000) ||
    !d ||
    d.id !== sessionId ||
    !string(d.name) ||
    !["kg", "lb"].includes(d.unit) ||
    !Array.isArray(d.exercises) ||
    d.exercises.length > 40 ||
    d.exercises.some(
      (e) =>
        !e ||
        !string(e.id) ||
        !string(e.name) ||
        !["strength", "duration"].includes(e.kind) ||
        !string(e.restSeconds, 20) ||
        !Array.isArray(e.sets) ||
        e.sets.length > 50 ||
        e.sets.some(
          (s) =>
            !s ||
            !string(s.id) ||
            typeof s.completed !== "boolean" ||
            !string(s.reps, 30) ||
            !string(s.weight, 30) ||
            !string(s.seconds, 30),
        ),
    )
  )
    throw new Error(
      "This unsaved workout draft could not be opened. Your saved session is unchanged.",
    );
  return value;
}
