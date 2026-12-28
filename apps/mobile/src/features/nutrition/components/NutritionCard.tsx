import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { num, progress } from "../logic/nutrition";
import type { HealthAnswers, Summary } from "../../../api/types";
import { FLAG_NOTE } from "../../health/logic/healthCopy";
import { flaggedFor, goalLine } from "../../health/logic/healthGoal";
import { colors as c } from "../../../shared/ui/theme";
import { CalorieRing } from "./CalorieRing";
import {
  Card,
  CardTitle,
  LinkText,
  ProgressBar,
} from "../../../shared/ui/components";

/**
 * Daily nutrition: ring, eaten vs goal, and the three macro bars. A macro
 * that may need a personal target for the person's health is marked "*".
 */
export function NutritionCard({
  summary,
  health = null,
}: {
  summary: Summary;
  health?: HealthAnswers | null;
}) {
  const { eaten, goals } = summary;
  const goalText = goalLine(goals, health);
  const flagged = flaggedFor(goals, health);
  const macros = [
    {
      key: "protein",
      label: "Protein",
      value: eaten.proteinG,
      goal: goals.proteinG,
      color: c.protein,
    },
    {
      key: "carbs",
      label: "Carbs",
      value: eaten.carbsG,
      goal: goals.carbsG,
      color: c.carbs,
    },
    {
      key: "fat",
      label: "Fat",
      value: eaten.fatG,
      goal: goals.fatG,
      color: c.fat,
    },
  ] as const;
  return (
    <Card>
      <CardTitle
        right={
          <LinkText
            label={goals.plan || goals.note ? "Edit goal" : "Set your goal"}
            onPress={() => router.push("/goals")}
          />
        }
      >
        Daily nutrition
      </CardTitle>
      {goalText ? (
        <Text style={s.goalLine}>Goal: {goalText}</Text>
      ) : !goals.note ? (
        <Text style={s.goalLine}>
          Set your goal and we’ll work out your daily calories.
        </Text>
      ) : null}
      <View style={s.row}>
        <CalorieRing eaten={eaten.kcal} goal={goals.kcal} />
        <View style={s.stats}>
          <View>
            <Text style={s.statLabel}>EATEN</Text>
            <Text style={s.statValue}>{num(eaten.kcal)} kcal</Text>
          </View>
          <View>
            <Text style={s.statLabel}>DAILY GOAL</Text>
            <Text style={s.statValue}>{num(goals.kcal)} kcal</Text>
          </View>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {macros.map((m) => (
          <View key={m.key} style={{ gap: 5 }}>
            <View style={s.macroRow}>
              <Text style={s.macroLabel}>
                {m.label}
                {flagged.includes(m.key) ? "*" : ""}
              </Text>
              <Text style={s.macroValue}>
                {Math.round(m.value)} / {m.goal} g
              </Text>
            </View>
            <ProgressBar value={progress(m.value, m.goal)} color={m.color} />
          </View>
        ))}
      </View>
      {flagged.length ? <Text style={s.note}>{FLAG_NOTE}</Text> : null}
      {goals.note ? <Text style={s.note}>Note: {goals.note}</Text> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 20 },
  stats: { flex: 1, gap: 14 },
  statLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
  },
  statValue: { fontSize: 20, fontWeight: "700", color: c.text },
  macroRow: { flexDirection: "row", justifyContent: "space-between" },
  macroLabel: { fontSize: 14, fontWeight: "600", color: c.text },
  macroValue: { fontSize: 13, color: c.muted },
  note: { fontSize: 13, color: c.muted, lineHeight: 19 },
  goalLine: { fontSize: 14, fontWeight: "600", color: c.primary },
});
