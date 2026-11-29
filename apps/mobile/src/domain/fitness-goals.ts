import { localDate } from "./local-records";
import type { WeightUnit, WorkoutData } from "./workouts";

export type FitnessTracking = {
  version: 1;
  goals: {
    weeklySessions?: number;
    strength?: { name: string; weightKg: number; reps: number };
    body?: { startKg: number; targetKg: number; startedOn: string };
  };
  weighIns: { date: string; kg: number }[];
};
export type GoalDraft = Record<
  | "weeklySessions"
  | "strengthName"
  | "strengthWeight"
  | "strengthReps"
  | "startWeight"
  | "targetWeight",
  string
>;
export const emptyFitnessTracking = (): FitnessTracking => ({
  version: 1,
  goals: {},
  weighIns: [],
});
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const numeric = (value: unknown, min: number, max: number) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;
function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value >= "1900-01-01" &&
    value <= "2200-12-31" &&
    localDate(new Date(`${value}T12:00:00`)) === value
  );
}
export function validateFitnessTracking(
  value: unknown,
): asserts value is FitnessTracking {
  if (
    !object(value) ||
    value.version !== 1 ||
    !object(value.goals) ||
    !Array.isArray(value.weighIns) ||
    value.weighIns.length > 5000
  )
    throw new Error(
      "Saved fitness goals could not be opened. Your data has not been replaced.",
    );
  const { weeklySessions, strength, body } = value.goals;
  if (
    weeklySessions !== undefined &&
    (!numeric(weeklySessions, 1, 21) || !Number.isInteger(weeklySessions))
  )
    throw new Error("Choose 1–21 workouts per week.");
  if (
    strength !== undefined &&
    (!object(strength) ||
      typeof strength.name !== "string" ||
      !strength.name.trim() ||
      strength.name.length > 100 ||
      !numeric(strength.weightKg, 0, 10000) ||
      !numeric(strength.reps, 1, 1000) ||
      !Number.isInteger(strength.reps))
  )
    throw new Error("Enter an exercise, a valid load and 1–1,000 whole reps.");
  if (
    body !== undefined &&
    (!object(body) ||
      !numeric(body.startKg, 1, 650) ||
      !numeric(body.targetKg, 1, 650) ||
      !validDate(body.startedOn))
  )
    throw new Error(
      "Enter starting and target weights from 1–650 kg (2.21–1,433 lb).",
    );
  for (const item of value.weighIns)
    if (!object(item) || !validDate(item.date) || !numeric(item.kg, 1, 650))
      throw new Error("A saved weigh-in has an invalid date or weight.");
  if (
    new Set(value.weighIns.map((item) => item.date)).size !==
    value.weighIns.length
  )
    throw new Error("Duplicate weigh-in dates could not be opened.");
}
export const toKg = (weight: number, unit: WeightUnit) =>
  unit === "lb" ? weight / 2.2046226218 : weight;
export const fromKg = (weight: number, unit: WeightUnit) =>
  unit === "lb" ? weight * 2.2046226218 : weight;
const display = (value: number) => String(Math.round(value * 100) / 100);
const normalizedName = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
function input(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw new Error(
      "Enter numbers with up to two decimal places. Use whole numbers for reps and workouts.",
    );
  return Number(value.trim());
}
export function fitnessGoalDraft(
  tracking: FitnessTracking | undefined,
  unit: WeightUnit,
): GoalDraft {
  const goals = tracking?.goals;
  return {
    weeklySessions:
      goals?.weeklySessions === undefined ? "" : String(goals.weeklySessions),
    strengthName: goals?.strength?.name ?? "",
    strengthWeight: goals?.strength
      ? display(fromKg(goals.strength.weightKg, unit))
      : "",
    strengthReps: goals?.strength ? String(goals.strength.reps) : "",
    startWeight: goals?.body ? display(fromKg(goals.body.startKg, unit)) : "",
    targetWeight: goals?.body ? display(fromKg(goals.body.targetKg, unit)) : "",
  };
}
export function saveFitnessGoals(
  previous: FitnessTracking | undefined,
  draft: GoalDraft,
  unit: WeightUnit,
  today: string,
): FitnessTracking {
  if (!validDate(today)) throw new Error("Choose a valid date.");
  const goals: FitnessTracking["goals"] = {};
  if (draft.weeklySessions.trim())
    goals.weeklySessions = input(draft.weeklySessions);
  if (
    draft.strengthName.trim() ||
    draft.strengthWeight.trim() ||
    draft.strengthReps.trim()
  )
    goals.strength = {
      name: draft.strengthName.trim(),
      weightKg: toKg(input(draft.strengthWeight), unit),
      reps: input(draft.strengthReps),
    };
  if (draft.startWeight.trim() || draft.targetWeight.trim()) {
    const startKg = toKg(input(draft.startWeight), unit);
    // Preserve the original start/date across harmless unit-rounding and target edits.
    const sameStart =
      previous?.goals.body &&
      Math.abs(previous.goals.body.startKg - startKg) < 0.01;
    goals.body = {
      startKg: sameStart ? previous.goals.body!.startKg : startKg,
      targetKg: toKg(input(draft.targetWeight), unit),
      startedOn: sameStart ? previous.goals.body!.startedOn : today,
    };
  }
  const next = { ...(previous ?? emptyFitnessTracking()), goals };
  validateFitnessTracking(next);
  return next;
}
export function logWeighIn(
  previous: FitnessTracking | undefined,
  date: string,
  value: string,
  unit: WeightUnit,
  today: string,
): FitnessTracking {
  if (!validDate(date) || !validDate(today) || date > today)
    throw new Error("Choose today or a past date for your weigh-in.");
  const next = {
    ...(previous ?? emptyFitnessTracking()),
    weighIns: [
      ...(previous?.weighIns ?? []).filter((item) => item.date !== date),
      { date, kg: toKg(input(value), unit) },
    ].sort((a, b) => b.date.localeCompare(a.date)),
  };
  validateFitnessTracking(next);
  return next;
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
export function fitnessProgress(data: WorkoutData, today = localDate()) {
  if (!validDate(today)) throw new Error("Choose a valid date.");
  const day = new Date(`${today}T12:00:00`);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const start = localDate(day);
  const sessions = data.sessions.filter((session) => session.date <= today);
  const count = sessions.filter((session) => session.date >= start).length;
  const goals = data.tracking?.goals;
  const strengthGoal = goals?.strength;
  const sets = strengthGoal
    ? [...sessions]
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.startedAt.localeCompare(b.startedAt),
        )
        .flatMap((session) =>
          session.exercises
            .filter(
              (exercise) =>
                exercise.kind === "strength" &&
                normalizedName(exercise.name) ===
                  normalizedName(strengthGoal.name),
            )
            .flatMap((exercise) =>
              exercise.sets
                .filter(
                  (set) => set.completed && set.reps !== null && set.reps > 0,
                )
                .map((set) => ({
                  date: session.date,
                  reps: set.reps!,
                  weightKg:
                    set.weight === null ? null : toKg(set.weight, session.unit),
                })),
            ),
        )
    : [];
  const strengthPercent = strengthGoal
    ? Math.max(
        0,
        ...sets.map((set) =>
          Math.min(
            set.reps / strengthGoal.reps,
            strengthGoal.weightKg === 0
              ? 1
              : (set.weightKg ?? 0) / strengthGoal.weightKg,
          ),
        ),
      )
    : 0;
  const bodyGoal = goals?.body;
  const current = bodyGoal
    ? [...(data.tracking?.weighIns ?? [])]
        .filter((item) => item.date >= bodyGoal.startedOn && item.date <= today)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
    : undefined;
  return {
    week: {
      start,
      count,
      target: goals?.weeklySessions ?? null,
      percent: goals?.weeklySessions
        ? clamp(count / goals.weeklySessions)
        : null,
    },
    strength: strengthGoal
      ? {
          goal: strengthGoal,
          first: sets[0],
          latest: sets.at(-1),
          achieved: strengthPercent >= 1 - 1e-8,
          percent: clamp(
            strengthPercent + (strengthPercent >= 1 - 1e-8 ? 1e-8 : 0),
          ),
        }
      : null,
    body: bodyGoal
      ? {
          goal: bodyGoal,
          current,
          percent:
            current && bodyGoal.startKg !== bodyGoal.targetKg
              ? clamp(
                  (current.kg - bodyGoal.startKg) /
                    (bodyGoal.targetKg - bodyGoal.startKg),
                )
              : null,
        }
      : null,
  };
}
export function fitnessCards(data: WorkoutData, today: string) {
  const progress = fitnessProgress(data, today),
    unit = data.unit;
  const weight = (kg: number) => `${display(fromKg(kg, unit))} ${unit}`;
  const latestWeight = [...(data.tracking?.weighIns ?? [])]
    .filter((item) => item.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const setText = (set: NonNullable<typeof progress.strength>["latest"]) =>
    set
      ? `${set.reps} reps · ${set.weightKg === null ? "load not recorded" : weight(set.weightKg)} (${set.date})`
      : "No completed set logged yet";
  return [
    {
      title: "Workout consistency",
      value: `${progress.week.count}${progress.week.target ? ` / ${progress.week.target}` : ""} workouts`,
      detail: `This week · from ${progress.week.start}`,
      percent: progress.week.percent,
      lines: [
        progress.week.target
          ? "Completed sessions count. Planned and active workouts do not."
          : "Set a weekly goal to see progress.",
      ],
    },
    {
      title: "Strength progress",
      value: progress.strength
        ? `${progress.strength.goal.reps} reps · ${weight(progress.strength.goal.weightKg)}`
        : "Choose an exercise",
      detail: progress.strength
        ? `${progress.strength.goal.name} · ${progress.strength.achieved ? "Goal reached in a logged set" : "Your target for one set"}`
        : "Set a reps and load target for one movement.",
      percent: progress.strength?.percent ?? null,
      lines: progress.strength
        ? [
            `First: ${setText(progress.strength.first)}`,
            `Latest: ${setText(progress.strength.latest)}`,
          ]
        : [],
    },
    {
      title: "Body weight",
      value: latestWeight ? weight(latestWeight.kg) : "No weigh-in yet",
      detail: progress.body
        ? `Start ${weight(progress.body.goal.startKg)} · Goal ${weight(progress.body.goal.targetKg)}`
        : latestWeight
          ? `Measured ${latestWeight.date}`
          : "Choose your own starting and target weight.",
      percent: progress.body?.percent ?? null,
      lines: progress.body
        ? [
            progress.body.goal.startKg === progress.body.goal.targetKg
              ? "Maintenance goal: follow your measured trend."
              : progress.body.current
                ? `Measured ${progress.body.current.date} · ${Math.round((progress.body.percent ?? 0) * 100)}% toward your goal`
                : `Add a weigh-in dated ${progress.body.goal.startedOn} or later to see progress.`,
          ]
        : ["You can log weight with or without a goal."],
    },
  ];
}
export function fitnessGoalFields(unit: WeightUnit) {
  return [
    {
      title: "Workout consistency",
      help: "Completed workouts per Monday–Sunday week.",
      fields: [
        {
          key: "weeklySessions",
          label: "Workouts per week",
          placeholder: "e.g. 3",
        },
      ],
    },
    {
      title: "Strength progress",
      help: "A target for one completed set. Use the same exercise name as your routine; enter 0 for a target without added weight.",
      fields: [
        {
          key: "strengthName",
          label: "Exercise",
          placeholder: "e.g. Chair squat",
        },
        { key: "strengthReps", label: "Target reps", placeholder: "e.g. 10" },
        {
          key: "strengthWeight",
          label: `Target load (${unit})`,
          placeholder: "e.g. 20",
        },
      ],
    },
    {
      title: "Body weight",
      help: "Your own goal, without an automatic deadline or prescribed pace. Change the starting weight to begin a new baseline.",
      fields: [
        {
          key: "startWeight",
          label: `Starting weight (${unit})`,
          placeholder: "Your starting weight",
        },
        {
          key: "targetWeight",
          label: `Target body weight (${unit})`,
          placeholder: "Your target weight",
        },
      ],
    },
  ] as const;
}
