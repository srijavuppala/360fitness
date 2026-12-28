import { StyleSheet, Text, View } from "react-native";
import { weekdayShort } from "../../../shared/lib/dates";
import type { Summary } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { Card, CardTitle } from "../../../shared/ui/components";

/** Calories per day this week, against the daily goal line. */
export function WeekChart({
  summary,
  selected,
}: {
  summary: Summary;
  selected: string;
}) {
  const goal = summary.goals.kcal;
  const max = Math.max(goal * 1.25, ...summary.week.days.map((d) => d.kcal));
  const height = 110;
  const goalY = height - (goal / max) * height;
  return (
    <Card>
      <CardTitle>This week</CardTitle>
      <View
        style={[s.chart, { height }]}
        accessible
        accessibilityLabel={summary.week.days
          .map((d) => `${weekdayShort(d.date)} ${d.kcal} calories`)
          .join(", ")}
      >
        <View style={[s.goal, { top: goalY }]} />
        {summary.week.days.map((d) => (
          <View key={d.date} style={s.col}>
            <View
              style={[
                s.bar,
                {
                  height: Math.max(3, (d.kcal / max) * height),
                  backgroundColor:
                    d.date === selected
                      ? c.primary
                      : d.kcal > goal
                        ? c.fat
                        : c.carbs,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={s.labels}>
        {summary.week.days.map((d) => (
          <Text
            key={d.date}
            style={[
              s.day,
              d.date === selected && { color: c.primary, fontWeight: "800" },
            ]}
          >
            {weekdayShort(d.date).charAt(0)}
          </Text>
        ))}
      </View>
      <Text style={s.legend}>
        Line shows your {goal} kcal goal. {summary.week.workoutsDone} of{" "}
        {summary.week.target} workouts done this week.
      </Text>
    </Card>
  );
}

const s = StyleSheet.create({
  chart: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  goal: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: c.muted,
  },
  col: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    height: "100%",
  },
  bar: { width: "70%", borderRadius: 6 },
  labels: { flexDirection: "row", gap: 10 },
  day: { flex: 1, textAlign: "center", fontSize: 12, color: c.muted },
  legend: { fontSize: 12, color: c.muted },
});
