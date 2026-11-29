import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyWorkouts,
  validateWorkouts,
  type WorkoutSession,
} from "../src/domain/workouts";
import {
  emptyFitnessTracking,
  fitnessGoalDraft,
  saveFitnessGoals,
  logWeighIn,
  fitnessProgress,
  validateFitnessTracking,
  fitnessCards,
} from "../src/domain/fitness-goals";
const today = "2026-11-28";
test("weight tracking shows measured weight even without a goal", () => {
  const data = {
    ...emptyWorkouts(),
    tracking: logWeighIn(undefined, today, "72", "kg", today),
  };
  const card = fitnessCards(data, today).find(
    (item) => item.title === "Body weight",
  )!;
  assert.equal(card.value, "72 kg");
  assert.equal(card.percent, null);
  assert.ok(card.detail.includes(today));
});
const draft = {
  weeklySessions: "3",
  strengthName: "Squat",
  strengthWeight: "20",
  strengthReps: "10",
  startWeight: "80",
  targetWeight: "75",
};
function session(
  date: string,
  weight: number | null,
  reps = 10,
  unit: "kg" | "lb" = "kg",
  completed = true,
): WorkoutSession {
  return {
    id: `s-${date}-${weight}`,
    name: "Strength",
    unit,
    date,
    startedAt: `${date}T12:00:00Z`,
    finishedAt: `${date}T12:30:00Z`,
    durationSeconds: 1800,
    exercises: [
      {
        id: "e",
        name: "  SQUAT ",
        kind: "strength",
        restSeconds: 60,
        sets: [{ id: "a", weight, reps, seconds: null, completed }],
      },
    ],
  };
}
test("goals are optional for existing saves; malformed goals cannot replace them", () => {
  validateWorkouts(emptyWorkouts());
  const good = saveFitnessGoals(undefined, draft, "kg", today);
  for (const bad of [
    { ...draft, weeklySessions: "3.5" },
    { ...draft, strengthReps: "" },
    { ...draft, targetWeight: "-5" },
    { ...draft, strengthWeight: "NaN" },
  ])
    assert.throws(() => saveFitnessGoals(good, bad, "kg", today));
  assert.equal(good.goals.weeklySessions, 3);
  assert.equal(good.weighIns.length, 0);
  assert.throws(() =>
    validateFitnessTracking({
      ...good,
      weighIns: [{ date: "2026-02-30", kg: 70 }],
    }),
  );
  assert.throws(() =>
    validateWorkouts({
      ...emptyWorkouts(),
      tracking: { ...good, goals: { weeklySessions: -1 } },
    }),
  );
});
test("weekly consistency uses Monday through today and excludes future sessions", () => {
  const data = {
    ...emptyWorkouts(),
    tracking: saveFitnessGoals(undefined, draft, "kg", today),
    sessions: [
      session("2026-11-22", 10),
      session("2026-11-23", 20),
      session("2026-11-28", 20),
      session("2026-11-29", 20),
    ],
  };
  const week = fitnessProgress(data, today).week;
  assert.equal(week.start, "2026-11-23");
  assert.equal(week.count, 2);
  assert.equal(week.target, 3);
  assert.equal(week.percent, 2 / 3);
});
test("strength requires reps and load in the same completed set and converts pounds", () => {
  const data = {
    ...emptyWorkouts(),
    tracking: saveFitnessGoals(undefined, draft, "kg", today),
    sessions: [
      session("2026-11-23", 30, 5),
      session("2026-11-24", 10, 20),
      session("2026-11-25", 100, 100, "kg", false),
    ],
  };
  assert.equal(fitnessProgress(data, today).strength?.achieved, false);
  data.sessions.push(session("2026-11-28", 44.092452436, 10, "lb"));
  const progress = fitnessProgress(data, today).strength;
  assert.equal(progress?.achieved, true);
  assert.equal(progress?.percent, 1);
  assert.equal(progress?.first?.reps, 5);
  assert.equal(progress?.latest?.reps, 10);
  assert.ok(Math.abs(progress!.latest!.weightKg! - 20) < 0.00001);
});
test("weigh-in correction replaces one date and rejects future or malformed values", () => {
  const start = saveFitnessGoals(undefined, draft, "kg", today);
  let next = logWeighIn(start, today, "78", "kg", today);
  next = logWeighIn(next, today, "77.5", "kg", today);
  assert.deepEqual(next.weighIns, [{ date: today, kg: 77.5 }]);
  assert.equal(start.weighIns.length, 0);
  assert.deepEqual(next.goals, start.goals);
  for (const [date, value] of [
    ["2026-11-29", "78"],
    ["2026-02-30", "78"],
    [today, "0"],
    [today, "1e2"],
  ])
    assert.throws(() => logWeighIn(next, date, value, "kg", today));
  assert.throws(() =>
    validateFitnessTracking({
      ...next,
      weighIns: [...next.weighIns, ...next.weighIns],
    }),
  );
});
test("weight progress handles loss, gain, maintenance and missing measurements", () => {
  const tracking = saveFitnessGoals(undefined, draft, "kg", today);
  assert.equal(
    fitnessProgress({ ...emptyWorkouts(), tracking }, today).body?.percent,
    null,
  );
  const logged = logWeighIn(tracking, today, "77.5", "kg", today);
  assert.equal(
    fitnessProgress({ ...emptyWorkouts(), tracking: logged }, today).body
      ?.percent,
    0.5,
  );
  const gain = saveFitnessGoals(
    undefined,
    { ...draft, startWeight: "70", targetWeight: "75" },
    "kg",
    today,
  );
  assert.equal(
    fitnessProgress(
      {
        ...emptyWorkouts(),
        tracking: logWeighIn(gain, today, "72.5", "kg", today),
      },
      today,
    ).body?.percent,
    0.5,
  );
  const maintain = saveFitnessGoals(
    undefined,
    { ...draft, targetWeight: "80" },
    "kg",
    today,
  );
  assert.equal(
    fitnessProgress(
      {
        ...emptyWorkouts(),
        tracking: logWeighIn(maintain, today, "81", "kg", today),
      },
      today,
    ).body?.percent,
    null,
  );
});
test("kg/lb goal editing round-trips and clearing goals retains weigh-ins", () => {
  const original = saveFitnessGoals(undefined, draft, "lb", today);
  assert.equal(fitnessGoalDraft(original, "lb").startWeight, "80");
  assert.equal(fitnessGoalDraft(original, "lb").strengthWeight, "20");
  const logged = logWeighIn(original, today, "78", "lb", today);
  const cleared = saveFitnessGoals(
    logged,
    fitnessGoalDraft(emptyFitnessTracking(), "lb"),
    "lb",
    today,
  );
  assert.deepEqual(cleared.goals, {});
  assert.equal(cleared.weighIns.length, 1);
});
