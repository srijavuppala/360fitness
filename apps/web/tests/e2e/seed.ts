/** Fictional, validated guest workspace with yesterday's leg day. Usage: npx tsx tests/e2e/seed.ts */
import { emptyState, validateState } from "../../src/lib/model";
import { emptyWorkouts } from "../../../mobile/src/domain/workouts";
import { localDate } from "../../../mobile/src/domain/local-records";
const d = new Date();
d.setDate(d.getDate() - 1);
d.setHours(18, 0, 0, 0);
const date = localDate(d);
const sets = (r: number, w: number, k: string) =>
  [0, 1, 2].map((j) => ({
    id: `${k}${j}`,
    reps: r,
    weight: w,
    seconds: null,
    completed: true,
  }));
const state = validateState({
  ...emptyState(),
  profile: { ...emptyState().profile, name: "QA Tester" },
  workouts: {
    ...emptyWorkouts(),
    sessions: [
      {
        id: "web-seed-1",
        name: "Leg day",
        unit: "kg",
        date,
        startedAt: new Date(d.getTime() - 3600_000).toISOString(),
        finishedAt: d.toISOString(),
        durationSeconds: 3000,
        exercises: [
          {
            id: "w1",
            name: "Barbell back squat",
            kind: "strength",
            restSeconds: 90,
            sets: sets(8, 60, "a"),
          },
          {
            id: "w2",
            name: "Romanian deadlift",
            kind: "strength",
            restSeconds: 90,
            sets: sets(10, 50, "b"),
          },
          {
            id: "w3",
            name: "Machine leg press",
            kind: "strength",
            restSeconds: 90,
            sets: sets(10, 100, "c"),
          },
        ],
      },
    ],
  },
});
process.stdout.write(JSON.stringify(state));
