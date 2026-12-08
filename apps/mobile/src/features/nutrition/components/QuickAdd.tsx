import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../api/client";
import { portionLabel, suggestionsFor } from "../logic/foods";
import { ApiError } from "../../../api/http";
import {
  defaultMealType,
  mealTypeLabel,
  mealTypes,
  parseWhole,
  type MealType,
  type Suggestion,
} from "../logic/nutrition";
import { colors as c } from "../../../shared/ui/theme";
import {
  Button,
  Chip,
  Field,
  Icon,
  LinkText,
} from "../../../shared/ui/components";

const chipName = (sug: Suggestion) =>
  sug.servings && sug.servings !== 1
    ? `${sug.name} ×${portionLabel(sug.servings)}`
    : sug.name;

/**
 * Inline "+ Add food" panel. Pick the meal, then tap a recent food (or, before
 * there is any history, a common food for that meal) to log it in one tap
 * with Undo, or type a meal and its calories.
 */
export function QuickAdd({ day, onAdded }: { day: string; onAdded(): void }) {
  const [history, setHistory] = useState<Suggestion[]>([]);
  const [mealType, setMealType] = useState<MealType>(defaultMealType());
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [errors, setErrors] = useState<{
    name?: string;
    kcal?: string;
    form?: string;
  }>({});
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<{
    id: string;
    name: string;
    meal: string;
  } | null>(null);

  useEffect(() => {
    api.meals
      .recent()
      .then((recent) => {
        setHistory(
          recent.map((r) => ({
            name: r.name,
            kcal: r.kcal,
            proteinG: r.proteinG ?? undefined,
            carbsG: r.carbsG ?? undefined,
            fatG: r.fatG ?? undefined,
            foodId: r.foodId ?? null,
            servings: r.servings ?? null,
          })),
        );
      })
      .catch(() => undefined);
  }, []);

  const log = async (food: Suggestion) => {
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      const meal = await api.meals.add({
        date: day,
        mealType,
        name: food.name.trim(),
        kcal: food.kcal,
        proteinG: food.proteinG ?? null,
        carbsG: food.carbsG ?? null,
        fatG: food.fatG ?? null,
        foodId: food.foodId ?? null,
        servings: food.servings ?? null,
      });
      setAdded({
        id: meal.id,
        name: chipName(food),
        meal: mealTypeLabel(mealType),
      });
      onAdded();
      return true;
    } catch (e) {
      setErrors({
        form: e instanceof ApiError ? e.message : "Couldn't add it.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addTyped = async () => {
    const calories = parseWhole(kcal);
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Add what you ate";
    if (calories === null) next.kcal = "Add calories as a number";
    else if (calories > 5000) next.kcal = "One meal can be up to 5,000 kcal";
    setErrors(next);
    if (next.name || next.kcal) return;
    if (await log({ name, kcal: calories as number })) {
      setName("");
      setKcal("");
    }
  };

  const undo = async () => {
    if (!added) return;
    try {
      await api.meals.remove(added.id);
      setAdded(null);
      onAdded();
    } catch {
      setErrors({ form: "Couldn't undo it. Remove it from the list below." });
    }
  };

  const fromHistory = history.length > 0;
  const suggestions: Suggestion[] = fromHistory
    ? history
    : suggestionsFor(mealType).map((f) => ({
        name: f.name,
        kcal: f.kcal,
        proteinG: f.proteinG,
        carbsG: f.carbsG,
        fatG: f.fatG,
        foodId: f.id,
        servings: 1,
      }));

  return (
    <View style={s.panel}>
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
      <Text style={s.heading}>
        {fromHistory
          ? "Eat it again? Tap to add"
          : `Common for ${mealTypeLabel(mealType).toLowerCase()}: tap to add`}
      </Text>
      <View style={s.wrap}>
        {suggestions.map((sug) => (
          <Chip
            key={`${sug.name}-${sug.kcal}`}
            label={`${chipName(sug)} · ${sug.kcal}`}
            onPress={() => void log(sug)}
            accessibilityLabel={`Add ${chipName(sug)}, ${sug.kcal} calories, to ${mealTypeLabel(mealType)}`}
          />
        ))}
      </View>
      {added ? (
        <View style={s.added} accessibilityLiveRegion="polite">
          <Icon name="checkmark-circle" size={18} color={c.primary} />
          <Text style={s.addedText} numberOfLines={2}>
            Added {added.name} to {added.meal}.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo adding ${added.name}`}
            hitSlop={8}
            onPress={undo}
          >
            <Text style={s.undo}>Undo</Text>
          </Pressable>
        </View>
      ) : null}
      <Text style={s.heading}>Or type it</Text>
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
          onSubmitEditing={addTyped}
        />
      </View>
      {errors.form ? <Text style={s.error}>{errors.form}</Text> : null}
      <Button
        label={`Add to ${mealTypeLabel(mealType)}`}
        icon="add"
        onPress={addTyped}
        busy={busy}
      />
      <View style={s.footer}>
        <Text style={s.tip}>
          Tip: tap the mic on your keyboard to say it instead.
        </Text>
        <LinkText
          label="Search all foods and portions"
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
  added: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: c.sage,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  addedText: { flex: 1, fontSize: 14, color: c.text },
  undo: { fontSize: 14, fontWeight: "700", color: c.primary },
});
