/**
 * Workout coach: muscle recovery, weekly set targets, progressive overload and
 * a deterministic "today's workout" generator. Pure functions over WorkoutData
 * so they are unit-testable and shared by the native and web interfaces.
 *
 * Training rules are deliberately simple and explainable:
 * - Recovery: each completed set adds fatigue to its muscles (primary 1,
 *   assisting 0.5) that wears off linearly over 48–72 h.
 * - Weekly targets: ~10+ hard sets per muscle per week is the evidence-based
 *   starting point for growth (Schoenfeld et al. 2016/2017); scaled by
 *   experience and training days.
 * - Progression: double progression. Reach the top of the rep range on every
 *   set → add the smallest load step and drop to the bottom of the range.
 */
import { localDate } from "./local-records";
import {
  catalogExercise,
  equipmentAllows,
  exerciseCatalog,
  findCatalogExercise,
  muscleGroups,
  muscleList,
  normalizeExerciseName,
  recoveryHours,
  type CatalogExercise,
  type Equipment,
  type Muscle,
  type MuscleGroup,
} from "./exercise-catalog";
import { exerciseFocus } from "./workout-focus";
import {
  validWorkoutDate,
  validateWorkouts,
  type CoachData,
  type CoachGoal,
  type CoachLevel,
  type CoachNote,
  type CoachPlan,
  type PlanFocus,
  type WeightUnit,
  type WorkoutData,
  type WorkoutExercise,
  type WorkoutSession,
} from "./workouts";

export const KG_PER_LB = 1 / 2.2046226218;
const toKg = (weight: number, unit: WeightUnit) =>
  unit === "lb" ? weight * KG_PER_LB : weight;
const fromKg = (kg: number, unit: WeightUnit) =>
  unit === "lb" ? kg / KG_PER_LB : kg;

export function defaultCoach(): CoachData {
  return {
    version: 1,
    minutes: 45,
    equipment: "gym",
    level: "beginner",
    goal: "muscle",
    focus: "auto",
    daysPerWeek: 3,
    excluded: [],
  };
}
export const coachOf = (data: WorkoutData): CoachData =>
  data.coach ?? defaultCoach();

/* ------------------------------------------------------------------ */
/* Muscles worked by any exercise (catalog first, then focus fallback) */
/* ------------------------------------------------------------------ */

export type MuscleLoad = { primary: Muscle[]; secondary: Muscle[] };
const muscleCache = new Map<string, MuscleLoad>();
export function exerciseMuscles(name: string): MuscleLoad {
  const key = normalizeExerciseName(name);
  const cached = muscleCache.get(key);
  if (cached) return cached;
  let result: MuscleLoad;
  const item = findCatalogExercise(key);
  if (item) result = { primary: item.primary, secondary: item.secondary };
  else {
    const focus = exerciseFocus({ name });
    const primary: Muscle[] = [];
    const secondary: Muscle[] = [];
    if (focus.specified && focus.goal !== "Mobility") {
      const target = focus.goal === "Endurance" ? secondary : primary;
      for (const area of focus.areas) {
        if (area === "arms") secondary.push("biceps", "triceps");
        else if (area === "thighs") {
          target.push("quads");
          secondary.push("hamstrings");
        } else target.push(area);
      }
    }
    result = {
      primary,
      secondary: secondary.filter((m) => !primary.includes(m)),
    };
  }
  if (muscleCache.size > 500) muscleCache.clear();
  muscleCache.set(key, result);
  return result;
}

/** Hard-set equivalents: holds up to 3 min = 1 set; cardio 10 min ≈ 1 set. */
function setUnits(exercise: WorkoutExercise, seconds: number | null) {
  if (exercise.kind !== "duration") return 1;
  const s = seconds ?? 0;
  return s <= 180 ? (s > 0 ? 1 : 0) : Math.min(3, s / 600);
}
function sessionTime(session: WorkoutSession) {
  const finished = Date.parse(session.finishedAt);
  // A log back-dated to another day counts from that day's evening.
  return localDate(new Date(finished)) === session.date
    ? finished
    : Date.parse(`${session.date}T18:00:00`);
}

/* ---------------------------- Recovery ---------------------------- */

const FATIGUE_PER_SET = 11; // ≈9 hard sets fully fatigue a muscle
export type Recovery = Record<Muscle, number>;
export function muscleRecovery(
  sessions: readonly WorkoutSession[],
  now = new Date(),
): Recovery {
  const fatigue = Object.fromEntries(muscleList.map((m) => [m, 0])) as Recovery;
  const limit = now.getTime() - 72 * 3600_000;
  for (const session of sessions) {
    const at = sessionTime(session);
    if (at < limit || at > now.getTime()) continue;
    const hours = (now.getTime() - at) / 3600_000;
    for (const exercise of session.exercises) {
      const load = exerciseMuscles(exercise.name);
      let units = 0;
      for (const set of exercise.sets)
        if (set.completed) units += setUnits(exercise, set.seconds);
      if (!units) continue;
      for (const [list, weight] of [
        [load.primary, 1],
        [load.secondary, 0.5],
      ] as const)
        for (const muscle of list) {
          const left = Math.max(0, 1 - hours / recoveryHours[muscle]);
          fatigue[muscle] += units * weight * FATIGUE_PER_SET * left;
        }
    }
  }
  return Object.fromEntries(
    muscleList.map((m) => [m, Math.round(Math.max(0, 100 - fatigue[m]))]),
  ) as Recovery;
}
export function recoveryState(percent: number) {
  return percent >= 90 ? "Ready" : percent >= 50 ? "Recovering" : "Fatigued";
}

/* ------------------------- Weekly targets ------------------------- */

const baseGroupTargets: Record<MuscleGroup, number> = {
  push: 15,
  pull: 14,
  legs: 18,
  core: 6,
};
const levelFactor: Record<CoachLevel, number> = {
  beginner: 0.7,
  intermediate: 1,
  advanced: 1.3,
};
export function weekStart(date: string) {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return localDate(day);
}
function addDays(date: string, days: number) {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() + days);
  return localDate(day);
}
export function weeklyTargets(data: WorkoutData, today = localDate()) {
  const coach = coachOf(data);
  const days = data.tracking?.goals.weeklySessions ?? coach.daysPerWeek;
  const factor =
    levelFactor[coach.level] * Math.min(1.5, Math.max(0.67, days / 3));
  const start = weekStart(today);
  const end = addDays(start, 6);
  const groupSets = { push: 0, pull: 0, legs: 0, core: 0 } as Record<
    MuscleGroup,
    number
  >;
  const muscleSets = Object.fromEntries(
    muscleList.map((m) => [m, 0]),
  ) as Record<Muscle, number>;
  for (const session of data.sessions) {
    if (session.date < start || session.date > end) continue;
    for (const exercise of session.exercises) {
      const load = exerciseMuscles(exercise.name);
      let units = 0;
      for (const set of exercise.sets)
        if (set.completed) units += setUnits(exercise, set.seconds);
      if (!units) continue;
      for (const m of load.primary) muscleSets[m] += units;
      for (const m of load.secondary) muscleSets[m] += units / 2;
      for (const group of Object.keys(muscleGroups) as MuscleGroup[])
        if (
          load.primary.some((m) =>
            (muscleGroups[group] as readonly Muscle[]).includes(m),
          )
        )
          groupSets[group] += units;
    }
  }
  const groups = (Object.keys(muscleGroups) as MuscleGroup[]).map((group) => {
    const target = Math.max(2, Math.round(baseGroupTargets[group] * factor));
    const done = Math.round(groupSets[group] * 10) / 10;
    return {
      group,
      target,
      done,
      left: Math.max(0, Math.ceil(target - done)),
      progress: Math.min(1, done / target),
    };
  });
  const total = groups.reduce((sum, g) => sum + g.target, 0);
  const progress =
    groups.reduce((sum, g) => sum + Math.min(g.done, g.target), 0) / total;
  return {
    start,
    end,
    groups,
    progress,
    muscles: Object.fromEntries(
      muscleList.map((m) => [m, Math.round(muscleSets[m] * 10) / 10]),
    ) as Record<Muscle, number>,
  };
}
/** Target completion for each of the previous `weeks` weeks (oldest first). */
export function targetHistory(
  data: WorkoutData,
  today = localDate(),
  weeks = 4,
) {
  return Array.from({ length: weeks }, (_, i) => {
    const date = addDays(weekStart(today), -7 * (weeks - i));
    return { start: date, progress: weeklyTargets(data, date).progress };
  });
}

/* ---------------------- Exercise history index --------------------- */

export type PastSet = {
  reps: number | null;
  kg: number | null;
  seconds: number | null;
};
export type PastExercise = {
  date: string;
  finishedAt: string;
  sets: PastSet[];
};
/** name → completed performances, newest first. Build once per data change. */
export function exerciseHistory(sessions: readonly WorkoutSession[]) {
  const index = new Map<string, PastExercise[]>();
  const sorted = [...sessions].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt),
  );
  for (const session of sorted)
    for (const exercise of session.exercises) {
      const sets = exercise.sets
        .filter((set) => set.completed)
        .map((set) => ({
          reps: set.reps,
          kg: set.weight === null ? null : toKg(set.weight, session.unit),
          seconds: set.seconds,
        }));
      if (!sets.length) continue;
      const key = normalizeExerciseName(exercise.name);
      const list = index.get(key) ?? [];
      list.push({ date: session.date, finishedAt: session.finishedAt, sets });
      index.set(key, list);
    }
  return index;
}

/* --------------------------- Progression --------------------------- */

export function repRange(goal: CoachGoal, compound: boolean): [number, number] {
  if (goal === "strength") return compound ? [4, 6] : [8, 12];
  if (goal === "muscle") return compound ? [8, 12] : [10, 15];
  return [10, 15];
}
export function restFor(goal: CoachGoal, compound: boolean) {
  if (!compound) return 60;
  return goal === "strength" ? 150 : goal === "muscle" ? 90 : 60;
}
/** Round a kg load to the nearest usable increment in the display unit. */
export function roundLoad(kg: number, unit: WeightUnit, stepKg: number) {
  const step =
    unit === "lb"
      ? stepKg >= 2.5
        ? 5
        : 2.5
      : stepKg >= 2.5
        ? 2.5
        : stepKg >= 2
          ? 2
          : 1;
  const value = fromKg(kg, unit);
  return Math.max(step, Math.round(value / step) * step);
}
const startFactor: Record<CoachLevel, number> = {
  beginner: 0.75,
  intermediate: 1,
  advanced: 1.35,
};
export type Prescription = {
  sets: number;
  reps: number | null;
  weight: number | null;
  seconds: number | null;
  rest: number;
  note: CoachNote;
};
export function prescribe(
  item: CatalogExercise,
  past: PastExercise[] | undefined,
  coach: CoachData,
  unit: WeightUnit,
  bodyKg: number | null,
  sets: number,
): Prescription {
  const last = past?.[0];
  const rest = restFor(coach.goal, item.compound);
  const base = { sets, rest };
  if (item.kind === "duration") {
    const best = last ? Math.max(...last.sets.map((s) => s.seconds ?? 0)) : 0;
    const seconds = best
      ? Math.min(300, Math.round((best + 5) / 5) * 5)
      : { beginner: 30, intermediate: 45, advanced: 60 }[coach.level];
    return {
      ...base,
      rest: 45,
      reps: null,
      weight: null,
      seconds,
      note: best
        ? {
            reason: `Last best ${best}s → try ${seconds}s`,
            catalogId: item.id,
            calibrating: false,
          }
        : {
            reason: "Starting estimate — hold with good form",
            catalogId: item.id,
            calibrating: true,
          },
    };
  }
  const [low, high] = repRange(coach.goal, item.compound);
  if (item.loadRatio === null) {
    // Bodyweight: progress reps, then the coach suggests a harder variation.
    const lastReps = last ? Math.min(...last.sets.map((s) => s.reps ?? 0)) : 0;
    const reps = lastReps ? Math.min(high + 8, lastReps + 1) : low;
    return {
      ...base,
      reps,
      weight: null,
      seconds: null,
      note: lastReps
        ? {
            reason: `Last ${lastReps} reps → aim for ${reps}`,
            catalogId: item.id,
            calibrating: false,
          }
        : {
            reason: "Bodyweight · find a pace you can control",
            catalogId: item.id,
            calibrating: true,
          },
    };
  }
  const loaded = last?.sets.filter((s) => s.kg !== null && s.reps) ?? [];
  if (loaded.length) {
    const topKg = Math.max(...loaded.map((s) => s.kg!));
    const atTop = loaded.filter((s) => Math.abs(s.kg! - topKg) < 0.01);
    const minReps = Math.min(...atTop.map((s) => s.reps!));
    const shown = roundLoad(topKg, unit, item.stepKg);
    if (minReps >= high) {
      const weight = roundLoad(topKg + item.stepKg, unit, item.stepKg);
      const next =
        weight > shown
          ? weight
          : roundLoad(topKg + item.stepKg * 2, unit, item.stepKg);
      return {
        ...base,
        reps: low,
        weight: next,
        seconds: null,
        note: {
          reason: `Hit ${high}+ reps at ${shown} ${unit} → add weight`,
          catalogId: item.id,
          calibrating: false,
        },
      };
    }
    const reps = Math.max(low, Math.min(high, minReps + 1));
    return {
      ...base,
      reps,
      weight: shown,
      seconds: null,
      note: {
        reason: `Last ${minReps} reps at ${shown} ${unit} → aim for ${reps}`,
        catalogId: item.id,
        calibrating: false,
      },
    };
  }
  const kg = item.loadRatio * (bodyKg ?? 70) * startFactor[coach.level];
  return {
    ...base,
    reps: low,
    weight: roundLoad(kg, unit, item.stepKg),
    seconds: null,
    note: {
      reason:
        "Starting estimate — adjust it while you log so the coach can calibrate",
      catalogId: item.id,
      calibrating: true,
    },
  };
}

/* ---------------------------- Generator ---------------------------- */

export const focusMuscles: Record<PlanFocus, Muscle[]> = {
  push: ["chest", "shoulders", "triceps", "core"],
  pull: ["back", "biceps", "core"],
  legs: ["quads", "hamstrings", "glutes", "calves", "core"],
  upper: ["chest", "back", "shoulders", "biceps", "triceps"],
  lower: ["quads", "hamstrings", "glutes", "calves", "core"],
  full: ["chest", "back", "quads", "hamstrings", "glutes", "shoulders", "core"],
};
export const focusTitles: Record<PlanFocus, string> = {
  push: "Push day",
  pull: "Pull day",
  legs: "Leg day",
  upper: "Upper body",
  lower: "Lower body",
  full: "Full body",
};
const muscleWeight = (m: Muscle) =>
  m === "core" ? 0.45 : ["biceps", "triceps", "calves"].includes(m) ? 0.7 : 1;

/** Deterministic 0..1 jitter so the same day gives the same plan. */
function jitter(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++)
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}
export function exerciseCount(minutes: number) {
  return Math.max(2, Math.min(8, Math.round(minutes / 7.5)));
}
export function estimateMinutes(exercises: readonly WorkoutExercise[]) {
  let seconds = 0;
  for (const e of exercises) {
    seconds += 60; // set-up / transition
    for (const set of e.sets)
      seconds +=
        (e.kind === "duration" ? (set.seconds ?? 60) : 40) + e.restSeconds;
  }
  return Math.max(1, Math.round(seconds / 60));
}

export type FocusScore = { focus: PlanFocus; readiness: number; score: number };
export function rankFocuses(
  data: WorkoutData,
  recovery: Recovery,
  today: string,
) {
  const targets = weeklyTargets(data, today);
  const left = Object.fromEntries(
    targets.groups.map((g) => [g.group, g.target ? g.left / g.target : 0]),
  ) as Record<MuscleGroup, number>;
  const options: PlanFocus[] = data.sessions.length
    ? ["push", "pull", "legs", "upper", "lower", "full"]
    : ["full"];
  return options
    .map((focus) => {
      const list = focusMuscles[focus].filter((m) => m !== "core");
      const readiness = list.reduce((s, m) => s + recovery[m], 0) / list.length;
      const groups = (Object.keys(muscleGroups) as MuscleGroup[]).filter(
        (g) =>
          g !== "core" &&
          list.some((m) => (muscleGroups[g] as readonly Muscle[]).includes(m)),
      );
      const need = groups.reduce((s, g) => s + left[g], 0) / groups.length;
      // Narrow splits get a small bonus so a recovered body rotates P/P/L
      // instead of repeating full-body; broad splits must be fully recovered.
      const breadth =
        focus === "full" ? -6 : focus === "upper" || focus === "lower" ? -3 : 0;
      return { focus, readiness, score: readiness * 0.7 + need * 30 + breadth };
    })
    .sort((a, b) => b.score - a.score);
}

export type GenerateInput = {
  data: WorkoutData;
  now?: Date;
  bodyKg?: number | null;
  /** Override the saved focus (e.g. "Switch" button). */
  focus?: PlanFocus;
  seed?: string;
};
export function generatePlan({
  data,
  now = new Date(),
  bodyKg = null,
  focus,
  seed,
}: GenerateInput): CoachPlan {
  const coach = coachOf(data);
  const today = localDate(now);
  const recovery = muscleRecovery(data.sessions, now);
  const chosen =
    focus ??
    (coach.focus !== "auto"
      ? coach.focus
      : rankFocuses(data, recovery, today)[0].focus);
  const wanted = focusMuscles[chosen];
  const history = exerciseHistory(data.sessions);
  const count = exerciseCount(coach.minutes);
  const sets = coach.minutes <= 20 ? 2 : 3;
  const pool = exerciseCatalog.filter(
    (item) =>
      equipmentAllows(coach.equipment, item.equipment) &&
      !coach.excluded.includes(item.id) &&
      item.primary.some((m) => wanted.includes(m)) &&
      // Prefer the regular push-up/squat over the easier variation unless beginner.
      (coach.level === "beginner" ||
        !["wall-push-up", "chair-squat"].includes(item.id)),
  );
  const covered = Object.fromEntries(muscleList.map((m) => [m, 0])) as Record<
    Muscle,
    number
  >;
  const picked: CatalogExercise[] = [];
  const key = seed ?? today;
  let coreTaken = false;
  for (let slot = 0; slot < count; slot++) {
    let best: CatalogExercise | undefined;
    let bestScore = -Infinity;
    for (const item of pool) {
      if (picked.includes(item)) continue;
      const isCore = item.primary.every((m) => m === "core");
      if (isCore && (coreTaken || slot < Math.min(2, count - 1))) continue;
      let score = 0;
      for (const m of item.primary)
        if (wanted.includes(m))
          score +=
            ((recovery[m] / 100) * muscleWeight(m)) / (1 + covered[m] * 1.5);
      if (item.compound && slot < Math.ceil(count / 2)) score += 0.6;
      // Heavier equipment first in a gym; familiar movements slightly preferred.
      if (item.equipment === coach.equipment) score += 0.25;
      if (history.has(normalizeExerciseName(item.name))) score += 0.15;
      score += jitter(`${key}:${chosen}:${item.id}`) * 0.3;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    if (!best) break;
    picked.push(best);
    if (best.primary.every((m) => m === "core")) coreTaken = true;
    for (const m of best.primary) covered[m] += 1;
    for (const m of best.secondary) covered[m] += 0.5;
  }
  // Compounds first, isolation next, core last.
  const order = (item: CatalogExercise) =>
    item.primary.every((m) => m === "core") ? 2 : item.compound ? 0 : 1;
  picked.sort((a, b) => order(a) - order(b));
  const notes: Record<string, CoachNote> = {};
  const exercises = picked.map((item, index) => {
    const built = buildExercise(
      item,
      coach,
      data.unit,
      bodyKg,
      history,
      sets,
      `${today}-${index}`,
    );
    notes[built.exercise.id] = built.note;
    return built.exercise;
  });
  return {
    date: today,
    focus: chosen,
    routine: {
      id: `coach-${today}-${chosen}`,
      name: focusTitles[chosen],
      unit: data.unit,
      exercises,
    },
    notes,
  };
}
function buildExercise(
  item: CatalogExercise,
  coach: CoachData,
  unit: WeightUnit,
  bodyKg: number | null,
  history: Map<string, PastExercise[]>,
  sets: number,
  idSeed: string,
) {
  const p = prescribe(
    item,
    history.get(normalizeExerciseName(item.name)),
    coach,
    unit,
    bodyKg,
    sets,
  );
  const id = `coach-${idSeed}-${item.id}`.slice(0, 100);
  const exercise: WorkoutExercise = {
    id,
    name: item.name,
    kind: item.kind,
    restSeconds: p.rest,
    sets: Array.from({ length: p.sets }, (_, i) => ({
      id: `${id}-s${i}`.slice(-100),
      reps: p.reps,
      weight: p.weight,
      seconds: p.seconds,
      completed: false,
    })),
  };
  return { exercise, note: p.note };
}

/** Same primary muscle, allowed equipment, not already in today's plan. */
export function swapOptions(
  data: WorkoutData,
  exerciseId: string,
): CatalogExercise[] {
  const coach = coachOf(data);
  const plan = coach.plan;
  const current = plan?.routine.exercises.find((e) => e.id === exerciseId);
  if (!plan || !current) return [];
  const load = exerciseMuscles(current.name);
  const inPlan = new Set(
    plan.routine.exercises.map((e) => normalizeExerciseName(e.name)),
  );
  return exerciseCatalog
    .filter(
      (item) =>
        !inPlan.has(normalizeExerciseName(item.name)) &&
        !coach.excluded.includes(item.id) &&
        equipmentAllows(coach.equipment, item.equipment) &&
        item.primary.some((m) => load.primary.includes(m)),
    )
    .sort(
      (a, b) =>
        b.primary.filter((m) => load.primary.includes(m)).length -
          a.primary.filter((m) => load.primary.includes(m)).length ||
        Number(b.equipment === coach.equipment) -
          Number(a.equipment === coach.equipment),
    );
}

/* ------------------------- Data transitions ------------------------ */

function checked(data: WorkoutData) {
  validateWorkouts(data);
  return data;
}
function editablePlan(data: WorkoutData): CoachPlan {
  const plan = coachOf(data).plan;
  if (!plan) throw new Error("Generate today’s workout first.");
  if (plan.sessionId)
    throw new Error("This workout has started. Generate a new one instead.");
  return plan;
}
export function saveCoachSettings(
  data: WorkoutData,
  patch: Partial<Omit<CoachData, "version" | "plan">>,
): WorkoutData {
  const coach = coachOf(data);
  const next: CoachData = { ...coach, ...patch, version: 1 };
  // Settings that change the workout invalidate an unstarted plan.
  const changesPlan = (
    ["minutes", "equipment", "level", "goal", "focus"] as const
  ).some((k) => k in patch && patch[k] !== coach[k]);
  if (changesPlan && coach.plan && !coach.plan.sessionId) delete next.plan;
  return checked({ ...data, coach: next });
}
export function setTodayPlan(data: WorkoutData, plan: CoachPlan): WorkoutData {
  if (!validWorkoutDate(plan.date)) throw new Error("Choose a valid date.");
  return checked({ ...data, coach: { ...coachOf(data), plan } });
}
/** Keep today's plan if it is still valid for today, otherwise build one. */
export function ensureTodayPlan(input: GenerateInput): WorkoutData | null {
  const { data, now = new Date() } = input;
  const plan = coachOf(data).plan;
  if (plan && plan.date === localDate(now)) return null;
  return setTodayPlan(data, generatePlan(input));
}
export function swapPlanExercise(
  data: WorkoutData,
  exerciseId: string,
  catalogId: string,
  bodyKg: number | null = null,
): WorkoutData {
  const plan = editablePlan(data);
  const coach = coachOf(data);
  const item =
    catalogExercise(catalogId) ??
    (() => {
      throw new Error("Choose an available exercise.");
    })();
  const index = plan.routine.exercises.findIndex((e) => e.id === exerciseId);
  if (index < 0)
    throw new Error("This exercise is no longer in today’s workout.");
  const old = plan.routine.exercises[index];
  const built = buildExercise(
    item,
    coach,
    plan.routine.unit,
    bodyKg,
    exerciseHistory(data.sessions),
    old.sets.length,
    `${plan.date}-${index}s${Date.now().toString(36)}`,
  );
  const notes = { ...plan.notes };
  delete notes[old.id];
  notes[built.exercise.id] = built.note;
  const exercises = plan.routine.exercises.map((e, i) =>
    i === index ? built.exercise : e,
  );
  return setTodayPlan(data, {
    ...plan,
    routine: { ...plan.routine, exercises },
    notes,
  });
}
export function removePlanExercise(
  data: WorkoutData,
  exerciseId: string,
  exclude = false,
): WorkoutData {
  const plan = editablePlan(data);
  const old = plan.routine.exercises.find((e) => e.id === exerciseId);
  if (!old) throw new Error("This exercise is no longer in today’s workout.");
  if (plan.routine.exercises.length === 1)
    throw new Error("Keep at least one exercise, or switch the workout.");
  const notes = { ...plan.notes };
  delete notes[exerciseId];
  const coach = coachOf(data);
  const catalogId = findCatalogExercise(old.name)?.id;
  const excluded =
    exclude && catalogId && !coach.excluded.includes(catalogId)
      ? [...coach.excluded, catalogId].slice(-100)
      : coach.excluded;
  return checked({
    ...data,
    coach: {
      ...coach,
      excluded,
      plan: {
        ...plan,
        routine: {
          ...plan.routine,
          exercises: plan.routine.exercises.filter((e) => e.id !== exerciseId),
        },
        notes,
      },
    },
  });
}
export function startCoachWorkout(
  data: WorkoutData,
  now = new Date(),
): WorkoutData {
  if (data.active)
    throw new Error("Resume or discard your current workout first.");
  const plan = editablePlan(data);
  const sessionId = `coach-session-${now.getTime().toString(36)}`;
  return checked({
    ...data,
    coach: { ...coachOf(data), plan: { ...plan, sessionId } },
    active: {
      ...plan.routine,
      id: sessionId,
      exercises: plan.routine.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s, completed: false })),
      })),
      date: localDate(now),
      startedAt: now.toISOString(),
      runningSince: now.toISOString(),
      durationSeconds: 0,
      restEndsAt: null,
      pausedRestSeconds: 0,
    },
  });
}
export function planStatus(data: WorkoutData) {
  const plan = coachOf(data).plan;
  if (!plan?.sessionId) return plan ? "ready" : "none";
  if (data.active?.id === plan.sessionId) return "active";
  return data.sessions.some((s) => s.id === plan.sessionId)
    ? "done"
    : "discarded";
}

/* --------------------------- Records & stats --------------------------- */

/** Epley estimate; a single rep is the load itself. */
export function estimatedOneRepMax(kg: number, reps: number) {
  return reps <= 1 ? kg : kg * (1 + reps / 30);
}
export type PersonalRecord = {
  name: string;
  date: string;
  sessionId: string;
  kg: number;
  reps: number;
  e1rmKg: number;
};
/** Best estimated 1RM per exercise, plus every session that set a new best. */
export function personalRecords(sessions: readonly WorkoutSession[]) {
  const best = new Map<string, PersonalRecord>();
  const timeline: PersonalRecord[] = [];
  const ordered = [...sessions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.finishedAt.localeCompare(b.finishedAt),
  );
  for (const session of ordered)
    for (const exercise of session.exercises) {
      if (exercise.kind !== "strength") continue;
      let top: PersonalRecord | null = null;
      for (const set of exercise.sets) {
        if (!set.completed || !set.reps || !set.weight) continue;
        const kg = toKg(set.weight, session.unit);
        const e1rmKg = estimatedOneRepMax(kg, set.reps);
        if (!top || e1rmKg > top.e1rmKg)
          top = {
            name: exercise.name,
            date: session.date,
            sessionId: session.id,
            kg,
            reps: set.reps,
            e1rmKg,
          };
      }
      if (!top) continue;
      const key = normalizeExerciseName(exercise.name);
      const previous = best.get(key);
      if (!previous || top.e1rmKg > previous.e1rmKg + 0.01) {
        best.set(key, top);
        if (previous) timeline.push(top); // first-ever lift is a baseline, not a PR
      }
    }
  return { best: [...best.values()], timeline: timeline.reverse() };
}
export function sessionRecords(
  sessions: readonly WorkoutSession[],
  sessionId: string,
) {
  return personalRecords(sessions).timeline.filter(
    (r) => r.sessionId === sessionId,
  );
}

export function workoutStats(data: WorkoutData, today = localDate()) {
  const goal = data.tracking?.goals.weeklySessions ?? coachOf(data).daysPerWeek;
  const daysByWeek = new Map<string, Set<string>>();
  let volumeKg = 0;
  let minutes = 0;
  for (const session of data.sessions) {
    if (session.date > today) continue;
    const week = weekStart(session.date);
    const set = daysByWeek.get(week) ?? new Set<string>();
    set.add(session.date);
    daysByWeek.set(week, set);
    minutes += session.durationSeconds / 60;
    for (const e of session.exercises)
      for (const s of e.sets)
        if (s.completed && s.reps && s.weight)
          volumeKg += toKg(s.weight, session.unit) * s.reps;
  }
  const met = (week: string) => (daysByWeek.get(week)?.size ?? 0) >= goal;
  const current = weekStart(today);
  // Streak = consecutive weeks hitting the weekly goal. The current week only
  // adds once met; an unfinished week never breaks the streak.
  let streak = met(current) ? 1 : 0;
  for (let week = addDays(current, -7); met(week); week = addDays(week, -7))
    streak++;
  let bestStreak = 0;
  let run = 0;
  const weeks = [...daysByWeek.keys()].sort();
  if (weeks.length)
    for (let week = weeks[0]; week <= current; week = addDays(week, 7)) {
      run = met(week) ? run + 1 : 0;
      bestStreak = Math.max(bestStreak, run);
    }
  const records = personalRecords(data.sessions);
  const total = data.sessions.filter((s) => s.date <= today).length;
  const milestones = [
    {
      id: "first",
      label: "First workout",
      icon: "flag-outline",
      goal: 1,
      value: total,
    },
    {
      id: "five",
      label: "5 workouts",
      icon: "barbell-outline",
      goal: 5,
      value: total,
    },
    {
      id: "ten",
      label: "10 workouts",
      icon: "ribbon-outline",
      goal: 10,
      value: total,
    },
    {
      id: "twentyfive",
      label: "25 workouts",
      icon: "medal-outline",
      goal: 25,
      value: total,
    },
    {
      id: "fifty",
      label: "50 workouts",
      icon: "trophy-outline",
      goal: 50,
      value: total,
    },
    {
      id: "streak3",
      label: "3-week streak",
      icon: "flame-outline",
      goal: 3,
      value: bestStreak,
    },
    {
      id: "pr",
      label: "First personal record",
      icon: "trending-up-outline",
      goal: 1,
      value: records.timeline.length,
    },
    {
      id: "ton",
      label: "10,000 kg lifted",
      icon: "podium-outline",
      goal: 10000,
      value: Math.round(volumeKg),
    },
  ].map((m) => ({
    ...m,
    achieved: m.value >= m.goal,
    progress: Math.min(1, m.value / m.goal),
  }));
  return {
    total,
    goal,
    thisWeek: daysByWeek.get(current)?.size ?? 0,
    streak,
    bestStreak,
    volumeKg: Math.round(volumeKg),
    minutes: Math.round(minutes),
    milestones,
    records,
  };
}

/** Calendar grid (Mon-first) for a YYYY-MM month; null pads outside days. */
export function monthGrid(month: string): (string | null)[][] {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Choose a valid month.");
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1, 12);
  const daysIn = new Date(y, m, 0, 12).getDate();
  const pad = (first.getDay() + 6) % 7;
  const cells: (string | null)[] = [
    ...Array<null>(pad).fill(null),
    ...Array.from(
      { length: daysIn },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, i * 7 + 7),
  );
}
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Body weight in kg from the saved profile answer, if valid. */
export function profileBodyKg(answer: unknown): number | null {
  if (typeof answer !== "string" || !/^\d+(\.\d{1,2})?$/.test(answer.trim()))
    return null;
  const kg = Number(answer);
  return kg >= 25 && kg <= 350 ? kg : null;
}
export type { Equipment };

/* ------------------------- In-workout guidance ------------------------- */

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
function showLoad(kg: number, unit: WeightUnit) {
  return String(Math.round(fromKg(kg, unit) * 10) / 10);
}
/** Compact set summary: "3 × 10 @ 20 kg", "10 @ 20 · 8 @ 22.5 kg" or "2 × 45 s". */
export function formatPastSets(sets: readonly PastSet[], unit: WeightUnit) {
  if (!sets.length) return "";
  if (sets.every((s) => s.seconds !== null && s.reps === null)) {
    const same = sets.every((s) => s.seconds === sets[0].seconds);
    return same
      ? `${sets.length} × ${sets[0].seconds} s`
      : sets.map((s) => `${s.seconds} s`).join(" · ");
  }
  const key = (s: PastSet) =>
    `${s.reps ?? 0}|${s.kg === null ? "" : showLoad(s.kg, unit)}`;
  const part = (s: PastSet) =>
    s.kg === null
      ? `${s.reps ?? 0}`
      : `${s.reps ?? 0} @ ${showLoad(s.kg, unit)}`;
  const anyLoad = sets.some((s) => s.kg !== null);
  const suffix = anyLoad ? ` ${unit}` : " reps";
  if (sets.every((s) => key(s) === key(sets[0])))
    return `${sets.length} × ${part(sets[0])}${suffix}`;
  return `${sets.map(part).join(" · ")}${suffix}`;
}
/** Most recent completed performance of an exercise, formatted for display. */
export function lastPerformance(
  history: Map<string, PastExercise[]>,
  name: string,
  unit: WeightUnit,
): { date: string; label: string } | null {
  const last = history.get(normalizeExerciseName(name))?.[0];
  return last
    ? {
        date: last.date,
        label: `${shortDate(last.date)}: ${formatPastSets(last.sets, unit)}`,
      }
    : null;
}

/** Profile body weight, else the most recent weigh-in, else unknown. */
export function coachBodyKg(
  data: WorkoutData,
  profileAnswer?: unknown,
): number | null {
  const profile = profileBodyKg(profileAnswer);
  if (profile !== null) return profile;
  const latest = [...(data.tracking?.weighIns ?? [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  return latest ? Math.round(latest.kg * 10) / 10 : null;
}
