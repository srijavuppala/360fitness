import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  Body,
  Button,
  Chip,
  Field,
  Icon,
  Notice,
  ProgressBar,
  Sheet,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { dayLabel, today, weekDays } from "../../../shared/lib/dates";
import { ApiError } from "../../../api/http";
import { parseWhole } from "../../nutrition/logic/nutrition";
import {
  exercisePicks,
  goals,
  placeLabel,
  setLabel,
  type Exercise,
  type Goal,
  type Place,
} from "../logic/workouts";
import { colors as c } from "../../../shared/ui/theme";

const steps = ["Goal", "Setup", "Exercises", "Schedule"];

/** Four short steps: goal, setup, exercises, schedule. */
export default function CreateWorkout() {
  const params = useLocalSearchParams<{ date?: string }>();
  const anchor =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal>("build-muscle");
  const [name, setName] = useState("");
  const [place, setPlace] = useState<Place>("home");
  const [minutes, setMinutes] = useState("30");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [custom, setCustom] = useState("");
  const [day, setDay] = useState<string | null>(
    anchor >= today() ? anchor : null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (i: number, patch: Partial<Exercise>) =>
    setExercises((list) =>
      list.map((e, j) => (j === i ? { ...e, ...patch } : e)),
    );

  const next = async () => {
    setFormError(null);
    if (step === 1) {
      const e: Record<string, string> = {};
      if (!name.trim()) e.name = "Give it a name";
      const m = parseWhole(minutes);
      if (m === null || m < 5 || m > 240) e.minutes = "Use 5 to 240 minutes";
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    if (step === 2 && exercises.length === 0) {
      setFormError("Add at least one exercise.");
      return;
    }
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    try {
      const saved = await api.workouts.save({
        name: name.trim(),
        goal,
        place,
        minutes: parseWhole(minutes) as number,
        exercises,
      });
      if (day)
        await api.workoutLogs.add({
          date: day,
          title: saved.name,
          minutes: saved.minutes,
          source: "custom",
          refId: saved.id,
          status: "planned",
        });
      router.back();
    } catch (e) {
      setFormError(
        e instanceof ApiError ? e.message : "Couldn't save the workout.",
      );
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Create workout"
      footer={
        <View style={s.footer}>
          {step > 0 ? (
            <Button
              label="Back"
              kind="ghost"
              onPress={() => setStep(step - 1)}
            />
          ) : (
            <View />
          )}
          <View style={{ flex: 1 }}>
            <Button
              label={step < 3 ? "Continue" : "Save workout"}
              onPress={next}
              busy={busy}
            />
          </View>
        </View>
      }
    >
      <View style={{ gap: 8 }}>
        <Text style={s.stepText}>
          Step {step + 1} of 4 · {steps[step]}
        </Text>
        <ProgressBar value={(step + 1) / 4} />
      </View>

      {step === 0 ? (
        <>
          <Text style={s.question}>What’s this workout for?</Text>
          {goals.map((g) => (
            <Pressable
              key={g.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: goal === g.key }}
              onPress={() => setGoal(g.key)}
              style={[s.option, goal === g.key && s.optionOn]}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.optionTitle}>{g.title}</Text>
                <Text style={s.optionDetail}>{g.detail}</Text>
              </View>
              <Icon
                name={goal === g.key ? "radio-button-on" : "radio-button-off"}
                color={goal === g.key ? c.primary : c.muted}
              />
            </Pressable>
          ))}
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Field
            label="Name"
            placeholder="e.g. Lunch break strength"
            value={name}
            onChangeText={setName}
            error={errors.name}
          />
          <Text style={s.label}>Where</Text>
          <View style={s.wrap}>
            {(Object.keys(placeLabel) as Place[]).map((p) => (
              <Chip
                key={p}
                label={placeLabel[p]}
                selected={place === p}
                onPress={() => setPlace(p)}
              />
            ))}
          </View>
          <Field
            label="About how long? (minutes)"
            value={minutes}
            onChangeText={setMinutes}
            keyboardType="number-pad"
            error={errors.minutes}
          />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Text style={s.label}>Tap to add</Text>
          <View style={s.wrap}>
            {exercisePicks.map((p) => (
              <Chip
                key={p.name}
                label={p.name}
                onPress={() => setExercises((l) => [...l, { ...p }])}
                accessibilityLabel={`Add ${p.name}`}
              />
            ))}
          </View>
          <View style={s.customRow}>
            <Field
              label="Or type your own"
              placeholder="e.g. Step-ups"
              value={custom}
              onChangeText={setCustom}
              style={{ flex: 1 }}
            />
            <Button
              label="Add"
              kind="secondary"
              onPress={() => {
                if (!custom.trim()) return;
                setExercises((l) => [
                  ...l,
                  { name: custom.trim(), sets: 3, reps: 10 },
                ]);
                setCustom("");
              }}
            />
          </View>
          {exercises.length === 0 ? <Body muted>No exercises yet.</Body> : null}
          {exercises.map((e, i) => (
            <View key={`${e.name}-${i}`} style={s.exercise}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.optionTitle}>
                  {i + 1}. {e.name}
                </Text>
                <Text style={s.optionDetail}>{setLabel(e)}</Text>
              </View>
              <Stepper
                label="sets"
                value={e.sets}
                onChange={(v) =>
                  update(i, { sets: Math.min(20, Math.max(1, v)) })
                }
              />
              {e.seconds ? null : (
                <Stepper
                  label="reps"
                  value={e.reps ?? 10}
                  onChange={(v) =>
                    update(i, { reps: Math.min(200, Math.max(1, v)) })
                  }
                />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${e.name}`}
                onPress={() => setExercises((l) => l.filter((_, j) => j !== i))}
                hitSlop={8}
              >
                <Icon name="close-circle-outline" color={c.muted} />
              </Pressable>
            </View>
          ))}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Text style={s.question}>Put it on a day this week?</Text>
          <View style={s.wrap}>
            {weekDays(anchor)
              .filter((d) => d >= today())
              .map((d) => (
                <Chip
                  key={d}
                  label={dayLabel(d)}
                  selected={day === d}
                  onPress={() => setDay(d)}
                />
              ))}
            <Chip
              label="Just save it"
              selected={day === null}
              onPress={() => setDay(null)}
            />
          </View>
          <Body muted>
            You’ll find it under My workouts on Train either way.
          </Body>
        </>
      ) : null}

      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange(v: number): void;
}) {
  return (
    <View style={s.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Fewer ${label}`}
        onPress={() => onChange(value - 1)}
        hitSlop={6}
      >
        <Icon name="remove-circle-outline" size={22} color={c.primary} />
      </Pressable>
      <View style={{ alignItems: "center", minWidth: 30 }}>
        <Text style={s.stepValue}>{value}</Text>
        <Text style={s.stepLabel}>{label}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`More ${label}`}
        onPress={() => onChange(value + 1)}
        hitSlop={6}
      >
        <Icon name="add-circle-outline" size={22} color={c.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  footer: { flexDirection: "row", gap: 10, alignItems: "center" },
  stepText: { fontSize: 13, fontWeight: "700", color: c.muted },
  question: { fontSize: 20, fontWeight: "800", color: c.text },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  optionOn: { borderColor: c.primary, backgroundColor: c.sage },
  optionTitle: { fontSize: 16, fontWeight: "700", color: c.text },
  optionDetail: { fontSize: 13, color: c.muted },
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  customRow: { flexDirection: "row", gap: 10, alignItems: "flex-end" },
  exercise: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: c.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
  },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4 },
  stepValue: { fontSize: 16, fontWeight: "800", color: c.text },
  stepLabel: { fontSize: 10, color: c.muted },
});
