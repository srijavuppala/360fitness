import { useState } from "react";
import { Check, Pencil, Repeat2, Trash2 } from "lucide-react";
import {
  formatWorkoutTime,
  workoutNumber,
  workoutSummary,
  type WorkoutSession,
} from "../../../../mobile/src/domain/workouts";
import { readWorkoutDraft, toWorkoutDraft } from "../../lib/workout-editor";
import { correctWorkoutSession } from "../../lib/workout-records";
import { Dialog, Notice } from "../ui";
import { useWorkouts } from "./useWorkouts";
import { ExerciseFields } from "./WorkoutFields";

export function WorkoutLog({
  session,
  busy,
  error,
  onClose,
  onRepeat,
  onDelete,
}: {
  session: WorkoutSession;
  busy: boolean;
  error: string;
  onClose(): void;
  onRepeat(): Promise<boolean>;
  onDelete(): Promise<boolean>;
}) {
  const [deleting, setDeleting] = useState(false),
    [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => toWorkoutDraft(session));
  const [minutes, setMinutes] = useState(String(session.durationSeconds / 60)),
    [date, setDate] = useState(session.date);
  const [localError, setLocalError] = useState("");
  const { run, busy: editBusy, error: saveError } = useWorkouts();
  const disabled = busy || editBusy;
  const summary = workoutSummary(session);
  return (
    <Dialog
      title={editing ? "Correct your workout." : session.name}
      eyebrow="YOUR WORKOUT LOG"
      wide
      onClose={() => {
        if (!disabled) onClose();
      }}
    >
      {editing ? (
        <>
          <div className="form-grid">
            <label>
              Actual minutes
              <input
                inputMode="decimal"
                value={minutes}
                maxLength={10}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </label>
            <label>
              Workout date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
          {draft.exercises.map((exercise) => (
            <ExerciseFields
              key={exercise.id}
              exercise={exercise}
              unit={draft.unit}
              disabled={disabled}
              onChange={(next) =>
                setDraft((current) => ({
                  ...current,
                  exercises: current.exercises.map((item) =>
                    item.id === exercise.id ? next : item,
                  ),
                }))
              }
              onCheck={(setId, checked) =>
                setDraft((current) => ({
                  ...current,
                  exercises: current.exercises.map((item) =>
                    item.id === exercise.id
                      ? {
                          ...item,
                          sets: item.sets.map((set) =>
                            set.id === setId
                              ? { ...set, completed: checked }
                              : set,
                          ),
                        }
                      : item,
                  ),
                }))
              }
              onRemove={() =>
                setDraft((current) => ({
                  ...current,
                  exercises: current.exercises.filter(
                    (item) => item.id !== exercise.id,
                  ),
                }))
              }
            />
          ))}
          {localError || saveError ? (
            <Notice error>{localError || saveError}</Notice>
          ) : null}
          <div className="workout-form-actions">
            <button
              className="button secondary"
              disabled={disabled}
              onClick={onClose}
            >
              Cancel changes
            </button>
            <button
              className="button"
              disabled={disabled}
              onClick={() =>
                void (async () => {
                  try {
                    const actual = workoutNumber(minutes),
                      routine = readWorkoutDraft(draft);
                    if (!actual || actual > 10080)
                      throw new Error(
                        "Enter actual minutes from 0.01 to 10,080.",
                      );
                    if (
                      await run(
                        (data) =>
                          correctWorkoutSession(
                            data,
                            session,
                            routine,
                            date,
                            Math.max(1, Math.round(actual * 60)),
                          ),
                        "Workout corrected",
                      )
                    )
                      onClose();
                  } catch (cause) {
                    setLocalError((cause as Error).message);
                  }
                })()
              }
            >
              <Check size={17} />
              Save corrections
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="workout-log-stats">
            <span>
              <strong>{Math.round(session.durationSeconds / 60)}</strong>{" "}
              minutes
            </span>
            <span>
              <strong>{summary.sets}</strong> sets
            </span>
            <span>
              <strong>
                {summary.reps || formatWorkoutTime(summary.timedSeconds)}
              </strong>{" "}
              {summary.reps ? "reps" : "timed activity"}
            </span>
          </div>
          <p className="muted">
            {session.date}
            {summary.volume
              ? ` · ${summary.volume.toLocaleString()} ${session.unit} recorded load volume`
              : ""}
            {summary.timedSeconds
              ? ` · ${formatWorkoutTime(summary.timedSeconds)} timed activity`
              : ""}
          </p>
          {session.exercises.map((exercise) => (
            <section className="panel workout-log-exercise" key={exercise.id}>
              <h3>{exercise.name}</h3>
              {exercise.sets.map((set, index) => (
                <p key={set.id} className={set.completed ? "" : "muted"}>
                  <span>{set.completed ? <Check size={15} /> : "—"}</span>
                  <span>
                    Set {index + 1}:{" "}
                    {exercise.kind === "strength"
                      ? `${set.reps ?? "—"} reps · ${set.weight === null ? "load not recorded" : `${set.weight} ${session.unit}`}`
                      : formatWorkoutTime(set.seconds ?? 0)}
                    {!set.completed ? " · not completed" : ""}
                  </span>
                </p>
              ))}
            </section>
          ))}
          {error ? <Notice error>{error}</Notice> : null}
          <div className="workout-actions">
            <button
              className="button"
              disabled={disabled}
              onClick={() => void onRepeat()}
            >
              <Repeat2 size={17} />
              Repeat workout
            </button>
            <button
              className="button secondary"
              disabled={disabled}
              onClick={() => setEditing(true)}
            >
              <Pencil size={16} />
              Correct log
            </button>
          </div>
          {deleting ? (
            <>
              <Notice>
                Delete this log and remove its contribution from your progress?
                Your routine stays saved.
              </Notice>
              <div className="workout-actions">
                <button
                  className="button secondary"
                  onClick={() => setDeleting(false)}
                >
                  Keep log
                </button>
                <button
                  className="button danger"
                  disabled={disabled}
                  onClick={() =>
                    void onDelete().then((ok) => {
                      if (ok) onClose();
                    })
                  }
                >
                  Delete completed log
                </button>
              </div>
            </>
          ) : (
            <button
              className="text-button danger"
              disabled={disabled}
              onClick={() => setDeleting(true)}
            >
              <Trash2 size={15} />
              Delete log…
            </button>
          )}
        </>
      )}
    </Dialog>
  );
}
