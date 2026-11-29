import { useState, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { RoutineFocus } from "../components/workouts/WorkoutFocus";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Dumbbell,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import {
  changeWeek,
  deleteRoutine,
  deleteSession,
  duplicateRoutine,
  removeSchedule,
  repeatWorkout,
  rescheduleWorkout,
  saveRoutine,
  scheduleWorkout,
  skipSchedule,
  startWorkout,
  workoutSummary,
  workoutWeek,
  type WorkoutRoutine,
  type WorkoutSchedule,
  type WorkoutSession,
} from "../../../mobile/src/domain/workouts";
import { newId, localDate } from "../../../mobile/src/domain/local-records";
import {
  starterRoutine,
  workoutStarters,
} from "../../../mobile/src/domain/workout-library";
import { PageHeading, Dialog, Notice } from "../components/ui";
import { WebRoutineEditor } from "../components/workouts/RoutineEditor";
import {
  useWorkouts,
  useWorkoutTime,
} from "../components/workouts/useWorkouts";
import { assertRecordUnchanged } from "../lib/workout-records";
import {
  WorkoutSteps,
  StarterCard,
  StarterPreview,
} from "../components/workouts/WorkoutVisuals";
import { WorkoutLog } from "../components/workouts/WorkoutLog";
import {
  WebBodyRecovery,
  WebCoachToday,
  WebWeeklyTargets,
} from "../components/workouts/CoachViews";

export default function Workouts() {
  const { data, run, busy, error, owner } = useWorkouts();
  return (
    <WorkoutWorkspace
      key={owner}
      data={data}
      run={run}
      busy={busy}
      error={error}
    />
  );
}
function WorkoutWorkspace({
  data,
  run,
  busy,
  error,
}: Pick<ReturnType<typeof useWorkouts>, "data" | "run" | "busy" | "error">) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = ["routines", "week", "history", "body", "targets"].includes(
    params.get("view") ?? "",
  )
    ? params.get("view")!
    : "today";
  const now = useWorkoutTime(30000),
    today = localDate(now);
  const starterLock = useRef(false);
  const [starter, setStarter] = useState<{
    index: number;
    routine: WorkoutRoutine;
  } | null>(null);
  const [date, setDate] = useState(today);
  const editorBase = useRef<WorkoutRoutine | undefined>(undefined);
  function openEditor(routine: WorkoutRoutine, existing = false) {
    editorBase.current = existing ? structuredClone(routine) : undefined;
    setEditor(routine);
  }
  const [editor, setEditor] = useState<WorkoutRoutine | null>(null);
  const [plan, setPlan] = useState<{
    id: string;
    routineId: string;
    date: string;
    existing?: boolean;
  } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<WorkoutSchedule | null>(
    null,
  );
  const [log, setLog] = useState<WorkoutSession | null>(null);
  const [remove, setRemove] = useState<{
    kind: "routine" | "plan";
    id: string;
    name: string;
  } | null>(null);
  const [limit, setLimit] = useState(10);
  const days = workoutWeek(date),
    weekly = data.sessions.filter((session) => days.includes(session.date));
  const dailyPlans = data.schedule.filter((item) => item.date === date);
  const history = [...data.sessions].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt),
  );
  async function start(routineId: string, scheduleId?: string) {
    if (
      await run(
        (previous) =>
          startWorkout(previous, routineId, today, new Date(), scheduleId),
        "Workout started",
      )
    ) {
      setSelectedPlan(null);
      navigate("/app/workouts/session");
    }
  }
  async function saveStarter(startNow: boolean) {
    if (!starter || starterLock.current) return;
    starterLock.current = true;
    try {
      const routine = starter.routine;
      if (
        await run(
          (previous) => {
            const saved = saveRoutine(previous, routine);
            return startNow ? startWorkout(saved, routine.id, today) : saved;
          },
          startNow ? "Workout started" : "Routine saved",
        )
      ) {
        setStarter(null);
        if (startNow) navigate("/app/workouts/session");
      }
    } finally {
      starterLock.current = false;
    }
  }
  function newRoutine() {
    openEditor({ id: newId(), name: "", unit: data.unit, exercises: [] });
  }
  return (
    <div className="workouts-page">
      <PageHeading
        eyebrow="MOVE IN YOUR OWN WAY"
        title="Find your next workout."
        subtitle="Choose a workout, log what you do, and see your progress."
        action={
          <button className="button secondary" onClick={newRoutine}>
            <Plus size={17} />
            Build my own workout
          </button>
        }
      />
      <Link className="text-button" to="/app/progress">
        Goals & progress →
      </Link>
      {error ? <Notice error>{error}</Notice> : null}
      {data.active ? (
        <section className="workout-resume">
          <div className="workout-resume-icon">
            <Dumbbell size={25} />
          </div>
          <div className="grow">
            <span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span>
            <h2>{data.active.name}</h2>
            <p>
              {workoutSummary(data.active).sets} sets checked ·{" "}
              {data.active.runningSince ? "In progress" : "Paused"}
            </p>
          </div>
          <Link className="button" to="/app/workouts/session">
            <Play size={16} />
            Resume workout
          </Link>
        </section>
      ) : null}
      {view === "routines" ? <WorkoutSteps /> : null}
      <div className="workout-toolbar">
        <div className="segmented" aria-label="Workout views">
          {[
            ["today", "Today"],
            ["body", "Body"],
            ["targets", "Targets"],
            ["routines", "Routines"],
            ["week", "My week"],
            ["history", "History"],
          ].map(([key, label]) => (
            <button
              key={key}
              aria-pressed={view === key}
              className={view === key ? "active" : ""}
              onClick={() => setParams(key === "today" ? {} : { view: key })}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="muted">
          {data.routines.length}{" "}
          {data.routines.length === 1 ? "routine" : "routines"} ·{" "}
          {data.sessions.length}{" "}
          {data.sessions.length === 1 ? "workout" : "workouts"} logged
        </span>
      </div>
      {view === "today" ? (
        <WebCoachToday
          data={data}
          run={run}
          busy={busy}
          onStarted={() => navigate("/app/workouts/session")}
        />
      ) : null}
      {view === "body" ? <WebBodyRecovery data={data} /> : null}
      {view === "targets" ? <WebWeeklyTargets data={data} /> : null}
      {view === "week" ? (
        <>
          <div className="workout-week-layout">
            <section className="panel workout-calendar">
              <div className="section-top">
                <div>
                  <span className="eyebrow">YOUR WEEK</span>
                  <h2>
                    {new Date(`${days[0]}T12:00:00`).toLocaleDateString(
                      "en-US",
                      { month: "long", day: "numeric", year: "numeric" },
                    )}
                  </h2>
                </div>
                <div className="workout-actions">
                  <button
                    className="icon-button"
                    aria-label="Previous workout week"
                    onClick={() => setDate(changeWeek(date, -1))}
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    className="button small secondary"
                    onClick={() => setDate(today)}
                  >
                    Today
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Next workout week"
                    onClick={() => setDate(changeWeek(date, 1))}
                  >
                    <ChevronRight size={19} />
                  </button>
                </div>
              </div>
              <div className="workout-weekdays">
                {days.map((day) => {
                  const completed = data.sessions.some(
                      (session) => session.date === day,
                    ),
                    planned = data.schedule.some(
                      (item) => item.date === day && !item.skipped,
                    );
                  return (
                    <button
                      key={day}
                      aria-label={`${day}${completed ? ", completed workout" : planned ? ", planned workout" : ""}`}
                      aria-pressed={date === day}
                      className={date === day ? "selected" : ""}
                      onClick={() => setDate(day)}
                    >
                      <span>
                        {new Date(`${day}T12:00:00`).toLocaleDateString(
                          "en-US",
                          { weekday: "short" },
                        )}
                      </span>
                      <strong>{Number(day.slice(-2))}</strong>
                      <span className="workout-calendar-status">
                        {completed ? (
                          <Check size={13} />
                        ) : planned ? (
                          "Planned"
                        ) : (
                          "—"
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="workout-week-total">
                <span>
                  <strong>{weekly.length}</strong> workouts completed
                </span>
                <span>
                  <strong>
                    {Math.round(
                      weekly.reduce(
                        (sum, session) => sum + session.durationSeconds,
                        0,
                      ) / 60,
                    )}
                  </strong>{" "}
                  minutes logged
                </span>
              </div>
            </section>
            <section className="workout-week-note">
              <CalendarDays size={25} />
              <h2>A plan that fits real life.</h2>
              <p>
                Schedule your routines, move a day when you need to, and keep
                rest days open.
              </p>
              <button
                className="button secondary"
                disabled={!data.routines.length}
                onClick={() =>
                  setPlan({ id: newId(), routineId: data.routines[0].id, date })
                }
              >
                Plan a workout
              </button>
            </section>
          </div>
          <div className="section-top spaced">
            <h2>
              {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h2>
          </div>
          {!dailyPlans.length && !data.sessions.some((s) => s.date === date) ? (
            <section className="panel workout-empty">
              <Dumbbell size={26} />
              <h3>Room to move. Or rest.</h3>
              <p>No workout planned for this day.</p>
              {data.routines.length ? (
                <button
                  className="button secondary"
                  onClick={() =>
                    setPlan({
                      id: newId(),
                      routineId: data.routines[0].id,
                      date,
                    })
                  }
                >
                  Add to this day
                </button>
              ) : (
                <button
                  className="button secondary"
                  onClick={() => setParams({ view: "routines" })}
                >
                  Choose a starter routine
                </button>
              )}
            </section>
          ) : null}
          <div className="workout-list">
            {dailyPlans.map((item) => {
              const routine = data.routines.find(
                  (r) => r.id === item.routineId,
                )!,
                complete = data.sessions.find(
                  (session) => session.scheduleId === item.id,
                ),
                active = data.active?.scheduleId === item.id;
              return (
                <button
                  key={item.id}
                  className="panel workout-list-item"
                  onClick={() =>
                    complete
                      ? setLog(complete)
                      : active
                        ? navigate("/app/workouts/session")
                        : setSelectedPlan(item)
                  }
                >
                  <span className="workout-list-icon">
                    {complete ? <Check size={20} /> : <Dumbbell size={20} />}
                  </span>
                  <span className="grow">
                    <strong>{routine.name}</strong>
                    <small>
                      {complete
                        ? `Completed · ${Math.round(complete.durationSeconds / 60)} min`
                        : active
                          ? "In progress"
                          : item.skipped
                            ? "Skipped"
                            : "Planned · not yet completed"}
                    </small>
                  </span>
                  <span className="pill">
                    {complete ? "View log" : active ? "Resume" : "View plan"}
                  </span>
                </button>
              );
            })}
            {data.sessions
              .filter(
                (session) =>
                  session.date === date &&
                  !dailyPlans.some((item) => item.id === session.scheduleId),
              )
              .map((session) => (
                <button
                  key={session.id}
                  className="panel workout-list-item"
                  onClick={() => setLog(session)}
                >
                  <span className="workout-list-icon">
                    <Check size={20} />
                  </span>
                  <span className="grow">
                    <strong>{session.name}</strong>
                    <small>
                      {Math.round(session.durationSeconds / 60)} minutes ·{" "}
                      {workoutSummary(session).sets} completed sets
                    </small>
                  </span>
                  <span className="pill">View log</span>
                </button>
              ))}
          </div>
        </>
      ) : null}
      {view === "routines" ? (
        <>
          {data.routines.length ? (
            <div className="section-top">
              <h2>Your saved workouts</h2>
              <span className="muted small-copy">Ready whenever you are</span>
            </div>
          ) : null}
          <div className="workout-routine-grid">
            {data.routines.map((routine) => (
              <section className="panel workout-routine" key={routine.id}>
                <div className="section-top">
                  <span className="workout-list-icon">
                    <Dumbbell size={22} />
                  </span>
                  <span className="pill">{routine.unit}</span>
                </div>
                <h2>{routine.name}</h2>
                <RoutineFocus exercises={routine.exercises} />
                <p className="muted">
                  {routine.exercises.length} exercises ·{" "}
                  {routine.exercises.reduce((sum, e) => sum + e.sets.length, 0)}{" "}
                  sets
                </p>
                <ul>
                  {routine.exercises.slice(0, 4).map((exercise) => (
                    <li key={exercise.id}>
                      {exercise.name}
                      <span>
                        {exercise.kind === "strength"
                          ? `${exercise.sets.length} sets`
                          : "Timed"}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  className="button full"
                  disabled={busy || !!data.active}
                  onClick={() => void start(routine.id)}
                >
                  <Play size={16} />
                  Start workout
                </button>
                {data.active ? (
                  <p className="muted small-copy">
                    Resume or finish your current workout to start another.
                  </p>
                ) : null}
                <div className="workout-actions">
                  <button
                    className="text-button"
                    aria-label={`Edit ${routine.name}`}
                    onClick={() => openEditor(routine, true)}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                  <button
                    className="text-button"
                    aria-label={`Schedule ${routine.name}`}
                    onClick={() =>
                      setPlan({ id: newId(), routineId: routine.id, date })
                    }
                  >
                    <CalendarDays size={15} />
                    Plan
                  </button>
                  <button
                    className="icon-button"
                    disabled={busy}
                    aria-label={`Duplicate ${routine.name}`}
                    onClick={() =>
                      void run(
                        (previous) => duplicateRoutine(previous, routine.id),
                        "Routine duplicated",
                      )
                    }
                  >
                    <Copy size={16} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Delete ${routine.name}`}
                    onClick={() =>
                      setRemove({
                        kind: "routine",
                        id: routine.id,
                        name: routine.name,
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </section>
            ))}
          </div>
          {!data.routines.length ? (
            <Notice>
              Start with an example below, or create your own routine. Nothing
              is logged until you complete a session.
            </Notice>
          ) : null}
          <div className="section-top spaced">
            <div>
              <span className="eyebrow">A PLACE TO BEGIN</span>
              <h2>Choose a workout to try.</h2>
            </div>
          </div>
          <p className="muted">
            Preview the exercises first. Start as-is or make it your own.
          </p>
          <div className="workout-starter-grid">
            {workoutStarters.map((item, index) => (
              <StarterCard
                key={item.name}
                index={index}
                onClick={() =>
                  setStarter({
                    index,
                    routine: starterRoutine(index, data.unit),
                  })
                }
              />
            ))}
          </div>
        </>
      ) : null}
      {view === "history" ? (
        <>
          <p className="muted workout-history-caption">
            Your actual sessions. Only completed sets contribute to totals.
          </p>
          {!history.length ? (
            <section className="panel workout-empty">
              <Dumbbell size={28} />
              <h2>Your first workout starts here.</h2>
              <p>
                Choose a routine, check your sets, and finish to build your
                history.
              </p>
              <button
                className="button"
                onClick={() => setParams({ view: "routines" })}
              >
                Choose a routine
              </button>
            </section>
          ) : (
            <div className="workout-list">
              {history.slice(0, limit).map((session) => (
                <button
                  key={session.id}
                  className="panel workout-list-item"
                  onClick={() => setLog(session)}
                >
                  <span className="workout-list-icon">
                    <Check size={20} />
                  </span>
                  <span className="grow">
                    <strong>{session.name}</strong>
                    <small>
                      {session.date} ·{" "}
                      {Math.round(session.durationSeconds / 60)} min ·{" "}
                      {workoutSummary(session).sets} sets
                    </small>
                  </span>
                  <span className="pill">View workout</span>
                </button>
              ))}
            </div>
          )}
          {history.length > limit ? (
            <button
              className="button secondary"
              onClick={() => setLimit(limit + 10)}
            >
              Show more workouts
            </button>
          ) : null}
        </>
      ) : null}
      <p className="muted workout-footnote">
        Workouts do not change your food target. Timers are visual; they do not
        send background alerts.
      </p>
      {starter ? (
        <Dialog
          title={starter.routine.name}
          eyebrow="PREVIEW YOUR WORKOUT"
          onClose={() => {
            if (!busy) setStarter(null);
          }}
        >
          <StarterPreview index={starter.index} routine={starter.routine} />
          {error ? <Notice error>{error}</Notice> : null}
          <div className="workout-preview-actions">
            <button
              className="button full"
              disabled={busy || !!data.active}
              onClick={() => void saveStarter(true)}
            >
              <Play size={17} />
              Save & start workout
            </button>
            {data.active ? (
              <p className="muted small-copy">
                Resume or finish your current workout before starting another.
              </p>
            ) : null}
            <button
              className="button secondary full"
              disabled={busy}
              onClick={() => {
                const routine = starter.routine;
                setStarter(null);
                openEditor(routine);
              }}
            >
              Customize first
            </button>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => void saveStarter(false)}
            >
              Save for later
            </button>
          </div>
        </Dialog>
      ) : null}
      {editor ? (
        <WebRoutineEditor
          key={editor.id}
          initial={editor}
          onSave={(routine) =>
            run((previous) => {
              const expected = editorBase.current;
              assertRecordUnchanged(
                expected,
                previous.routines.find((item) => item.id === editor.id),
              );
              return saveRoutine(previous, routine);
            }, "Routine saved")
          }
          onClose={() => setEditor(null)}
        />
      ) : null}
      {plan ? (
        <Dialog
          title={
            plan.existing ? "Move your workout." : "Make time for movement."
          }
          eyebrow="YOUR WEEK, YOUR WAY"
          onClose={() => {
            if (!busy) setPlan(null);
          }}
        >
          <label>
            Workout date
            <input
              type="date"
              value={plan.date}
              onChange={(event) =>
                setPlan({ ...plan, date: event.target.value })
              }
            />
          </label>
          <label>
            Routine
            <select
              value={plan.routineId}
              disabled={plan.existing}
              onChange={(event) =>
                setPlan({ ...plan, routineId: event.target.value })
              }
            >
              {data.routines.map((routine) => (
                <option key={routine.id} value={routine.id}>
                  {routine.name}
                </option>
              ))}
            </select>
          </label>
          {error ? <Notice error>{error}</Notice> : null}
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              void (async () => {
                if (
                  await run(
                    (previous) =>
                      plan.existing
                        ? rescheduleWorkout(previous, plan.id, plan.date)
                        : scheduleWorkout(
                            previous,
                            plan.routineId,
                            plan.date,
                            plan.id,
                          ),
                    "Workout scheduled",
                  )
                ) {
                  setDate(plan.date);
                  setPlan(null);
                  setParams({ view: "week" });
                }
              })()
            }
          >
            Save to my week
          </button>
        </Dialog>
      ) : null}
      {selectedPlan ? (
        <Dialog
          title={
            data.routines.find((r) => r.id === selectedPlan.routineId)?.name ??
            "Your workout"
          }
          eyebrow="YOUR PLANNED WORKOUT"
          onClose={() => setSelectedPlan(null)}
        >
          <p className="muted">
            {selectedPlan.date} · {selectedPlan.skipped ? "Skipped" : "Planned"}
          </p>
          {error ? <Notice error>{error}</Notice> : null}
          {selectedPlan.date === today && !selectedPlan.skipped ? (
            <button
              className="button"
              disabled={busy || !!data.active}
              onClick={() =>
                void start(selectedPlan.routineId, selectedPlan.id)
              }
            >
              <Play size={16} />
              Start workout
            </button>
          ) : (
            <p>Move this workout to today when you’re ready to start.</p>
          )}
          <div className="workout-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => {
                setPlan({
                  id: selectedPlan.id,
                  routineId: selectedPlan.routineId,
                  date: selectedPlan.date,
                  existing: true,
                });
                setSelectedPlan(null);
              }}
            >
              Reschedule
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  if (
                    await run(
                      (previous) =>
                        skipSchedule(
                          previous,
                          selectedPlan.id,
                          !selectedPlan.skipped,
                        ),
                      selectedPlan.skipped
                        ? "Workout restored"
                        : "Workout skipped",
                    )
                  )
                    setSelectedPlan(null);
                })()
              }
            >
              {selectedPlan.skipped ? "Undo skip" : "Skip workout"}
            </button>
            <button
              className="icon-button"
              aria-label="Remove planned workout"
              onClick={() => {
                setRemove({
                  kind: "plan",
                  id: selectedPlan.id,
                  name: "this planned workout",
                });
                setSelectedPlan(null);
              }}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </Dialog>
      ) : null}
      {remove ? (
        <Dialog
          title="Remove this workout?"
          eyebrow="REVIEW YOUR CHANGE"
          onClose={() => setRemove(null)}
        >
          <p>
            {remove.kind === "routine"
              ? `Delete ${remove.name} and its calendar entries? Completed logs and the active session keep their own snapshots.`
              : "Remove this workout from your calendar?"}
          </p>
          {error ? <Notice error>{error}</Notice> : null}
          <div className="workout-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setRemove(null)}
            >
              Keep it
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  if (
                    await run(
                      (previous) =>
                        remove.kind === "routine"
                          ? deleteRoutine(previous, remove.id)
                          : removeSchedule(previous, remove.id),
                      "Workout removed",
                    )
                  )
                    setRemove(null);
                })()
              }
            >
              Delete {remove.kind === "routine" ? "routine" : "planned workout"}
            </button>
          </div>
        </Dialog>
      ) : null}
      {log ? (
        <WorkoutLog
          key={log.id}
          session={log}
          busy={busy}
          error={error}
          onClose={() => setLog(null)}
          onDelete={() =>
            run(
              (previous) => deleteSession(previous, log.id),
              "Workout log deleted",
            )
          }
          onRepeat={() =>
            run(
              (previous) => repeatWorkout(previous, log.id, today),
              "New workout started",
            ).then((ok) => {
              if (ok) navigate("/app/workouts/session");
              return ok;
            })
          }
        />
      ) : null}
    </div>
  );
}
