import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyWorkouts,
  saveRoutine,
  deleteRoutine,
  duplicateRoutine,
  scheduleWorkout,
  removeSchedule,
  skipSchedule,
  rescheduleWorkout,
  startWorkout,
  updateActive,
  finishWorkout,
  discardWorkout,
  deleteSession,
  setWorkoutUnit,
  workoutSummary,
  elapsedSeconds,
  restSecondsLeft,
  pauseWorkout,
  resumeWorkout,
  completeSet,
  validateWorkouts,
  workoutWeek,
  changeWeek,
  repeatWorkout,
  convertRoutineUnit,
  workoutNumber,
  type WorkoutRoutine,
} from "../src/domain/workouts";
import { initialState } from "../src/domain/fixtures";
import { parseSavedState } from "../src/domain/meals";

const now = new Date("2026-11-28T16:00:00Z");
function routine(): WorkoutRoutine {
  return {
    id: "r1",
    name: "My strength",
    unit: "kg",
    exercises: [
      {
        id: "e1",
        name: "Squat",
        kind: "strength",
        restSeconds: 60,
        sets: [
          { id: "s1", reps: 8, weight: 20, seconds: null, completed: false },
        ],
      },
    ],
  };
}
function setup() {
  return saveRoutine(emptyWorkouts(), routine());
}
function active() {
  return startWorkout(setup(), "r1", "2026-11-28", now);
}

test("legacy saves open and workouts round-trip without changing meals", () => {
  const old = initialState();
  assert.equal(parseSavedState(JSON.stringify(old)).workouts, undefined);
  const next = { ...old, workouts: active() };
  const restored = parseSavedState(JSON.stringify(next));
  assert.deepEqual(restored.workouts, next.workouts);
  assert.deepEqual(restored.templates, old.templates);
  assert.throws(() =>
    parseSavedState(JSON.stringify({ ...old, workouts: { version: 4 } })),
  );
});
test("starting snapshots a routine and refuses a second active workout", () => {
  const data = active();
  const edited = routine();
  edited.exercises[0].name = "Changed";
  const next = saveRoutine(data, edited);
  assert.equal(next.active?.exercises[0].name, "Squat");
  assert.throws(() => startWorkout(next, "r1", "2026-11-28", now), /Resume/);
  assert.equal(next.sessions.length, 0);
});
test("routine copies get new IDs and deletion preserves snapshots", () => {
  const data = duplicateRoutine(active(), "r1");
  assert.equal(data.routines.length, 2);
  assert.notEqual(
    data.routines[0].exercises[0].id,
    data.routines[1].exercises[0].id,
  );
  const planned = scheduleWorkout(data, "r1", "2026-11-30");
  const deleted = deleteRoutine(planned, "r1");
  assert.equal(deleted.schedule.length, 0);
  assert.equal(deleted.active?.name, "My strength");
});
test("dates and Monday weeks work across year boundaries and leap days", () => {
  assert.deepEqual(workoutWeek("2027-01-01"), [
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
  assert.equal(changeWeek("2026-12-28", 1), "2027-01-04");
  assert.throws(() => scheduleWorkout(setup(), "r1", "2026-02-29"), /date/);
  assert.throws(() => scheduleWorkout(setup(), "missing", "2026-11-28"));
  assert.equal(scheduleWorkout(setup(), "r1", "2028-02-29").schedule.length, 1);
});
test("scheduled workouts can be moved, skipped, restored and removed", () => {
  let data = scheduleWorkout(setup(), "r1", "2026-11-28");
  const key = data.schedule[0].id;
  data = rescheduleWorkout(data, key, "2026-11-30");
  assert.equal(data.schedule[0].date, "2026-11-30");
  data = skipSchedule(data, key, true);
  assert.throws(() => startWorkout(data, "r1", "2026-11-30", now, key));
  data = skipSchedule(data, key, false);
  assert.equal(removeSchedule(data, key).schedule.length, 0);
});
test("a retried calendar save uses one operation ID and rejects changed payloads", () => {
  let data = scheduleWorkout(setup(), "r1", "2026-11-28", "calendar-save-1");
  data = scheduleWorkout(data, "r1", "2026-11-28", "calendar-save-1");
  assert.equal(data.schedule.length, 1);
  assert.throws(() =>
    scheduleWorkout(data, "r1", "2026-11-29", "calendar-save-1"),
  );
});
test("saving a routine remembers its chosen unit for the next routine", () => {
  const item = routine();
  item.unit = "lb";
  const data = saveRoutine(emptyWorkouts(), item);
  assert.equal(data.unit, "lb");
});
test("repeating a saved session resets checks without creating routine clutter", () => {
  let data = completeSet(active(), "e1", "s1", true, now);
  const completedId = data.active!.id;
  data = finishWorkout(data, completedId, 600, now);
  data = deleteRoutine(data, "r1");
  data = repeatWorkout(data, completedId, "2026-11-29", now);
  assert.equal(data.routines.length, 0);
  assert.equal(data.active!.name, "My strength");
  assert.equal(data.active!.exercises[0].sets[0].reps, 8);
  assert.equal(data.active!.exercises[0].sets[0].completed, false);
  assert.notEqual(data.active!.id, completedId);
  assert.equal(data.active!.scheduleId, undefined);
  assert.throws(() => repeatWorkout(data, completedId, "2026-11-29", now));
});
test("draft unit switching works before a routine has a name or exercises", () => {
  const draft = { id: "draft", name: "", unit: "kg" as const, exercises: [] };
  assert.equal(convertRoutineUnit(draft, "lb").unit, "lb");
  const converted = convertRoutineUnit(routine(), "lb");
  assert.ok(Math.abs(converted.exercises[0].sets[0].weight! - 44.09) < 0.01);
});
test("numeric entry preserves blank values and rejects malformed input", () => {
  assert.equal(workoutNumber(""), null);
  assert.equal(workoutNumber("0"), 0);
  assert.equal(workoutNumber("2.5"), 2.5);
  for (const value of ["-1", "NaN", "Infinity", "1e3", "2.333", "1,2", "1."])
    assert.throws(() => workoutNumber(value));
  assert.throws(() => workoutNumber("1.5", true));
});
test("only checked sets count and blank load is bodyweight/unspecified", () => {
  let data = active();
  assert.throws(
    () => finishWorkout(data, data.active!.id, 600, now),
    /complete/i,
  );
  const session = structuredClone(data.active!);
  session.exercises[0].sets[0].weight = null;
  data = updateActive(data, session);
  data = completeSet(data, "e1", "s1", true, now);
  assert.equal(
    restSecondsLeft(data.active!, new Date(now.getTime() + 15000)),
    45,
  );
  const summary = workoutSummary(data.active!);
  assert.equal(summary.sets, 1);
  assert.equal(summary.reps, 8);
  assert.equal(summary.volume, 0);
  data = finishWorkout(
    data,
    data.active!.id,
    600,
    new Date(now.getTime() + 600000),
  );
  assert.equal(data.active, undefined);
  assert.equal(data.sessions.length, 1);
  assert.equal(data.sessions[0].durationSeconds, 600);
});
test("completion retries create one log and history stays independent", () => {
  let data = completeSet(active(), "e1", "s1", true, now);
  const key = data.active!.id;
  data = finishWorkout(data, key, 600, now);
  data = finishWorkout(data, key, 600, now);
  assert.equal(data.sessions.length, 1);
  const edited = routine();
  edited.name = "New name";
  data = deleteRoutine(saveRoutine(data, edited), "r1");
  assert.equal(data.sessions[0].name, "My strength");
  assert.equal(deleteSession(data, key).sessions.length, 0);
});
test("completed schedule cannot start twice; deleting log reopens the plan", () => {
  let data = scheduleWorkout(setup(), "r1", "2026-11-28");
  const plan = data.schedule[0].id;
  data = completeSet(
    startWorkout(data, "r1", "2026-11-28", now, plan),
    "e1",
    "s1",
    true,
    now,
  );
  const session = data.active!.id;
  data = finishWorkout(data, session, 300, now);
  assert.throws(() => startWorkout(data, "r1", "2026-11-28", now, plan));
  data = deleteSession(data, session);
  assert.ok(startWorkout(data, "r1", "2026-11-28", now, plan).active);
});
test("timer uses timestamps, freezes during pause and resumes rest", () => {
  let data = completeSet(active(), "e1", "s1", true, now);
  const later = new Date(now.getTime() + 30000);
  data = pauseWorkout(data, later);
  const restored = JSON.parse(JSON.stringify(data));
  assert.equal(
    elapsedSeconds(restored.active, new Date(now.getTime() + 3600000)),
    30,
  );
  assert.equal(
    restSecondsLeft(restored.active, new Date(now.getTime() + 3600000)),
    30,
  );
  data = resumeWorkout(restored, new Date(now.getTime() + 3600000));
  assert.equal(
    elapsedSeconds(data.active!, new Date(now.getTime() + 3610000)),
    40,
  );
  assert.equal(
    restSecondsLeft(data.active!, new Date(now.getTime() + 3610000)),
    20,
  );
  assert.equal(discardWorkout(data).active, undefined);
});
test("unit switching converts active and routine loads without rewriting history", () => {
  let data = completeSet(active(), "e1", "s1", true, now);
  data = finishWorkout(data, data.active!.id, 300, now);
  data = startWorkout(data, "r1", "2026-11-28", now);
  data = setWorkoutUnit(data, "lb");
  assert.ok(Math.abs(data.active!.exercises[0].sets[0].weight! - 44.09) < 0.01);
  assert.equal(data.routines[0].unit, "lb");
  assert.equal(data.sessions[0].unit, "kg");
  assert.equal(data.sessions[0].exercises[0].sets[0].weight, 20);
});
test("timed exercises accept completed durations and ignore unchecked targets", () => {
  let data = active();
  const session = structuredClone(data.active!);
  session.exercises.push({
    id: "e2",
    name: "Walk",
    kind: "duration",
    restSeconds: 0,
    sets: [
      { id: "s2", reps: null, weight: null, seconds: 600, completed: true },
      { id: "s3", reps: null, weight: null, seconds: 300, completed: false },
    ],
  });
  data = updateActive(data, session);
  assert.equal(workoutSummary(data.active!).timedSeconds, 600);
  assert.equal(workoutSummary(data.active!).sets, 1);
});
test("rejects invalid values, duplicate IDs and impossible saved states", () => {
  for (const bad of [-1, NaN, Infinity, 10001]) {
    const item = routine();
    item.exercises[0].sets[0].weight = bad;
    assert.throws(() => saveRoutine(emptyWorkouts(), item));
  }
  const item = routine();
  item.exercises[0].sets[0].reps = 1.5;
  assert.throws(() => saveRoutine(emptyWorkouts(), item));
  const invalid = setup();
  invalid.routines.push(routine());
  assert.throws(() => validateWorkouts(invalid));
  const wrong = active();
  wrong.active!.exercises[0].sets[0].completed = true;
  wrong.active!.exercises[0].sets[0].reps = null;
  assert.throws(() => validateWorkouts(wrong));
  assert.throws(() => finishWorkout(active(), "missing", 300, now));
  assert.throws(() =>
    finishWorkout(
      completeSet(active(), "e1", "s1", true, now),
      "wrong",
      300,
      now,
    ),
  );
});
