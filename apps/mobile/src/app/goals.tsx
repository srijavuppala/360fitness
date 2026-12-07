import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body, Button, Field, Loading, Notice, Sheet } from "../components/ui";
import { api } from "../lib/api";
import { ApiError } from "../lib/http";
import { parseWhole } from "../lib/nutrition";
import type { Goals } from "../lib/types";
import { useLoader } from "../lib/useLoader";

const fields: { key: keyof Omit<Goals, "note">; label: string }[] = [
  { key: "kcal", label: "Calories a day (kcal)" },
  { key: "proteinG", label: "Protein (g)" },
  { key: "carbsG", label: "Carbs (g)" },
  { key: "fatG", label: "Fat (g)" },
  { key: "workoutsPerWeek", label: "Workouts a week" },
];

export default function GoalsScreen() {
  const { data, error, reload } = useLoader(() => api.goals());
  if (data) return <GoalsForm initial={data} />;
  return (
    <Sheet
      title="Your goals"
      footer={<Button label="Save goals" onPress={() => {}} disabled />}
    >
      <Body muted>
        Use the targets you agreed with your doctor or care team. You can change
        them any time.
      </Body>
      {error ? <Notice onRetry={reload}>{error}</Notice> : <Loading />}
    </Sheet>
  );
}

function GoalsForm({ initial }: { initial: Goals }) {
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(fields.map((f) => [f.key, String(initial[f.key])])),
    note: initial.note ?? "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const next: Record<string, string> = {};
    const values: Record<string, number> = {};
    for (const f of fields) {
      const n = parseWhole(form[f.key]);
      if (n === null) next[f.key] = "Use a whole number";
      else values[f.key] = n;
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFormError(null);
    try {
      await api.saveGoals({
        ...(values as Omit<Goals, "note">),
        note: form.note.trim() || null,
      });
      router.back();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        setFormError(e.message);
      } else setFormError("Couldn’t save your goals.");
      setBusy(false);
    }
  };

  const renderField = (f: (typeof fields)[number], flex = false) => (
    <Field
      key={f.key}
      label={f.label}
      value={form[f.key]}
      onChangeText={(t) => setForm({ ...form, [f.key]: t })}
      keyboardType="number-pad"
      error={errors[f.key]}
      style={flex ? { flex: 1 } : undefined}
    />
  );

  return (
    <Sheet
      title="Your goals"
      footer={<Button label="Save goals" onPress={save} busy={busy} />}
    >
      <Body muted>
        Use the targets you agreed with your doctor or care team. You can change
        them any time.
      </Body>
      {renderField(fields[0])}
      <View style={s.row}>
        {fields.slice(1, 4).map((f) => renderField(f, true))}
      </View>
      {renderField(fields[4])}
      <Field
        label="Note (optional)"
        placeholder="e.g. Set with your doctor on Dec 7"
        value={form.note}
        onChangeText={(t) => setForm({ ...form, note: t })}
        multiline
        error={errors.note}
      />
      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({ row: { flexDirection: "row", gap: 10 } });
