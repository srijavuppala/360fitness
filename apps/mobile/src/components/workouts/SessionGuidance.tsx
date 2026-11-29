import { Pressable, StyleSheet, Text, View } from "react-native";
import { findCatalogExercise } from "../../domain/exercise-catalog";
import { formatWorkoutTime, type WorkoutExercise } from "../../domain/workouts";
import { colors as c } from "../../theme";
import { Icon } from "../ui";
import { ws } from "./shared";

export type Hold = { exerciseId: string; setId: string; startedAt: number };

/** Last-time hint, coach reason, form cue and (for timed moves) a hold timer. */
export function SessionGuidance({
  exercise,
  last,
  note,
  hold,
  now,
  disabled,
  onStartHold,
  onStopHold,
  onCancelHold,
}: {
  exercise: WorkoutExercise;
  last: string | null;
  note: string | null;
  hold: Hold | null;
  now: Date;
  disabled?: boolean;
  onStartHold(setId: string): void;
  onStopHold(): void;
  onCancelHold(): void;
}) {
  const cue = findCatalogExercise(exercise.name)?.cue;
  const next = exercise.sets.findIndex((set) => !set.completed);
  const mine = hold?.exerciseId === exercise.id ? hold : null;
  const holdingElsewhere = !!hold && !mine;
  const elapsed = mine
    ? Math.max(0, Math.floor((now.getTime() - mine.startedAt) / 1000))
    : 0;
  const target = mine
    ? (exercise.sets.find((set) => set.id === mine.setId)?.seconds ?? null)
    : null;
  return (
    <View style={g.box}>
      {last ? (
        <Line icon="time-outline" label={`Last time · ${last}`} />
      ) : (
        <Line
          icon="sparkles-outline"
          label="First time logging this — go by feel and adjust."
        />
      )}
      {note ? <Line icon="trending-up-outline" label={note} accent /> : null}
      {cue ? <Line icon="bulb-outline" label={cue} /> : null}
      {exercise.kind === "duration" && next >= 0 ? (
        mine ? (
          <View style={g.timer} accessibilityLiveRegion="polite">
            <Text style={g.timerLabel}>
              HOLDING · SET{" "}
              {exercise.sets.findIndex((s) => s.id === mine.setId) + 1}
            </Text>
            <Text
              style={[
                g.timerValue,
                target !== null && elapsed >= target && { color: c.accent },
              ]}
              accessibilityLabel={`${elapsed} seconds`}
            >
              {formatWorkoutTime(elapsed)}
            </Text>
            {target ? (
              <Text style={ws.muted}>
                {elapsed >= target
                  ? "Target reached — keep going or stop"
                  : `Target ${target} s`}
              </Text>
            ) : null}
            <View style={ws.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Stop and log ${exercise.name}`}
                disabled={disabled}
                onPress={onStopHold}
                style={[g.primary, disabled && { opacity: 0.5 }]}
              >
                <Icon name="stop" color={c.onAccent} size={18} />
                <Text style={g.primaryText}>Stop & log</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel hold timer"
                onPress={onCancelHold}
                style={g.secondary}
              >
                <Text style={g.secondaryText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Start timer for ${exercise.name} set ${next + 1}`}
            disabled={disabled || holdingElsewhere}
            onPress={() => onStartHold(exercise.sets[next].id)}
            style={[
              g.start,
              (disabled || holdingElsewhere) && { opacity: 0.45 },
            ]}
          >
            <Icon name="play" color={c.accent} size={18} />
            <Text style={g.startText}>Start timer · set {next + 1}</Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
}

function Line({
  icon,
  label,
  accent,
}: {
  icon:
    | "time-outline"
    | "sparkles-outline"
    | "trending-up-outline"
    | "bulb-outline";
  label: string;
  accent?: boolean;
}) {
  return (
    <View style={g.line}>
      <Icon name={icon} size={15} color={accent ? c.accent : c.muted} />
      <Text style={[g.text, accent && { color: c.accent }]}>{label}</Text>
    </View>
  );
}

const g = StyleSheet.create({
  box: { gap: 6, padding: 10, borderRadius: 12, backgroundColor: c.background },
  line: { flexDirection: "row", gap: 7, alignItems: "flex-start" },
  text: { flex: 1, fontSize: 12, lineHeight: 17, color: c.muted },
  start: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.accent,
    backgroundColor: c.surface,
    marginTop: 4,
  },
  startText: { color: c.accent, fontWeight: "700", fontSize: 14 },
  timer: { alignItems: "center", gap: 6, paddingVertical: 10 },
  timerLabel: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: "700",
    color: c.muted,
  },
  timerValue: {
    fontSize: 48,
    fontWeight: "800",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  primary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: c.accent,
  },
  primaryText: { color: c.onAccent, fontWeight: "700" },
  secondary: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.border,
  },
  secondaryText: { color: c.text, fontWeight: "600" },
});
