import { useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  convertRoutineUnit,
  type WorkoutRoutine,
} from "../../../../mobile/src/domain/workouts";
import {
  readWorkoutDraft,
  toWorkoutDraft,
  type WorkoutDraft,
} from "../../lib/workout-editor";
import { Dialog, Notice } from "../ui";
import { AddWorkoutExercise, ExerciseFields } from "./WorkoutFields";

export function WebRoutineEditor({
  initial,
  onSave,
  onClose,
}: {
  initial: WorkoutRoutine;
  onSave(routine: WorkoutRoutine): Promise<boolean>;
  onClose(): void;
}) {
  const [draft, setDraft] = useState(() => toWorkoutDraft(initial));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  function change(edit: (previous: WorkoutDraft) => WorkoutDraft) {
    setDraft(edit);
    setError("");
  }
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (await onSave(readWorkoutDraft(draft))) onClose();
      else
        setError(
          "Couldn’t save your routine. Your entries are still here; try again.",
        );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your routine.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={initial.name ? "Make this routine yours." : "Build your routine."}
      eyebrow="YOUR TRAINING, YOUR WAY"
      wide
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="form-grid">
        <label>
          Routine name
          <input
            value={draft.name}
            maxLength={100}
            disabled={busy}
            autoFocus
            onChange={(e) =>
              change((current) => ({ ...current, name: e.target.value }))
            }
            placeholder="e.g. Monday strength"
          />
        </label>
        <label>
          Weight unit
          <select
            value={draft.unit}
            disabled={busy}
            onChange={(e) => {
              try {
                setDraft(
                  toWorkoutDraft(
                    convertRoutineUnit(
                      readWorkoutDraft(draft, false),
                      e.target.value as "kg" | "lb",
                    ),
                  ),
                );
              } catch (cause) {
                setError((cause as Error).message);
              }
            }}
          >
            <option value="kg">Kilograms (kg)</option>
            <option value="lb">Pounds (lb)</option>
          </select>
        </label>
      </div>
      <p className="muted">
        Set targets once, then adjust what you actually do while logging. Your
        past workouts keep their own records.
      </p>
      {draft.exercises.map((exercise, index) => (
        <ExerciseFields
          key={exercise.id}
          exercise={exercise}
          unit={draft.unit}
          planning
          disabled={busy}
          onChange={(next) =>
            change((current) => ({
              ...current,
              exercises: current.exercises.map((item) =>
                item.id === exercise.id ? next : item,
              ),
            }))
          }
          onRemove={() =>
            change((current) => ({
              ...current,
              exercises: current.exercises.filter(
                (item) => item.id !== exercise.id,
              ),
            }))
          }
          onMove={(direction) =>
            change((current) => {
              const exercises = [...current.exercises],
                other = index + direction;
              if (other < 0 || other >= exercises.length) return current;
              [exercises[index], exercises[other]] = [
                exercises[other],
                exercises[index],
              ];
              return { ...current, exercises };
            })
          }
        />
      ))}
      <AddWorkoutExercise
        disabled={busy || draft.exercises.length >= 40}
        onAdd={(exercise) =>
          change((current) => ({
            ...current,
            exercises: [
              ...current.exercises,
              toWorkoutDraft({ ...initial, exercises: [exercise] })
                .exercises[0],
            ],
          }))
        }
      />
      {error ? <Notice error>{error}</Notice> : null}
      <div className="workout-form-actions">
        <button className="button secondary" disabled={busy} onClick={onClose}>
          Cancel changes
        </button>
        <button className="button" disabled={busy} onClick={() => void save()}>
          <Check size={17} />
          {busy ? "Saving…" : "Save routine"}
        </button>
      </div>
    </Dialog>
  );
}
