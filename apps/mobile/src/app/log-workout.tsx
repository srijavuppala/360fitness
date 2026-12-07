import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body, Button, Chip, Field, Notice, Sheet } from "../components/ui";
import { api } from "../lib/api";
import { dayLabel, today } from "../lib/dates";
import { ApiError } from "../lib/http";
import { parseWhole } from "../lib/nutrition";

const quick = ["Walk", "Run", "Cycling", "Yoga", "Swim", "Strength"];

export default function LogWorkout() {
  const params = useLocalSearchParams<{ date?: string }>();
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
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
      await api.addWorkoutLog({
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
    <Sheet
      title="Log a session"
      footer={
        <Button
          label={done ? "Save as done" : "Add to plan"}
          onPress={save}
          busy={busy}
        />
      }
    >
      <Body muted>{dayLabel(date)}</Body>
      <View style={s.wrap}>
        {quick.map((q) => (
          <Chip
            key={q}
            label={q}
            selected={title === q}
            onPress={() => setTitle(q)}
          />
        ))}
      </View>
      <Field
        label="What did you do?"
        placeholder="e.g. Evening walk"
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
      <View style={s.wrap}>
        <Chip label="Done" selected={done} onPress={() => setDone(true)} />
        <Chip label="Planned" selected={!done} onPress={() => setDone(false)} />
      </View>
      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
