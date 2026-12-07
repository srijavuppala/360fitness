import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { progress } from "../lib/nutrition";
import type { Summary } from "../lib/types";
import { colors as c } from "../theme";
import { CalorieRing } from "./CalorieRing";
import { Card, CardTitle, LinkText, ProgressBar } from "./ui";

/** Daily nutrition: ring, eaten vs goal, and the three macro bars. */
export function NutritionCard({ summary }: { summary: Summary }) {
  const { eaten, goals } = summary;
  const macros = [
    {
      label: "Protein",
      value: eaten.proteinG,
      goal: goals.proteinG,
      color: c.protein,
    },
    { label: "Carbs", value: eaten.carbsG, goal: goals.carbsG, color: c.carbs },
    { label: "Fat", value: eaten.fatG, goal: goals.fatG, color: c.fat },
  ];
  return (
    <Card>
      <CardTitle
        right={
          <LinkText label="Edit goals" onPress={() => router.push("/goals")} />
        }
      >
        Daily nutrition
      </CardTitle>
      <View style={s.row}>
        <CalorieRing eaten={eaten.kcal} goal={goals.kcal} />
        <View style={s.stats}>
          <View>
            <Text style={s.statLabel}>EATEN</Text>
            <Text style={s.statValue}>{eaten.kcal} kcal</Text>
          </View>
          <View>
            <Text style={s.statLabel}>DAILY GOAL</Text>
            <Text style={s.statValue}>{goals.kcal} kcal</Text>
          </View>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {macros.map((m) => (
          <View key={m.label} style={{ gap: 5 }}>
            <View style={s.macroRow}>
              <Text style={s.macroLabel}>{m.label}</Text>
              <Text style={s.macroValue}>
                {Math.round(m.value)} / {m.goal} g
              </Text>
            </View>
            <ProgressBar value={progress(m.value, m.goal)} color={m.color} />
          </View>
        ))}
      </View>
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
});
