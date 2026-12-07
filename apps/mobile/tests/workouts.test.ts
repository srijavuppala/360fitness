import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  areasFor,
  musclesOf,
  planMeta,
  setLabel,
  templates,
  totalSets,
} from "../src/lib/workouts";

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
    assert.equal(planMeta(walk), "Home · 30 min · 3 exercises");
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
});
