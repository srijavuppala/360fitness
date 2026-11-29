import { useRef, useState } from "react";
import { View } from "react-native";
import {
  type WorkoutRoutine,
  emptyWorkouts,
  saveRoutine,
  convertRoutineUnit,
} from "../../domain/workouts";
import { Button, Copy, Field, Notice } from "../ui";
import { AddExercise, ExerciseEditor } from "./ExerciseEditor";
import { SmallButton, ws } from "./shared";
import { useWorkoutInputs, WorkoutInputs } from "./WorkoutInputs";

export function RoutineEditor(props: {
  initial: WorkoutRoutine;
  onSave(routine: WorkoutRoutine): Promise<boolean>;
  onClose(): void;
}) {
  return (
    <WorkoutInputs>
      <Editor {...props} />
    </WorkoutInputs>
  );
}
function Editor({
  initial,
  onSave,
  onClose,
}: {
  initial: WorkoutRoutine;
  onSave(routine: WorkoutRoutine): Promise<boolean>;
  onClose(): void;
}) {
  const [draft, setDraft] = useState<WorkoutRoutine>(() => ({
    ...initial,
    exercises: initial.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    })),
  }));
  const latest = useRef(draft);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const { flush } = useWorkoutInputs();
  function change(next: WorkoutRoutine) {
    latest.current = next;
    setDraft(next);
  }
  async function save() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      if (!(await flush())) {
        setError("Check the highlighted values before saving.");
        return;
      }
      const normalized = {
        ...latest.current,
        name: latest.current.name.trim(),
      };
      saveRoutine(emptyWorkouts(), normalized);
      if (await onSave(normalized)) onClose();
      else
        setError(
          "Couldn’t save your routine. Your changes are still here; try again.",
        );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Check your routine and try again.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 16 }}>
      <Field
        label="Routine name"
        value={draft.name}
        editable={!busy}
        onChangeText={(name) => change({ ...latest.current, name })}
        maxLength={100}
        placeholder="e.g. My Monday workout"
      />
      <View style={ws.wrap}>
        {(["kg", "lb"] as const).map((unit) => (
          <SmallButton
            key={unit}
            selected={draft.unit === unit}
            disabled={busy}
            onPress={() => {
              void (async () => {
                if (!(await flush())) {
                  setError("Check your values before changing units.");
                  return;
                }
                try {
                  change(convertRoutineUnit(latest.current, unit));
                } catch (cause) {
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : "Check your values.",
                  );
                }
              })();
            }}
          >
            {unit}
          </SmallButton>
        ))}
      </View>
      <Copy muted>
        Set up targets once. You can change the actual reps, weight or time when
        you train.
      </Copy>
      {draft.exercises.map((exercise, index) => (
        <ExerciseEditor
          key={exercise.id}
          exercise={exercise}
          unit={draft.unit}
          planning
          disabled={busy}
          onChange={(edit) =>
            change({
              ...latest.current,
              exercises: latest.current.exercises.map((item) =>
                item.id === exercise.id ? edit(item) : item,
              ),
            })
          }
          onRemove={() =>
            change({
              ...latest.current,
              exercises: latest.current.exercises.filter(
                (item) => item.id !== exercise.id,
              ),
            })
          }
          onMove={(direction) => {
            const other = index + direction;
            if (other < 0 || other >= latest.current.exercises.length) return;
            const exercises = [...latest.current.exercises];
            [exercises[index], exercises[other]] = [
              exercises[other],
              exercises[index],
            ];
            change({ ...latest.current, exercises });
          }}
        />
      ))}
      <AddExercise
        disabled={busy || draft.exercises.length >= 40}
        onAdd={(exercise) =>
          change({
            ...latest.current,
            exercises: [...latest.current.exercises, exercise],
          })
        }
      />
      {error ? <Notice error>{error}</Notice> : null}
      <Button busy={busy} icon="checkmark" onPress={() => void save()}>
        Save routine
      </Button>
      <Button secondary disabled={busy} onPress={onClose}>
        Cancel changes
      </Button>
    </View>
  );
}
