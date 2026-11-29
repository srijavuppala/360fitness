import assert from "node:assert/strict";
import test from "node:test";
import {
  changedRecords,
  emptyState,
  parseBackup,
  recordMap,
  stateFromRecords,
  validateState,
} from "../src/lib/model";
import {
  emptyWorkouts,
  saveRoutine,
  startWorkout,
  completeSet,
  finishWorkout,
  deleteSession,
} from "../../mobile/src/domain/workouts";
import { starterRoutine } from "../../mobile/src/domain/workout-library";
import {
  assertRecordUnchanged,
  assertActiveUnchanged,
  recordFingerprint,
  correctWorkoutSession,
  updateWorkouts,
} from "../src/lib/workout-records";

const now = new Date("2026-11-28T12:00:00Z");
function setup() {
  const routine = starterRoutine(0, "kg");
  return { ...emptyState(), workouts: saveRoutine(emptyWorkouts(), routine) };
}
test("old web workspaces and backups remain valid without workouts", () => {
  assert.equal(parseBackup(JSON.stringify(emptyState())).workouts, undefined);
  assert.deepEqual(
    stateFromRecords(Object.values(recordMap(emptyState()))),
    emptyState(),
  );
});
test("all workout records survive export, restore and arbitrary cloud ordering", () => {
  const state = setup();
  state.workouts = startWorkout(
    state.workouts,
    state.workouts.routines[0].id,
    "2026-11-28",
    now,
  );
  assert.deepEqual(
    parseBackup(JSON.stringify(state)),
    JSON.parse(JSON.stringify(state)),
  );
  assert.deepEqual(
    stateFromRecords(Object.values(recordMap(state)).reverse()),
    JSON.parse(JSON.stringify(state)),
  );
  assert.throws(() =>
    validateState({ ...state, workouts: { version: 4 } } as never),
  );
});
test("logging a set changes only the active record and leaves food untouched", () => {
  const state = setup();
  const started = updateWorkouts(state, (data) =>
    startWorkout(data, data.routines[0].id, "2026-11-28", now),
  );
  const e = started.workouts!.active!.exercises[0];
  const checked = updateWorkouts(started, (data) =>
    completeSet(data, e.id, e.sets[0].id, true, now),
  );
  assert.deepEqual(
    changedRecords(started, checked).map((item) => item.key),
    ["workout-active"],
  );
  assert.deepEqual(checked.profile, state.profile);
  assert.deepEqual(checked.entries, []);
});
test("finishing atomically removes the active record and adds exactly one history record", () => {
  const state = setup();
  let data = startWorkout(
    state.workouts,
    state.workouts.routines[0].id,
    "2026-11-28",
    now,
  );
  const exercise = data.active!.exercises[0];
  data = completeSet(data, exercise.id, exercise.sets[0].id, true, now);
  const before = { ...state, workouts: data };
  const key = data.active!.id;
  const after = updateWorkouts(before, (current) =>
    finishWorkout(current, key, 1500, now),
  );
  const changes = changedRecords(before, after);
  assert.equal(changes.length, 2);
  assert.equal(
    changes.find((item) => item.key === "workout-active")!.value,
    null,
  );
  assert.ok(
    changes.find((item) => item.key === `workout-session-${key}`)?.value,
  );
  assert.equal(
    changedRecords(
      after,
      updateWorkouts(after, (current) =>
        finishWorkout(current, key, 1500, now),
      ),
    ).length,
    0,
  );
  const removed = updateWorkouts(after, (current) =>
    deleteSession(current, key),
  );
  assert.deepEqual(changedRecords(after, removed), [
    { key: `workout-session-${key}`, value: null },
  ]);
});
test("cloud values omit undefined fields and duplicate singleton records are rejected", () => {
  const state = setup();
  state.workouts = { ...state.workouts, active: undefined };
  const records = recordMap(state);
  assert.equal("workout-active" in records, false);
  assert.doesNotThrow(() =>
    assertRecordUnchanged({ value: { b: 1, a: 2 } }, { value: { a: 2, b: 1 } }),
  );
  const meta = records["workout-meta"];
  assert.ok(meta);
  assert.throws(() => stateFromRecords([meta, meta]));
});
test("stale cloud updates, creates and deletions are rejected", () => {
  assert.doesNotThrow(() => assertRecordUnchanged(undefined, undefined));
  assert.throws(
    () => assertRecordUnchanged({ value: 1 }, { value: 2 }),
    /another|changed/i,
  );
  assert.throws(() => assertRecordUnchanged(undefined, { value: 1 }));
  assert.throws(() => assertRecordUnchanged({ value: 1 }, undefined));
});
test("correcting a workout updates one log without altering its routine", () => {
  const state = setup();
  let data = startWorkout(
    state.workouts,
    state.workouts.routines[0].id,
    "2026-11-28",
    now,
  );
  const exercise = data.active!.exercises[0];
  data = completeSet(data, exercise.id, exercise.sets[0].id, true, now);
  data = finishWorkout(data, data.active!.id, 1500, now);
  const session = data.sessions[0];
  const corrected = structuredClone(session);
  corrected.exercises[0].sets[0].reps = 12;
  const next = correctWorkoutSession(
    data,
    session,
    corrected,
    "2026-11-27",
    1200,
  );
  assert.equal(next.sessions[0].exercises[0].sets[0].reps, 12);
  assert.equal(next.sessions[0].durationSeconds, 1200);
  assert.equal(next.sessions[0].date, "2026-11-27");
  assert.equal(data.sessions[0].durationSeconds, 1500);
  assert.equal(next.routines[0].exercises[0].sets[0].reps, 10);
  assert.throws(
    () => correctWorkoutSession(next, session, corrected, "2026-11-27", 1200),
    /changed/i,
  );
});

test("stale session actions cannot discard or replace newer saved progress", () => {
  const state = setup();
  const data = startWorkout(
    state.workouts,
    state.workouts.routines[0].id,
    "2026-11-28",
    now,
  );
  const base = recordFingerprint(data.active);
  assert.doesNotThrow(() => assertActiveUnchanged(data, data.active!.id, base));
  const exercise = data.active!.exercises[0];
  const changed = completeSet(
    data,
    exercise.id,
    exercise.sets[0].id,
    true,
    now,
  );
  assert.throws(
    () => assertActiveUnchanged(changed, data.active!.id, base),
    /changed/,
  );
  assert.throws(() =>
    assertActiveUnchanged(
      { ...data, active: undefined },
      data.active!.id,
      base,
    ),
  );
});

test("coach settings and today's plan survive the cloud record round trip", async () => {
  const { ensureTodayPlan, saveCoachSettings } =
    await import("../../mobile/src/domain/workout-coach");
  const workouts = ensureTodayPlan({
    data: saveCoachSettings(emptyWorkouts(), {
      equipment: "dumbbells",
      minutes: 30,
    }),
    now,
  })!;
  const state = validateState({ ...emptyState(), workouts });
  const restored = stateFromRecords(Object.values(recordMap(state)));
  assert.deepEqual(restored.workouts?.coach, workouts.coach);
  // A settings change is a meta-record change the cloud transaction will write.
  const changed = changedRecords(
    state,
    validateState({
      ...state,
      workouts: saveCoachSettings(workouts, { daysPerWeek: 5 }),
    }),
  );
  assert.ok(changed.some((c: { key: string }) => c.key === "workout-meta"));
});
