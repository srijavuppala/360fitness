import assert from "node:assert/strict";
import test from "node:test";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInAnonymously } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  getDocs,
  terminate,
} from "firebase/firestore";
import { saveRecordChanges } from "../../src/lib/cloud-records";
import { emptyState, stateFromRecords } from "../../src/lib/model";
import {
  emptyWorkouts,
  saveRoutine,
  startWorkout,
  completeSet,
  finishWorkout,
  scheduleWorkout,
  deleteRoutine,
} from "../../../mobile/src/domain/workouts";
import { starterRoutine } from "../../../mobile/src/domain/workout-library";
import {
  saveFitnessGoals,
  logWeighIn,
} from "../../../mobile/src/domain/fitness-goals";

test("Firestore workout saves are atomic, reject stale sessions and serialize schedule/deletion races", async () => {
  assert.ok(
    process.env.FIRESTORE_EMULATOR_HOST,
    "Run with the local Firebase emulators.",
  );
  const app = initializeApp(
    { projectId: "demo-nourish", apiKey: "fake-api-key" },
    "workout-test",
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  try {
    const { user } = await signInAnonymously(auth);
    const read = async () =>
      stateFromRecords(
        (
          await getDocs(collection(db, "users", user.uid, "webRecords"))
        ).docs.map((d) => d.data()),
      );
    const routine = starterRoutine(0, "kg");
    const tracking = logWeighIn(
      saveFitnessGoals(
        undefined,
        {
          weeklySessions: "3",
          strengthName: "Chair squat",
          strengthReps: "10",
          strengthWeight: "20",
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
    await saveRecordChanges(db, user.uid, emptyState(), {
      ...emptyState(),
      workouts: { ...saveRoutine(emptyWorkouts(), routine), tracking },
    });
    let before = await read();
    const now = new Date();
    await saveRecordChanges(db, user.uid, before, {
      ...before,
      workouts: startWorkout(before.workouts!, routine.id, "2026-11-28", now),
    });
    before = await read();
    const exercise = before.workouts!.active!.exercises[0];
    const checked = {
      ...before,
      workouts: completeSet(
        before.workouts!,
        exercise.id,
        exercise.sets[0].id,
        true,
        now,
      ),
    };
    await saveRecordChanges(db, user.uid, before, checked);
    await assert.rejects(
      saveRecordChanges(db, user.uid, before, {
        ...before,
        workouts: { ...before.workouts!, active: undefined },
      }),
      /changed/,
    );
    before = await read();
    const sessionId = before.workouts!.active!.id;
    assert.deepEqual(before.workouts!.tracking, tracking);
    await saveRecordChanges(db, user.uid, before, {
      ...before,
      workouts: finishWorkout(before.workouts!, sessionId, 1200, now),
    });
    before = await read();
    assert.equal(before.workouts!.active, undefined);
    assert.equal(before.workouts!.sessions.length, 1);
    assert.equal(
      before.workouts!.sessions[0].exercises[0].sets[0].completed,
      true,
    );
    const outcomes = await Promise.allSettled([
      saveRecordChanges(db, user.uid, before, {
        ...before,
        workouts: deleteRoutine(before.workouts!, routine.id),
      }),
      saveRecordChanges(db, user.uid, before, {
        ...before,
        workouts: scheduleWorkout(before.workouts!, routine.id, "2026-11-28"),
      }),
    ]);
    assert.equal(
      outcomes.filter((result) => result.status === "fulfilled").length,
      1,
    );
    const final = await read(); // Also verifies the whole account remains valid.
    assert.deepEqual(final.workouts!.tracking, tracking);
    assert.ok(final.workoutRevision);
    assert.equal(final.workouts!.sessions.length, 1);
    const other = initializeApp(
      { projectId: "demo-nourish", apiKey: "fake-api-key" },
      "other-user",
    );
    const otherDb = getFirestore(other);
    connectFirestoreEmulator(otherDb, "127.0.0.1", 8080);
    await assert.rejects(
      getDocs(collection(otherDb, "users", user.uid, "webRecords")),
    );
    await terminate(otherDb);
    await deleteApp(other);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
