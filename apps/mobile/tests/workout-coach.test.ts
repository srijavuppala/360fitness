import assert from "node:assert/strict";
import test from "node:test";
import {
  equipmentAllows,
  exerciseCatalog,
  findCatalogExercise,
} from "../src/domain/exercise-catalog";
import {
  coachOf,
  defaultCoach,
  ensureTodayPlan,
  estimatedOneRepMax,
  exerciseCount,
  exerciseHistory,
  exerciseMuscles,
  generatePlan,
  monthGrid,
  muscleRecovery,
  personalRecords,
  planStatus,
  prescribe,
  profileBodyKg,
  rankFocuses,
  removePlanExercise,
  roundLoad,
  saveCoachSettings,
  sessionRecords,
  setTodayPlan,
  startCoachWorkout,
  swapOptions,
  swapPlanExercise,
  weeklyTargets,
  workoutStats,
} from "../src/domain/workout-coach";
import { exerciseFocus } from "../src/domain/workout-focus";
import {
  completeSet,
  emptyWorkouts,
  finishWorkout,
  validateWorkouts,
  type WorkoutData,
  type WorkoutSession,
} from "../src/domain/workouts";

const NOW = new Date("2026-11-28T12:00:00");
let n = 0;
function session(
  date: string,
  exercises: {
    name: string;
    sets: [number, number | null][];
    kind?: "strength" | "duration";
  }[],
  unit: "kg" | "lb" = "kg",
): WorkoutSession {
  n++;
  return {
    id: `s${n}`,
    name: "Logged",
    unit,
    date,
    startedAt: new Date(`${date}T10:00:00`).toISOString(),
    finishedAt: new Date(`${date}T11:00:00`).toISOString(),
    durationSeconds: 3600,
    exercises: exercises.map((e, i) => ({
      id: `e${n}-${i}`,
      name: e.name,
      kind: e.kind ?? "strength",
      restSeconds: 60,
      sets: e.sets.map(([reps, weight], j) => ({
        id: `x${n}-${i}-${j}`,
        reps: e.kind === "duration" ? null : reps,
        weight: e.kind === "duration" ? null : weight,
        seconds: e.kind === "duration" ? reps : null,
        completed: true,
      })),
    })),
  };
}
function data(
  sessions: WorkoutSession[] = [],
  patch: Partial<WorkoutData> = {},
): WorkoutData {
  const value = { ...emptyWorkouts(), sessions, ...patch };
  validateWorkouts(value);
  return value;
}

test("catalog is well-formed, unique and equipment-nested", () => {
  const ids = new Set(exerciseCatalog.map((e) => e.id));
  assert.equal(ids.size, exerciseCatalog.length);
  assert.ok(exerciseCatalog.length >= 40);
  for (const e of exerciseCatalog) {
    assert.ok(e.primary.length, e.name);
    assert.ok(/^[a-z0-9-]+$/.test(e.id));
    assert.ok(
      e.primary.every((m) => !e.secondary.includes(m)),
      e.name,
    );
  }
  assert.ok(equipmentAllows("gym", "home"));
  assert.ok(!equipmentAllows("home", "dumbbells"));
  assert.equal(
    findCatalogExercise("  barbell BENCH press ")?.id,
    "barbell-bench-press",
  );
});

test("focus labels gain catalog names but stay strict for custom names", () => {
  assert.ok(exerciseFocus({ name: "Lat pulldown" }).specified);
  assert.deepEqual(exerciseFocus({ name: "Lat pulldown" }).areas, [
    "back",
    "arms",
  ]);
  assert.equal(exerciseFocus({ name: "Dumbbell press" }).specified, false);
  // Legacy starter keeps its original order.
  assert.deepEqual(exerciseFocus({ name: "Wall push-up" }).areas, [
    "chest",
    "shoulders",
    "arms",
  ]);
  assert.deepEqual(exerciseMuscles("Walk or cycle").primary, []);
  assert.deepEqual(exerciseMuscles("My mystery move"), {
    primary: [],
    secondary: [],
  });
});

test("recovery drops after training and returns over 48–72 hours", () => {
  const legs = session("2026-11-28", [
    {
      name: "Barbell back squat",
      sets: [
        [8, 60],
        [8, 60],
        [8, 60],
      ],
    },
    {
      name: "Romanian deadlift",
      sets: [
        [10, 50],
        [10, 50],
        [10, 50],
      ],
    },
  ]);
  const fresh = muscleRecovery([legs], new Date("2026-11-28T12:00:00"));
  assert.ok(fresh.quads < 70 && fresh.glutes < 50, JSON.stringify(fresh));
  assert.equal(fresh.chest, 100);
  const later = muscleRecovery([legs], new Date("2026-11-30T12:00:00"));
  assert.ok(later.quads > fresh.quads && later.quads < 100);
  assert.equal(
    muscleRecovery([legs], new Date("2026-12-02T12:00:00")).quads,
    100,
  );
  // Future-dated logs never count.
  assert.equal(
    muscleRecovery([legs], new Date("2026-11-27T12:00:00")).quads,
    100,
  );
});

test("weekly targets count primary sets per group within Monday–Sunday", () => {
  const value = data([
    session("2026-11-24", [
      {
        name: "Barbell bench press",
        sets: [
          [8, 60],
          [8, 60],
          [8, 60],
        ],
      },
    ]),
    session("2026-11-26", [
      {
        name: "Lat pulldown",
        sets: [
          [10, 50],
          [10, 50],
        ],
      },
    ]),
    session("2026-11-20", [{ name: "Lat pulldown", sets: [[10, 50]] }]), // previous week
    session("2026-11-27", [
      {
        name: "Plank",
        kind: "duration",
        sets: [
          [45, null],
          [45, null],
        ],
      },
    ]),
  ]);
  const targets = weeklyTargets(value, "2026-11-28");
  const by = Object.fromEntries(targets.groups.map((g) => [g.group, g]));
  assert.equal(by.push.done, 3);
  assert.equal(by.pull.done, 2);
  assert.equal(by.legs.done, 0);
  assert.equal(by.core.done, 2);
  assert.equal(targets.muscles.triceps, 1.5);
  assert.ok(by.push.target > by.core.target);
  assert.ok(targets.progress > 0 && targets.progress < 1);
  // Beginner targets are lower than advanced.
  const advanced = weeklyTargets(
    saveCoachSettings(value, { level: "advanced" }),
    "2026-11-28",
  );
  assert.ok(advanced.groups[0].target > by.push.target);
});

test("double progression adds load only after the top of the range", () => {
  const coach = defaultCoach();
  const bench = findCatalogExercise("Barbell bench press")!;
  const hit = exerciseHistory([
    session("2026-11-25", [
      {
        name: "Barbell bench press",
        sets: [
          [12, 60],
          [12, 60],
          [12, 60],
        ],
      },
    ]),
  ]);
  const up = prescribe(
    bench,
    hit.get("barbell bench press"),
    coach,
    "kg",
    80,
    3,
  );
  assert.equal(up.weight, 62.5);
  assert.equal(up.reps, 8);
  assert.equal(up.note.calibrating, false);
  const miss = exerciseHistory([
    session("2026-11-25", [
      {
        name: "Barbell bench press",
        sets: [
          [12, 60],
          [9, 60],
          [8, 60],
        ],
      },
    ]),
  ]);
  const same = prescribe(
    bench,
    miss.get("barbell bench press"),
    coach,
    "kg",
    80,
    3,
  );
  assert.equal(same.weight, 60);
  assert.equal(same.reps, 9);
  // Logged in lb, prescribed in kg and back.
  const lb = exerciseHistory([
    session(
      "2026-11-25",
      [{ name: "Barbell bench press", sets: [[8, 135]] }],
      "lb",
    ),
  ]);
  assert.equal(
    prescribe(bench, lb.get("barbell bench press"), coach, "lb", 80, 3).weight,
    135,
  );
  assert.equal(
    prescribe(bench, lb.get("barbell bench press"), coach, "kg", 80, 3).weight,
    60,
  );
  // No history → calibrated starting estimate from body weight.
  const start = prescribe(bench, undefined, coach, "kg", 80, 3);
  assert.equal(start.note.calibrating, true);
  assert.equal(start.weight, 27.5);
  // Bodyweight and timed movements progress reps/seconds instead.
  const plank = findCatalogExercise("Plank")!;
  const held = exerciseHistory([
    session("2026-11-25", [
      { name: "Plank", kind: "duration", sets: [[40, null]] },
    ]),
  ]);
  assert.equal(
    prescribe(plank, held.get("plank"), coach, "kg", 80, 3).seconds,
    45,
  );
  assert.equal(roundLoad(27, "lb", 2.5), 60);
  assert.equal(estimatedOneRepMax(100, 1), 100);
  assert.equal(Math.round(estimatedOneRepMax(100, 10)), 133);
});

test("new users get a full-body plan that fits equipment and duration", () => {
  const value = data([], {
    coach: { ...defaultCoach(), equipment: "home", minutes: 30 },
  });
  const plan = generatePlan({ data: value, now: NOW, bodyKg: 70 });
  assert.equal(plan.focus, "full");
  assert.equal(plan.routine.exercises.length, exerciseCount(30));
  for (const exercise of plan.routine.exercises) {
    const item = findCatalogExercise(exercise.name)!;
    assert.equal(item.equipment, "home");
    assert.ok(plan.notes[exercise.id]);
  }
  // Deterministic for the same day and inputs.
  assert.deepEqual(generatePlan({ data: value, now: NOW, bodyKg: 70 }), plan);
  // Saving it keeps the data valid.
  validateWorkouts(setTodayPlan(value, plan));
});

test("generator rotates away from fatigued muscles", () => {
  const value = data(
    [
      session("2026-11-27", [
        {
          name: "Barbell back squat",
          sets: [
            [8, 60],
            [8, 60],
            [8, 60],
            [8, 60],
          ],
        },
        {
          name: "Romanian deadlift",
          sets: [
            [8, 60],
            [8, 60],
            [8, 60],
            [8, 60],
          ],
        },
        {
          name: "Machine leg press",
          sets: [
            [10, 100],
            [10, 100],
            [10, 100],
          ],
        },
      ]),
    ],
    { coach: { ...defaultCoach(), minutes: 60, level: "intermediate" } },
  );
  const recovery = muscleRecovery(value.sessions, NOW);
  const ranked = rankFocuses(value, recovery, "2026-11-28");
  assert.ok(
    ["push", "pull", "upper"].includes(ranked[0].focus),
    ranked[0].focus,
  );
  const plan = generatePlan({ data: value, now: NOW, bodyKg: 75 });
  assert.equal(plan.routine.exercises.length, 8);
  const names = plan.routine.exercises.map((e) => e.name);
  assert.equal(new Set(names).size, names.length);
  // Core work, if any, is last; compounds lead.
  assert.ok(findCatalogExercise(names[0])!.compound);
  // Forced focus still respected.
  assert.equal(
    generatePlan({ data: value, now: NOW, focus: "legs" }).focus,
    "legs",
  );
});

test("plan lifecycle: swap, remove/exclude, start, finish, status", () => {
  let value = ensureTodayPlan({ data: data(), now: NOW, bodyKg: 70 })!;
  assert.equal(ensureTodayPlan({ data: value, now: NOW }), null);
  assert.equal(planStatus(value), "ready");
  const first = coachOf(value).plan!.routine.exercises[0];
  const options = swapOptions(value, first.id);
  assert.ok(options.length);
  value = swapPlanExercise(value, first.id, options[0].id, 70);
  const swapped = coachOf(value).plan!.routine.exercises[0];
  assert.equal(swapped.name, options[0].name);
  assert.equal(swapped.sets.length, first.sets.length);
  value = removePlanExercise(value, swapped.id, true);
  assert.ok(coachOf(value).excluded.includes(options[0].id));
  assert.ok(
    !generatePlan({
      data: value,
      now: NOW,
      focus: coachOf(value).plan!.focus,
    }).routine.exercises.some((e) => e.name === options[0].name),
  );
  value = startCoachWorkout(value, NOW);
  assert.equal(planStatus(value), "active");
  assert.throws(
    () => swapPlanExercise(value, swapped.id, options[1].id),
    /started/,
  );
  assert.throws(() => startCoachWorkout(value, NOW), /current workout/);
  const active = value.active!;
  value = completeSet(
    value,
    active.exercises[0].id,
    active.exercises[0].sets[0].id,
    true,
    NOW,
  );
  value = finishWorkout(
    value,
    active.id,
    1800,
    new Date("2026-11-28T13:00:00"),
  );
  assert.equal(planStatus(value), "done");
  // Tomorrow, a fresh plan replaces it.
  const tomorrow = ensureTodayPlan({
    data: value,
    now: new Date("2026-11-29T09:00:00"),
  })!;
  assert.equal(coachOf(tomorrow).plan!.date, "2026-11-29");
  assert.equal(planStatus(tomorrow), "ready");
});

test("settings changes drop an unstarted plan and are validated", () => {
  const value = ensureTodayPlan({ data: data(), now: NOW })!;
  assert.ok(coachOf(saveCoachSettings(value, { daysPerWeek: 4 })).plan);
  assert.equal(
    coachOf(saveCoachSettings(value, { minutes: 20 })).plan,
    undefined,
  );
  assert.throws(
    () => saveCoachSettings(value, { minutes: 17 }),
    /coach settings/,
  );
  assert.throws(
    () => saveCoachSettings(value, { excluded: ["not-real"] }),
    /coach settings/,
  );
  assert.throws(
    () =>
      validateWorkouts({
        ...value,
        coach: {
          ...coachOf(value),
          plan: {
            ...coachOf(value).plan!,
            notes: { ghost: { reason: "x", calibrating: false } },
          },
        },
      }),
    /planned workout/,
  );
});

test("personal records use Epley and ignore the first baseline", () => {
  const a = session("2026-11-20", [
    { name: "Barbell bench press", sets: [[8, 60]] },
  ]);
  const b = session("2026-11-24", [
    {
      name: "Barbell bench press",
      sets: [
        [8, 65],
        [5, 70],
      ],
    },
  ]);
  const c = session("2026-11-26", [
    { name: "Barbell bench press", sets: [[6, 60]] },
  ]);
  const records = personalRecords([c, b, a]);
  assert.equal(records.timeline.length, 1);
  assert.equal(records.timeline[0].sessionId, b.id);
  assert.equal(records.best[0].kg, 65);
  assert.equal(sessionRecords([a, b, c], c.id).length, 0);
});

test("stats: weekly goal streaks, milestones and calendar", () => {
  const sessions = [
    // Goal 2/week, met in the two previous weeks, current week in progress.
    session("2026-11-10", [{ name: "Push-up", sets: [[10, null]] }]),
    session("2026-11-12", [{ name: "Push-up", sets: [[10, null]] }]),
    session("2026-11-17", [{ name: "Push-up", sets: [[10, null]] }]),
    session("2026-11-19", [{ name: "Barbell bench press", sets: [[10, 50]] }]),
    session("2026-11-24", [{ name: "Barbell bench press", sets: [[10, 55]] }]),
  ];
  const stats = workoutStats(
    data(sessions, { coach: { ...defaultCoach(), daysPerWeek: 2 } }),
    "2026-11-28",
  );
  assert.equal(stats.total, 5);
  assert.equal(stats.thisWeek, 1);
  assert.equal(stats.streak, 2);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.volumeKg, 1050);
  const m = Object.fromEntries(stats.milestones.map((x) => [x.id, x]));
  assert.ok(
    m.first.achieved && m.five.achieved && !m.ten.achieved && m.pr.achieved,
  );
  const grid = monthGrid("2026-11");
  assert.equal(grid[0].indexOf("2026-11-01"), 6); // Nov 1 2026 is a Sunday
  assert.ok(grid.every((w) => w.length === 7));
  assert.equal(profileBodyKg("72.5"), 72.5);
  assert.equal(profileBodyKg("abc"), null);
});
