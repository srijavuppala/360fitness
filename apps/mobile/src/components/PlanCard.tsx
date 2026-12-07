import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  areasFor,
  musclesOf,
  planMeta,
  type WorkoutPlan,
} from "../lib/workouts";
import { colors as c } from "../theme";
import { BodyFigure } from "./BodyFigure";
import { Button } from "./ui";

/** A workout you can open or put on the selected day. */
export function PlanCard({
  plan,
  onSchedule,
  busy,
}: {
  plan: WorkoutPlan;
  onSchedule(): void;
  busy?: boolean;
}) {
  const muscles = musclesOf(plan.exercises);
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${plan.name}`}
        onPress={() =>
          router.push({ pathname: "/workout/[id]", params: { id: plan.id } })
        }
        style={({ pressed }) => [s.main, pressed && { opacity: 0.7 }]}
      >
        <View style={s.figure}>
          <BodyFigure areas={areasFor(muscles)} height={72} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.name}>{plan.name}</Text>
          <Text style={s.meta}>{planMeta(plan)}</Text>
          <Text style={s.muscles}>{muscles.join(" · ")}</Text>
        </View>
      </Pressable>
      <Button
        label="Schedule"
        icon="add"
        kind="secondary"
        small
        busy={busy}
        onPress={onSchedule}
        accessibilityLabel={`Schedule ${plan.name}`}
      />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: c.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 12,
  },
  main: { flexDirection: "row", gap: 14, alignItems: "center" },
  figure: {
    width: 64,
    height: 80,
    borderRadius: 14,
    backgroundColor: c.background,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 16, fontWeight: "700", color: c.text },
  meta: { fontSize: 13, color: c.muted },
  muscles: { fontSize: 12, color: c.primary, fontWeight: "600" },
});
