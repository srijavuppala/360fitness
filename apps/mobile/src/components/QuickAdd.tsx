import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { api } from "../lib/api";
import { ApiError } from "../lib/http";
import {
  defaultMealType,
  mealTypes,
  parseWhole,
  starterSuggestions,
  type MealType,
  type Suggestion,
} from "../lib/nutrition";
import { colors as c } from "../theme";
import { Button, Chip, Field, LinkText } from "./ui";

/** Inline "+ Add food" panel: tap a suggestion or type a meal and its calories. */
export function QuickAdd({ day, onAdded }: { day: string; onAdded(): void }) {
  const [suggestions, setSuggestions] =
    useState<Suggestion[]>(starterSuggestions);
  const [mealType, setMealType] = useState<MealType>(defaultMealType());
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const [errors, setErrors] = useState<{
    name?: string;
    kcal?: string;
    form?: string;
  }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .recentFoods()
      .then((recent) => {
        if (recent.length)
          setSuggestions(
            recent.map((r) => ({
              name: r.name,
              kcal: r.kcal,
              proteinG: r.proteinG ?? undefined,
              carbsG: r.carbsG ?? undefined,
              fatG: r.fatG ?? undefined,
            })),
          );
      })
      .catch(() => undefined);
  }, []);

  const pick = (sug: Suggestion) => {
    setPicked(sug);
    setName(sug.name);
    setKcal(String(sug.kcal));
    setErrors({});
  };

  const add = async () => {
    const calories = parseWhole(kcal);
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Add what you ate";
    if (calories === null) next.kcal = "Add calories as a number";
    setErrors(next);
    if (next.name || next.kcal) return;
    const same =
      picked && picked.name === name.trim() && picked.kcal === calories;
    setBusy(true);
    try {
      await api.addMeal({
        date: day,
        mealType,
        name: name.trim(),
        kcal: calories as number,
        proteinG: same ? (picked.proteinG ?? null) : null,
        carbsG: same ? (picked.carbsG ?? null) : null,
        fatG: same ? (picked.fatG ?? null) : null,
      });
      setName("");
      setKcal("");
      setPicked(null);
      onAdded();
    } catch (e) {
      setErrors({
        form: e instanceof ApiError ? e.message : "Couldn't add it.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.panel}>
      <Text style={s.heading}>
        {suggestions === starterSuggestions ? "Suggested" : "Recent"}
      </Text>
      <View style={s.wrap}>
        {suggestions.map((sug) => (
          <Chip
            key={`${sug.name}-${sug.kcal}`}
            label={`${sug.name} · ${sug.kcal}`}
            selected={picked?.name === sug.name && picked.kcal === sug.kcal}
            onPress={() => pick(sug)}
            accessibilityLabel={`${sug.name}, ${sug.kcal} calories`}
          />
        ))}
      </View>
      <View style={s.wrap}>
        {mealTypes.map((m) => (
          <Chip
            key={m.key}
            label={m.label}
            selected={mealType === m.key}
            onPress={() => setMealType(m.key)}
          />
        ))}
      </View>
      <View style={s.inputs}>
        <Field
          label="Meal"
          placeholder="e.g. Veggie omelette"
          value={name}
          onChangeText={setName}
          error={errors.name}
          style={{ flex: 1 }}
          returnKeyType="next"
        />
        <Field
          label="kcal"
          placeholder="350"
          value={kcal}
          onChangeText={setKcal}
          keyboardType="number-pad"
          error={errors.kcal}
          style={{ width: 96 }}
          returnKeyType="done"
          onSubmitEditing={add}
        />
      </View>
      {errors.form ? <Text style={s.error}>{errors.form}</Text> : null}
      <Button label="Add" icon="add" onPress={add} busy={busy} />
      <View style={s.footer}>
        <Text style={s.tip}>
          Tip: tap the mic on your keyboard to say it instead.
        </Text>
        <LinkText
          label="Add protein, carbs, fat"
          onPress={() =>
            router.push({
              pathname: "/add-food",
              params: { date: day, mealType },
            })
          }
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    backgroundColor: c.background,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  inputs: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  error: { fontSize: 13, color: c.danger },
  footer: { gap: 8 },
  tip: { fontSize: 12, color: c.muted },
});
