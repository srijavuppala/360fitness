import { newId } from "./local-records";
import { newExercise, type WorkoutRoutine, type WeightUnit } from "./workouts";

export const workoutStarters = [
  {
    name: "Home strength",
    detail: "Bodyweight · 3 exercises",
    exercises: [
      { name: "Chair squat", kind: "strength" },
      { name: "Wall push-up", kind: "strength" },
      { name: "Glute bridge", kind: "strength" },
    ],
  },
  {
    name: "Gym strength",
    detail: "Weights · 3 exercises",
    exercises: [
      { name: "Goblet squat", kind: "strength" },
      { name: "Dumbbell row", kind: "strength" },
      { name: "Dumbbell chest press", kind: "strength" },
    ],
  },
  {
    name: "Walk or cycle",
    detail: "Cardio · choose your duration",
    exercises: [{ name: "Walk or cycle", kind: "duration" }],
  },
  {
    name: "Mobility break",
    detail: "Timed · 2 exercises",
    exercises: [
      { name: "Shoulder circles", kind: "duration" },
      { name: "Standing calf stretch", kind: "duration" },
    ],
  },
] as const;

export function starterRoutine(
  index: number,
  unit: WeightUnit,
): WorkoutRoutine {
  const starter = workoutStarters[index];
  if (!starter) throw new Error("Choose an available starter.");
  return {
    id: newId(),
    name: starter.name,
    unit,
    exercises: starter.exercises.map((item) => {
      const exercise = newExercise(item.name, item.kind);
      if (item.kind === "strength")
        exercise.sets = Array.from({ length: 3 }, () => ({
          ...exercise.sets[0],
          id: newId(),
        }));
      else if (index === 2) exercise.sets[0].seconds = 1200;
      return exercise;
    }),
  };
}
