import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors as c } from "../../../shared/ui/theme";

type Macro = { label: string; grams: number; color: string; flagged: boolean };

/**
 * The daily calories in a ring. The ring is split by how many calories come
 * from protein, carbs and fat, one colour each, with the grams listed below.
 */
export function MacroRing({
  kcal,
  proteinG,
  carbsG,
  fatG,
  flagged = [],
  size = 190,
}: {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  flagged?: string[];
  size?: number;
}) {
  const macros: Macro[] = [
    { label: "Protein", grams: proteinG, color: c.protein, flagged: false },
    { label: "Carbs", grams: carbsG, color: c.carbs, flagged: false },
    { label: "Fat", grams: fatG, color: c.fat, flagged: false },
  ].map((m) => ({ ...m, flagged: flagged.includes(m.label.toLowerCase()) }));
  const kcalOf = (m: Macro) => m.grams * (m.label === "Fat" ? 9 : 4);
  const total = macros.reduce((sum, m) => sum + kcalOf(m), 0) || 1;

  const stroke = 16;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const gap = 3; // a small break between colours
  let used = 0;

  return (
    <View style={s.wrap}>
      <View
        style={{ width: size, height: size }}
        accessible
        accessibilityLabel={`${kcal} calories a day: ${proteinG} grams protein, ${carbsG} grams carbs, ${fatG} grams fat`}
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
          {macros.map((m) => {
            const length = (kcalOf(m) / total) * circumference;
            const dash = Math.max(0, length - gap);
            const offset = -used;
            used += length;
            return (
              <Circle
                key={m.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={m.color}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
          })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, s.center]}>
          <Text style={s.kcal}>{kcal.toLocaleString("en-US")}</Text>
          <Text style={s.caption}>kcal a day</Text>
        </View>
      </View>
      <View style={s.legend}>
        {macros.map((m) => (
          <View key={m.label} style={s.item}>
            <View style={[s.dot, { backgroundColor: m.color }]} />
            <Text style={s.grams}>
              {m.grams} g{m.flagged ? "*" : ""}
            </Text>
            <Text style={s.name}>{m.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", gap: 18 },
  center: { alignItems: "center", justifyContent: "center" },
  kcal: { fontSize: 40, fontWeight: "800", color: c.text, letterSpacing: -1 },
  caption: { fontSize: 13, fontWeight: "600", color: c.muted },
  legend: { flexDirection: "row", gap: 24, justifyContent: "center" },
  item: { alignItems: "center", gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  grams: { fontSize: 17, fontWeight: "800", color: c.text },
  name: { fontSize: 13, color: c.muted },
});
