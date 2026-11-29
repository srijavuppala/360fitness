import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useApp } from "../../data/store";
import { emptyWorkouts, type WorkoutData } from "../../domain/workouts";
import { colors as c } from "../../theme";
import { Copy, Icon } from "../ui";

export function useWorkoutActions() {
  const { state, update, saving } = useApp();
  const [error, setError] = useState("");
  async function run(change: (data: WorkoutData) => WorkoutData) {
    setError("");
    try {
      await update((previous) => ({
        ...previous,
        workouts: change(previous.workouts ?? emptyWorkouts()),
      }));
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Couldn’t save on this device. Please try again.",
      );
      return false;
    }
  }
  return {
    data: state.workouts ?? emptyWorkouts(),
    run,
    saving,
    error,
    setError,
  };
}
export function useWorkoutClock(interval = 1000, refreshKey?: unknown) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const immediate = setTimeout(refresh, 0);
    const timer = setInterval(refresh, interval);
    const subscription = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      clearTimeout(immediate);
      subscription.remove();
    };
  }, [interval, refreshKey]);
  return now;
}
export function WorkoutHeading({
  title,
  subtitle,
  back = true,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
}) {
  return (
    <View style={ws.heading}>
      <View style={ws.row}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to my plan"
            style={ws.iconButton}
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)/plan")
            }
          >
            <Icon name="arrow-back" />
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" style={ws.title}>
          {title}
        </Text>
      </View>
      {subtitle ? <Copy muted>{subtitle}</Copy> : null}
    </View>
  );
}
export function SmallButton({
  children,
  onPress,
  disabled,
  danger,
  selected,
  label,
}: {
  children: string;
  onPress(): void;
  disabled?: boolean;
  danger?: boolean;
  selected?: boolean;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? children}
      accessibilityState={{ disabled: !!disabled, selected }}
      aria-pressed={selected}
      disabled={disabled}
      onPress={onPress}
      style={[
        ws.smallButton,
        selected && { backgroundColor: c.accentSoft, borderColor: c.accent },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={[ws.smallText, danger && { color: c.danger }]}>
        {children}
      </Text>
    </Pressable>
  );
}
export function DateLabel({ date }: { date: string }) {
  return (
    <Text style={ws.label}>
      {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      })}
    </Text>
  );
}
export const ws = StyleSheet.create({
  heading: { gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  title: { fontSize: 26, fontWeight: "700", color: c.text, flexShrink: 1 },
  name: { fontSize: 18, fontWeight: "600", color: c.text, flexShrink: 1 },
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  smallButton: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: "center",
    justifyContent: "center",
  },
  smallText: { color: c.accent, fontSize: 13, fontWeight: "600" },
  card: {
    backgroundColor: c.surface,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    gap: 12,
  },
  banner: {
    backgroundColor: c.accentSoft,
    padding: 18,
    borderRadius: 20,
    gap: 12,
  },
  tabs: { flexDirection: "row", gap: 8 },
  muted: { fontSize: 12, lineHeight: 18, color: c.muted },
  metric: {
    fontSize: 32,
    color: c.accent,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
