import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { bodyMapParts } from "../../domain/workout-body-map";
import {
  bodyAreas,
  focusLabel,
  routineFocus,
} from "../../domain/workout-focus";
import { colors as c } from "../../theme";

export function ExerciseFocus({ name }: { name: string }) {
  return <Text style={f.label}>Targets: {focusLabel({ name })}</Text>;
}
export function RoutineFocus({
  exercises,
  diagram = false,
}: {
  exercises: readonly { name: string }[];
  diagram?: boolean;
}) {
  const focus = routineFocus(exercises);
  if (!diagram)
    return (
      <Text style={f.label}>
        Focus: {focus.summary}
        {focus.unspecified && focus.areas.length
          ? " · Some targets unspecified"
          : ""}
      </Text>
    );
  return (
    <View style={f.panel}>
      <Text style={f.title}>Where you’ll focus</Text>
      <Text style={f.summary}>{focus.summary}</Text>
      {focus.areas.length ? (
        <>
          <View style={f.figures} accessible={false}>
            {(["front", "back"] as const).map((side) => (
              <View key={side} style={f.figure}>
                <Svg
                  viewBox="0 0 120 240"
                  width={100}
                  height={200}
                aria-hidden={true}
                >
                  <Circle cx={60} cy={21} r={15} fill="#DDE2D7" />
                  {bodyMapParts
                    .filter((part) => !part.side || part.side === side)
                    .map((part, i) => (
                      <Path
                        key={i}
                        d={part.d}
                        fill={
                          part.area && focus.areas.includes(part.area)
                            ? c.accent
                            : "#DDE2D7"
                        }
                        stroke="#F8FAF3"
                        strokeWidth={2}
                        strokeLinejoin="round"
                      />
                    ))}
                </Svg>
                <Text style={f.caption}>
                  {side === "front" ? "Front" : "Back"}
                </Text>
              </View>
            ))}
          </View>
          <View style={f.chips}>
            {focus.areas.map((area) => (
              <Text key={area} style={f.chip}>
                {bodyAreas[area]}
              </Text>
            ))}
          </View>
          <Text style={f.note}>
            Green shows the focus areas. A simple guide, not an intensity
            rating.
          </Text>
        </>
      ) : null}
      {focus.unspecified ? (
        <Text style={f.note}>
          {focus.unspecified}{" "}
          {focus.unspecified === 1 ? "exercise has" : "exercises have"} no
          specific target listed. Use a recognized movement name to show its
          focus.
        </Text>
      ) : null}
    </View>
  );
}
const f = StyleSheet.create({
  label: { color: c.accent, fontSize: 12, lineHeight: 19, fontWeight: "600" },
  panel: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#F1F4E9",
    gap: 10,
    borderWidth: 1,
    borderColor: c.border,
  },
  title: { color: c.text, fontSize: 16, fontWeight: "700" },
  summary: { color: c.accent, fontSize: 13, fontWeight: "600" },
  figures: { flexDirection: "row", justifyContent: "center", gap: 24 },
  figure: { alignItems: "center", gap: 4 },
  caption: { color: c.muted, fontSize: 11 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    backgroundColor: c.accent,
    color: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 11,
    fontWeight: "600",
  },
  note: { color: c.muted, fontSize: 12, lineHeight: 18 },
});
