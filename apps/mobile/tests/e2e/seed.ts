/**
 * Builds a fictional, validated browser-preview state for E2E runs.
 * Usage: npx tsx tests/e2e/seed.ts [empty|history] > seed.json
 */
import {
  completeProfileAnswers,
  initialState,
} from "../../src/domain/fixtures";
import {
  parseSavedState,
  localDate,
  type AppState,
} from "../../src/domain/meals";
import { emptyWorkouts, type WorkoutSession } from "../../src/domain/workouts";

const mode = process.argv[2] ?? "empty";
const today = new Date();
function daysAgo(n: number) {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  d.setHours(18, 0, 0, 0);
  return d;
}
function session(
  n: number,
  name: string,
  exercises: [string, number, number][],
): WorkoutSession {
  const at = daysAgo(n);
  return {
    id: `seed-${n}`,
    name,
    unit: "kg",
    date: localDate(at),
    startedAt: new Date(at.getTime() - 3600_000).toISOString(),
    finishedAt: at.toISOString(),
    durationSeconds: 3000,
    exercises: exercises.map(([exercise, reps, weight], i) => ({
      id: `seed-${n}-e${i}`,
      name: exercise,
      kind: "strength",
      restSeconds: 90,
      sets: [0, 1, 2].map((j) => ({
        id: `seed-${n}-e${i}-s${j}`,
        reps,
        weight,
        seconds: null,
        completed: true,
      })),
    })),
  };
}
const state: AppState = {
  ...initialState(),
  onboarding: "complete",
  profile: {
    version: 2,
    answers: completeProfileAnswers,
    updatedAt: new Date().toISOString(),
  },
  workouts: {
    ...emptyWorkouts(),
    sessions:
      mode === "history"
        ? [
            session(1, "Leg day", [
              ["Barbell back squat", 8, 60],
              ["Romanian deadlift", 10, 50],
              ["Machine leg press", 10, 100],
            ]),
            session(8, "Push day", [
              ["Barbell bench press", 12, 40],
              ["Dumbbell shoulder press", 10, 12],
            ]),
          ]
        : [],
  },
};
// Throws if the fixture would not load in the app.
parseSavedState(JSON.stringify(state));
process.stdout.write(JSON.stringify(state));
