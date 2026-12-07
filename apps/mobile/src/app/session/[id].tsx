import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  Icon,
  Loading,
  Notice,
  ProgressBar,
} from "../../components/ui";
import { api } from "../../lib/api";
import { today } from "../../lib/dates";
import {
  buildSteps,
  clock,
  minutesSpent,
  progressAt,
  stepSeconds,
} from "../../lib/guided";
import { ApiError } from "../../lib/http";
import { useLoader } from "../../lib/useLoader";
import { findTemplate, type WorkoutPlan } from "../../lib/workouts";
import { colors as c } from "../../theme";

/** Guided workout: one set at a time, with a timer for rests and timed moves. */
export default function GuidedSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
        <Session plan={plan} isTemplate={!!template} onClose={close} />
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
  onClose,
}: {
  plan: WorkoutPlan;
  isTemplate: boolean;
  onClose(): void;
}) {
  const steps = useMemo(() => buildSteps(plan.exercises), [plan]);
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState<number | null>(stepSeconds(steps[0]));
  const [paused, setPaused] = useState(false);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);

  const step = steps[index];
  const goTo = (i: number) => {
    if (i >= steps.length) {
      setFinishedAt(Date.now());
      return;
    }
    const next = Math.max(0, i);
    setIndex(next);
    setLeft(stepSeconds(steps[next]));
    setPaused(false);
  };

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

  if (finishedAt)
    return (
      <Finished
        plan={plan}
        isTemplate={isTemplate}
        minutes={minutesSpent(startedAt, finishedAt)}
        sets={steps.slice(0, index + 1).filter((x) => x.kind === "work").length}
        totalSets={steps.filter((x) => x.kind === "work").length}
        onClose={onClose}
      />
    );

  const timed = left !== null;
  const exerciseCount = plan.exercises.length;
  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="End workout"
            onPress={() => setFinishedAt(Date.now())}
            hitSlop={8}
            style={s.end}
          >
            <Icon name="close" size={20} color={c.primary} />
            <Text style={s.endText}>End</Text>
          </Pressable>
          <Text style={s.planName} numberOfLines={1}>
            {plan.name}
          </Text>
        </View>
        <ProgressBar value={progressAt(steps, index)} />

        {step.kind === "rest" ? (
          <View style={[s.card, s.restCard]}>
            <Text style={s.eyebrow}>REST</Text>
            <Text style={s.big} accessibilityLiveRegion="polite">
              {clock(left ?? 0)}
            </Text>
            <Text style={s.muted}>Breathe, sip some water.</Text>
            <Text style={s.next}>Next: {step.next}</Text>
          </View>
        ) : (
          <View style={s.card}>
            <Text style={s.eyebrow}>
              EXERCISE {step.exercise + 1} OF {exerciseCount} · SET {step.set}{" "}
              OF {step.sets}
            </Text>
            <Text style={s.exName} accessibilityRole="header">
              {step.name}
            </Text>
            {step.muscle ? <Text style={s.muted}>{step.muscle}</Text> : null}
            <Text style={s.big} accessibilityLiveRegion="polite">
              {timed ? clock(left ?? 0) : `${step.reps} reps`}
            </Text>
            {step.tip ? <Text style={s.tip}>{step.tip}</Text> : null}
          </View>
        )}
      </ScrollView>

      <View style={s.footer}>
        {step.kind === "rest" ? (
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
            label={index === steps.length - 1 ? "Finish workout" : "Done, next"}
            icon="checkmark"
            onPress={() => goTo(index + 1)}
          />
        )}
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Button
              label="Back"
              kind="ghost"
              small
              icon="chevron-back"
              disabled={index === 0}
              onPress={() => goTo(index - 1)}
            />
          </View>
          {step.kind === "work" && timed ? (
            <View style={{ flex: 1 }}>
              <Button
                label="Done early"
                kind="ghost"
                small
                icon="checkmark"
                onPress={() => goTo(index + 1)}
              />
            </View>
          ) : null}
        </View>
      </View>
    </>
  );
}

function Finished({
  plan,
  isTemplate,
  minutes,
  sets,
  totalSets,
  onClose,
}: {
  plan: WorkoutPlan;
  isTemplate: boolean;
  minutes: number;
  sets: number;
  totalSets: number;
  onClose(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveToToday = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.addWorkoutLog({
        date: today(),
        title: plan.name,
        minutes,
        source: isTemplate ? "template" : "custom",
        refId: plan.id,
        status: "done",
      });
      router.replace("/train");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save it.");
      setBusy(false);
    }
  };

  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View style={[s.card, s.restCard]}>
          <Icon name="trophy-outline" size={40} color={c.primary} />
          <Text style={s.exName} accessibilityRole="header">
            {sets >= totalSets
              ? "Workout done. Nice work!"
              : "Good effort today"}
          </Text>
          <Text style={s.muted}>
            {plan.name} · {minutes} min · {sets} of {totalSets} sets
          </Text>
        </View>
        {error ? <Notice>{error}</Notice> : null}
      </ScrollView>
      <View style={s.footer}>
        <Button
          label="Save to today"
          icon="checkmark"
          onPress={saveToToday}
          busy={busy}
        />
        <Button label="Don’t save" kind="ghost" onPress={onClose} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  end: { flexDirection: "row", alignItems: "center", gap: 4 },
  endText: { color: c.primary, fontWeight: "700", fontSize: 15 },
  planName: { flex: 1, textAlign: "right", color: c.muted, fontSize: 14 },
  card: {
    backgroundColor: c.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: c.border,
    padding: 24,
    gap: 10,
    alignItems: "center",
  },
  restCard: { backgroundColor: c.sage, borderColor: c.sage },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.primary,
    textAlign: "center",
  },
  exName: {
    fontSize: 26,
    fontWeight: "800",
    color: c.text,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  big: {
    fontSize: 56,
    fontWeight: "800",
    color: c.primary,
    fontVariant: ["tabular-nums"],
  },
  muted: { fontSize: 15, color: c.muted, textAlign: "center" },
  next: { fontSize: 15, color: c.text, fontWeight: "600", textAlign: "center" },
  tip: {
    fontSize: 14,
    color: c.muted,
    fontStyle: "italic",
    textAlign: "center",
  },
  footer: {
    padding: 16,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.background,
  },
  row: { flexDirection: "row", gap: 8 },
});
