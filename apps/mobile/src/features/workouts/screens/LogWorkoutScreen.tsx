import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActivityTile } from "../components/ActivityTile";
import {
  Body,
  Button,
  Card,
  Chip,
  Field,
  Icon,
  LinkText,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { dayLabel, today } from "../../../shared/lib/dates";
import { ApiError } from "../../../api/http";
import { parseWhole } from "../../nutrition/logic/nutrition";
import { activityOf, findTemplate, quickStarts } from "../logic/workouts";
import { colors as c, radius, shadow } from "../../../shared/ui/theme";

/**
 * "Start a session": each tile opens a real guided workout (its moves,
 * then timers and rests). Logging by hand stays as a small fallback for
 * something done away from the app.
 */
export default function StartSession() {
  const params = useLocalSearchParams<{ date?: string }>();
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
  const [manual, setManual] = useState(false);

  return (
    <Sheet title="Start a session">
      <Body muted>
        Pick what you feel like. You’ll see the moves, then we guide you through
        them with a timer.
      </Body>
      <View style={s.grid}>
        {quickStarts.map((q) => {
          const plan = findTemplate(q.planId);
          if (!plan) return null;
          return (
            <Pressable
              key={q.planId}
              accessibilityRole="button"
              accessibilityLabel={`${q.label}: ${plan.name}, about ${plan.minutes} minutes`}
              onPress={() =>
                router.push({
                  pathname: "/workout/[id]",
                  params: { id: plan.id, date },
                })
              }
              style={({ pressed }) => [s.tile, pressed && s.pressed]}
            >
              <ActivityTile activity={activityOf(plan)} size={44} />
              <Text style={s.tileLabel}>{q.label}</Text>
              <Text style={s.tileMeta} numberOfLines={1}>
                {plan.name}
              </Text>
              <View style={s.time}>
                <Icon name="time-outline" size={13} color={c.muted} />
                <Text style={s.tileMeta}>{plan.minutes} min</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {manual ? (
        <ManualLog date={date} />
      ) : (
        <View style={s.manualLink}>
          <Text style={s.muted}>Did something away from the app?</Text>
          <LinkText label="Log it by hand" onPress={() => setManual(true)} />
        </View>
      )}
    </Sheet>
  );
}

function ManualLog({ date }: { date: string }) {
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [done, setDone] = useState(date <= today());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const mins = parseWhole(minutes);
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Add what you did";
    if (mins === null || mins < 1) next.minutes = "Add minutes as a number";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFormError(null);
    try {
      await api.workoutLogs.add({
        date,
        title: title.trim(),
        minutes: mins as number,
        source: "quick",
        refId: null,
        status: done ? "done" : "planned",
      });
      router.back();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't save it.");
      setBusy(false);
    }
  };

  return (
    <Card>
      <Text style={s.manualTitle}>Log it by hand · {dayLabel(date)}</Text>
      <Field
        label="What did you do?"
        placeholder="e.g. Tennis with friends"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
      />
      <Field
        label="Minutes"
        value={minutes}
        onChangeText={setMinutes}
        keyboardType="number-pad"
        error={errors.minutes}
      />
      <View style={s.row}>
        <Chip label="Done" selected={done} onPress={() => setDone(true)} />
        <Chip label="Planned" selected={!done} onPress={() => setDone(false)} />
      </View>
      {formError ? <Notice>{formError}</Notice> : null}
      <Button
        label={done ? "Save as done" : "Add to plan"}
        kind="secondary"
        onPress={save}
        busy={busy}
      />
    </Card>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 6,
    boxShadow: shadow.card,
  },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  tileLabel: {
    fontSize: 17,
    fontWeight: "800",
    color: c.text,
    marginTop: 4,
    letterSpacing: -0.2,
  },
  tileMeta: { fontSize: 13, color: c.muted },
  time: { flexDirection: "row", alignItems: "center", gap: 4 },
  manualLink: { alignItems: "center", gap: 6, paddingTop: 8 },
  muted: { fontSize: 14, color: c.muted },
  manualTitle: { fontSize: 15, fontWeight: "800", color: c.text },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
