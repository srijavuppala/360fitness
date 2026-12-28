import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mealsLine,
  workoutsLine,
} from "../src/features/today/logic/summaryLines";

test("the Move your way card says how many workouts are done this week", () => {
  assert.equal(workoutsLine(0, 3), "0 of 3 workouts this week");
  assert.equal(workoutsLine(2, 3), "2 of 3 workouts this week");
  assert.equal(workoutsLine(1, 1), "1 of 1 workout this week");
});

test("the Your meals card says what is logged, or that nothing is", () => {
  assert.equal(mealsLine([], true), "Nothing logged yet today.");
  assert.equal(mealsLine([], false), "Nothing logged for this day.");
  assert.equal(mealsLine([{ kcal: 300 }], true), "1 food logged, 300 kcal");
  assert.equal(
    mealsLine([{ kcal: 450.4 }, { kcal: 1200 }, { kcal: 50 }], true),
    "3 foods logged, 1,700 kcal",
  );
});

test("workouts line: nothing done, a finished week and a zero target", () => {
  assert.equal(workoutsLine(0, 0), "0 of 0 workouts this week");
  assert.equal(workoutsLine(5, 3), "5 of 3 workouts this week");
});

test("meals line: rounds calories, adds a thousands comma, handles zero kcal foods", () => {
  assert.equal(mealsLine([{ kcal: 0 }], true), "1 food logged, 0 kcal");
  assert.equal(
    mealsLine([{ kcal: 999.6 }], false),
    "1 food logged, 1,000 kcal",
  );
  assert.equal(
    mealsLine(
      Array.from({ length: 12 }, () => ({ kcal: 250 })),
      true,
    ),
    "12 foods logged, 3,000 kcal",
  );
});
