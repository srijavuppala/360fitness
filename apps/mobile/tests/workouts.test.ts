import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  areasFor,
  musclesOf,
  findTemplate,
  planMeta,
  quickStarts,
  setLabel,
  templates,
  totalSets,
} from "../src/features/workouts/logic/workouts";
import {
  buildSteps,
  estimateMinutes,
} from "../src/features/workouts/logic/guided";

describe("workout templates", () => {
  it("have unique ids and valid exercises", () => {
    assert.equal(new Set(templates.map((t) => t.id)).size, templates.length);
    for (const t of templates) {
      assert.ok(t.exercises.length > 0, t.name);
      for (const e of t.exercises)
        assert.ok(e.sets >= 1 && (e.reps || e.seconds), `${t.name}: ${e.name}`);
    }
  });

  it("describe a plan like the layout", () => {
    const walk = templates.find((t) => t.id === "t-walk-unwind")!;
    assert.equal(planMeta(walk), `Home · ${walk.minutes} min · 3 exercises`);
    assert.equal(totalSets(walk.exercises), 5);
    assert.deepEqual(musclesOf(walk.exercises), ["Legs", "Core", "Glutes"]);
    assert.equal(setLabel(walk.exercises[0]), "15 min");
    assert.equal(setLabel(walk.exercises[1]), "2 × 45s");
    assert.equal(setLabel(walk.exercises[2]), "2 × 10 reps");
  });

  it("maps muscles to body areas", () => {
    assert.deepEqual(areasFor(["Legs", "Core"]), ["thighs", "calves", "core"]);
    assert.deepEqual(areasFor(["Unknown"]), []);
  });

  it("show minutes that match the guided session", () => {
    for (const t of templates)
      assert.equal(
        t.minutes,
        estimateMinutes(buildSteps(t.exercises, t.restBetween)),
        t.name,
      );
  });

  it("every quick-start tile opens a real workout", () => {
    for (const q of quickStarts) {
      const plan = findTemplate(q.planId);
      assert.ok(plan, q.label);
      assert.ok(plan!.exercises.length >= 3, q.label);
    }
    const labels = quickStarts.map((q) => q.label);
    for (const l of ["Walk", "Run", "Cycling", "Swim", "Yoga", "Stretch"])
      assert.ok(labels.includes(l), l);
  });

  it("swims say Pool", () => {
    assert.match(planMeta(findTemplate("t-swim-laps")!), /^Pool · /);
  });

  it("full-body stretch covers the whole body", () => {
    const plan = findTemplate("t-full-stretch")!;
    assert.ok(plan.exercises.length >= 8);
    assert.deepEqual(
      musclesOf(plan.exercises).sort(),
      ["Back", "Chest", "Core", "Glutes", "Legs", "Shoulders"].sort(),
    );
  });
});
