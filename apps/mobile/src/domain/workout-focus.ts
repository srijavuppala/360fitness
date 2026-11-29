import { catalogAreas, findCatalogExercise } from "./exercise-catalog";

/** Display guidance only. Never infer anatomy from a partial/custom name. */
export const bodyAreas = {
  shoulders: "Shoulders",
  chest: "Chest",
  arms: "Arms",
  back: "Back",
  core: "Core",
  glutes: "Glutes",
  thighs: "Thighs",
  calves: "Calves",
} as const;
export type BodyArea = keyof typeof bodyAreas;
type Focus = {
  areas: BodyArea[];
  goal: "Strength" | "Endurance" | "Mobility";
  specified: boolean;
};

const movements: Record<string, Omit<Focus, "specified">> = {
  "chair squat": { areas: ["thighs", "glutes"], goal: "Strength" },
  "goblet squat": { areas: ["thighs", "glutes"], goal: "Strength" },
  squat: { areas: ["thighs", "glutes"], goal: "Strength" },
  "wall push-up": { areas: ["chest", "shoulders", "arms"], goal: "Strength" },
  "push-up": { areas: ["chest", "shoulders", "arms"], goal: "Strength" },
  "glute bridge": { areas: ["glutes", "core"], goal: "Strength" },
  "dumbbell row": { areas: ["back", "arms"], goal: "Strength" },
  "dumbbell chest press": {
    areas: ["chest", "shoulders", "arms"],
    goal: "Strength",
  },
  plank: { areas: ["core"], goal: "Strength" },
  "walk or cycle": { areas: ["thighs", "calves"], goal: "Endurance" },
  walking: { areas: ["thighs", "calves"], goal: "Endurance" },
  cycling: { areas: ["thighs", "calves"], goal: "Endurance" },
  "shoulder circles": { areas: ["shoulders"], goal: "Mobility" },
  "standing calf stretch": { areas: ["calves"], goal: "Mobility" },
};

export function exerciseFocus(exercise: { name: string }): Focus {
  const name = exercise.name
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ");
  const focus = Object.hasOwn(movements, name) ? movements[name] : undefined;
  if (focus) return { ...focus, areas: [...focus.areas], specified: true };
  // Exact catalog names only; partial/custom names stay unspecified.
  const item = findCatalogExercise(name);
  return item
    ? { areas: catalogAreas(item), goal: "Strength", specified: true }
    : { areas: [], goal: "Strength", specified: false };
}

export function focusLabel(exercise: { name: string }): string {
  const focus = exerciseFocus(exercise);
  return focus.specified
    ? `${focus.areas.map((area) => bodyAreas[area]).join(" · ")} · ${focus.goal}`
    : "Target not specified";
}

export function routineFocus(exercises: readonly { name: string }[]) {
  const focuses = exercises.map(exerciseFocus);
  const areas = (Object.keys(bodyAreas) as BodyArea[]).filter((area) =>
    focuses.some((focus) => focus.areas.includes(area)),
  );
  const upper = areas.some((area) =>
    ["shoulders", "chest", "arms", "back"].includes(area),
  );
  const lower = areas.some((area) =>
    ["glutes", "thighs", "calves"].includes(area),
  );
  const core = areas.includes("core");
  const summary =
    upper && lower
      ? "Upper & lower body"
      : upper
        ? `Upper body${core ? " & core" : ""}`
        : lower
          ? `Lower body${core ? " & core" : ""}`
          : core
            ? "Core"
            : "Target not specified";
  return {
    areas,
    summary,
    unspecified: focuses.filter((focus) => !focus.specified).length,
  };
}
