import { StyleSheet, Text, View } from "react-native";
import { num } from "../logic/nutrition";
import Svg, { Circle } from "react-native-svg";
import { colors as c } from "../../../shared/ui/theme";

/** Ring that fills as calories are eaten, with what's left in the middle. */
export function CalorieRing({
  eaten,
  goal,
  size = 148,
}: {
  eaten: number;
  goal: number;
  size?: number;
}) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const share = goal > 0 ? Math.min(1, eaten / goal) : 0;
  const left = Math.round(goal - eaten);
  const over = left < 0;
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={
        over
          ? `${num(-left)} calories over your goal`
          : `${num(left)} calories left of ${num(goal)}`
      }
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.track}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? c.fat : c.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - share)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, s.center]}>
        <Text style={s.value}>{num(Math.abs(left))}</Text>
        <Text style={s.caption}>{over ? "kcal over" : "kcal left"}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  value: {
    fontSize: 30,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.5,
  },
  caption: { fontSize: 12, color: c.muted, fontWeight: "600" },
});
