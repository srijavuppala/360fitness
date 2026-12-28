import { router } from "expo-router";
import { StyleSheet, Text } from "react-native";
import type { Meal } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { mealsLine } from "../logic/summaryLines";
import { TapCard } from "./TapCard";

/** "Your meals": what is logged today. Tap to open the Meals tab. */
export function MealsCard({
  meals,
  isToday,
}: {
  meals: Meal[];
  isToday: boolean;
}) {
  return (
    <TapCard
      title="Your meals"
      hint="Opens the Meals tab"
      onPress={() => router.navigate("/meals")}
    >
      <Text style={s.line}>{mealsLine(meals, isToday)}</Text>
    </TapCard>
  );
}

const s = StyleSheet.create({
  line: { fontSize: 15, color: c.muted, fontWeight: "600" },
});
