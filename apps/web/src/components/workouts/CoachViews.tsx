import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Clock,
  Dumbbell,
  Lightbulb,
  MoreHorizontal,
  Play,
  RefreshCw,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { bodyMapParts } from "../../../../mobile/src/domain/workout-body-map";
import type { BodyArea } from "../../../../mobile/src/domain/workout-focus";
import {
  equipmentLabels,
  equipmentLevels,
  findCatalogExercise,
  groupLabels,
  muscleArea,
  muscleGroups,
  muscleList,
  muscles as muscleNames,
  type Muscle,
  type MuscleGroup,
} from "../../../../mobile/src/domain/exercise-catalog";
import {
  coachBodyKg,
  coachOf,
  ensureTodayPlan,
  estimateMinutes,
  exerciseMuscles,
  focusTitles,
  generatePlan,
  muscleRecovery,
  planStatus,
  rankFocuses,
  recoveryState,
  removePlanExercise,
  saveCoachSettings,
  setTodayPlan,
  startCoachWorkout,
  swapOptions,
  swapPlanExercise,
  targetHistory,
  weeklyTargets,
} from "../../../../mobile/src/domain/workout-coach";
import {
  coachFocuses,
  coachGoals,
  coachLevels,
  coachMinutes,
  saveRoutine,
  type CoachData,
  type PlanFocus,
  type WorkoutData,
  type WorkoutExercise,
} from "../../../../mobile/src/domain/workouts";
import { localDate, newId } from "../../../../mobile/src/domain/local-records";
import { Dialog, Notice } from "../ui";

type Run = (
  change: (data: WorkoutData) => WorkoutData,
  message?: string,
) => Promise<boolean>;
const goalLabels = {
  strength: "Get stronger",
  muscle: "Build muscle",
  general: "General fitness",
} as const;
const levelLabels = {
  beginner: "New to lifting",
  intermediate: "Some experience",
  advanced: "Experienced",
} as const;
const recoveryColor = (p: number) =>
  p >= 90 ? "#4c7a3f" : p >= 50 ? "#c99a2e" : "#ad4435";
const groupColors: Record<MuscleGroup, string> = {
  push: "#b5654a",
  pull: "#456989",
  legs: "#4c7a3f",
  core: "#8a6fa8",
};

function Figure({
  side,
  fill,
  width = 100,
}: {
  side: "front" | "back";
  fill: Partial<Record<BodyArea, string>>;
  width?: number;
}) {
  return (
    <svg
      viewBox="0 0 120 240"
      width={width}
      height={width * 2}
      aria-hidden="true"
    >
      <circle cx="60" cy="21" r="15" fill="#DDE2D7" />
      {bodyMapParts
        .filter((part) => !part.side || part.side === side)
        .map((part, i) => (
          <path
            key={i}
            d={part.d}
            fill={(part.area && fill[part.area]) || "#DDE2D7"}
            stroke="#F8FAF3"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ))}
    </svg>
  );
}
function Thumb({ name }: { name: string }) {
  const load = exerciseMuscles(name);
  const fill: Partial<Record<BodyArea, string>> = {};
  for (const m of load.secondary) fill[muscleArea[m]] = "#a9be95";
  for (const m of load.primary) fill[muscleArea[m]] = "var(--green)";
  const side = load.primary.some((m) =>
    ["back", "glutes", "hamstrings"].includes(m),
  )
    ? "back"
    : "front";
  return (
    <div className="coach-thumb">
      <Figure side={side} fill={fill} width={32} />
    </div>
  );
}
function Ring({
  progress,
  size = 64,
  color = "var(--green)",
  children,
}: {
  progress: number;
  size?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const stroke = Math.max(5, size / 12);
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <div className="coach-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#edf0e5"
          strokeWidth={stroke}
          fill="none"
        />
        {progress > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${length} ${length}`}
            strokeDashoffset={length * (1 - Math.min(1, progress))}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </svg>
      <div className="coach-ring-label">{children}</div>
    </div>
  );
}
function prescription(e: WorkoutExercise, unit: string) {
  const s = e.sets[0];
  const sets = `${e.sets.length} ${e.sets.length === 1 ? "set" : "sets"}`;
  return e.kind === "duration"
    ? `${sets} · ${s.seconds ?? 0} sec`
    : `${sets} · ${s.reps ?? "—"} reps · ${s.weight === null ? "bodyweight" : `${s.weight} ${unit}`}`;
}

/* ------------------------------ Today ------------------------------ */

export function WebCoachToday({
  data,
  run,
  busy,
  onStarted,
}: {
  data: WorkoutData;
  run: Run;
  busy: boolean;
  onStarted(): void;
}) {
  const coach = coachOf(data);
  const plan = coach.plan;
  const today = localDate();
  const status = planStatus(data);
  const bodyKg = coachBodyKg(data);
  const attempted = useRef("");
  const [dialog, setDialog] = useState<"settings" | "switch" | null>(null);
  const [menu, setMenu] = useState<WorkoutExercise | null>(null);
  useEffect(() => {
    if (plan && plan.date === today) {
      attempted.current = "";
      return;
    }
    const key = `${today}:${plan?.date ?? "none"}`;
    if (busy || attempted.current === key) return;
    attempted.current = key;
    void run(
      (previous) => ensureTodayPlan({ data: previous, bodyKg }) ?? previous,
      "Today’s workout is ready",
    );
  }, [today, plan, busy, run, bodyKg]);
  const recovery = useMemo(
    () => muscleRecovery(data.sessions),
    [data.sessions],
  );
  const ranked = useMemo(
    () => rankFocuses(data, recovery, today),
    [data, recovery, today],
  );
  const options = useMemo(
    () => (menu ? swapOptions(data, menu.id) : []),
    [data, menu],
  );
  const regenerate = (focus?: PlanFocus) =>
    run(
      (previous) =>
        setTodayPlan(
          previous,
          generatePlan({ data: previous, bodyKg, focus, seed: newId() }),
        ),
      "New workout ready",
    );
  const settings = (patch: Partial<Omit<CoachData, "version" | "plan">>) =>
    run((previous) => {
      const next = saveCoachSettings(previous, patch);
      return coachOf(next).plan
        ? next
        : setTodayPlan(next, generatePlan({ data: next, bodyKg }));
    }, "Workout settings saved");
  if (!plan)
    return <section className="panel">Building today’s workout…</section>;
  const locked = status !== "ready";
  const worked = new Set<Muscle>(
    plan.routine.exercises.flatMap((e) => [
      ...exerciseMuscles(e.name).primary,
      ...exerciseMuscles(e.name).secondary,
    ]),
  );
  const calibrating = Object.values(plan.notes).some((n) => n.calibrating);
  return (
    <div className="coach-today">
      <section className="panel coach-hero">
        <div className="section-top">
          <div>
            <span className="eyebrow">TODAY’S WORKOUT</span>
            <h2 className="coach-title">{plan.routine.name}</h2>
            <p className="muted">
              {plan.routine.exercises.length} exercises · {worked.size} muscles
              · ~{estimateMinutes(plan.routine.exercises)} min
            </p>
          </div>
          {!locked ? (
            <button
              className="button small secondary"
              onClick={() => setDialog("switch")}
              aria-label="Switch workout focus"
            >
              <ArrowLeftRight size={16} /> Switch
            </button>
          ) : null}
        </div>
        <div className="coach-chips">
          <button
            className="coach-chip"
            onClick={() => setDialog("settings")}
            aria-label={`Workout length ${coach.minutes} minutes. Change settings`}
          >
            <Clock size={15} /> {coach.minutes} min
          </button>
          <button
            className="coach-chip"
            onClick={() => setDialog("settings")}
            aria-label={`Equipment ${equipmentLabels[coach.equipment]}. Change settings`}
          >
            <Dumbbell size={15} /> {equipmentLabels[coach.equipment]}
          </button>
          <button className="coach-chip" onClick={() => setDialog("settings")}>
            <SlidersHorizontal size={15} /> {goalLabels[coach.goal]}
          </button>
        </div>
      </section>
      {status === "done" ? (
        <Notice>
          Done for today. Nice work.{" "}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void regenerate()}
          >
            Plan another workout
          </button>
        </Notice>
      ) : status === "active" ? (
        <Notice>This workout is in progress. Resume it above.</Notice>
      ) : status === "discarded" ? (
        <Notice>
          You discarded this workout.{" "}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void regenerate()}
          >
            Build a new one
          </button>
        </Notice>
      ) : null}
      {calibrating && !locked ? (
        <section className="coach-calibration">
          <span className="eyebrow">CALIBRATION</span>
          <p>
            Some <strong>starting weights</strong> are estimates
            {bodyKg ? " from your latest weigh-in" : ""}. Change them while you
            log — the coach uses what you actually lift next time.
          </p>
        </section>
      ) : null}
      <ol className="coach-list">
        {plan.routine.exercises.map((e) => {
          const note = plan.notes[e.id];
          return (
            <li key={e.id} className="coach-row">
              <Thumb name={e.name} />
              <div className="grow">
                <h3>{e.name}</h3>
                <p className="muted">{prescription(e, plan.routine.unit)}</p>
                {note ? (
                  <p
                    className={`coach-reason ${note.calibrating ? "calibrating" : ""}`}
                  >
                    {note.reason}
                  </p>
                ) : null}
              </div>
              {!locked ? (
                <button
                  className="icon-button"
                  aria-label={`Options for ${e.name}`}
                  onClick={() => setMenu(e)}
                >
                  <MoreHorizontal size={19} />
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {status === "ready" ? (
        <div className="workout-actions">
          <button
            className="button"
            disabled={busy || !!data.active}
            onClick={() =>
              void run(
                (previous) => startCoachWorkout(previous),
                "Workout started",
              ).then((ok) => ok && onStarted())
            }
          >
            <Play size={16} /> Start workout
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void regenerate(plan.focus)}
          >
            <RefreshCw size={16} /> Shuffle exercises
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() =>
              void run(
                (previous) =>
                  saveRoutine(previous, {
                    ...plan.routine,
                    id: newId(),
                    name: `${plan.routine.name} · ${plan.date}`,
                    exercises: plan.routine.exercises.map((x) => ({
                      ...x,
                      id: newId(),
                      sets: x.sets.map((s) => ({ ...s, id: newId() })),
                    })),
                  }),
                "Saved to your routines",
              )
            }
          >
            <Save size={16} /> Save as routine
          </button>
        </div>
      ) : null}
      <p className="muted small-print">
        Plans use your logged sets, muscle recovery and weekly targets. General
        guidance, not medical advice — stop if anything hurts.
      </p>

      {dialog === "switch" ? (
        <Dialog
          title="Switch workout"
          eyebrow="RANKED BY RECOVERY"
          onClose={() => setDialog(null)}
        >
          <div className="coach-options">
            {coachFocuses
              .filter((f): f is PlanFocus => f !== "auto")
              .map((focus) => {
                const rank = ranked.find((r) => r.focus === focus);
                return (
                  <button
                    key={focus}
                    className={`coach-option ${plan.focus === focus ? "selected" : ""}`}
                    disabled={busy}
                    onClick={() =>
                      void regenerate(focus).then(() => setDialog(null))
                    }
                  >
                    <strong>{focusTitles[focus]}</strong>
                    {rank ? (
                      <span style={{ color: recoveryColor(rank.readiness) }}>
                        {Math.round(rank.readiness)}% fresh
                      </span>
                    ) : null}
                    {ranked[0]?.focus === focus ? (
                      <span className="coach-best">Best</span>
                    ) : null}
                  </button>
                );
              })}
          </div>
        </Dialog>
      ) : null}
      {dialog === "settings" ? (
        <Dialog
          title="Workout settings"
          eyebrow="YOUR COACH"
          onClose={() => setDialog(null)}
        >
          <div className="coach-settings">
            <Setting
              label="Workout length"
              value={String(coach.minutes)}
              options={coachMinutes.map((m) => [String(m), `${m} min`])}
              onChange={(v) => void settings({ minutes: Number(v) })}
              disabled={busy}
            />
            <Setting
              label="Equipment"
              value={coach.equipment}
              options={equipmentLevels.map((e) => [e, equipmentLabels[e]])}
              onChange={(v) =>
                void settings({ equipment: v as CoachData["equipment"] })
              }
              disabled={busy}
            />
            <Setting
              label="Goal"
              value={coach.goal}
              options={coachGoals.map((g) => [g, goalLabels[g]])}
              onChange={(v) => void settings({ goal: v as CoachData["goal"] })}
              disabled={busy}
            />
            <Setting
              label="Experience"
              value={coach.level}
              options={coachLevels.map((l) => [l, levelLabels[l]])}
              onChange={(v) =>
                void settings({ level: v as CoachData["level"] })
              }
              disabled={busy}
            />
            <Setting
              label="Workout days per week"
              value={String(coach.daysPerWeek)}
              options={[1, 2, 3, 4, 5, 6].map((d) => [String(d), String(d)])}
              onChange={(v) => void settings({ daysPerWeek: Number(v) })}
              disabled={busy}
            />
            {coach.excluded.length ? (
              <button
                className="text-button"
                disabled={busy}
                onClick={() => void settings({ excluded: [] })}
              >
                Allow {coach.excluded.length} excluded exercises again
              </button>
            ) : null}
            <button className="button" onClick={() => setDialog(null)}>
              Done
            </button>
          </div>
        </Dialog>
      ) : null}
      {menu ? (
        <Dialog
          title={menu.name}
          eyebrow="EXERCISE"
          onClose={() => setMenu(null)}
        >
          <p className="muted">
            {exerciseMuscles(menu.name)
              .primary.map((m) => muscleNames[m])
              .join(" · ")}{" "}
            · {prescription(menu, plan.routine.unit)}
          </p>
          {findCatalogExercise(menu.name)?.cue ? (
            <p className="coach-cue">
              <Lightbulb size={16} /> {findCatalogExercise(menu.name)!.cue}
            </p>
          ) : null}
          <h3>Swap for</h3>
          <div className="coach-options">
            {options.slice(0, 6).map((item) => (
              <button
                key={item.id}
                className="coach-option"
                aria-label={`Swap for ${item.name}`}
                disabled={busy}
                onClick={() =>
                  void run(
                    (previous) =>
                      swapPlanExercise(previous, menu.id, item.id, bodyKg),
                    "Exercise swapped",
                  ).then((ok) => ok && setMenu(null))
                }
              >
                <strong>{item.name}</strong>
                <span className="muted">{equipmentLabels[item.equipment]}</span>
              </button>
            ))}
            {!options.length ? (
              <p className="muted">
                No alternatives with your current equipment.
              </p>
            ) : null}
          </div>
          <div className="workout-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void run(
                  (previous) => removePlanExercise(previous, menu.id),
                  "Exercise removed",
                ).then((ok) => ok && setMenu(null))
              }
            >
              Remove from today
            </button>
            {findCatalogExercise(menu.name) ? (
              <button
                className="text-button danger"
                disabled={busy}
                onClick={() =>
                  void run(
                    (previous) => removePlanExercise(previous, menu.id, true),
                    "We won’t suggest it again",
                  ).then((ok) => ok && setMenu(null))
                }
              >
                Don’t recommend again
              </button>
            ) : null}
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
function Setting({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: string[][];
  onChange(v: string): void;
  disabled?: boolean;
}) {
  return (
    <label className="coach-setting">
      <span>{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ------------------------------ Body ------------------------------ */

export function WebBodyRecovery({ data }: { data: WorkoutData }) {
  const recovery = useMemo(
    () => muscleRecovery(data.sessions),
    [data.sessions],
  );
  const fill = useMemo(() => {
    const worst: Partial<Record<BodyArea, number>> = {};
    for (const m of muscleList)
      worst[muscleArea[m]] = Math.min(worst[muscleArea[m]] ?? 100, recovery[m]);
    return Object.fromEntries(
      Object.entries(worst).map(([a, p]) => [a, recoveryColor(p!)]),
    ) as Partial<Record<BodyArea, string>>;
  }, [recovery]);
  const sorted = [...muscleList].sort((a, b) => recovery[a] - recovery[b]);
  return (
    <div className="coach-two-col">
      <section className="panel">
        <span className="eyebrow">MUSCLE RECOVERY</span>
        <h2>
          {muscleList.filter((m) => recovery[m] >= 90).length} of{" "}
          {muscleList.length} groups ready
        </h2>
        <div className="workout-focus-figures coach-figures">
          {(["front", "back"] as const).map((side) => (
            <div key={side}>
              <Figure side={side} fill={fill} width={120} />
              <span>{side === "front" ? "Front" : "Back"}</span>
            </div>
          ))}
        </div>
        <p className="muted">
          Ready · Recovering · Fatigued, estimated from completed sets in the
          last 3 days (about 72 h for big muscles, 48 h for smaller ones).
        </p>
      </section>
      <section className="panel coach-bars">
        {sorted.map((m) => (
          <div
            key={m}
            className="coach-bar"
            aria-label={`${muscleNames[m]} ${recovery[m]}% recovered, ${recoveryState(recovery[m])}`}
          >
            <div className="section-top">
              <strong>{muscleNames[m]}</strong>
              <span style={{ color: recoveryColor(recovery[m]) }}>
                {recovery[m]}% · {recoveryState(recovery[m])}
              </span>
            </div>
            <div className="coach-track">
              <div
                style={{
                  width: `${recovery[m]}%`,
                  background: recoveryColor(recovery[m]),
                }}
              />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/* ----------------------------- Targets ----------------------------- */

export function WebWeeklyTargets({ data }: { data: WorkoutData }) {
  const today = localDate();
  const targets = useMemo(() => weeklyTargets(data, today), [data, today]);
  const history = useMemo(() => targetHistory(data, today), [data, today]);
  return (
    <div className="coach-two-col">
      <section className="panel coach-center">
        <Ring progress={targets.progress} size={180}>
          <strong className="coach-big">
            {Math.round(targets.progress * 100)}%
          </strong>
          <span className="muted">of weekly sets</span>
        </Ring>
        <p className="muted">
          About 10+ hard sets per muscle each week supports strength and muscle
          gains. Targets scale with your experience and workout days.
        </p>
        <div className="coach-history">
          {history.map((h) => (
            <div key={h.start}>
              <Ring progress={h.progress} size={56}>
                <small>{Math.round(h.progress * 100)}%</small>
              </Ring>
              <span className="muted">
                {new Date(`${h.start}T12:00:00`).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="coach-groups">
        {targets.groups.map((g) => (
          <details key={g.group} className="panel coach-group">
            <summary
              aria-label={`${groupLabels[g.group]}: ${g.done} of ${g.target} sets, ${g.left} to go`}
            >
              <Ring
                progress={g.progress}
                size={52}
                color={groupColors[g.group]}
              />
              <div className="grow">
                <strong>{groupLabels[g.group]}</strong>
                <span className="muted">
                  {" "}
                  {g.done} / {g.target} sets
                </span>
              </div>
              <strong>{g.left ? `${g.left} to go` : "Done"}</strong>
            </summary>
            {muscleGroups[g.group].map((m) => (
              <div key={m} className="section-top coach-muscle">
                <span>{muscleNames[m]}</span>
                <span className="muted">{targets.muscles[m]} sets</span>
              </div>
            ))}
          </details>
        ))}
      </section>
    </div>
  );
}
