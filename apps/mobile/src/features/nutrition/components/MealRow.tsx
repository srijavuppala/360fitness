import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../api/client";
import { portionLabel } from "../logic/foods";
import { ApiError } from "../../../api/http";
import { mealTypeLabel, num } from "../logic/nutrition";
import type { Meal } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { Button, Icon } from "../../../shared/ui/components";

/** One logged meal. Removing asks once inline (works the same on phones and web). */
export function MealRow({
  meal,
  onRemoved,
  showType = true,
}: {
  meal: Meal;
  onRemoved(): void;
  showType?: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const macros = [
    meal.proteinG != null ? `P ${meal.proteinG}g` : null,
    meal.carbsG != null ? `C ${meal.carbsG}g` : null,
    meal.fatG != null ? `F ${meal.fatG}g` : null,
  ].filter(Boolean);

  const remove = async () => {
    setBusy(true);
    try {
      await api.meals.remove(meal.id);
      onRemoved();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't remove it.");
      setBusy(false);
    }
  };

  const openEdit = () =>
    router.push({
      pathname: "/add-food",
      params: { date: meal.date, mealId: meal.id },
    });

  return (
    <View style={s.row}>
      <Pressable
        accessible={false}
        onPress={openEdit}
        style={({ pressed }) => [{ flex: 1, gap: 2 }, pressed && s.pressed]}
      >
        <Text style={s.name}>
          {meal.name}
          {meal.servings != null && meal.servings !== 1 ? (
            <Text style={s.portion}> ×{portionLabel(meal.servings)}</Text>
          ) : null}
        </Text>
        <Text style={s.meta}>
          {[showType ? mealTypeLabel(meal.mealType) : null, ...macros]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        {error ? <Text style={s.error}>{error}</Text> : null}
      </Pressable>
      {confirm ? (
        <View style={s.confirm}>
          <Button
            label="Keep"
            kind="ghost"
            small
            onPress={() => setConfirm(false)}
          />
          <Button
            label="Remove"
            kind="danger"
            small
            busy={busy}
            onPress={remove}
            accessibilityLabel={`Remove ${meal.name}`}
          />
        </View>
      ) : (
        <>
          <Text style={s.kcal}>{num(meal.kcal)} kcal</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${meal.name}`}
            hitSlop={6}
            onPress={openEdit}
            style={s.trash}
          >
            <Icon name="create-outline" size={18} color={c.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${meal.name}`}
            hitSlop={10}
            onPress={() => setConfirm(true)}
            style={s.trash}
          >
            <Icon name="trash-outline" size={18} color={c.muted} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  name: { fontSize: 15, fontWeight: "600", color: c.text },
  meta: { fontSize: 12, color: c.muted },
  portion: { fontSize: 14, fontWeight: "600", color: c.muted },
  kcal: { fontSize: 14, fontWeight: "700", color: c.text },
  trash: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  confirm: { flexDirection: "row", gap: 6 },
  error: { fontSize: 12, color: c.danger },
  pressed: { opacity: 0.6 },
});
