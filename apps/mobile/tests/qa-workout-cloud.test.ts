/** QA suite: workout cloud backup serialization/restore (no network). */
import assert from "node:assert/strict";
import test from "node:test";
import {
  ensureTodayPlan,
  startCoachWorkout,
} from "../src/domain/workout-coach";
import {
  emptyWorkouts,
  saveRoutine,
  scheduleWorkout,
  type WorkoutData,
} from "../src/domain/workouts";
import {
  parseCloudWorkouts,
  restoreWorkouts,
  serializeWorkoutBackup,
  WORKOUT_PAYLOAD_LIMIT,
} from "../src/services/cloud/workout-repository";

const NOW = new Date("2026-11-28T12:00:00");
const doc = (payload: string, extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  revision: 1,
  generation: "a".repeat(20),
  payload,
  ...extra,
});
function withActivePlan(): WorkoutData {
  return startCoachWorkout(
    ensureTodayPlan({ data: emptyWorkouts(), now: NOW })!,
    NOW,
  );
}

test("TC-C01 backup strips the live session and today's plan but keeps settings", () => {
  const payload = JSON.parse(
    serializeWorkoutBackup(withActivePlan()),
  ) as WorkoutData;
  assert.equal(payload.active, undefined);
  assert.equal(payload.coach?.plan, undefined);
  assert.equal(payload.coach?.minutes, 45);
});
test("TC-C02 a valid cloud document round-trips", () => {
  const data = saveRoutine(emptyWorkouts(), {
    id: "r1",
    name: "Legs",
    unit: "kg",
    exercises: [
      {
        id: "e1",
        name: "Goblet squat",
        kind: "strength",
        restSeconds: 60,
        sets: [
          { id: "s1", reps: 10, weight: 12, seconds: null, completed: false },
        ],
      },
    ],
  });
  const parsed = parseCloudWorkouts(doc(serializeWorkoutBackup(data)));
  assert.deepEqual(parsed.workouts, data);
  assert.equal(parsed.revision, 1);
});
test("TC-C03 malformed cloud documents are rejected", () => {
  const good = serializeWorkoutBackup(emptyWorkouts());
  for (const bad of [
    null,
    doc(good, { schemaVersion: 2 }),
    doc(good, { revision: 0 }),
    doc(good, { revision: 1.5 }),
    doc(good, { generation: "short" }),
    doc("x".repeat(WORKOUT_PAYLOAD_LIMIT + 1)),
    doc(JSON.stringify({ ...emptyWorkouts(), version: 2 })),
  ])
    assert.throws(() => parseCloudWorkouts(bad));
});
test("TC-C04 cloud documents carrying an active session or plan are rejected", () => {
  const raw = JSON.stringify(withActivePlan());
  assert.throws(() => parseCloudWorkouts(doc(raw)), /could not be opened/);
});
test("TC-C05 restore keeps this device's in-progress workout and plan", () => {
  const local = withActivePlan();
  const restored = restoreWorkouts(
    local,
    JSON.parse(serializeWorkoutBackup(emptyWorkouts())),
  );
  assert.equal(restored.active?.id, local.active!.id);
  assert.equal(restored.coach?.plan?.sessionId, local.active!.id);
});
test("TC-C06 restore unlinks an active session whose calendar slot is gone", () => {
  let local = saveRoutine(emptyWorkouts(), {
    id: "r1",
    name: "Legs",
    unit: "kg",
    exercises: [
      {
        id: "e1",
        name: "Goblet squat",
        kind: "strength",
        restSeconds: 60,
        sets: [
          { id: "s1", reps: 10, weight: 12, seconds: null, completed: false },
        ],
      },
    ],
  });
  local = scheduleWorkout(local, "r1", "2026-11-28", "slot1");
  local = {
    ...local,
    active: {
      ...local.routines[0],
      id: "a1",
      routineId: "r1",
      scheduleId: "slot1",
      date: "2026-11-28",
      startedAt: NOW.toISOString(),
      durationSeconds: 0,
      runningSince: NOW.toISOString(),
      restEndsAt: null,
      pausedRestSeconds: 0,
    },
  };
  const restored = restoreWorkouts(local, emptyWorkouts());
  assert.equal(restored.active?.scheduleId, undefined);
});
test("TC-C07 oversized histories fail with a clear message instead of a partial upload", () => {
  const sessions = Array.from({ length: 5000 }, (_, i) => ({
    id: `s${i}`,
    name: "Big day ".repeat(10),
    unit: "kg" as const,
    date: "2026-11-01",
    startedAt: "2026-11-01T10:00:00.000Z",
    finishedAt: "2026-11-01T11:00:00.000Z",
    durationSeconds: 3600,
    exercises: [
      {
        id: `e${i}`,
        name: "Barbell back squat",
        kind: "strength" as const,
        restSeconds: 90,
        sets: Array.from({ length: 3 }, (_, j) => ({
          id: `x${i}-${j}`,
          reps: 8,
          weight: 60,
          seconds: null,
          completed: true,
        })),
      },
    ],
  }));
  assert.throws(
    () => serializeWorkoutBackup({ ...emptyWorkouts(), sessions }),
    /too large/,
  );
});
