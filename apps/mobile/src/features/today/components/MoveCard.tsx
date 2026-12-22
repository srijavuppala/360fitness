import { router } from "expo-router";
import { StyleSheet, Text } from "react-native";
import { progress } from "../../nutrition/logic/nutrition";
import type { Summary } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { ProgressBar } from "../../../shared/ui/components";
import { workoutsLine } from "../logic/summaryLines";
import { TapCard } from "./TapCard";

/** "Move your way": this week's workouts. Tap to open the Train tab. */
export function MoveCard({ summary }: { summary: Summary }) {
  const { week } = summary;
  return (
    <TapCard
      title="Move your way"
      hint="Opens the Train tab"
      onPress={() => router.navigate("/train")}
    >
      <Text style={s.line}>{workoutsLine(week.workoutsDone, week.target)}</Text>
      <ProgressBar value={progress(week.workoutsDone, week.target)} />
    </TapCard>
  );
}

const s = StyleSheet.create({
  line: { fontSize: 15, color: c.muted, fontWeight: "600" },
});
