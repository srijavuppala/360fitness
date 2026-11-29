import { useState } from "react";
import { HelpCircle, ChevronDown } from "lucide-react";
import { workoutStarters } from "../../../../mobile/src/domain/workout-library";
import type { WorkoutRoutine } from "../../../../mobile/src/domain/workouts";
import home from "../../../../mobile/assets/workouts/home.jpg";
import gym from "../../../../mobile/assets/workouts/gym.jpg";
import cardio from "../../../../mobile/assets/workouts/cardio.jpg";
import mobility from "../../../../mobile/assets/workouts/mobility.jpg";
import { ExerciseFocus, RoutineFocus } from "./WorkoutFocus";
import { routineFocus } from "../../../../mobile/src/domain/workout-focus";

const artwork = [home, gym, cardio, mobility];
const cues = [
  "No weights needed",
  "Bring your dumbbells",
  "Choose your own pace",
  "A little room to stretch",
];

export function WorkoutSteps() {
  return (
    <ol className="workout-first-steps" aria-label="How workouts work">
      {[
        ["Choose a workout", "Use a saved routine or try an example."],
        ["Log your sets", "Enter reps and optional weight. Tap Done."],
        ["Finish & save", "See the results in your workout history."],
      ].map(([title, text], i) => (
        <li key={title}>
          <span>{i + 1}</span>
          <div>
            <strong>{title}</strong>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function StarterCard({
  index,
  onClick,
}: {
  index: number;
  onClick(): void;
}) {
  const starter = workoutStarters[index];
  return (
    <button
      className="panel workout-picture-card"
      aria-label={`Preview ${starter.name}`}
      onClick={onClick}
    >
      <img
        src={artwork[index]}
        alt=""
        width={640}
        height={640}
        loading="lazy"
      />
      <span className="workout-picture-copy">
        <strong>{starter.name}</strong>
        <span className="muted">{cues[index]}</span>
        <span className="workout-focus-label">
          Focus: {routineFocus(starter.exercises).summary}
        </span>
        <span>
          {starter.exercises.length}{" "}
          {starter.exercises.length === 1 ? "exercise" : "exercises"} · Preview
          workout →
        </span>
      </span>
    </button>
  );
}
export function StarterPreview({
  index,
  routine,
}: {
  index: number;
  routine: WorkoutRoutine;
}) {
  return (
    <div className="workout-starter-preview">
      <img src={artwork[index]} alt="" width={640} height={640} />
      <p>{cues[index]}. Adjust the amounts to suit you while you log.</p>
      <RoutineFocus exercises={routine.exercises} diagram />
      <h3>Here’s what’s included</h3>
      <ol>
        {routine.exercises.map((exercise) => (
          <li key={exercise.id}>
            <strong>{exercise.name}</strong>
            <ExerciseFocus name={exercise.name} />
            <span className="muted">
              {exercise.kind === "strength"
                ? `${exercise.sets.length} sets · ${exercise.sets[0].reps ?? "Your"} reps each`
                : `${Math.round((exercise.sets[0].seconds ?? 0) / 60)} min · change while logging`}
            </span>
          </li>
        ))}
      </ol>
      <p className="muted small-copy">
        Starting also saves this as a reusable routine. These are editable
        examples.
      </p>
    </div>
  );
}
export function WorkoutLoggingHelp({
  unit,
  timedOnly = false,
}: {
  unit: "kg" | "lb";
  timedOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="workout-logging-help">
      <button
        className="text-button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <HelpCircle size={20} />
        How do I log a set?
        <ChevronDown size={16} />
      </button>
      {open ? (
        <div className="workout-help-content">
          <p>
            {timedOnly
              ? "A set is one round of an exercise. For timed activities, log how long you moved."
              : "A set is one round of an exercise. Reps are how many times you repeat it."}
          </p>
          <div className="workout-example">
            <span className="eyebrow">EXAMPLE · ONE SET</span>
            <div>
              <span>{timedOnly ? "60 sec" : "10 reps"}</span>
              {!timedOnly ? <span>5 {unit}</span> : null}
              <span>✓ Done</span>
            </div>
          </div>
          <p>
            {timedOnly
              ? "60 seconds = 1 minute. Enter your actual seconds, then tap Done. Finish workout saves your completed sets to History."
              : "Enter what you did, then tap Done. Weight is optional for bodyweight exercises. For timed exercises, enter seconds. Finish workout saves your completed sets to History."}
          </p>
        </div>
      ) : (
        <p>
          {timedOnly
            ? "Enter how many seconds you did, then tap Done."
            : "Enter your reps and optional weight, then tap Done."}
        </p>
      )}
    </section>
  );
}
