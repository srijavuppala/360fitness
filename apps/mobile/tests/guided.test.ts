import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSteps,
  clock,
  minutesSpent,
  progressAt,
  REST_BETWEEN_EXERCISES,
  REST_BETWEEN_SETS,
  estimateMinutes,
  nextWork,
  stepSeconds,
} from "../src/features/workouts/logic/guided";
import { templates, totalSets } from "../src/features/workouts/logic/workouts";

describe("guided session", () => {
  const steps = buildSteps([
    { name: "Squat", sets: 2, reps: 12 },
    { name: "Plank", sets: 1, seconds: 30 },
  ]);

  it("gives one step per set with rest between, none at the end", () => {
    assert.deepEqual(
      steps.map((s) => (s.kind === "work" ? `${s.name} ${s.set}` : s.seconds)),
      [
        "Squat 1",
        REST_BETWEEN_SETS,
        "Squat 2",
        REST_BETWEEN_EXERCISES,
        "Plank 1",
      ],
    );
    assert.equal(steps.at(-1)?.kind, "work");
  });

  it("times rests and timed moves, counts reps by tap", () => {
    assert.equal(stepSeconds(steps[0]), null);
    assert.equal(stepSeconds(steps[1]), REST_BETWEEN_SETS);
    assert.equal(stepSeconds(steps[4]), 30);
    const rest = steps[3];
    assert.ok(rest.kind === "rest" && rest.next === "Plank");
  });

  it("tracks progress by sets", () => {
    assert.equal(progressAt(steps, 0), 0);
    assert.equal(progressAt(steps, 2), 1 / 3);
    assert.equal(progressAt(steps, steps.length), 1);
  });

  it("covers every set of every template", () => {
    for (const t of templates) {
      const work = buildSteps(t.exercises).filter((s) => s.kind === "work");
      assert.equal(work.length, totalSets(t.exercises), t.name);
    }
  });

  it("formats the clock and minutes", () => {
    assert.equal(clock(45), "0:45");
    assert.equal(clock(725), "12:05");
    assert.equal(minutesSpent(0, 20_000), 1);
    assert.equal(minutesSpent(0, 25 * 60_000), 25);
  });

  it("uses a move's own rest and note, and skips zero rests", () => {
    const run = buildSteps(
      [
        { name: "Warm-up", sets: 1, seconds: 300 },
        {
          name: "Jog",
          sets: 2,
          seconds: 90,
          rest: 60,
          restNote: "Walk easy",
        },
        { name: "Cool-down", sets: 1, seconds: 300 },
      ],
      0,
    );
    assert.deepEqual(
      run.map((s) => (s.kind === "work" ? s.name : `rest ${s.seconds}`)),
      ["Warm-up", "Jog", "rest 60", "Jog", "Cool-down"],
    );
    const rest = run[2];
    assert.ok(rest.kind === "rest" && rest.note === "Walk easy");
    assert.equal(estimateMinutes(run), 14); // 300 + 90 + 60 + 90 + 300 seconds
  });

  it("finds what comes next", () => {
    assert.equal(nextWork(steps, 0)?.name, "Squat");
    assert.equal(nextWork(steps, 0)?.set, 2);
    assert.equal(nextWork(steps, 2)?.name, "Plank");
    assert.equal(nextWork(steps, 4), undefined);
  });
});
