import { Plus, Trash2, ChevronUp, ChevronDown, Check } from "lucide-react";
import { useState } from "react";
import type { ExerciseDraft, WorkoutDraft } from "../../lib/workout-editor";
import { toWorkoutDraft } from "../../lib/workout-editor";
import {
  newExercise,
  type WorkoutExercise,
} from "../../../../mobile/src/domain/workouts";
import { newId } from "../../../../mobile/src/domain/local-records";
import { ExerciseFocus } from "./WorkoutFocus";

export function ExerciseFields({
  exercise,
  unit,
  planning,
  disabled,
  onChange,
  onRemove,
  onMove,
  onCheck,
  previous,
}: {
  exercise: ExerciseDraft;
  unit: WorkoutDraft["unit"];
  planning?: boolean;
  disabled?: boolean;
  onChange(exercise: ExerciseDraft): void;
  onRemove(): void;
  onMove?(direction: -1 | 1): void;
  onCheck?(setId: string, checked: boolean): void;
  previous?: string;
}) {
  return (
    <section className="workout-exercise panel">
      <div className="workout-exercise-heading">
        {planning ? (
          <label className="grow">
            Exercise name
            <input
              aria-label={`Exercise ${exercise.name || "new"} name`}
              value={exercise.name}
              maxLength={100}
              onChange={(e) => onChange({ ...exercise, name: e.target.value })}
              disabled={disabled}
              placeholder="e.g. Squat"
            />
          </label>
        ) : (
          <div>
            <h2>{exercise.name}</h2>
            {previous ? (
              <p className="muted small-copy">Last time: {previous}</p>
            ) : null}
          </div>
        )}
        <button
          type="button"
          className="icon-button"
          aria-label={`Remove ${exercise.name || "exercise"}`}
          disabled={disabled}
          onClick={onRemove}
        >
          <Trash2 size={17} />
        </button>
      </div>
      <ExerciseFocus name={exercise.name} />
      {planning ? (
        <div className="workout-exercise-options">
          <label>
            Track
            <select
              value={exercise.kind}
              disabled={disabled}
              onChange={(e) => {
                const next = newExercise(
                  exercise.name,
                  e.target.value as WorkoutExercise["kind"],
                );
                onChange(
                  toWorkoutDraft({
                    id: "draft",
                    name: "",
                    unit,
                    exercises: [{ ...next, id: exercise.id }],
                  }).exercises[0],
                );
              }}
            >
              <option value="strength">Reps & weight</option>
              <option value="duration">Duration</option>
            </select>
          </label>
          <label>
            Rest (seconds)
            <input
              inputMode="numeric"
              value={exercise.restSeconds}
              maxLength={4}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...exercise, restSeconds: e.target.value })
              }
              aria-label={`${exercise.name || "Exercise"} rest seconds`}
            />
          </label>
        </div>
      ) : null}
      <div className="workout-set-head" aria-hidden="true">
        <span>Set</span>
        {exercise.kind === "strength" ? (
          <>
            <span>Reps</span>
            <span>Weight ({unit})</span>
          </>
        ) : (
          <span className="workout-time-label">Seconds</span>
        )}
        <span>{planning ? "" : "Done"}</span>
        <span />
      </div>
      {exercise.sets.map((set, index) => (
        <div
          key={set.id}
          className={`workout-set-row ${set.completed ? "is-complete" : ""} ${exercise.kind === "duration" ? "is-timed" : ""}`}
        >
          <span className="workout-set-number">{index + 1}</span>
          {exercise.kind === "strength" ? (
            <>
              <input
                aria-label={`${exercise.name} set ${index + 1} reps`}
                inputMode="numeric"
                maxLength={8}
                value={set.reps}
                placeholder="—"
                disabled={disabled}
                onChange={(e) =>
                  onChange({
                    ...exercise,
                    sets: exercise.sets.map((item) =>
                      item.id === set.id
                        ? { ...item, reps: e.target.value }
                        : item,
                    ),
                  })
                }
              />
              <input
                aria-label={`${exercise.name} set ${index + 1} weight (${unit})`}
                inputMode="decimal"
                maxLength={12}
                value={set.weight}
                placeholder="—"
                disabled={disabled}
                onChange={(e) =>
                  onChange({
                    ...exercise,
                    sets: exercise.sets.map((item) =>
                      item.id === set.id
                        ? { ...item, weight: e.target.value }
                        : item,
                    ),
                  })
                }
              />
            </>
          ) : (
            <input
              className="workout-time-input"
              aria-label={`${exercise.name} set ${index + 1} seconds`}
              inputMode="numeric"
              maxLength={8}
              value={set.seconds}
              disabled={disabled}
              onChange={(e) =>
                onChange({
                  ...exercise,
                  sets: exercise.sets.map((item) =>
                    item.id === set.id
                      ? { ...item, seconds: e.target.value }
                      : item,
                  ),
                })
              }
            />
          )}
          {onCheck ? (
            <button
              type="button"
              className={`workout-check ${set.completed ? "checked" : ""}`}
              role="checkbox"
              aria-checked={set.completed}
              aria-label={`Complete ${exercise.name} set ${index + 1}`}
              disabled={disabled}
              onClick={() => onCheck(set.id, !set.completed)}
            >
              <Check size={17} />
              <span>Done</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="icon-button workout-remove-set"
            aria-label={`Remove ${exercise.name} set ${index + 1}`}
            disabled={disabled || exercise.sets.length <= 1}
            onClick={() =>
              onChange({
                ...exercise,
                sets: exercise.sets.filter((item) => item.id !== set.id),
              })
            }
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <div className="workout-exercise-footer">
        <button
          type="button"
          className="text-button"
          disabled={disabled || exercise.sets.length >= 50}
          onClick={() =>
            onChange({
              ...exercise,
              sets: [
                ...exercise.sets,
                { ...exercise.sets.at(-1)!, id: newId(), completed: false },
              ],
            })
          }
        >
          <Plus size={16} />
          Add set
        </button>
        {onMove ? (
          <div className="workout-actions">
            <button
              type="button"
              className="icon-button"
              disabled={disabled}
              aria-label={`Move ${exercise.name} up`}
              onClick={() => onMove(-1)}
            >
              <ChevronUp size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              disabled={disabled}
              aria-label={`Move ${exercise.name} down`}
              onClick={() => onMove(1)}
            >
              <ChevronDown size={18} />
            </button>
          </div>
        ) : (
          <span className="muted small-copy">
            {Number(exercise.restSeconds)
              ? `${exercise.restSeconds}s rest`
              : "No rest timer"}
          </span>
        )}
      </div>
      {exercise.kind === "strength" ? (
        <p className="muted small-copy">No weights? Leave Weight blank.</p>
      ) : null}
    </section>
  );
}
export function AddWorkoutExercise({
  onAdd,
  disabled,
}: {
  onAdd(exercise: WorkoutExercise): void;
  disabled?: boolean;
}) {
  const [name, setName] = useState("");
  return (
    <div className="workout-add panel">
      <label>
        Add an exercise
        <input
          value={name}
          maxLength={100}
          disabled={disabled}
          placeholder="e.g. Dumbbell row or walking"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="workout-actions">
        <button
          type="button"
          className="button secondary"
          disabled={disabled || !name.trim()}
          onClick={() => {
            onAdd(newExercise(name.trim()));
            setName("");
          }}
        >
          <Plus size={16} />
          Reps & weight
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={disabled || !name.trim()}
          onClick={() => {
            onAdd(newExercise(name.trim(), "duration"));
            setName("");
          }}
        >
          Timed exercise
        </button>
      </div>
    </div>
  );
}
