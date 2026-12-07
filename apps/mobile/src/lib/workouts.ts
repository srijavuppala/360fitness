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
};

export type WorkoutPlan = {
  id: string;
  name: string;
  goal: Goal;
  place: Place;
  minutes: number;
  exercises: Exercise[];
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

/** Ready-made workouts shown on Train, grouped like the Lovable layout. */
export const templateSections: { title: string; plans: WorkoutPlan[] }[] = [
  {
    title: "Walk & unwind",
    plans: [
      {
        id: "t-walk-unwind",
        name: "Walk & unwind",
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
    ],
  },
  {
    title: "Home workouts",
    plans: [
      {
        id: "t-home-movement",
        name: "At-home movement",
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
        goal: "move-unwind",
        place: "home",
        minutes: 15,
        exercises: [
          t(2, 45, "Back", "Cat-cow", "Move with your breath"),
          t(2, 45, "Back", "Child's pose"),
          t(2, 30, "Legs", "Low lunge stretch", "Hold each side"),
        ],
      },
      {
        id: "t-full-stretch",
        name: "Full-body stretch",
        goal: "move-unwind",
        place: "home",
        minutes: 15,
        exercises: [
          t(2, 30, "Shoulders", "Shoulder circles"),
          t(
            2,
            30,
            "Legs",
            "Hamstring stretch",
            "Hinge at the hips, keep your back long",
          ),
          t(2, 30, "Legs", "Standing calf stretch"),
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
        goal: "get-stronger",
        place: "gym",
        minutes: 40,
        exercises: [
          s(3, 10, "Legs", "Goblet squat"),
          s(3, 10, "Chest", "Dumbbell chest press"),
          s(3, 10, "Back", "Dumbbell row"),
          t(3, 30, "Core", "Plank"),
        ],
      },
      {
        id: "t-push-day",
        name: "Push day",
        goal: "build-muscle",
        place: "gym",
        minutes: 45,
        exercises: [
          s(3, 10, "Chest", "Dumbbell chest press"),
          s(3, 10, "Chest", "Incline push-up"),
          s(3, 10, "Shoulders", "Shoulder press"),
          s(3, 12, "Shoulders", "Lateral raise"),
          s(3, 12, "Arms", "Triceps extension"),
          t(2, 30, "Core", "Plank"),
        ],
      },
      {
        id: "t-pull-day",
        name: "Pull day",
        goal: "build-muscle",
        place: "gym",
        minutes: 45,
        exercises: [
          s(3, 10, "Back", "Dumbbell row"),
          s(3, 10, "Back", "Lat pulldown"),
          s(3, 10, "Back", "Seated cable row"),
          s(3, 12, "Shoulders", "Rear-delt fly"),
          s(3, 12, "Arms", "Biceps curl"),
          s(2, 10, "Core", "Dead bug"),
        ],
      },
    ],
  },
];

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

/** "Home · 30 min · 3 exercises" */
export function planMeta(
  plan: Pick<WorkoutPlan, "place" | "minutes" | "exercises">,
): string {
  const n = plan.exercises.length;
  return `${placeLabel[plan.place]} · ${plan.minutes} min · ${n} ${n === 1 ? "exercise" : "exercises"}`;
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
