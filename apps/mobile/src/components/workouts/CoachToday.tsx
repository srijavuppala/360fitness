import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useApp } from "../../data/store";
import { localDate, newId } from "../../domain/local-records";
import {
  equipmentLabels,
  equipmentLevels,
  findCatalogExercise,
  muscles as muscleNames,
  type Muscle,
} from "../../domain/exercise-catalog";
import {
  coachOf,
  ensureTodayPlan,
  estimateMinutes,
  exerciseMuscles,
  focusTitles,
  generatePlan,
  muscleRecovery,
  planStatus,
  coachBodyKg,
  rankFocuses,
  removePlanExercise,
  saveCoachSettings,
  setTodayPlan,
  startCoachWorkout,
  swapOptions,
  swapPlanExercise,
} from "../../domain/workout-coach";
import {
  coachFocuses,
  coachGoals,
  coachLevels,
  coachMinutes,
  saveRoutine,
  workoutSummary,
  type CoachData,
  type PlanFocus,
  type WorkoutExercise,
} from "../../domain/workouts";
import { colors as c } from "../../theme";
import { DetailSheet } from "../MobileFrame";
import { Button, Copy, Icon, Notice, type IconName } from "../ui";
import { Chip, ExerciseThumb, recoveryColor } from "./CoachVisuals";
import { SmallButton, useWorkoutActions, ws } from "./shared";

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
const focusIcons: Record<PlanFocus, IconName> = {
  push: "arrow-up-circle-outline",
  pull: "arrow-down-circle-outline",
  legs: "walk-outline",
  upper: "body-outline",
  lower: "footsteps-outline",
  full: "accessibility-outline",
};

function prescription(exercise: WorkoutExercise, unit: string) {
  const set = exercise.sets[0];
  const sets = `${exercise.sets.length} ${exercise.sets.length === 1 ? "set" : "sets"}`;
  if (exercise.kind === "duration") return `${sets} · ${set.seconds ?? 0} sec`;
  return `${sets} · ${set.reps ?? "—"} reps · ${set.weight === null ? "bodyweight" : `${set.weight} ${unit}`}`;
}

export function CoachToday() {
  const { state } = useApp();
  const { data, run, saving, error, setError } = useWorkoutActions();
  const bodyKg = coachBodyKg(data, state.profile?.answers.currentWeightKg);
  const coach = coachOf(data);
  const plan = coach.plan;
  const today = localDate();
  const status = planStatus(data);
  const [sheet, setSheet] = useState<"settings" | "switch" | null>(null);
  const [menu, setMenu] = useState<WorkoutExercise | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [notice, setNotice] = useState("");
  const attempted = useRef("");

  // Build today's plan once per day (or after settings cleared it).
  useEffect(() => {
    const key = `${today}:${plan?.date ?? "none"}`;
    if (plan && plan.date === today) {
      // A valid plan exists; allow one rebuild the next time it goes missing.
      attempted.current = "";
      return;
    }
    if (saving || attempted.current === key) return;
    attempted.current = key;
    void run(
      (previous) => ensureTodayPlan({ data: previous, bodyKg }) ?? previous,
    );
  }, [today, plan, saving, run, bodyKg]);

  const recovery = useMemo(
    () => muscleRecovery(data.sessions),
    [data.sessions],
  );
  const ranked = useMemo(
    () => rankFocuses(data, recovery, today),
    [data, recovery, today],
  );
  const worked = useMemo(() => {
    const set = new Set<Muscle>();
    for (const e of plan?.routine.exercises ?? []) {
      const load = exerciseMuscles(e.name);
      load.primary.forEach((m) => set.add(m));
      load.secondary.forEach((m) => set.add(m));
    }
    return [...set];
  }, [plan]);
  const options = useMemo(
    () => (menu ? swapOptions(data, menu.id) : []),
    [data, menu],
  );

  async function regenerate(focus?: PlanFocus) {
    setNotice("");
    if (
      await run((previous) =>
        setTodayPlan(
          previous,
          generatePlan({ data: previous, bodyKg, focus, seed: newId() }),
        ),
      )
    )
      setSheet(null);
  }
  async function updateSettings(
    patch: Partial<Omit<CoachData, "version" | "plan">>,
  ) {
    // Save and rebuild in one write so the screen never shows a planless state.
    await run((previous) => {
      const next = saveCoachSettings(previous, patch);
      return coachOf(next).plan
        ? next
        : setTodayPlan(next, generatePlan({ data: next, bodyKg }));
    });
  }
  async function start() {
    if (await run((previous) => startCoachWorkout(previous)))
      router.push("/workout-session");
  }
  async function saveAsRoutine() {
    if (!plan) return;
    const routine = {
      ...plan.routine,
      id: newId(),
      name: `${plan.routine.name} · ${new Date(`${plan.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
      exercises: plan.routine.exercises.map((e) => ({
        ...e,
        id: newId(),
        sets: e.sets.map((s) => ({ ...s, id: newId() })),
      })),
    };
    if (await run((previous) => saveRoutine(previous, routine)))
      setNotice("Saved to your routines.");
  }

  if (!plan)
    return (
      <View style={ws.card}>
        <Text style={ws.name}>Building today’s workout…</Text>
        {error ? <Notice error>{error}</Notice> : null}
        {error ? (
          <Button onPress={() => void regenerate()}>Try again</Button>
        ) : null}
      </View>
    );

  const calibrating = Object.values(plan.notes).some((n) => n.calibrating);
  const minutes = estimateMinutes(plan.routine.exercises);
  const locked = status !== "ready";
  return (
    <>
      {error ? <Notice error>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      <View style={s.hero}>
        <View style={ws.row}>
          <View style={s.heroIcon}>
            <Icon name={focusIcons[plan.focus]} color={c.onAccent} size={24} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kicker}>TODAY’S WORKOUT</Text>
            <Text accessibilityRole="header" style={s.heroTitle}>
              {plan.routine.name}
            </Text>
          </View>
          {!locked ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch workout focus"
              onPress={() => setSheet("switch")}
              style={({ pressed }) => [s.switch, pressed && { opacity: 0.7 }]}
            >
              <Icon name="swap-horizontal" size={18} color={c.accent} />
              <Text style={s.switchText}>Switch</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={s.meta}>
          {plan.routine.exercises.length} exercises · {worked.length} muscles ·
          ~{minutes} min
        </Text>
        <View style={ws.wrap}>
          <Chip
            icon="time-outline"
            label={`${coach.minutes} min`}
            onPress={() => setSheet("settings")}
            accessibilityLabel={`Workout length ${coach.minutes} minutes. Change settings`}
          />
          <Chip
            icon="barbell-outline"
            label={equipmentLabels[coach.equipment]}
            onPress={() => setSheet("settings")}
            accessibilityLabel={`Equipment ${equipmentLabels[coach.equipment]}. Change settings`}
          />
          <Chip
            icon="options-outline"
            label={goalLabels[coach.goal]}
            onPress={() => setSheet("settings")}
          />
        </View>
      </View>

      {status === "active" ? (
        <View style={ws.banner}>
          <Text style={ws.name}>In progress</Text>
          <Copy muted>
            {workoutSummary(data.active!).sets} sets checked so far.
          </Copy>
          <Button icon="play" onPress={() => router.push("/workout-session")}>
            Resume workout
          </Button>
        </View>
      ) : status === "done" ? (
        <View style={ws.banner}>
          <View style={ws.row}>
            <Icon name="checkmark-circle" color={c.accent} size={26} />
            <Text style={ws.name}>Done for today. Nice work.</Text>
          </View>
          <Copy muted>
            Your muscles are recovering. Want more? Generate another session
            based on what’s fresh.
          </Copy>
          <Button
            secondary
            icon="refresh"
            disabled={saving}
            onPress={() => void regenerate()}
          >
            Plan another workout
          </Button>
        </View>
      ) : status === "discarded" ? (
        <View style={ws.banner}>
          <Copy>You discarded this workout. Build a fresh one?</Copy>
          <Button
            secondary
            icon="refresh"
            disabled={saving}
            onPress={() => void regenerate()}
          >
            Build a new workout
          </Button>
        </View>
      ) : null}

      {calibrating && !locked ? (
        <View style={s.calibration}>
          <Text style={s.calKicker}>CALIBRATION</Text>
          <Text style={s.calText}>
            Some <Text style={s.calStrong}>starting weights</Text> are estimates
            {bodyKg ? " from your profile" : ""}. Change them while you log —
            the coach uses what you actually lift to plan the next workout.
          </Text>
        </View>
      ) : null}

      {plan.routine.exercises.map((exercise, index) => {
        const note = plan.notes[exercise.id];
        return (
          <View key={exercise.id} style={s.row}>
            <View style={s.timeline}>
              <ExerciseThumb name={exercise.name} />
              {index < plan.routine.exercises.length - 1 ? (
                <View style={s.line} />
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 3, paddingTop: 8 }}>
              <Text style={s.exName}>{exercise.name}</Text>
              <Text style={s.exMeta}>
                {prescription(exercise, plan.routine.unit)}
              </Text>
              {note ? (
                <Text
                  style={[s.reason, note.calibrating && { color: c.orange }]}
                >
                  {note.calibrating ? "◎ " : "↑ "}
                  {note.reason}
                </Text>
              ) : null}
            </View>
            {!locked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Options for ${exercise.name}`}
                onPress={() => {
                  setError("");
                  setSwapping(false);
                  setMenu(exercise);
                }}
                style={s.more}
              >
                <Icon name="ellipsis-horizontal" color={c.muted} />
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {status === "ready" ? (
        <>
          <Button
            icon="play"
            disabled={saving || !!data.active}
            onPress={() => void start()}
          >
            Start workout
          </Button>
          {data.active ? (
            <Copy muted>Resume or finish your current workout first.</Copy>
          ) : null}
          <View style={ws.wrap}>
            <SmallButton
              disabled={saving}
              onPress={() => void regenerate(plan.focus)}
            >
              Shuffle exercises
            </SmallButton>
            <SmallButton disabled={saving} onPress={() => void saveAsRoutine()}>
              Save as routine
            </SmallButton>
          </View>
        </>
      ) : null}
      <Text style={ws.muted}>
        Plans use your logged sets, muscle recovery and weekly targets. They are
        general training suggestions, not medical advice — stop if anything
        hurts.
      </Text>

      <DetailSheet
        title="Switch workout"
        visible={sheet === "switch"}
        onClose={() => setSheet(null)}
      >
        <Copy muted>
          Ranked by how recovered those muscles are and what’s left in your
          weekly targets.
        </Copy>
        {coachFocuses
          .filter((f): f is PlanFocus => f !== "auto")
          .map((focus) => {
            const rank = ranked.find((r) => r.focus === focus);
            const readiness = rank ? Math.round(rank.readiness) : null;
            return (
              <Pressable
                key={focus}
                accessibilityRole="button"
                accessibilityLabel={`${focusTitles[focus]}${readiness === null ? "" : `, ${readiness}% recovered`}`}
                disabled={saving}
                onPress={() => void regenerate(focus)}
                style={({ pressed }) => [
                  s.option,
                  plan.focus === focus && s.optionSelected,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Icon name={focusIcons[focus]} color={c.accent} />
                <Text style={[ws.name, { flex: 1, fontSize: 16 }]}>
                  {focusTitles[focus]}
                </Text>
                {readiness !== null ? (
                  <Text style={[s.badge, { color: recoveryColor(readiness) }]}>
                    {readiness}% fresh
                  </Text>
                ) : null}
                {ranked[0]?.focus === focus ? (
                  <Text style={s.badgeTop}>Best</Text>
                ) : null}
              </Pressable>
            );
          })}
      </DetailSheet>

      <DetailSheet
        title="Workout settings"
        visible={sheet === "settings"}
        onClose={() => setSheet(null)}
      >
        {error ? <Notice error>{error}</Notice> : null}
        <SettingGroup label="Workout length">
          {coachMinutes.map((m) => (
            <SmallButton
              key={m}
              selected={coach.minutes === m}
              disabled={saving}
              onPress={() => void updateSettings({ minutes: m })}
            >{`${m} min`}</SmallButton>
          ))}
        </SettingGroup>
        <SettingGroup label="Equipment">
          {equipmentLevels.map((e) => (
            <SmallButton
              key={e}
              selected={coach.equipment === e}
              disabled={saving}
              onPress={() => void updateSettings({ equipment: e })}
            >
              {equipmentLabels[e]}
            </SmallButton>
          ))}
        </SettingGroup>
        <SettingGroup label="Goal">
          {coachGoals.map((g) => (
            <SmallButton
              key={g}
              selected={coach.goal === g}
              disabled={saving}
              onPress={() => void updateSettings({ goal: g })}
            >
              {goalLabels[g]}
            </SmallButton>
          ))}
        </SettingGroup>
        <SettingGroup label="Experience">
          {coachLevels.map((l) => (
            <SmallButton
              key={l}
              selected={coach.level === l}
              disabled={saving}
              onPress={() => void updateSettings({ level: l })}
            >
              {levelLabels[l]}
            </SmallButton>
          ))}
        </SettingGroup>
        <SettingGroup label="Workout days per week">
          {[1, 2, 3, 4, 5, 6].map((d) => (
            <SmallButton
              key={d}
              selected={coach.daysPerWeek === d}
              disabled={saving}
              onPress={() => void updateSettings({ daysPerWeek: d })}
            >
              {String(d)}
            </SmallButton>
          ))}
        </SettingGroup>
        {coach.excluded.length ? (
          <SettingGroup label={`Not recommended (${coach.excluded.length})`}>
            <SmallButton
              disabled={saving}
              onPress={() => void updateSettings({ excluded: [] })}
            >
              Allow all exercises again
            </SmallButton>
          </SettingGroup>
        ) : null}
        <Copy muted style={{ fontSize: 12 }}>
          Changing length, equipment, goal or experience rebuilds today’s
          workout if you haven’t started it.
        </Copy>
        <Button onPress={() => setSheet(null)}>Done</Button>
      </DetailSheet>

      <DetailSheet
        title={menu?.name ?? "Exercise"}
        visible={!!menu}
        onClose={() => setMenu(null)}
      >
        {menu ? (
          <>
            {error ? <Notice error>{error}</Notice> : null}
            <View style={ws.row}>
              <ExerciseThumb name={menu.name} size={84} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={s.exMeta}>
                  {prescription(menu, plan.routine.unit)}
                </Text>
                <Text style={s.reason}>
                  {exerciseMuscles(menu.name)
                    .primary.map((m) => muscleNames[m])
                    .join(" · ")}
                  {exerciseMuscles(menu.name).secondary.length
                    ? ` (+ ${exerciseMuscles(menu.name)
                        .secondary.map((m) => muscleNames[m])
                        .join(", ")})`
                    : ""}
                </Text>
              </View>
            </View>
            {findCatalogExercise(menu.name)?.cue ? (
              <View style={s.cue}>
                <Icon name="bulb-outline" color={c.accent} size={18} />
                <Text style={[ws.muted, { flex: 1, fontSize: 13 }]}>
                  {findCatalogExercise(menu.name)!.cue}
                </Text>
              </View>
            ) : null}
            {swapping ? (
              <>
                <Text style={ws.label}>Swap for</Text>
                {!options.length ? (
                  <Copy muted>
                    No alternatives with your current equipment.
                  </Copy>
                ) : null}
                {options.slice(0, 6).map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Swap for ${item.name}`}
                    disabled={saving}
                    onPress={() =>
                      void (async () => {
                        if (
                          await run((previous) =>
                            swapPlanExercise(
                              previous,
                              menu.id,
                              item.id,
                              bodyKg,
                            ),
                          )
                        )
                          setMenu(null);
                      })()
                    }
                    style={({ pressed }) => [
                      s.option,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <ExerciseThumb name={item.name} size={44} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.exName}>{item.name}</Text>
                      <Text style={ws.muted}>
                        {equipmentLabels[item.equipment]} ·{" "}
                        {item.primary.map((m) => muscleNames[m]).join(", ")}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </>
            ) : (
              <Button
                secondary
                icon="swap-horizontal"
                onPress={() => setSwapping(true)}
              >
                Swap exercise
              </Button>
            )}
            <Button
              secondary
              icon="remove-circle-outline"
              disabled={saving}
              onPress={() =>
                void (async () => {
                  if (
                    await run((previous) =>
                      removePlanExercise(previous, menu.id),
                    )
                  )
                    setMenu(null);
                })()
              }
            >
              Remove from today
            </Button>
            {findCatalogExercise(menu.name) ? (
              <SmallButton
                danger
                disabled={saving}
                onPress={() =>
                  void (async () => {
                    if (
                      await run((previous) =>
                        removePlanExercise(previous, menu.id, true),
                      )
                    )
                      setMenu(null);
                  })()
                }
              >
                Don’t recommend again
              </SmallButton>
            ) : null}
          </>
        ) : null}
      </DetailSheet>
    </>
  );
}

function SettingGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={ws.label}>{label}</Text>
      <View style={ws.wrap}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: c.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: c.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { fontSize: 11, letterSpacing: 1, fontWeight: "700", color: c.muted },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: c.text,
    fontStyle: "italic",
  },
  meta: { color: c.muted, fontSize: 14 },
  switch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: c.accentSoft,
  },
  switchText: { color: c.accent, fontWeight: "700", fontSize: 13 },
  calibration: {
    backgroundColor: "#F7EEDC",
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  calKicker: {
    fontSize: 11,
    letterSpacing: 1.2,
    fontWeight: "700",
    color: c.orange,
  },
  calText: { color: c.text, fontSize: 14, lineHeight: 21 },
  calStrong: { fontWeight: "700", color: c.orange },
  row: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  timeline: { alignItems: "center" },
  line: { width: 2, height: 18, backgroundColor: c.border, marginTop: 4 },
  exName: { fontSize: 16, fontWeight: "700", color: c.text },
  exMeta: { fontSize: 14, color: c.muted, fontVariant: ["tabular-nums"] },
  reason: { fontSize: 12, color: c.accent, lineHeight: 17 },
  more: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  optionSelected: { borderColor: c.accent, backgroundColor: c.accentSoft },
  badge: { fontSize: 12, fontWeight: "700" },
  badgeTop: {
    fontSize: 11,
    fontWeight: "700",
    color: c.onAccent,
    backgroundColor: c.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  cue: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: c.background,
  },
});
