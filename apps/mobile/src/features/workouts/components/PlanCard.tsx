import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  activityOf,
  musclesOf,
  planMeta,
  type WorkoutPlan,
} from "../logic/workouts";
import { colors as c, radius, shadow } from "../../../shared/ui/theme";
import { ActivityTile } from "./ActivityTile";
import { Button, Icon } from "../../../shared/ui/components";

/** A workout you can open, start now or put on the selected day. */
export function PlanCard({
  plan,
  onSchedule,
  busy,
  dayName,
  planned,
}: {
  plan: WorkoutPlan;
  onSchedule(): void;
  busy?: boolean;
  /** The selected day, as the button says it: "today" or "Tue". */
  dayName: string;
  /** Already on the plan for that day. */
  planned?: boolean;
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
        <ActivityTile activity={activityOf(plan)} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.name}>{plan.name}</Text>
          <Text style={s.meta}>{planMeta(plan)}</Text>
          <Text style={s.muscles} numberOfLines={1}>
            {muscles.join(" · ")}
          </Text>
        </View>
        <Icon name="chevron-forward" size={18} color={c.faint} />
      </Pressable>
      <View style={s.actions}>
        <View style={{ flex: 1 }}>
          <Button
            label="Start"
            icon="play"
            small
            onPress={() =>
              router.push(`/session/${encodeURIComponent(plan.id)}`)
            }
            accessibilityLabel={`Start ${plan.name}`}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={planned ? "Planned" : `Plan for ${dayName}`}
            icon={planned ? "checkmark" : "calendar-outline"}
            kind="secondary"
            small
            busy={busy}
            disabled={planned}
            onPress={onSchedule}
            accessibilityLabel={
              planned
                ? `${plan.name} is planned for ${dayName}`
                : `Plan ${plan.name} for ${dayName}`
            }
          />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: 16,
    gap: 14,
    boxShadow: shadow.card,
  },
  main: { flexDirection: "row", gap: 14, alignItems: "center" },
  name: {
    fontSize: 16,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.2,
  },
  meta: { fontSize: 13, color: c.muted },
  muscles: { fontSize: 12, color: c.primary, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 10 },
});
