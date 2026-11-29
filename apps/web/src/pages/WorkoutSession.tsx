import { useRef, useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Check,
  Clock3,
  Pause,
  Play,
  Save,
  SkipForward,
  Trash2,
} from "lucide-react";
import {
  clearRest,
  completeSet,
  discardWorkout,
  elapsedSeconds,
  finishWorkout,
  formatWorkoutTime,
  pauseWorkout,
  restSecondsLeft,
  resumeWorkout,
  updateActive,
  workoutNumber,
  workoutSummary,
  type WorkoutData,
  type ActiveWorkout,
} from "../../../mobile/src/domain/workouts";
import { localDate } from "../../../mobile/src/domain/local-records";
import {
  readWorkoutDraft,
  toWorkoutDraft,
  parseSessionDraft,
  recoverSessionBase,
  type SessionDraftCache,
  type WorkoutDraft,
} from "../lib/workout-editor";
import {
  recordFingerprint,
  assertActiveUnchanged,
} from "../lib/workout-records";
import { WorkoutLoggingHelp } from "../components/workouts/WorkoutVisuals";
import { RoutineFocus } from "../components/workouts/WorkoutFocus";
import { Dialog, Notice, PageHeading } from "../components/ui";
import {
  ExerciseFields,
  AddWorkoutExercise,
} from "../components/workouts/WorkoutFields";
import {
  useWorkouts,
  useWorkoutTime,
} from "../components/workouts/useWorkouts";

export default function WorkoutSession() {
  const workspace = useWorkouts();
  return <SessionHost key={workspace.owner} workspace={workspace} />;
}
function SessionHost({
  workspace,
}: {
  workspace: ReturnType<typeof useWorkouts>;
}) {
  // Mount on the first confirmed session, retaining drafts after remote changes.
  const [params, setParams] = useSearchParams();
  const [initial, setInitial] = useState(() => {
    const id = params.get("draft");
    if (id) {
      try {
        const raw = sessionStorage.getItem(
          `fitness360.workout-draft:${workspace.owner}:${id}`,
        );
        if (raw) return recoverSessionBase(raw, id);
      } catch {
        /* Fall back to confirmed session if a browser cache is damaged. */
      }
    }
    return workspace.data.active;
  });
  useEffect(() => {
    if (initial && params.get("draft") !== initial.id)
      setParams({ draft: initial.id }, { replace: true });
  }, [initial, params, setParams]);
  if (!initial && workspace.data.active) {
    setInitial(workspace.data.active);
    return null;
  }
  if (!initial)
    return (
      <section className="panel workout-empty">
        <Clock3 size={28} />
        <h1>No workout in progress.</h1>
        <p>Choose a routine to start logging your session.</p>
        <Link className="button" to="/app/workouts?view=routines">
          Choose a routine
        </Link>
      </section>
    );
  return <Session workspace={workspace} initial={initial} />;
}
function Session({
  workspace,
  initial,
}: {
  workspace: ReturnType<typeof useWorkouts>;
  initial: ActiveWorkout;
}) {
  const { data, run, busy, error, owner, setError, connected } = workspace;
  const navigate = useNavigate();
  const [editor, setEditor] = useState<SessionDraftCache | null>(() => {
    try {
      const raw = sessionStorage.getItem(
        `fitness360.workout-draft:${owner}:${initial.id}`,
      );
      if (raw) return parseSessionDraft(raw, initial.id);
    } catch {
      /* A confirmed session remains available if the draft cache is unavailable. */
    }
    return {
      version: 1,
      draft: toWorkoutDraft(initial),
      base: recordFingerprint(initial),
    };
  });
  const latest = useRef(editor);
  const [cacheError, setCacheError] = useState("");
  const [sheet, setSheet] = useState<"finish" | "discard" | "remove" | null>(
    null,
  );
  const [removeId, setRemoveId] = useState("");
  const [duration, setDuration] = useState("");
  const [date, setDate] = useState("");
  const [working, setWorking] = useState(false);
  const lock = useRef(false);
  const now = useWorkoutTime();
  function remember(next: SessionDraftCache) {
    latest.current = next;
    setEditor(next);
    try {
      sessionStorage.setItem(
        `fitness360.workout-draft:${owner}:${next.draft.id}`,
        JSON.stringify(next),
      );
      setCacheError("");
    } catch {
      setCacheError(
        "Unsaved entries could not be cached in this browser. Keep this page open and use Save progress.",
      );
    }
  }
  function change(edit: (draft: WorkoutDraft) => WorkoutDraft) {
    if (!latest.current) return;
    remember({ ...latest.current, draft: edit(latest.current.draft) });
    setError("");
  }
  async function save(
    effect: (value: WorkoutData) => WorkoutData,
    message: string,
  ) {
    if (lock.current || !latest.current) return false;
    lock.current = true;
    setWorking(true);
    setError("");
    let result: WorkoutData | undefined;
    try {
      const snapshot = latest.current;
      const routine = readWorkoutDraft(snapshot.draft);
      const ok = await run((previous) => {
        assertActiveUnchanged(previous, snapshot.draft.id, snapshot.base);
        result = effect(
          updateActive(previous, {
            ...previous.active!,
            name: routine.name,
            unit: previous.active!.unit,
            exercises: routine.exercises,
          }),
        );
        return result;
      }, message);
      if (ok && result) {
        if (result.active)
          remember({
            version: 1,
            draft: toWorkoutDraft(result.active),
            base: recordFingerprint(result.active),
          });
        else {
          try {
            sessionStorage.removeItem(
              `fitness360.workout-draft:${owner}:${snapshot.draft.id}`,
            );
          } catch {
            /* The saved record is authoritative. */
          }
        }
      }
      return ok;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Check your entries before saving.",
      );
      return false;
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  if (!editor)
    return (
      <section className="panel workout-empty">
        <Clock3 size={28} />
        <h1>No workout in progress.</h1>
        <p>Choose a routine to start logging your session.</p>
        <Link className="button" to="/app/workouts?view=routines">
          Choose a routine
        </Link>
      </section>
    );
  const active = data.active,
    draft = editor.draft;
  const unavailable = !active || active.id !== draft.id;
  const conflict = !!active && recordFingerprint(active) !== editor.base;
  const disabled = busy || working || unavailable;
  const summary =
    active && active.id === draft.id
      ? workoutSummary(active)
      : { sets: 0, reps: 0, volume: 0, timedSeconds: 0 };
  const elapsed = active ? elapsedSeconds(active, now) : 0;
  const rest = active ? restSecondsLeft(active, now) : 0;
  async function review() {
    if (await save(pauseWorkout, "Progress saved · timer paused for review")) {
      setDuration(String(Math.max(1, Math.round(elapsed / 60))));
      setDate(data.active?.date ?? localDate());
      setSheet("finish");
    }
  }
  return (
    <div className="workouts-page workout-session-page">
      <PageHeading
        eyebrow="ONE SET AT A TIME"
        title={draft.name}
        subtitle="Enter what you did. Tap Done after each set."
        action={
          <Link className="button secondary" to="/app/workouts">
            Back to workouts
          </Link>
        }
      />
      {error ? <Notice error>{error}</Notice> : null}
      {cacheError ? <Notice error>{cacheError}</Notice> : null}
      {unavailable || conflict ? (
        <Notice error>
          This saved session changed elsewhere. Your unsaved entries remain on
          this page.{" "}
          {active?.id === draft.id ? (
            <button
              className="text-button"
              onClick={() =>
                remember({
                  version: 1,
                  draft: toWorkoutDraft(active),
                  base: recordFingerprint(active),
                })
              }
            >
              Replace these entries with the latest saved session
            </button>
          ) : (
            <Link to="/app/workouts?view=history">Review workout history</Link>
          )}
        </Notice>
      ) : null}
      <div className="workout-session-grid">
        <div className="workout-session-exercises">
          <RoutineFocus exercises={draft.exercises} />
          <WorkoutLoggingHelp
            unit={draft.unit}
            timedOnly={draft.exercises.every(
              (exercise) => exercise.kind === "duration",
            )}
          />
          {draft.exercises.map((exercise) => {
            const previous = data.sessions.find((session) =>
              session.exercises.some(
                (item) =>
                  item.name === exercise.name && item.kind === exercise.kind,
              ),
            );
            const last = previous?.exercises
              .find(
                (item) =>
                  item.name === exercise.name && item.kind === exercise.kind,
              )
              ?.sets.find((set) => set.completed);
            const hint =
              previous && last
                ? `${previous.date} · ${exercise.kind === "strength" ? `${last.reps} reps${last.weight === null ? "" : ` × ${last.weight} ${previous.unit}`}` : formatWorkoutTime(last.seconds ?? 0)}`
                : undefined;
            return (
              <ExerciseFields
                key={exercise.id}
                exercise={exercise}
                unit={draft.unit}
                disabled={disabled}
                previous={hint}
                onChange={(next) =>
                  change((current) => ({
                    ...current,
                    exercises: current.exercises.map((item) =>
                      item.id === exercise.id ? next : item,
                    ),
                  }))
                }
                onCheck={(setId, checked) =>
                  void save(
                    (value) => completeSet(value, exercise.id, setId, checked),
                    checked ? "Set logged" : "Set unchecked",
                  )
                }
                onRemove={() => {
                  setRemoveId(exercise.id);
                  setSheet("remove");
                }}
              />
            );
          })}
          <AddWorkoutExercise
            disabled={disabled || draft.exercises.length >= 40}
            onAdd={(exercise) =>
              change((current) => ({
                ...current,
                exercises: [
                  ...current.exercises,
                  toWorkoutDraft({ ...current, exercises: [exercise] })
                    .exercises[0],
                ],
              }))
            }
          />
        </div>
        <aside className="workout-session-sidebar">
          <section className="workout-live-card">
            <span className="eyebrow">
              {active?.runningSince ? "WORKOUT TIME" : "PAUSED"}
            </span>
            <div className="workout-clock">{formatWorkoutTime(elapsed)}</div>
            <div className="workout-live-sets">
              <strong>{summary.sets}</strong> /{" "}
              {draft.exercises.reduce(
                (sum, exercise) => sum + exercise.sets.length,
                0,
              )}{" "}
              sets checked
            </div>
            <button
              className="button secondary full"
              disabled={disabled}
              onClick={() =>
                void save(
                  active?.runningSince ? pauseWorkout : resumeWorkout,
                  active?.runningSince ? "Workout paused" : "Timer resumed",
                )
              }
            >
              {active?.runningSince ? <Pause size={17} /> : <Play size={17} />}
              {active?.runningSince ? "Pause workout" : "Resume timer"}
            </button>
          </section>
          {rest > 0 ? (
            <section className="panel workout-rest-card">
              <span className="eyebrow">
                {active?.runningSince ? "REST" : "REST PAUSED"}
              </span>
              <strong>{formatWorkoutTime(rest)}</strong>
              <button
                className="text-button"
                disabled={disabled}
                onClick={() => void save(clearRest, "Rest skipped")}
              >
                <SkipForward size={16} />
                Skip rest
              </button>
            </section>
          ) : null}
          <section className="panel workout-save-note">
            <h3>Your session stays with you.</h3>
            <p>
              Checked sets are saved. Unchecked edits are kept in this tab until
              you save progress.
            </p>
            <p>
              {connected
                ? "Saved progress goes to this account."
                : "Saved progress stays in this browser."}{" "}
              Your food target stays the same.
            </p>
            <button
              className="text-button danger"
              disabled={disabled}
              onClick={() => setSheet("discard")}
            >
              <Trash2 size={15} />
              Discard workout…
            </button>
          </section>
        </aside>
      </div>
      <div className="workout-session-actions">
        <span className="muted">
          {summary.sets
            ? `${summary.sets} sets done`
            : "Mark a set Done, then finish to save."}
        </span>
        <button
          className="button secondary"
          disabled={disabled}
          onClick={() => void save((value) => value, "Workout progress saved")}
        >
          <Save size={17} />
          Save progress
        </button>
        <button
          className="button"
          disabled={disabled || summary.sets === 0}
          onClick={() => void review()}
        >
          <Check size={17} />
          Finish workout
        </button>
      </div>
      {sheet === "finish" ? (
        <Dialog
          title="Finish your workout."
          eyebrow="A LITTLE PROGRESS, RECORDED"
          onClose={() => {
            if (!disabled) setSheet(null);
          }}
        >
          <p>
            {summary.sets} completed sets
            {summary.reps ? ` · ${summary.reps} reps` : ""}
            {summary.timedSeconds
              ? ` · ${formatWorkoutTime(summary.timedSeconds)} timed activity`
              : ""}
          </p>
          <div className="form-grid">
            <label>
              Actual duration (minutes)
              <input
                inputMode="decimal"
                value={duration}
                maxLength={10}
                onChange={(e) => setDuration(e.target.value)}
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
          <p className="muted">
            Your timer is paused for review. Only checked sets count; unfinished
            sets stay labelled incomplete.
          </p>
          {error ? <Notice error>{error}</Notice> : null}
          <button
            className="button"
            disabled={disabled}
            onClick={() =>
              void (async () => {
                if (
                  await save((value) => {
                    const minutes = workoutNumber(duration);
                    if (!minutes || minutes > 10080)
                      throw new Error(
                        "Enter actual minutes from 0.01 to 10,080.",
                      );
                    if (date > localDate())
                      throw new Error(
                        "A completed workout cannot be dated in the future.",
                      );
                    return finishWorkout(
                      { ...value, active: { ...value.active!, date } },
                      draft.id,
                      Math.max(1, Math.round(minutes * 60)),
                    );
                  }, "Workout completed")
                ) {
                  setSheet(null);
                  navigate("/app/workouts?view=history");
                }
              })()
            }
          >
            Save completed workout
          </button>
          <button
            className="button secondary"
            disabled={disabled}
            onClick={() => setSheet(null)}
          >
            Back to session
          </button>
        </Dialog>
      ) : null}
      {sheet === "discard" ? (
        <Dialog
          title="Discard this session?"
          eyebrow="REVIEW YOUR CHANGE"
          onClose={() => setSheet(null)}
        >
          <p>
            Your routine and completed logs stay saved. This unfinished session
            will be removed.
          </p>
          {error ? <Notice error>{error}</Notice> : null}
          <div className="workout-actions">
            <button
              className="button secondary"
              disabled={disabled}
              onClick={() => setSheet(null)}
            >
              Keep workout
            </button>
            <button
              className="button danger"
              disabled={disabled}
              onClick={() =>
                void (async () => {
                  if (
                    await run((previous) => {
                      if (!latest.current)
                        throw new Error("Open the latest session first.");
                      assertActiveUnchanged(
                        previous,
                        latest.current.draft.id,
                        latest.current.base,
                      );
                      return discardWorkout(previous);
                    }, "Unfinished workout discarded")
                  ) {
                    try {
                      sessionStorage.removeItem(
                        `fitness360.workout-draft:${owner}:${draft.id}`,
                      );
                    } catch {
                      /* No confirmed data is lost. */
                    }
                    navigate("/app/workouts");
                  }
                })()
              }
            >
              Discard unfinished workout
            </button>
          </div>
        </Dialog>
      ) : null}
      {sheet === "remove" ? (
        <Dialog
          title="Remove this exercise?"
          eyebrow="THIS SESSION ONLY"
          onClose={() => setSheet(null)}
        >
          <p>
            Remove the exercise and its sets from your draft? Your routine stays
            the same.
          </p>
          {draft.exercises.length <= 1 ? (
            <Notice>
              Add another exercise first. A workout needs at least one.
            </Notice>
          ) : null}
          <div className="workout-actions">
            <button className="button secondary" onClick={() => setSheet(null)}>
              Keep exercise
            </button>
            <button
              className="button danger"
              disabled={draft.exercises.length <= 1}
              onClick={() => {
                change((current) => ({
                  ...current,
                  exercises: current.exercises.filter(
                    (item) => item.id !== removeId,
                  ),
                }));
                setSheet(null);
              }}
            >
              Remove exercise
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
