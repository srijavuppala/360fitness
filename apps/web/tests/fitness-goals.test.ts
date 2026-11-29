import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyState,
  recordMap,
  stateFromRecords,
  validateState,
  parseBackup,
} from "../src/lib/model";
import { emptyWorkouts } from "../../mobile/src/domain/workouts";
import {
  saveFitnessGoals,
  logWeighIn,
} from "../../mobile/src/domain/fitness-goals";
test("fitness goals and weigh-ins survive JSON backup and cloud records in either order", () => {
  const tracking = logWeighIn(
    saveFitnessGoals(
      undefined,
      {
        weeklySessions: "3",
        strengthName: "Squat",
        strengthWeight: "20",
        strengthReps: "10",
        startWeight: "80",
        targetWeight: "75",
      },
      "kg",
      "2026-11-28",
    ),
    "2026-11-28",
    "78",
    "kg",
    "2026-11-28",
  );
  const state = validateState({
    ...emptyState(),
    workouts: { ...emptyWorkouts(), tracking },
  });
  assert.deepEqual(
    parseBackup(JSON.stringify(state)).workouts?.tracking,
    tracking,
  );
  const records = Object.values(recordMap(state));
  assert.deepEqual(stateFromRecords(records).workouts?.tracking, tracking);
  assert.deepEqual(
    stateFromRecords([...records].reverse()).workouts?.tracking,
    tracking,
  );
  assert.throws(() =>
    stateFromRecords([
      ...records,
      { kind: "workoutMeta", value: { version: 1, unit: "kg" } },
    ]),
  );
});
