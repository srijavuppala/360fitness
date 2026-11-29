import assert from "node:assert/strict";
import test from "node:test";
import { starterRoutine } from "../../mobile/src/domain/workout-library";
import {
  toWorkoutDraft,
  readWorkoutDraft,
  parseSessionDraft,
} from "../src/lib/workout-editor";

test("editable fields preserve invalid typing until explicit validation", () => {
  const draft = toWorkoutDraft(starterRoutine(0, "kg"));
  draft.exercises[0].sets[0].reps = "-2";
  assert.throws(() => readWorkoutDraft(draft));
  assert.equal(draft.exercises[0].sets[0].reps, "-2");
  draft.exercises[0].sets[0].reps = "9";
  draft.exercises[0].sets[0].weight = "20.5";
  const parsed = readWorkoutDraft(draft);
  assert.equal(parsed.exercises[0].sets[0].reps, 9);
  assert.equal(parsed.exercises[0].sets[0].weight, 20.5);
  assert.equal(parsed.exercises[0].sets[1].weight, null);
});
test("cached session drafts retain invalid entries and their expected base", () => {
  const draft = toWorkoutDraft(starterRoutine(0, "kg"));
  draft.exercises[0].sets[0].reps = "1.";
  const saved = { version: 1, draft, base: "expected-snapshot" };
  assert.deepEqual(parseSessionDraft(JSON.stringify(saved), draft.id), saved);
  assert.throws(() =>
    parseSessionDraft(JSON.stringify(saved), "other-session"),
  );
  assert.throws(() => parseSessionDraft("{}", draft.id));
  assert.throws(() =>
    parseSessionDraft(
      JSON.stringify({ ...saved, draft: { ...draft, exercises: [null] } }),
      draft.id,
    ),
  );
});

test("a cached draft can recover its session after remote completion or replacement", async () => {
  const { recoverSessionBase } = await import("../src/lib/workout-editor");
  const { recordFingerprint } = await import("../src/lib/workout-records");
  const { emptyWorkouts, saveRoutine, startWorkout } =
    await import("../../mobile/src/domain/workouts");
  const { starterRoutine } =
    await import("../../mobile/src/domain/workout-library");
  const routine = starterRoutine(0, "kg");
  const active = startWorkout(
    saveRoutine(emptyWorkouts(), routine),
    routine.id,
    "2026-11-28",
  ).active!;
  const draft = toWorkoutDraft(active);
  draft.exercises[0].sets[0].reps = "unfinished";
  const raw = JSON.stringify({
    version: 1,
    base: recordFingerprint(active),
    draft,
  });
  assert.deepEqual(
    recoverSessionBase(raw, active.id),
    JSON.parse(JSON.stringify(active)),
  );
  assert.throws(() => recoverSessionBase(raw, "another-session"));
});
