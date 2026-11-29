import { memo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { bodyMapParts } from "../../domain/workout-body-map";
import type { BodyArea } from "../../domain/workout-focus";
import {
  findCatalogExercise,
  muscleArea,
  type Muscle,
} from "../../domain/exercise-catalog";
import { exerciseMuscles } from "../../domain/workout-coach";
import { colors as c } from "../../theme";
import { Icon, type IconName } from "../ui";

export const coachColors = {
  ready: c.accent,
  recovering: "#C99A2E",
  fatigued: c.danger,
  idle: "#DDE2D7",
  push: "#B5654A",
  pull: "#456989",
  legs: "#426B3D",
  core: "#8A6FA8",
};
export function recoveryColor(percent: number) {
  return percent >= 90
    ? coachColors.ready
    : percent >= 50
      ? coachColors.recovering
      : coachColors.fatigued;
}

export const ProgressRing = memo(function ProgressRing({
  progress,
  size = 64,
  stroke = 7,
  color = c.accent,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const value = Math.max(0, Math.min(1, progress));
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        style={StyleSheet.absoluteFill}
        aria-hidden={true}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.elevated}
          strokeWidth={stroke}
          fill="none"
        />
        {value > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${length} ${length}`}
            strokeDashoffset={length * (1 - value)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
});

/** Front/back schematic figure; `fill` decides each area's colour. */
export const BodyFigure = memo(function BodyFigure({
  side,
  fill,
  width = 100,
}: {
  side: "front" | "back";
  fill: Partial<Record<BodyArea, string>>;
  width?: number;
}) {
  return (
    <Svg
      viewBox="0 0 120 240"
      width={width}
      height={width * 2}
      aria-hidden={true}
    >
      <Circle cx={60} cy={21} r={15} fill={coachColors.idle} />
      {bodyMapParts
        .filter((part) => !part.side || part.side === side)
        .map((part, i) => (
          <Path
            key={i}
            d={part.d}
            fill={(part.area && fill[part.area]) || coachColors.idle}
            stroke="#F8FAF3"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ))}
    </Svg>
  );
});

const backSide: Muscle[] = ["back", "glutes", "hamstrings"];
/** Small card thumbnail: body area highlight + movement icon. */
export const ExerciseThumb = memo(function ExerciseThumb({
  name,
  size = 64,
}: {
  name: string;
  size?: number;
}) {
  const load = exerciseMuscles(name);
  const fill: Partial<Record<BodyArea, string>> = {};
  for (const m of load.secondary) fill[muscleArea[m]] = "#A9BE95";
  for (const m of load.primary) fill[muscleArea[m]] = c.accent;
  const side = load.primary.some((m) => backSide.includes(m))
    ? "back"
    : "front";
  const icon = (findCatalogExercise(name)?.icon ??
    "barbell-outline") as IconName;
  return (
    <View
      style={[t.thumb, { width: size, height: size * 1.15 }]}
      accessible={false}
    >
      <BodyFigure side={side} fill={fill} width={size * 0.5} />
      <View style={t.badge}>
        <Icon name={icon} size={13} color={c.onAccent} />
      </View>
    </View>
  );
});

export function StatTile({
  icon,
  label,
  value,
  detail,
}: {
  icon: IconName;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <View
      style={t.tile}
      accessible
      accessibilityLabel={`${label}: ${value}${detail ? `, ${detail}` : ""}`}
    >
      <View style={t.tileIcon}>
        <Icon name={icon} size={18} color={c.accent} />
      </View>
      <Text style={t.tileLabel}>{label}</Text>
      <Text style={t.tileValue}>{value}</Text>
      {detail ? <Text style={t.tileDetail}>{detail}</Text> : null}
    </View>
  );
}

export function Chip({
  icon,
  label,
  onPress,
  accessibilityLabel,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const content = (
    <>
      {icon ? <Icon name={icon} size={15} color={c.accent} /> : null}
      <Text style={t.chipText}>{label}</Text>
      {onPress ? <Icon name="chevron-down" size={14} color={c.muted} /> : null}
    </>
  );
  if (!onPress) return <View style={t.chip}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [t.chip, pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

export const t = StyleSheet.create({
  thumb: {
    borderRadius: 14,
    backgroundColor: "#F1F4E9",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  badge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    backgroundColor: c.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 4,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  tileLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    fontWeight: "700",
    color: c.muted,
    textTransform: "uppercase",
  },
  tileValue: {
    fontSize: 22,
    fontWeight: "700",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  tileDetail: { fontSize: 12, color: c.muted },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  chipText: { color: c.text, fontWeight: "600", fontSize: 13 },
});
