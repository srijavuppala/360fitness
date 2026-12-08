import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityTile } from "../components/ActivityTile";
import { BodyFigures } from "../components/BodyFigure";
import { Button, Chip, Icon, Loading, Notice } from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { dayLabel, today } from "../../../shared/lib/dates";
import { ApiError } from "../../../api/http";
import { useLoader } from "../../../shared/hooks/useLoader";
import {
  activityOf,
  areasFor,
  findTemplate,
  musclesOf,
  planWhere,
  setLabel,
  totalSets,
  type WorkoutPlan,
} from "../logic/workouts";
import { colors as c, radius, shadow } from "../../../shared/ui/theme";

export default function WorkoutDetail() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const id = params.id;
  const day =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
  const isToday = day === today();
  const template = findTemplate(id);
  const saved = useLoader(
    async () =>
      template ? undefined : (await api.workouts()).find((w) => w.id === id),
    id,
  );
  const plan: WorkoutPlan | undefined = template ?? saved.data;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addToToday = async () => {
    if (!plan) return;
    setBusy(true);
    setError(null);
    try {
      await api.addWorkoutLog({
        date: day,
        title: plan.name,
        minutes: plan.minutes,
        source: template ? "template" : "custom",
        refId: plan.id,
        status: "planned",
      });
      setMessage(
        isToday
          ? "Added to today. Start it whenever you’re ready."
          : `Added to ${dayLabel(day)}.`,
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't add it.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!plan || template) return;
    setBusy(true);
    try {
      await api.deleteWorkout(plan.id);
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't delete it.");
      setBusy(false);
    }
  };

  const muscles = plan ? musclesOf(plan.exercises) : [];
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.background }}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={s.page}>
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/train")
          }
          style={s.back}
          hitSlop={8}
        >
          <Icon name="arrow-back" size={18} color={c.primary} />
          <Text style={s.backText}>Train</Text>
        </Pressable>
        {!plan ? (
          saved.error ? (
            <Notice onRetry={saved.reload}>{saved.error}</Notice>
          ) : saved.loading ? (
            <Loading />
          ) : (
            <Notice>This workout isn’t available any more.</Notice>
          )
        ) : (
          <>
            <View style={s.hero}>
              <ActivityTile activity={activityOf(plan)} size={60} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.title} accessibilityRole="header">
                  {plan.name}
                </Text>
                <View style={s.meta}>
                  <Meta icon="time-outline" text={`${plan.minutes} min`} />
                  <Meta
                    icon="list-outline"
                    text={`${plan.exercises.length} moves · ${totalSets(plan.exercises)} sets`}
                  />
                  <Meta icon="location-outline" text={planWhere(plan)} />
                </View>
              </View>
            </View>
            <View style={s.panel}>
              <Text style={s.eyebrow}>YOU’LL WORK</Text>
              <BodyFigures areas={areasFor(muscles)} />
              <View style={s.chips}>
                {muscles.map((m) => (
                  <Chip key={m} label={m} />
                ))}
              </View>
            </View>
            <Text style={s.section}>The moves</Text>
            <View style={s.list}>
              {plan.exercises.map((e, i) => (
                <View
                  key={`${e.name}-${i}`}
                  style={[s.exercise, i > 0 && s.divider]}
                >
                  <View style={s.number}>
                    <Text style={s.numberText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={s.exName}>{e.name}</Text>
                    {e.tip ? <Text style={s.tip}>{e.tip}</Text> : null}
                  </View>
                  <Text style={s.sets}>{setLabel(e)}</Text>
                </View>
              ))}
            </View>
            {!template ? (
              <Button
                label="Delete this workout"
                kind="danger"
                onPress={remove}
                busy={busy}
              />
            ) : null}
          </>
        )}
      </ScrollView>
      {plan ? (
        <View style={s.footer}>
          {message ? <Text style={s.message}>{message}</Text> : null}
          {error ? <Notice>{error}</Notice> : null}
          <Button
            label="Start workout"
            icon="play"
            onPress={() =>
              router.push(`/session/${encodeURIComponent(plan.id)}`)
            }
          />
          <Button
            label={
              message
                ? "Added"
                : isToday
                  ? "Add to today"
                  : `Add to ${dayLabel(day)}`
            }
            kind="secondary"
            icon="add"
            onPress={addToToday}
            busy={busy}
            disabled={!!message}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function Meta({
  icon,
  text,
}: {
  icon: "time-outline" | "list-outline" | "location-outline";
  text: string;
}) {
  return (
    <View style={s.metaItem}>
      <Icon name={icon} size={16} color={c.muted} />
      <Text style={s.metaText}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 20,
    gap: 14,
    paddingBottom: 40,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  backText: { color: c.primary, fontWeight: "700", fontSize: 15 },
  hero: { flexDirection: "row", alignItems: "center", gap: 14 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.6,
  },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontSize: 14, color: c.muted },
  panel: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: 16,
    gap: 12,
    boxShadow: shadow.card,
  },
  section: {
    fontSize: 18,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.3,
    marginTop: 4,
  },
  list: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 14,
    boxShadow: shadow.card,
  },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  sets: { fontSize: 13, fontWeight: "700", color: c.primary },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.primary,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  exercise: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: c.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: c.primary, fontWeight: "800" },
  exName: { fontSize: 15, fontWeight: "700", color: c.text },
  tip: { fontSize: 13, color: c.muted, lineHeight: 18 },
  footer: {
    padding: 16,
    gap: 8,
    backgroundColor: c.surface,
    boxShadow: "0px -6px 18px rgba(28, 40, 24, 0.06)",
  },
  message: { color: c.primary, fontWeight: "600", textAlign: "center" },
});
