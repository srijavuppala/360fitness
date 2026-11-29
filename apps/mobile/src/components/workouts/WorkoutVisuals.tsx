import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { workoutStarters } from "../../domain/workout-library";
import type { WorkoutRoutine } from "../../domain/workouts";
import { colors as c } from "../../theme";
import { Copy, Icon } from "../ui";
import { ExerciseFocus, RoutineFocus } from "./WorkoutFocus";

export const workoutArt = [
  require("../../../assets/workouts/home.jpg"),
  require("../../../assets/workouts/gym.jpg"),
  require("../../../assets/workouts/cardio.jpg"),
  require("../../../assets/workouts/mobility.jpg"),
];
export const starterCues = [
  "No weights needed",
  "Bring your dumbbells",
  "Choose your own pace",
  "A little room to stretch",
];

export function WorkoutSteps() {
  return (
    <View
      style={v.steps}
      accessibilityLabel="Choose a workout, log your sets, then finish to save your history"
    >
      {["Choose", "Log sets", "Finish"].map((label, i) => (
        <View key={label} style={v.step}>
          <Text style={v.number}>{i + 1}</Text>
          <Text style={v.stepLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function StarterCard({
  index,
  onPress,
}: {
  index: number;
  onPress(): void;
}) {
  const starter = workoutStarters[index];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Preview ${starter.name}`}
      onPress={onPress}
      style={({ pressed }) => [v.card, pressed && { opacity: 0.75 }]}
    >
      <Image
        source={workoutArt[index]}
        resizeMode="contain"
        accessible={false}
        style={v.art}
      />
      <View style={v.cardCopy}>
        <Text style={v.cardTitle}>{starter.name}</Text>
        <Text style={v.description}>{starterCues[index]}</Text>
        <RoutineFocus exercises={starter.exercises} />
        <Text style={v.detail}>
          {starter.exercises.length}{" "}
          {starter.exercises.length === 1 ? "exercise" : "exercises"} · Preview
          workout →
        </Text>
      </View>
    </Pressable>
  );
}

export function StarterPreview({
  index,
  routine,
}: {
  index: number;
  routine: WorkoutRoutine;
}) {
  return (
    <View style={{ gap: 16 }}>
      <Image
        source={workoutArt[index]}
        resizeMode="contain"
        accessible={false}
        style={v.preview}
      />
      <Copy>
        {starterCues[index]}. Adjust the amounts to suit you while you log.
      </Copy>
      <RoutineFocus exercises={routine.exercises} diagram />
      <Text style={v.cardTitle}>Here’s what’s included</Text>
      {routine.exercises.map((exercise, i) => (
        <View key={exercise.id} style={v.previewRow}>
          <Text style={v.number}>{i + 1}</Text>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={v.stepLabel}>{exercise.name}</Text>
            <ExerciseFocus name={exercise.name} />
            <Text style={v.description}>
              {exercise.kind === "strength"
                ? `${exercise.sets.length} sets · ${exercise.sets[0].reps ?? "Your"} reps each`
                : `${Math.round((exercise.sets[0].seconds ?? 0) / 60)} min · change while logging`}
            </Text>
          </View>
        </View>
      ))}
      <Copy muted style={{ fontSize: 12 }}>
        Starting also saves this as a reusable routine. These are editable
        examples.
      </Copy>
    </View>
  );
}

export function WorkoutLoggingHelp({
  unit,
  timedOnly = false,
}: {
  unit: "kg" | "lb";
  timedOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={v.help}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="How do I log a set?"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={v.helpToggle}
      >
        <Icon name="help-circle-outline" color={c.accent} size={21} />
        <Text style={[v.stepLabel, { flex: 1 }]}>How do I log a set?</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={18} />
      </Pressable>
      {open ? (
        <View style={{ gap: 12 }}>
          <Copy muted>
            {timedOnly
              ? "A set is one round of an exercise. For timed activities, log how long you moved."
              : "A set is one round of an exercise. Reps are how many times you repeat it."}
          </Copy>
          <View style={v.example}>
            <Text style={v.exampleLabel}>EXAMPLE · ONE SET</Text>
            <View style={v.exampleRow}>
              <Text style={v.exampleValue}>
                {timedOnly ? "60 sec" : "10 reps"}
              </Text>
              {!timedOnly ? <Text style={v.exampleValue}>5 {unit}</Text> : null}
              <Text style={v.exampleDone}>✓ Done</Text>
            </View>
          </View>
          <Copy muted>
            {timedOnly
              ? "60 seconds = 1 minute. Enter your actual seconds, then tap Done. Finish workout saves your completed sets to History."
              : "Enter what you did, then tap Done. Weight is optional for bodyweight exercises. For timed exercises, enter seconds. Finish workout saves your completed sets to History."}
          </Copy>
        </View>
      ) : (
        <Text style={v.description}>
          {timedOnly
            ? "Enter how many seconds you did, then tap Done."
            : "Enter your reps and optional weight, then tap Done."}
        </Text>
      )}
    </View>
  );
}

const v = StyleSheet.create({
  steps: { flexDirection: "row", gap: 8, paddingVertical: 6 },
  step: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  number: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: c.accentSoft,
    textAlign: "center",
    lineHeight: 24,
    color: c.accent,
    fontWeight: "700",
    fontSize: 12,
  },
  stepLabel: { color: c.text, fontWeight: "600", fontSize: 13, flexShrink: 1 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 18,
    overflow: "hidden",
    minHeight: 120,
  },
  art: { width: 112, height: 120, backgroundColor: "#F9F0DE" },
  cardCopy: { flex: 1, padding: 13, gap: 6 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: c.text },
  description: { fontSize: 13, color: c.muted, lineHeight: 19 },
  detail: { fontSize: 12, color: c.accent, fontWeight: "600", lineHeight: 18 },
  preview: {
    width: "100%",
    height: 200,
    backgroundColor: "#FBF4E6",
    borderRadius: 16,
  },
  previewRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  help: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    gap: 10,
  },
  helpToggle: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    minHeight: 28,
  },
  example: {
    padding: 12,
    backgroundColor: c.background,
    borderRadius: 12,
    gap: 10,
  },
  exampleLabel: {
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: "700",
    color: c.muted,
  },
  exampleRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    flexWrap: "wrap",
  },
  exampleValue: {
    padding: 10,
    backgroundColor: c.surface,
    borderRadius: 8,
    color: c.text,
    fontWeight: "600",
  },
  exampleDone: {
    padding: 10,
    backgroundColor: c.accentSoft,
    borderRadius: 8,
    color: c.accent,
    fontWeight: "700",
  },
});
