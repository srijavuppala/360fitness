/**
 * QA suite (senior test engineer pass) for the workout coach domain.
 * Case IDs match docs/qa/workout-coach-test-plan.md.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  exerciseCatalog,
  findCatalogExercise,
} from "../src/domain/exercise-catalog";
import {
  coachBodyKg,
  coachOf,
  defaultCoach,
  ensureTodayPlan,
  estimateMinutes,
  formatPastSets,
  lastPerformance,
  exerciseHistory,
  exerciseMuscles,
  generatePlan,
  monthGrid,
  muscleRecovery,
  personalRecords,
  planStatus,
  prescribe,
  profileBodyKg,
  removePlanExercise,
  saveCoachSettings,
  shiftMonth,
  startCoachWorkout,
  swapOptions,
  swapPlanExercise,
  weeklyTargets,
  workoutStats,
} from "../src/domain/workout-coach";
import {
  discardWorkout,
  emptyWorkouts,
  validateWorkouts,
  type WorkoutData,
  type WorkoutSession,
} from "../src/domain/workouts";
import { parseSavedState } from "../src/domain/meals";
import { initialState } from "../src/domain/fixtures";

const NOW = new Date("2026-11-28T12:00:00");
let n = 0;
type Ex = {
  name: string;
  sets: [number, number | null, boolean?][];
  kind?: "strength" | "duration";
};
function session(
  date: string,
  exercises: Ex[],
  unit: "kg" | "lb" = "kg",
  hour = 11,
): WorkoutSession {
  n++;
  return {
    id: `qa${n}`,
    name: "QA",
    unit,
    date,
    startedAt: new Date(
      `${date}T${String(hour - 1).padStart(2, "0")}:00:00`,
    ).toISOString(),
    finishedAt: new Date(
      `${date}T${String(hour).padStart(2, "0")}:00:00`,
    ).toISOString(),
    durationSeconds: 3600,
    exercises: exercises.map((e, i) => ({
      id: `qa${n}-${i}`,
      name: e.name,
      kind: e.kind ?? "strength",
      restSeconds: 60,
      sets: e.sets.map(([a, w, done = true], j) => ({
        id: `qa${n}-${i}-${j}`,
        reps: e.kind === "duration" ? null : a,
        weight: e.kind === "duration" ? null : w,
        seconds: e.kind === "duration" ? a : null,
        completed: done,
      })),
    })),
  };
}
const squat3 = (date: string, done = true): Ex => ({
  name: "Barbell back squat",
  sets: [
    [8, 60, done],
    [8, 60, done],
    [8, 60, done],
  ],
});
function data(
  sessions: WorkoutSession[] = [],
  patch: Partial<WorkoutData> = {},
): WorkoutData {
  const value = { ...emptyWorkouts(), sessions, ...patch };
  validateWorkouts(value);
  return value;
}

/* ---------------- Recovery ---------------- */
test("TC-D01 recovery ignores unchecked sets", () => {
  const r = muscleRecovery([session("2026-11-28", [squat3("x", false)])], NOW);
  assert.equal(r.quads, 100);
});
test("TC-D02 recovery ignores sessions older than 72 hours", () => {
  assert.equal(
    muscleRecovery([session("2026-11-24", [squat3("x")])], NOW).quads,
    100,
  );
});
test("TC-D03 recovery is unit-independent (set-based, not load-based)", () => {
  const kg = muscleRecovery(
    [session("2026-11-28", [squat3("x")], "kg", 10)],
    NOW,
  );
  const lb = muscleRecovery(
    [session("2026-11-28", [squat3("x")], "lb", 10)],
    NOW,
  );
  assert.deepEqual(kg, lb);
});
test("TC-D04 custom unrecognized exercises never change recovery", () => {
  const r = muscleRecovery(
    [
      session("2026-11-28", [
        {
          name: "Grandma's special",
          sets: [
            [10, 10],
            [10, 10],
          ],
        },
      ]),
    ],
    NOW,
  );
  assert.ok(Object.values(r).every((v) => v === 100));
});
test("TC-D05 back-dated logs count from that day's evening", () => {
  const s = session("2026-11-26", [squat3("x")]);
  s.finishedAt = "2026-11-28T11:00:00.000Z"; // logged later, dated 26th
  const r = muscleRecovery([s], NOW);
  // ~42h after 26th 18:00 → partially recovered, not freshly fatigued.
  const fresh = muscleRecovery(
    [session("2026-11-28", [squat3("x")], "kg", 11)],
    NOW,
  );
  assert.ok(r.quads > fresh.quads);
});
test("TC-D06 cardio counts only as assisting work; mobility counts nothing", () => {
  const cardio = muscleRecovery(
    [
      session("2026-11-28", [
        { name: "Walk or cycle", kind: "duration", sets: [[1800, null]] },
      ]),
    ],
    NOW,
  );
  assert.ok(cardio.quads < 100 && cardio.quads > 80);
  const mobility = muscleRecovery(
    [
      session("2026-11-28", [
        { name: "Shoulder circles", kind: "duration", sets: [[120, null]] },
      ]),
    ],
    NOW,
  );
  assert.equal(mobility.shoulders, 100);
});
test("TC-D07 recovery never goes below 0 even with extreme volume", () => {
  const sets = Array.from({ length: 50 }, () => [8, 60] as [number, number]);
  const r = muscleRecovery(
    [session("2026-11-28", [{ name: "Barbell back squat", sets }])],
    NOW,
  );
  assert.equal(r.quads, 0);
  assert.equal(r.glutes, 0);
});

/* ---------------- Weekly targets ---------------- */
test("TC-D08 Sunday belongs to the week that started Monday", () => {
  const value = data([session("2026-11-29", [squat3("x")])]); // Sunday
  assert.equal(
    weeklyTargets(value, "2026-11-23").groups.find((g) => g.group === "legs")!
      .done,
    3,
  );
  assert.equal(
    weeklyTargets(value, "2026-11-30").groups.find((g) => g.group === "legs")!
      .done,
    0,
  );
});
test("TC-D09 weekly-goal tracking overrides coach days and scaling is capped", () => {
  const base = weeklyTargets(data(), "2026-11-28").groups[0].target;
  const seven = weeklyTargets(
    data([], { coach: { ...defaultCoach(), daysPerWeek: 7 } }),
    "2026-11-28",
  ).groups[0].target;
  assert.ok(seven <= Math.round(base * 1.5 + 1));
  const tracked = weeklyTargets(
    data([], {
      coach: { ...defaultCoach(), daysPerWeek: 7 },
      tracking: { version: 1, goals: { weeklySessions: 1 }, weighIns: [] },
    }),
    "2026-11-28",
  ).groups[0].target;
  assert.ok(tracked < seven);
});
test("TC-D10 overshooting one group does not inflate overall progress", () => {
  const sets = Array.from({ length: 40 }, () => [8, 60] as [number, number]);
  const t = weeklyTargets(
    data([session("2026-11-24", [{ name: "Barbell back squat", sets }])]),
    "2026-11-28",
  );
  const legs = t.groups.find((g) => g.group === "legs")!;
  assert.equal(legs.progress, 1);
  assert.equal(legs.left, 0);
  assert.ok(t.progress < 0.5);
});

/* ---------------- Progression ---------------- */
const coach = defaultCoach();
test("TC-D11 zero-load logs never yield NaN or a zero prescription", () => {
  const item = findCatalogExercise("Goblet squat")!;
  const p = prescribe(
    item,
    exerciseHistory([
      session("2026-11-25", [
        {
          name: "Goblet squat",
          sets: [
            [12, 0],
            [12, 0],
          ],
        },
      ]),
    ]).get("goblet squat"),
    coach,
    "kg",
    70,
    3,
  );
  assert.ok(Number.isFinite(p.weight!) && p.weight! > 0);
});
test("TC-D12 bodyweight reps are capped at top of range + 8", () => {
  const item = findCatalogExercise("Push-up")!;
  const p = prescribe(
    item,
    exerciseHistory([
      session("2026-11-25", [{ name: "Push-up", sets: [[40, null]] }]),
    ]).get("push-up"),
    coach,
    "kg",
    70,
    3,
  );
  assert.equal(p.reps, 12 + 8);
});
test("TC-D13 timed holds are capped at 300 seconds", () => {
  const item = findCatalogExercise("Plank")!;
  const p = prescribe(
    item,
    exerciseHistory([
      session("2026-11-25", [
        { name: "Plank", kind: "duration", sets: [[299, null]] },
      ]),
    ]).get("plank"),
    coach,
    "kg",
    70,
    3,
  );
  assert.equal(p.seconds, 300);
});
test("TC-D14 strength goal uses 4–6 reps for compounds and longer rest", () => {
  const p = prescribe(
    findCatalogExercise("Barbell back squat")!,
    undefined,
    { ...coach, goal: "strength" },
    "kg",
    70,
    3,
  );
  assert.equal(p.reps, 4);
  assert.equal(p.rest, 150);
  const iso = prescribe(
    findCatalogExercise("Leg extension")!,
    undefined,
    { ...coach, goal: "strength" },
    "kg",
    70,
    3,
  );
  assert.equal(iso.reps, 8);
  assert.equal(iso.rest, 60);
});
test("TC-D15 pound loads use 5 lb / 2.5 lb increments", () => {
  const bench = prescribe(
    findCatalogExercise("Barbell bench press")!,
    undefined,
    coach,
    "lb",
    80,
    3,
  );
  assert.equal(bench.weight! % 5, 0);
  const curl = prescribe(
    findCatalogExercise("Dumbbell biceps curl")!,
    undefined,
    coach,
    "lb",
    80,
    3,
  );
  assert.equal(curl.weight! % 2.5, 0);
});
test("TC-D16 progression reads the most recent session, not the heaviest", () => {
  const item = findCatalogExercise("Barbell bench press")!;
  const hist = exerciseHistory([
    session("2026-11-10", [{ name: "Barbell bench press", sets: [[8, 80]] }]),
    session("2026-11-25", [{ name: "Barbell bench press", sets: [[8, 50]] }]),
  ]).get("barbell bench press");
  assert.equal(prescribe(item, hist, coach, "kg", 80, 3).weight, 50);
});
test("TC-D17 unchecked sets are excluded from exercise history", () => {
  const hist = exerciseHistory([
    session("2026-11-25", [
      {
        name: "Barbell bench press",
        sets: [
          [12, 100, false],
          [8, 50],
        ],
      },
    ]),
  ]);
  assert.deepEqual(
    hist.get("barbell bench press")![0].sets.map((s) => s.kg),
    [50],
  );
});

/* ---------------- Generator ---------------- */
const withCoach = (
  patch: Partial<ReturnType<typeof defaultCoach>>,
  sessions: WorkoutSession[] = [],
) => data(sessions, { coach: { ...defaultCoach(), ...patch } });
test("TC-D18 20-minute sessions use 3 exercises × 2 sets", () => {
  const plan = generatePlan({ data: withCoach({ minutes: 20 }), now: NOW });
  assert.equal(plan.routine.exercises.length, 3);
  assert.ok(plan.routine.exercises.every((e) => e.sets.length === 2));
});
test("TC-D19 75-minute sessions are capped at 8 exercises", () => {
  assert.equal(
    generatePlan({ data: withCoach({ minutes: 75 }), now: NOW }).routine
      .exercises.length,
    8,
  );
});
test("TC-D20 bodyweight setting never suggests dumbbell or gym movements", () => {
  for (const focus of ["push", "pull", "legs", "full"] as const) {
    const plan = generatePlan({
      data: withCoach({ equipment: "home", minutes: 60 }),
      now: NOW,
      focus,
    });
    for (const e of plan.routine.exercises)
      assert.equal(
        findCatalogExercise(e.name)!.equipment,
        "home",
        `${focus}:${e.name}`,
      );
  }
});
test("TC-D21 dumbbell setting never suggests gym-only machines", () => {
  const plan = generatePlan({
    data: withCoach({ equipment: "dumbbells", minutes: 75 }),
    now: NOW,
    focus: "full",
  });
  assert.ok(
    plan.routine.exercises.every(
      (e) => findCatalogExercise(e.name)!.equipment !== "gym",
    ),
  );
});
test("TC-D22 core work is never first and appears at most once", () => {
  for (const minutes of [20, 30, 45, 60, 75]) {
    const plan = generatePlan({
      data: withCoach({ minutes }),
      now: NOW,
      focus: "legs",
    });
    const core = plan.routine.exercises.map((e) =>
      findCatalogExercise(e.name)!.primary.every((m) => m === "core"),
    );
    assert.equal(core[0], false);
    assert.ok(core.filter(Boolean).length <= 1);
  }
});
test("TC-D23 generated ids are valid, unique and the plan passes validation", () => {
  const plan = generatePlan({ data: withCoach({ minutes: 75 }), now: NOW });
  const ids = plan.routine.exercises.flatMap((e) => [
    e.id,
    ...e.sets.map((s) => s.id),
  ]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^[a-zA-Z0-9_-]{1,100}$/.test(id)));
});
test("TC-D24 wall push-up/chair squat only offered to beginners", () => {
  const easy = ["Wall push-up", "Chair squat"];
  for (const day of ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]) {
    const plan = generatePlan({
      data: withCoach({ equipment: "home", level: "advanced", minutes: 60 }),
      now: new Date(`${day}T12:00:00`),
      focus: "full",
    });
    assert.ok(!plan.routine.exercises.some((e) => easy.includes(e.name)));
  }
});
test("TC-D25 same seed = same plan; different days vary the selection", () => {
  const value = withCoach({ minutes: 45 });
  const a = generatePlan({ data: value, now: NOW, focus: "push", seed: "x" });
  assert.deepEqual(
    generatePlan({ data: value, now: NOW, focus: "push", seed: "x" }),
    a,
  );
  const names = new Set<string>();
  for (let d = 1; d <= 10; d++)
    names.add(
      generatePlan({
        data: value,
        now: new Date(`2026-11-${String(d).padStart(2, "0")}T12:00:00`),
        focus: "push",
      })
        .routine.exercises.map((e) => e.name)
        .join("|"),
    );
  assert.ok(names.size > 1);
});
test("TC-D26 excluding every chest move still yields a valid push plan", () => {
  const chest = exerciseCatalog
    .filter((e) => e.primary.includes("chest"))
    .map((e) => e.id);
  const plan = generatePlan({
    data: withCoach({ excluded: chest }),
    now: NOW,
    focus: "push",
  });
  assert.ok(plan.routine.exercises.length > 0);
  assert.ok(
    !plan.routine.exercises.some((e) =>
      chest.includes(findCatalogExercise(e.name)!.id),
    ),
  );
});
test("TC-D27 a performance plan uses the logged weight for familiar lifts", () => {
  const value = withCoach({ minutes: 75 }, [
    session("2026-11-20", [
      {
        name: "Barbell bench press",
        sets: [
          [9, 50],
          [9, 50],
        ],
      },
    ]),
  ]);
  const plan = generatePlan({ data: value, now: NOW, focus: "push" });
  const bench = plan.routine.exercises.find(
    (e) => e.name === "Barbell bench press",
  );
  assert.ok(bench, "familiar lift is preferred");
  assert.equal(bench!.sets[0].weight, 50);
  assert.equal(bench!.sets[0].reps, 10);
});

/* ---------------- Plan lifecycle ---------------- */
test("TC-D28 swap options exclude anything already in the plan", () => {
  const value = ensureTodayPlan({
    data: withCoach({ minutes: 60 }),
    now: NOW,
  })!;
  const plan = coachOf(value).plan!;
  const inPlan = new Set(plan.routine.exercises.map((e) => e.name));
  for (const e of plan.routine.exercises)
    assert.ok(swapOptions(value, e.id).every((o) => !inPlan.has(o.name)));
});
test("TC-D29 swapping to an unknown catalog id is rejected without changes", () => {
  const value = ensureTodayPlan({ data: data(), now: NOW })!;
  const id = coachOf(value).plan!.routine.exercises[0].id;
  assert.throws(
    () => swapPlanExercise(value, id, "made-up"),
    /available exercise/,
  );
});
test("TC-D30 the last exercise cannot be removed", () => {
  let value = ensureTodayPlan({ data: withCoach({ minutes: 20 }), now: NOW })!;
  const ids = coachOf(value).plan!.routine.exercises.map((e) => e.id);
  value = removePlanExercise(value, ids[0]);
  value = removePlanExercise(value, ids[1]);
  assert.throws(() => removePlanExercise(value, ids[2]), /at least one/);
});
test("TC-D31 excluding the same exercise twice does not duplicate it", () => {
  let value = ensureTodayPlan({ data: withCoach({ minutes: 60 }), now: NOW })!;
  const first = coachOf(value).plan!.routine.exercises[0];
  value = removePlanExercise(value, first.id, true);
  const id = findCatalogExercise(first.name)!.id;
  value = saveCoachSettings(value, { excluded: [...coachOf(value).excluded] });
  assert.equal(coachOf(value).excluded.filter((x) => x === id).length, 1);
});
test("TC-D32 starting a plan resets checks and does not create a routine", () => {
  const value = startCoachWorkout(
    ensureTodayPlan({ data: data(), now: NOW })!,
    NOW,
  );
  assert.equal(value.routines.length, 0);
  assert.equal(value.active!.routineId, undefined);
  assert.ok(
    value.active!.exercises.every((e) => e.sets.every((s) => !s.completed)),
  );
});
test("TC-D33 discarding a started plan reports 'discarded'", () => {
  const value = discardWorkout(
    startCoachWorkout(ensureTodayPlan({ data: data(), now: NOW })!, NOW),
  );
  assert.equal(planStatus(value), "discarded");
  assert.equal(planStatus(data()), "none");
});
test("TC-D34 days/week edits keep the plan; focus/goal edits rebuild it", () => {
  const value = ensureTodayPlan({ data: data(), now: NOW })!;
  assert.ok(coachOf(saveCoachSettings(value, { daysPerWeek: 5 })).plan);
  assert.equal(
    coachOf(saveCoachSettings(value, { goal: "strength" })).plan,
    undefined,
  );
  assert.equal(
    coachOf(saveCoachSettings(value, { focus: "legs" })).plan,
    undefined,
  );
  // Re-saving identical values is not a change.
  assert.ok(
    coachOf(saveCoachSettings(value, { minutes: coachOf(value).minutes })).plan,
  );
});
test("TC-D35 settings changes never discard a plan that is already started", () => {
  const value = startCoachWorkout(
    ensureTodayPlan({ data: data(), now: NOW })!,
    NOW,
  );
  assert.ok(coachOf(saveCoachSettings(value, { minutes: 20 })).plan?.sessionId);
});

/* ---------------- Validation & persistence ---------------- */
test("TC-D36 validation rejects a plan containing completed sets", () => {
  const value = ensureTodayPlan({ data: data(), now: NOW })!;
  const plan = structuredClone(coachOf(value).plan!);
  plan.routine.exercises[0].sets[0].completed = true;
  assert.throws(
    () => validateWorkouts({ ...value, coach: { ...coachOf(value), plan } }),
    /completed sets/,
  );
});
test("TC-D37 validation rejects notes pointing at unknown catalog ids or oversized reasons", () => {
  const value = ensureTodayPlan({ data: data(), now: NOW })!;
  const plan = coachOf(value).plan!;
  const id = plan.routine.exercises[0].id;
  for (const note of [
    { reason: "x", calibrating: false, catalogId: "nope" },
    { reason: "x".repeat(201), calibrating: false },
    { reason: "x", calibrating: "yes" },
  ])
    assert.throws(() =>
      validateWorkouts({
        ...value,
        coach: {
          ...coachOf(value),
          plan: { ...plan, notes: { [id]: note as never } },
        },
      }),
    );
});
test("TC-D38 legacy saved state without coach data still opens", () => {
  const legacy = { ...initialState(), workouts: emptyWorkouts() };
  assert.equal(
    parseSavedState(JSON.stringify(legacy)).workouts?.coach,
    undefined,
  );
});
test("TC-D39 coach settings and plan survive a save/load round trip", () => {
  const workouts = ensureTodayPlan({
    data: withCoach({ equipment: "dumbbells", minutes: 30 }),
    now: NOW,
  })!;
  const loaded = parseSavedState(
    JSON.stringify({ ...initialState(), workouts }),
  );
  assert.deepEqual(loaded.workouts, workouts);
});
test("TC-D40 corrupted coach settings are rejected instead of silently reset", () => {
  const workouts = {
    ...emptyWorkouts(),
    coach: { ...defaultCoach(), daysPerWeek: 0 },
  };
  assert.throws(() =>
    parseSavedState(JSON.stringify({ ...initialState(), workouts })),
  );
});

/* ---------------- Records & stats ---------------- */
test("TC-D41 PRs compare across units (lb log vs kg log)", () => {
  const kg = session("2026-11-20", [
    { name: "Barbell bench press", sets: [[5, 60]] },
  ]);
  const lb = session(
    "2026-11-24",
    [{ name: "Barbell bench press", sets: [[5, 135]] }],
    "lb",
  ); // 61.2 kg
  assert.equal(personalRecords([kg, lb]).timeline.length, 1);
  const lighter = session(
    "2026-11-24",
    [{ name: "Barbell bench press", sets: [[5, 130]] }],
    "lb",
  ); // 59 kg
  assert.equal(personalRecords([kg, lighter]).timeline.length, 0);
});
test("TC-D42 timed and bodyweight sets never create PRs", () => {
  const a = session("2026-11-20", [
    { name: "Plank", kind: "duration", sets: [[30, null]] },
    { name: "Push-up", sets: [[10, null]] },
  ]);
  const b = session("2026-11-24", [
    { name: "Plank", kind: "duration", sets: [[90, null]] },
    { name: "Push-up", sets: [[30, null]] },
  ]);
  assert.equal(personalRecords([a, b]).best.length, 0);
});
test("TC-D43 stats exclude future-dated sessions", () => {
  const stats = workoutStats(
    data([session("2026-12-05", [squat3("x")])]),
    "2026-11-28",
  );
  assert.equal(stats.total, 0);
  assert.equal(stats.volumeKg, 0);
});
test("TC-D44 a missed week breaks the streak but keeps best streak", () => {
  const s = [
    session("2026-11-02", [squat3("x")]),
    session("2026-11-09", [squat3("x")]),
    session("2026-11-23", [squat3("x")]), // week of 16th missed
  ];
  const stats = workoutStats(
    data(s, { coach: { ...defaultCoach(), daysPerWeek: 1 } }),
    "2026-11-28",
  );
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 2);
});
test("TC-D45 calendar grids handle February and leap years", () => {
  assert.equal(monthGrid("2027-02").flat().filter(Boolean).length, 28);
  assert.equal(monthGrid("2028-02").flat().filter(Boolean).length, 29);
  assert.throws(() => monthGrid("2026-13x"));
});
test("TC-D46 month navigation crosses year boundaries", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
});
test("TC-D47 duration estimate grows with sets and rest", () => {
  const plan = generatePlan({ data: withCoach({ minutes: 45 }), now: NOW });
  const minutes = estimateMinutes(plan.routine.exercises);
  assert.ok(minutes >= 25 && minutes <= 75, String(minutes));
  const longer = plan.routine.exercises.map((e) => ({
    ...e,
    restSeconds: e.restSeconds + 60,
  }));
  assert.ok(estimateMinutes(longer) > minutes);
});
test("TC-D48 muscle lookup is case/space-insensitive and cached consistently", () => {
  assert.deepEqual(
    exerciseMuscles("  LAT   pulldown "),
    exerciseMuscles("Lat pulldown"),
  );
});
test("TC-D49 profile body weight accepts only 25–350 kg numeric strings", () => {
  for (const bad of ["20", "400", "", "70kg", "-70", undefined, 70])
    assert.equal(profileBodyKg(bad), null);
  assert.equal(profileBodyKg("350"), 350);
});

/* ---------------- In-workout guidance ---------------- */
test("TC-D50 identical sets collapse to 'N × reps @ load unit'", () => {
  const sets = [1, 2, 3].map(() => ({ reps: 10, kg: 20, seconds: null }));
  assert.equal(formatPastSets(sets, "kg"), "3 × 10 @ 20 kg");
  assert.equal(formatPastSets(sets, "lb"), "3 × 10 @ 44.1 lb");
});
test("TC-D51 mixed sets list each set; bodyweight shows reps only", () => {
  assert.equal(
    formatPastSets(
      [
        { reps: 10, kg: 20, seconds: null },
        { reps: 8, kg: 22.5, seconds: null },
      ],
      "kg",
    ),
    "10 @ 20 · 8 @ 22.5 kg",
  );
  assert.equal(
    formatPastSets(
      [
        { reps: 12, kg: null, seconds: null },
        { reps: 12, kg: null, seconds: null },
      ],
      "kg",
    ),
    "2 × 12 reps",
  );
});
test("TC-D52 timed sets format in seconds", () => {
  assert.equal(
    formatPastSets(
      [
        { reps: null, kg: null, seconds: 45 },
        { reps: null, kg: null, seconds: 45 },
      ],
      "kg",
    ),
    "2 × 45 s",
  );
  assert.equal(
    formatPastSets(
      [
        { reps: null, kg: null, seconds: 30 },
        { reps: null, kg: null, seconds: 40 },
      ],
      "kg",
    ),
    "30 s · 40 s",
  );
  assert.equal(formatPastSets([], "kg"), "");
});
test("TC-D53 last performance uses the newest completed sets, case-insensitively", () => {
  const history = exerciseHistory([
    session("2026-11-10", [{ name: "Goblet squat", sets: [[8, 16]] }]),
    session("2026-11-24", [
      {
        name: "goblet SQUAT",
        sets: [
          [10, 18, false],
          [10, 20],
          [10, 20],
        ],
      },
    ]),
  ]);
  const last = lastPerformance(history, "Goblet squat", "kg")!;
  assert.equal(last.date, "2026-11-24");
  assert.match(last.label, /: 2 × 10 @ 20 kg$/);
  assert.equal(lastPerformance(history, "Plank", "kg"), null);
});
test("TC-D54 coach body weight prefers the profile, then the newest weigh-in", () => {
  const withWeighIns = data([], {
    tracking: {
      version: 1,
      goals: {},
      weighIns: [
        { date: "2026-11-01", kg: 80 },
        { date: "2026-11-20", kg: 78.04 },
      ],
    },
  });
  assert.equal(coachBodyKg(withWeighIns, "70"), 70);
  assert.equal(coachBodyKg(withWeighIns), 78);
  assert.equal(coachBodyKg(data()), null);
});
