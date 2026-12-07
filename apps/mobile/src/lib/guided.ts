/**
 * Guided workout session: turns a plan into one step per set, with rest
 * between sets and between exercises, so a patient only ever sees what to
 * do right now.
 */
import type { Exercise } from "./workouts";

export const REST_BETWEEN_SETS = 45;
export const REST_BETWEEN_EXERCISES = 60;

export type WorkStep = {
  kind: "work";
  exercise: number;
  set: number;
  sets: number;
  name: string;
  muscle?: string;
  reps?: number;
  seconds?: number;
  tip?: string;
};

export type RestStep = { kind: "rest"; seconds: number; next: string };

export type SessionStep = WorkStep | RestStep;

export function buildSteps(exercises: Exercise[]): SessionStep[] {
  const steps: SessionStep[] = [];
  exercises.forEach((e, i) => {
    const sets = Math.max(1, e.sets);
    for (let set = 1; set <= sets; set++) {
      steps.push({
        kind: "work",
        exercise: i,
        set,
        sets,
        name: e.name,
        muscle: e.muscle,
        reps: e.seconds ? undefined : (e.reps ?? 10),
        seconds: e.seconds,
        tip: e.tip,
      });
      const lastSet = set === sets;
      const lastExercise = i === exercises.length - 1;
      if (lastSet && lastExercise) continue;
      steps.push({
        kind: "rest",
        seconds: lastSet ? REST_BETWEEN_EXERCISES : REST_BETWEEN_SETS,
        next: lastSet
          ? exercises[i + 1].name
          : `${e.name}, set ${set + 1} of ${sets}`,
      });
    }
  });
  return steps;
}

/** Seconds the step's timer starts at, or null when the patient taps Done. */
export function stepSeconds(step: SessionStep): number | null {
  return step.kind === "rest" ? step.seconds : (step.seconds ?? null);
}

/** Share of sets finished before step `index` (0 to 1). */
export function progressAt(steps: SessionStep[], index: number): number {
  const work = steps.filter((s) => s.kind === "work").length;
  if (!work) return 1;
  const done = steps.slice(0, index).filter((s) => s.kind === "work").length;
  return done / work;
}

/** "0:45", "12:05" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Whole minutes spent, at least 1, for the workout log. */
export function minutesSpent(startedAt: number, endedAt: number): number {
  return Math.max(1, Math.round((endedAt - startedAt) / 60000));
}
