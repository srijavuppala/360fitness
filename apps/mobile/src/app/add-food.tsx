import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Button, Chip, Field, Notice, Sheet } from "../components/ui";
import { api } from "../lib/api";
import { dayLabel, today } from "../lib/dates";
import { ApiError } from "../lib/http";
import {
  defaultMealType,
  mealTypes,
  parseGrams,
  parseWhole,
  type MealType,
} from "../lib/nutrition";
import { useLoader } from "../lib/useLoader";
import { colors as c } from "../theme";

export default function AddFood() {
  const params = useLocalSearchParams<{
    date?: string;
    mealType?: string;
    mealId?: string;
  }>();
  const mealId = params.mealId || null;
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
  const initialType = mealTypes.some((m) => m.key === params.mealType)
    ? (params.mealType as MealType)
    : defaultMealType();
  const [mealType, setMealType] = useState<MealType>(initialType);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recent = useLoader(() => api.recentFoods());
  const [loaded, setLoaded] = useState(!mealId);

  // Editing: fill the form from the saved meal.
  useEffect(() => {
    if (!mealId) return;
    api
      .meals(date)
      .then((meals) => {
        const m = meals.find((x) => x.id === mealId);
        if (!m) {
          setFormError("That meal was not found. It may have been removed.");
          return;
        }
        setMealType(m.mealType);
        setName(m.name);
        setKcal(String(m.kcal));
        setProtein(m.proteinG != null ? String(m.proteinG) : "");
        setCarbs(m.carbsG != null ? String(m.carbsG) : "");
        setFat(m.fatG != null ? String(m.fatG) : "");
        setLoaded(true);
      })
      .catch((e) =>
        setFormError(e instanceof ApiError ? e.message : "Couldn't open it."),
      );
  }, [mealId, date]);

  const addAgain = async (r: {
    name: string;
    kcal: number;
    proteinG: number | null;
    carbsG: number | null;
    fatG: number | null;
  }) => {
    if (busy) return;
    setBusy(true);
    setFormError(null);
    try {
      await api.addMeal({ date, mealType, ...r });
      router.back();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't add it.");
      setBusy(false);
    }
  };

  const save = async () => {
    const calories = parseWhole(kcal);
    const grams = {
      proteinG: parseGrams(protein),
      carbsG: parseGrams(carbs),
      fatG: parseGrams(fat),
    };
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Add what you ate";
    if (calories === null) next.kcal = "Add calories as a number";
    for (const [key, value] of Object.entries(grams))
      if (value === "invalid") next[key] = "Use grams, like 12";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFormError(null);
    const meal = {
      date,
      mealType,
      name: name.trim(),
      kcal: calories as number,
      proteinG: grams.proteinG as number | null,
      carbsG: grams.carbsG as number | null,
      fatG: grams.fatG as number | null,
    };
    try {
      if (mealId) await api.updateMeal(mealId, meal);
      else await api.addMeal(meal);
      router.back();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't save it.");
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={mealId ? "Edit meal" : "Add food"}
      footer={
        <Button
          label={mealId ? "Save changes" : "Add to diary"}
          onPress={save}
          busy={busy || !loaded}
        />
      }
    >
      <Body muted>{dayLabel(date)}</Body>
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
      {!mealId && recent.data && recent.data.length ? (
        <View style={{ gap: 8 }}>
          <Text style={s.heading}>Eat it again? Tap to add</Text>
          <View style={s.wrap}>
            {recent.data.map((r) => (
              <Chip
                key={`${r.name}-${r.kcal}`}
                label={`${r.name} · ${r.kcal}`}
                accessibilityLabel={`Add ${r.name}, ${r.kcal} calories`}
                onPress={() => void addAgain(r)}
              />
            ))}
          </View>
          <Text style={s.heading}>Or add something new</Text>
        </View>
      ) : null}
      <Field
        label="What did you eat?"
        placeholder="e.g. Grilled chicken salad"
        value={name}
        onChangeText={setName}
        error={errors.name}
        hint="Tip: tap the mic on your keyboard to say it."
      />
      <Field
        label="Calories (kcal)"
        placeholder="450"
        value={kcal}
        onChangeText={setKcal}
        keyboardType="number-pad"
        error={errors.kcal}
      />
      <Text style={s.heading}>Optional</Text>
      <View style={s.row}>
        <Field
          label="Protein (g)"
          value={protein}
          onChangeText={setProtein}
          keyboardType="decimal-pad"
          error={errors.proteinG}
          style={{ flex: 1 }}
        />
        <Field
          label="Carbs (g)"
          value={carbs}
          onChangeText={setCarbs}
          keyboardType="decimal-pad"
          error={errors.carbsG}
          style={{ flex: 1 }}
        />
        <Field
          label="Fat (g)"
          value={fat}
          onChangeText={setFat}
          keyboardType="decimal-pad"
          error={errors.fatG}
          style={{ flex: 1 }}
        />
      </View>
      <Text style={s.hint}>Leave these blank if you don’t know them.</Text>
      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  hint: { fontSize: 12, color: c.muted },
});
