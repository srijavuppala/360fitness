import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { colors as c } from "../../../shared/ui/theme";

type Side = "front" | "back";

/** Simple body outline (the repo's own body-map geometry). Highlights are a guide, not an intensity chart. */
const parts: { area?: string; side?: Side; d: string }[] = [
  { d: "M51 36h18v14H51z" },
  {
    area: "shoulders",
    d: "M49 44Q29 43 24 61L39 68 48 57z M71 44Q91 43 96 61L81 68 72 57z",
  },
  {
    area: "arms",
    d: "M24 63L38 69 32 96 25 119Q22 126 16 122L14 118 20 90z M96 63L82 69 88 96 95 119Q98 126 104 122L106 118 100 90z",
  },
  {
    area: "chest",
    side: "front",
    d: "M48 46L60 50 72 46 81 66 77 86 60 82 43 86 39 66z",
  },
  {
    area: "core",
    side: "front",
    d: "M43 87L60 84 77 87 74 107 79 121 60 130 41 121 46 107z",
  },
  {
    area: "back",
    side: "back",
    d: "M48 46L60 50 72 46 81 66 75 91 60 106 45 91 39 66z",
  },
  {
    side: "back",
    d: "M45 94L60 108 75 94 74 110 79 121 60 130 41 121 46 110z",
  },
  { side: "front", d: "M41 123L60 132 79 123 81 140 60 147 39 140z" },
  {
    area: "glutes",
    side: "back",
    d: "M41 123L60 129 79 123 81 142Q68 153 60 144 52 153 39 142z",
  },
  {
    area: "thighs",
    d: "M39 145L58 150 56 182 43 184Q37 165 39 145z M81 145L62 150 64 182 77 184Q83 165 81 145z",
  },
  {
    area: "calves",
    d: "M43 187L56 185 54 207 51 222 43 222 40 204z M77 187L64 185 66 207 69 222 77 222 80 204z",
  },
  { d: "M43 224h9l1 8H35v-4z M68 224h9l8 4v4H67z" },
];

const backOnly = new Set(["back", "glutes"]);

export function BodyFigure({
  areas,
  side,
  height = 120,
}: {
  areas: string[];
  side?: Side;
  height?: number;
}) {
  // With no side given, face the way that shows the most of the work.
  const view: Side =
    side ??
    (areas.length && areas.every((a) => backOnly.has(a)) ? "back" : "front");
  const lit = new Set(areas);
  return (
    <Svg viewBox="0 0 120 240" width={height / 2} height={height} aria-hidden>
      <Circle cx={60} cy={21} r={15} fill={c.figure} />
      {parts
        .filter((p) => !p.side || p.side === view)
        .map((p, i) => (
          <Path
            key={i}
            d={p.d}
            fill={p.area && lit.has(p.area) ? c.primary : c.figure}
            stroke={c.surface}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ))}
    </Svg>
  );
}

/** Front and back side by side, for the workout detail screen. */
export function BodyFigures({ areas }: { areas: string[] }) {
  return (
    <View style={s.row} accessible={false}>
      {(["front", "back"] as const).map((side) => (
        <View key={side} style={s.col}>
          <BodyFigure areas={areas} side={side} height={150} />
          <Text style={s.caption}>{side === "front" ? "Front" : "Back"}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 28 },
  col: { alignItems: "center", gap: 4 },
  caption: { fontSize: 11, color: c.muted },
});
