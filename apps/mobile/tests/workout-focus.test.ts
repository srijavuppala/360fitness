import assert from "node:assert/strict";
import test from "node:test";
import { exerciseFocus, routineFocus } from "../src/domain/workout-focus";

test("recognizes normalized starter movements without matching unrelated names", () => {
  assert.deepEqual(exerciseFocus({ name: "  WALL PUSH–UP  " }).areas, [
    "chest",
    "shoulders",
    "arms",
  ]);
  assert.deepEqual(exerciseFocus({ name: "Glute bridge" }).areas, [
    "glutes",
    "core",
  ]);
  assert.deepEqual(exerciseFocus({ name: "Dumbbell row" }).areas, [
    "back",
    "arms",
  ]);
  assert.deepEqual(exerciseFocus({ name: "Goblet squat" }).areas, [
    "thighs",
    "glutes",
  ]);
  assert.deepEqual(exerciseFocus({ name: "My special squat" }).areas, []);
});

test("does not invent targets for ambiguous or custom movements", () => {
  for (const name of [
    "Dumbbell press",
    "Gentle mobility",
    "Stretch",
    "",
    "Custom movement",
  ]) {
    assert.equal(exerciseFocus({ name }).specified, false);
    assert.deepEqual(exerciseFocus({ name }).areas, []);
  }
});

test("combines unique body targets and reports unrecognized exercises", () => {
  const result = routineFocus([
    { name: "Chair squat" },
    { name: "Glute bridge" },
    { name: "Custom" },
  ]);
  assert.deepEqual(result.areas, ["core", "glutes", "thighs"]);
  assert.equal(result.unspecified, 1);
  assert.equal(result.summary, "Lower body & core");
  assert.equal(
    routineFocus([{ name: "Custom" }]).summary,
    "Target not specified",
  );
  assert.deepEqual(routineFocus([]).areas, []);
});

test("distinguishes movement goals from body areas", () => {
  assert.equal(exerciseFocus({ name: "Walk or cycle" }).goal, "Endurance");
  assert.equal(exerciseFocus({ name: "Shoulder circles" }).goal, "Mobility");
  assert.deepEqual(exerciseFocus({ name: "Standing calf stretch" }).areas, [
    "calves",
  ]);
  assert.deepEqual(exerciseFocus({ name: "Dumbbell chest press" }).areas, [
    "chest",
    "shoulders",
    "arms",
  ]);
});
