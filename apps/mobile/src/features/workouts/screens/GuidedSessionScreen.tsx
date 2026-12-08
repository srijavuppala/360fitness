import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityTile } from "../components/ActivityTile";
import { TimerRing } from "../components/TimerRing";
import {
  Button,
  Icon,
  Loading,
  Notice,
  ProgressBar,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { today } from "../../../shared/lib/dates";
import {
  buildSteps,
  clock,
  minutesSpent,
  nextWork,
  progressAt,
  stepSeconds,
} from "../logic/guided";
import { ApiError } from "../../../api/http";
import { useSession } from "../../auth/session";
import { useLoader } from "../../../shared/hooks/useLoader";
import { activityOf, findTemplate, type WorkoutPlan } from "../logic/workouts";
import { colors as c, radius, shadow } from "../../../shared/ui/theme";

/** Guided workout: one set at a time, with a timer for rests and timed moves. */
export default function GuidedSession() {
  const params = useLocalSearchParams<{ id: string; logId?: string }>();
  const id = params.id;
  const template = findTemplate(id);
  const saved = useLoader(
    async () =>
      template ? undefined : (await api.workouts()).find((w) => w.id === id),
    id,
  );
  const plan: WorkoutPlan | undefined = template ?? saved.data;

  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/train");

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.background }}
      edges={["top", "bottom"]}
    >
      {plan ? (
        <Session
          plan={plan}
          isTemplate={!!template}
          logId={params.logId}
          onClose={close}
        />
      ) : (
        <View style={s.page}>
          {saved.error ? (
            <Notice onRetry={saved.reload}>{saved.error}</Notice>
          ) : saved.loading ? (
            <Loading />
          ) : (
            <Notice>This workout isn’t available any more.</Notice>
          )}
          <Button label="Back to Train" kind="ghost" onPress={close} />
        </View>
      )}
    </SafeAreaView>
  );
}

function Session({
  plan,
  isTemplate,
  logId,
  onClose,
}: {
  plan: WorkoutPlan;
  isTemplate: boolean;
  logId?: string;
  onClose(): void;
}) {
  const steps = useMemo(
    () => buildSteps(plan.exercises, plan.restBetween),
    [plan],
  );
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState<number | null>(stepSeconds(steps[0]));
  const [paused, setPaused] = useState(false);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  // How many steps were finished: all of them, or the ones before "End".
  const [doneUpTo, setDoneUpTo] = useState(0);

  const step = steps[index];
  const goTo = (i: number) => {
    if (i >= steps.length) {
      setDoneUpTo(steps.length);
      setFinishedAt(Date.now());
      return;
    }
    const next = Math.max(0, i);
    setIndex(next);
    setLeft(stepSeconds(steps[next]));
    setPaused(false);
  };

  // A running workout counts as activity, so auto sign-out waits for it.
  // Paused or finished, the usual 15 quiet minutes apply.
  const { keepActive } = useSession();
  useEffect(() => {
    if (finishedAt || paused) return;
    keepActive();
    const t = setInterval(keepActive, 60_000);
    return () => clearInterval(t);
  }, [finishedAt, paused, keepActive]);

  // Count down rests and timed moves; move on by itself at zero.
  useEffect(() => {
    if (finishedAt || paused || left === null) return;
    const t = setTimeout(() => {
      if (left <= 1) goTo(index + 1);
      else setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, paused, finishedAt, index]);

  if (finishedAt) {
    const work = steps.filter((x) => x.kind === "work");
    const doneWork = steps.slice(0, doneUpTo).filter((x) => x.kind === "work");
    return (
      <Finished
        plan={plan}
        isTemplate={isTemplate}
        logId={logId}
        minutes={minutesSpent(startedAt, finishedAt)}
        sets={doneWork.length}
        totalSets={work.length}
        moves={new Set(doneWork.map((x) => x.exercise)).size}
        onResume={
          doneUpTo < steps.length
            ? () => {
                setFinishedAt(null);
                setPaused(true);
              }
            : undefined
        }
        onClose={onClose}
      />
    );
  }

  const total = stepSeconds(step);
  const timed = left !== null && total !== null;
  const share = timed ? (left as number) / (total as number) : 1;
  const isRest = step.kind === "rest";
  const upNext = nextWork(steps, index);
  const exerciseCount = plan.exercises.length;
  const lastStep = index === steps.length - 1;

  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="End workout"
            onPress={() => {
              setDoneUpTo(index);
              setFinishedAt(Date.now());
            }}
            hitSlop={8}
            style={s.end}
          >
            <Icon name="close" size={18} color={c.text} />
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={s.planName} numberOfLines={1}>
              {plan.name}
            </Text>
            <ProgressBar value={progressAt(steps, index)} />
          </View>
          <ActivityTile activity={activityOf(plan)} size={38} />
        </View>

        <View style={s.stage}>
          <Text style={[s.eyebrow, isRest && { color: c.accent }]}>
            {isRest
              ? "REST"
              : `MOVE ${step.exercise + 1} OF ${exerciseCount} · SET ${step.set} OF ${step.sets}`}
          </Text>
          <Text style={s.exName} accessibilityRole="header">
            {isRest ? (step.note ?? "Breathe and sip some water") : step.name}
          </Text>

          <TimerRing share={share} color={isRest ? c.accent : c.primary}>
            {timed ? (
              <>
                <Text style={s.big} accessibilityLiveRegion="polite">
                  {clock(left ?? 0)}
                </Text>
                <Text style={s.unit}>
                  {paused ? "Paused" : isRest ? "until next" : "left"}
                </Text>
              </>
            ) : (
              <>
                <Text style={s.big}>
                  {step.kind === "work" ? step.reps : ""}
                </Text>
                <Text style={s.unit}>reps</Text>
              </>
            )}
          </TimerRing>

          {!isRest && step.tip ? (
            <View style={s.tipBox}>
              <Icon name="bulb-outline" size={16} color={c.primary} />
              <Text style={s.tip}>{step.tip}</Text>
            </View>
          ) : null}
        </View>

        {upNext ? (
          <View style={s.next}>
            <Text style={s.nextLabel}>UP NEXT</Text>
            <Text style={s.nextName} numberOfLines={1}>
              {isRest ? step.next : upNext.name}
              {upNext.sets > 1 && !isRest
                ? ` · set ${upNext.set} of ${upNext.sets}`
                : ""}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={s.footer}>
        <View style={s.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous step"
            accessibilityState={{ disabled: index === 0 }}
            disabled={index === 0}
            onPress={() => goTo(index - 1)}
            style={[s.round, index === 0 && { opacity: 0.4 }]}
          >
            <Icon name="play-skip-back" size={20} color={c.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            {isRest ? (
              <Button
                label="Skip rest"
                icon="play-skip-forward"
                onPress={() => goTo(index + 1)}
              />
            ) : timed ? (
              <Button
                label={paused ? "Resume" : "Pause"}
                icon={paused ? "play" : "pause"}
                onPress={() => setPaused((p) => !p)}
              />
            ) : (
              <Button
                label={lastStep ? "Finish workout" : "Done, next"}
                icon="checkmark"
                onPress={() => goTo(index + 1)}
              />
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              lastStep ? "Finish workout" : "Skip to the next step"
            }
            onPress={() => goTo(index + 1)}
            style={s.round}
          >
            <Icon
              name={lastStep ? "flag" : "play-skip-forward"}
              size={20}
              color={c.text}
            />
          </Pressable>
        </View>
      </View>
    </>
  );
}

function Finished({
  plan,
  isTemplate,
  logId,
  minutes,
  sets,
  totalSets,
  moves,
  onResume,
  onClose,
}: {
  plan: WorkoutPlan;
  isTemplate: boolean;
  logId?: string;
  minutes: number;
  sets: number;
  totalSets: number;
  moves: number;
  /** Set when the workout was ended early, to pick up where it stopped. */
  onResume?: () => void;
  onClose(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = sets >= totalSets;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (logId) {
        // It was on the plan: tick that session off instead of adding another.
        await api.updateWorkoutLog(logId, { status: "done", minutes });
      } else {
        await api.addWorkoutLog({
          date: today(),
          title: plan.name,
          minutes,
          source: isTemplate ? "template" : "custom",
          refId: plan.id,
          status: "done",
        });
      }
      router.replace("/today");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save it.");
      setBusy(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerStyle={[s.page, { paddingTop: 48 }]}>
        <View style={s.done}>
          <View style={s.trophy}>
            <Icon
              name={full ? "trophy" : "ribbon"}
              size={44}
              color={c.onPrimary}
            />
          </View>
          <Text style={s.doneTitle} accessibilityRole="header">
            {full
              ? "Workout done. Nice work!"
              : sets > 0
                ? "Good effort today"
                : "Workout ended"}
          </Text>
          <Text style={s.doneSub}>{plan.name}</Text>
          <View style={s.stats}>
            <Stat
              value={`${minutes}`}
              label={minutes === 1 ? "minute" : "minutes"}
            />
            <Stat value={`${sets}/${totalSets}`} label="sets" />
            <Stat
              value={
                full
                  ? `${plan.exercises.length}`
                  : `${moves}/${plan.exercises.length}`
              }
              label="moves"
            />
          </View>
        </View>
        {error ? <Notice>{error}</Notice> : null}
      </ScrollView>
      <View style={s.footer}>
        {sets > 0 ? (
          <Button
            label={logId ? "Mark it done" : "Save to today"}
            icon="checkmark"
            onPress={save}
            busy={busy}
          />
        ) : null}
        {onResume ? (
          <Button
            label="Keep going"
            icon="play"
            kind={sets > 0 ? "secondary" : "primary"}
            onPress={onResume}
          />
        ) : null}
        <Button label="Don’t save" kind="ghost" onPress={onClose} />
      </View>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 20,
    gap: 20,
    paddingBottom: 32,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  end: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  planName: { color: c.muted, fontSize: 13, fontWeight: "700" },
  stage: { alignItems: "center", gap: 14, paddingTop: 8 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.primary,
    textAlign: "center",
  },
  exName: {
    fontSize: 28,
    fontWeight: "800",
    color: c.text,
    textAlign: "center",
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  big: {
    fontSize: 60,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -1.5,
    fontVariant: ["tabular-nums"],
  },
  unit: { fontSize: 14, color: c.muted, fontWeight: "700", marginTop: -4 },
  tipBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: c.sage,
    borderRadius: radius.field,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: 420,
  },
  tip: { flex: 1, fontSize: 14, color: c.text, lineHeight: 20 },
  next: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 2,
    boxShadow: shadow.card,
  },
  nextLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: c.muted,
  },
  nextName: { fontSize: 16, fontWeight: "700", color: c.text },
  footer: {
    padding: 16,
    gap: 8,
    backgroundColor: c.surface,
    boxShadow: "0px -6px 18px rgba(28, 40, 24, 0.06)",
  },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.surfaceAlt,
  },
  done: { alignItems: "center", gap: 10 },
  trophy: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: shadow.button,
    marginBottom: 8,
  },
  doneTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: c.text,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  doneSub: { fontSize: 15, color: c.muted },
  stats: { flexDirection: "row", gap: 10, marginTop: 12, width: "100%" },
  stat: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: c.border,
    paddingVertical: 14,
    alignItems: "center",
    gap: 2,
    boxShadow: shadow.card,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  statLabel: { fontSize: 12, color: c.muted, fontWeight: "700" },
});
