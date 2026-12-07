import { buildSteps, estimateMinutes } from "./guided";

export type Muscle =
  "Legs" | "Glutes" | "Core" | "Chest" | "Back" | "Shoulders" | "Arms";
export type Place = "home" | "gym" | "outdoors";
export type Goal = "build-muscle" | "get-stronger" | "move-unwind";

export type Exercise = {
  name: string;
  muscle?: Muscle | string;
  sets: number;
  reps?: number;
  seconds?: number;
  tip?: string;
  /** Seconds of rest between this move's sets (default 45, 0 for none). */
  rest?: number;
  /** What to do during that rest, e.g. "Walk easy" or "Switch sides". */
  restNote?: string;
};

/** What kind of session a plan is, for its icon and colour. */
export type Activity =
  "walk" | "run" | "cycle" | "swim" | "yoga" | "stretch" | "strength";

export type WorkoutPlan = {
  id: string;
  name: string;
  goal: Goal;
  place: Place;
  minutes: number;
  exercises: Exercise[];
  /** Ready-made plans only: the kind of session. */
  kind?: Activity;
  /** Seconds of rest between moves (default 60). */
  restBetween?: number;
};

export const placeLabel: Record<Place, string> = {
  home: "Home",
  gym: "Gym",
  outdoors: "Outdoors",
};

export const goals: { key: Goal; title: string; detail: string }[] = [
  {
    key: "build-muscle",
    title: "Build muscle",
    detail: "Moderate weight, 8–12 reps",
  },
  { key: "get-stronger", title: "Get stronger", detail: "Fewer, heavier reps" },
  {
    key: "move-unwind",
    title: "Move & unwind",
    detail: "Light, feel-good movement",
  },
];

const s = (
  sets: number,
  reps: number,
  muscle: Muscle,
  name: string,
  tip?: string,
): Exercise => ({
  name,
  muscle,
  sets,
  reps,
  tip,
});
const t = (
  sets: number,
  seconds: number,
  muscle: Muscle,
  name: string,
  tip?: string,
): Exercise => ({
  name,
  muscle,
  sets,
  seconds,
  tip,
});
/** Interval: timed sets with a set recovery between them. */
const iv = (
  sets: number,
  seconds: number,
  rest: number,
  restNote: string,
  muscle: Muscle,
  name: string,
  tip?: string,
): Exercise => ({ name, muscle, sets, seconds, rest, restNote, tip });
/** Stretch held on each side, with a short switch between. */
const hold = (
  seconds: number,
  muscle: Muscle,
  name: string,
  tip?: string,
): Exercise => ({
  name,
  muscle,
  sets: 2,
  seconds,
  rest: 8,
  restNote: "Switch sides",
  tip,
});

/** Ready-made workouts shown on Train, grouped like the Lovable layout. */
export const templateSections: { title: string; plans: WorkoutPlan[] }[] = [
  {
    title: "Walk & cardio",
    plans: [
      {
        id: "t-walk-unwind",
        name: "Walk & unwind",
        kind: "walk",
        goal: "move-unwind",
        place: "home",
        minutes: 30,
        exercises: [
          t(
            1,
            900,
            "Legs",
            "Brisk walk",
            "Pace where you can talk but not sing",
          ),
          t(
            2,
            45,
            "Core",
            "Standing march",
            "Lift your knees to hip height and stand tall",
          ),
          s(
            2,
            10,
            "Glutes",
            "Glute bridge",
            "Squeeze at the top and lower slowly",
          ),
        ],
      },
      {
        id: "t-easy-run",
        name: "Easy run intervals",
        kind: "run",
        goal: "move-unwind",
        place: "outdoors",
        minutes: 25,
        restBetween: 0,
        exercises: [
          t(1, 300, "Legs", "Warm-up walk", "Start easy and swing your arms"),
          iv(
            6,
            90,
            60,
            "Walk easy and get your breath back",
            "Legs",
            "Easy jog",
            "Short steps, relaxed shoulders, you can still talk",
          ),
          t(1, 300, "Legs", "Cool-down walk", "Slow it right down"),
        ],
      },
      {
        id: "t-bike-intervals",
        name: "Cycling intervals",
        kind: "cycle",
        goal: "move-unwind",
        place: "gym",
        minutes: 25,
        restBetween: 0,
        exercises: [
          t(1, 300, "Legs", "Easy spin", "Light gear, smooth pedalling"),
          iv(
            5,
            120,
            60,
            "Easy spin to recover",
            "Legs",
            "Steady push",
            "Add a little resistance, breathing harder but in control",
          ),
          t(1, 300, "Legs", "Cool-down spin", "Light gear, slow legs"),
        ],
      },
      {
        id: "t-swim-laps",
        name: "Easy swim",
        kind: "swim",
        goal: "move-unwind",
        place: "gym",
        minutes: 25,
        restBetween: 30,
        exercises: [
          t(1, 300, "Back", "Easy warm-up swim", "Any stroke, nice and slow"),
          iv(
            6,
            60,
            30,
            "Rest at the wall",
            "Shoulders",
            "Steady laps",
            "Long strokes, breathe out under water",
          ),
          t(
            1,
            240,
            "Back",
            "Cool-down swim",
            "Easy backstroke or breaststroke",
          ),
        ],
      },
    ],
  },
  {
    title: "Home workouts",
    plans: [
      {
        id: "t-home-movement",
        name: "At-home movement",
        kind: "strength",
        goal: "build-muscle",
        place: "home",
        minutes: 25,
        exercises: [
          s(
            3,
            10,
            "Legs",
            "Chair squat",
            "Sit back until you touch the chair, then stand",
          ),
          s(
            3,
            10,
            "Chest",
            "Wall push-up",
            "Keep your body in one straight line",
          ),
          s(2, 12, "Glutes", "Glute bridge"),
          t(2, 30, "Core", "Plank", "Knees down is fine"),
        ],
      },
      {
        id: "t-gentle-yoga",
        name: "Gentle yoga flow",
        kind: "yoga",
        goal: "move-unwind",
        place: "home",
        minutes: 15,
        restBetween: 15,
        exercises: [
          { ...t(2, 45, "Back", "Cat-cow", "Move with your breath"), rest: 10 },
          {
            ...t(
              1,
              45,
              "Legs",
              "Downward dog",
              "Bend your knees as much as you need",
            ),
          },
          hold(30, "Legs", "Low lunge", "Sink your hips, keep your chest up"),
          hold(
            30,
            "Glutes",
            "Seated twist",
            "Sit tall, then turn from your middle",
          ),
          {
            ...t(
              2,
              30,
              "Back",
              "Cobra",
              "Hips stay down, lift your chest gently",
            ),
            rest: 10,
          },
          {
            ...t(
              1,
              45,
              "Legs",
              "Seated forward fold",
              "Soft knees, let your head hang",
            ),
          },
          {
            ...t(
              1,
              60,
              "Back",
              "Child's pose",
              "Rest your forehead down and breathe",
            ),
          },
        ],
      },
      {
        id: "t-full-stretch",
        name: "Full-body stretch",
        kind: "stretch",
        goal: "move-unwind",
        place: "home",
        minutes: 15,
        restBetween: 10,
        exercises: [
          {
            ...t(1, 30, "Shoulders", "Neck rolls", "Slow circles, both ways"),
          },
          {
            ...t(
              1,
              30,
              "Shoulders",
              "Shoulder circles",
              "Big circles, forward then back",
            ),
          },
          hold(
            30,
            "Chest",
            "Doorway chest stretch",
            "Forearm on the frame, step through gently",
          ),
          hold(
            30,
            "Core",
            "Standing side bend",
            "Reach up and over, keep hips still",
          ),
          hold(
            30,
            "Legs",
            "Standing quad stretch",
            "Hold a wall, knees side by side",
          ),
          {
            ...t(
              2,
              30,
              "Legs",
              "Hamstring stretch",
              "Hinge at the hips, keep your back long",
            ),
            rest: 8,
            restNote: "Ease off, then go again",
          },
          hold(
            30,
            "Glutes",
            "Figure-four hip stretch",
            "Ankle over knee, sit back",
          ),
          hold(
            30,
            "Legs",
            "Standing calf stretch",
            "Back heel down, lean into the wall",
          ),
          { ...t(1, 45, "Back", "Child's pose", "Arms long, breathe slowly") },
        ],
      },
    ],
  },
  {
    title: "Gym workouts",
    plans: [
      {
        id: "t-full-foundations",
        name: "Full-body foundations",
        kind: "strength",
        goal: "get-stronger",
        place: "gym",
        minutes: 40,
        exercises: [
          s(
            3,
            10,
            "Legs",
            "Goblet squat",
            "Hold the weight at your chest, sit between your heels",
          ),
          s(
            3,
            10,
            "Chest",
            "Dumbbell chest press",
            "Lower slowly to chest height",
          ),
          s(
            3,
            10,
            "Back",
            "Dumbbell row",
            "Pull your elbow back toward your hip",
          ),
          t(
            3,
            30,
            "Core",
            "Plank",
            "Squeeze your glutes, don't let your hips sag",
          ),
        ],
      },
      {
        id: "t-push-day",
        name: "Push day",
        kind: "strength",
        goal: "build-muscle",
        place: "gym",
        minutes: 45,
        exercises: [
          s(3, 10, "Chest", "Dumbbell chest press"),
          s(
            3,
            10,
            "Chest",
            "Incline push-up",
            "Hands on a bench, body straight",
          ),
          s(
            3,
            10,
            "Shoulders",
            "Shoulder press",
            "Press up without arching your back",
          ),
          s(
            3,
            12,
            "Shoulders",
            "Lateral raise",
            "Light weight, lift to shoulder height",
          ),
          s(3, 12, "Arms", "Triceps extension"),
          t(2, 30, "Core", "Plank"),
        ],
      },
      {
        id: "t-pull-day",
        name: "Pull day",
        kind: "strength",
        goal: "build-muscle",
        place: "gym",
        minutes: 45,
        exercises: [
          s(3, 10, "Back", "Dumbbell row"),
          s(3, 10, "Back", "Lat pulldown", "Pull the bar to your upper chest"),
          s(
            3,
            10,
            "Back",
            "Seated cable row",
            "Sit tall, squeeze your shoulder blades",
          ),
          s(3, 12, "Shoulders", "Rear-delt fly"),
          s(3, 12, "Arms", "Biceps curl", "Keep your elbows by your sides"),
          s(2, 10, "Core", "Dead bug", "Lower back stays on the floor"),
        ],
      },
    ],
  },
];

/** Tiles on the "Start a session" sheet: one tap opens the real workout. */
export const quickStarts: { label: string; planId: string }[] = [
  { label: "Walk", planId: "t-walk-unwind" },
  { label: "Run", planId: "t-easy-run" },
  { label: "Cycling", planId: "t-bike-intervals" },
  { label: "Swim", planId: "t-swim-laps" },
  { label: "Yoga", planId: "t-gentle-yoga" },
  { label: "Stretch", planId: "t-full-stretch" },
  { label: "Strength", planId: "t-home-movement" },
  { label: "Gym", planId: "t-full-foundations" },
];

// Each ready-made plan's minutes come from its guided session, so the
// number on the card matches how long the session really takes.
for (const section of templateSections)
  for (const plan of section.plans)
    plan.minutes = estimateMinutes(
      buildSteps(plan.exercises, plan.restBetween),
    );

export const templates: WorkoutPlan[] = templateSections.flatMap(
  (x) => x.plans,
);

export const findTemplate = (id: string) => templates.find((p) => p.id === id);

/** Muscles in the order they first appear, without repeats. */
export function musclesOf(exercises: Exercise[]): string[] {
  return [
    ...new Set(exercises.map((e) => e.muscle).filter((m): m is string => !!m)),
  ];
}

export const totalSets = (exercises: Exercise[]) =>
  exercises.reduce((sum, e) => sum + e.sets, 0);

/** Where a plan happens: a swim says Pool rather than Gym. */
export function planWhere(plan: Pick<WorkoutPlan, "place" | "kind">): string {
  return plan.kind === "swim" ? "Pool" : placeLabel[plan.place];
}

/** "Home · 30 min · 3 exercises" */
export function planMeta(
  plan: Pick<WorkoutPlan, "place" | "minutes" | "exercises" | "kind">,
): string {
  const n = plan.exercises.length;
  return `${planWhere(plan)} · ${plan.minutes} min · ${n} ${n === 1 ? "exercise" : "exercises"}`;
}

/** The kind of session, guessed for saved workouts that don't say. */
export function activityOf(
  plan: Pick<WorkoutPlan, "kind" | "goal" | "exercises">,
): Activity {
  if (plan.kind) return plan.kind;
  return plan.goal === "move-unwind" ? "stretch" : "strength";
}

/** "2 × 10 reps", "2 × 45s" or "15 min" for a single long set. */
export function setLabel(e: Exercise): string {
  if (e.seconds && e.sets === 1 && e.seconds >= 120)
    return `${Math.round(e.seconds / 60)} min`;
  if (e.seconds) return `${e.sets} × ${e.seconds}s`;
  return `${e.sets} × ${e.reps ?? 10} reps`;
}

/** Body areas lit up on the figure for each muscle label. */
export const muscleAreas: Record<string, string[]> = {
  Legs: ["thighs", "calves"],
  Glutes: ["glutes"],
  Core: ["core"],
  Chest: ["chest"],
  Back: ["back"],
  Shoulders: ["shoulders"],
  Arms: ["arms"],
};

export const areasFor = (muscles: string[]) => [
  ...new Set(muscles.flatMap((m) => muscleAreas[m] ?? [])),
];

/** Common moves offered when building a workout. */
export const exercisePicks: Exercise[] = [
  s(3, 10, "Legs", "Squat"),
  s(3, 10, "Legs", "Lunge"),
  s(3, 12, "Glutes", "Glute bridge"),
  s(3, 10, "Chest", "Push-up"),
  s(3, 10, "Back", "Dumbbell row"),
  s(3, 10, "Shoulders", "Shoulder press"),
  s(3, 12, "Arms", "Biceps curl"),
  t(3, 30, "Core", "Plank"),
  t(1, 900, "Legs", "Brisk walk"),
  t(2, 30, "Legs", "Hamstring stretch"),
];
