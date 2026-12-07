import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BodyFigures } from "../../components/BodyFigure";
import { Button, Chip, Icon, Loading, Notice } from "../../components/ui";
import { api } from "../../lib/api";
import { today } from "../../lib/dates";
import { ApiError } from "../../lib/http";
import { useLoader } from "../../lib/useLoader";
import {
  areasFor,
  findTemplate,
  musclesOf,
  placeLabel,
  setLabel,
  totalSets,
  type WorkoutPlan,
} from "../../lib/workouts";
import { colors as c } from "../../theme";

export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
        date: today(),
        title: plan.name,
        minutes: plan.minutes,
        source: template ? "template" : "custom",
        refId: plan.id,
        status: "planned",
      });
      setMessage("Added to today. Mark it done on Today when you finish.");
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
            <Text style={s.title} accessibilityRole="header">
              {plan.name}
            </Text>
            <View style={s.meta}>
              <Meta icon="time-outline" text={`${plan.minutes} min`} />
              <Meta
                icon="list-outline"
                text={`${plan.exercises.length} exercises · ${totalSets(plan.exercises)} sets`}
              />
              <Meta icon="location-outline" text={placeLabel[plan.place]} />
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
            {plan.exercises.map((e, i) => (
              <View key={`${e.name}-${i}`} style={s.exercise}>
                <View style={s.number}>
                  <Text style={s.numberText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={s.exName}>{e.name}</Text>
                  {e.muscle ? <Text style={s.exMuscle}>{e.muscle}</Text> : null}
                  <View style={s.chips}>
                    <Chip label={setLabel(e)} />
                  </View>
                  {e.tip ? <Text style={s.tip}>{e.tip}</Text> : null}
                </View>
              </View>
            ))}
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
            label={message ? "Added to today" : "Add to today"}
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
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.5,
  },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontSize: 14, color: c.muted },
  panel: { backgroundColor: c.sage, borderRadius: 20, padding: 16, gap: 12 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: c.primary,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  exercise: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: c.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: c.onPrimary, fontWeight: "800" },
  exName: { fontSize: 16, fontWeight: "700", color: c.text },
  exMuscle: { fontSize: 13, color: c.muted },
  tip: { fontSize: 13, color: c.muted, fontStyle: "italic" },
  footer: {
    padding: 16,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.background,
  },
  message: { color: c.primary, fontWeight: "600", textAlign: "center" },
});
