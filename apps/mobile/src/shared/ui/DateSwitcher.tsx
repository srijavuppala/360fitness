import { Pressable, StyleSheet, Text, View } from "react-native";
import { addDays, dayLabel, today } from "../lib/dates";
import { colors as c } from "./theme";
import { Icon } from "./components";

/** "< Today, Dec 7 >" pill. Tapping the label jumps back to today. */
export function DateSwitcher({
  day,
  onChange,
}: {
  day: string;
  onChange(day: string): void;
}) {
  return (
    <View style={s.pill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous day"
        hitSlop={8}
        onPress={() => onChange(addDays(day, -1))}
        style={s.arrow}
      >
        <Icon name="chevron-back" size={18} color={c.primary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${dayLabel(day)}. Go to today`}
        onPress={() => onChange(today())}
      >
        <Text style={s.label}>{dayLabel(day)}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next day"
        hitSlop={8}
        onPress={() => onChange(addDays(day, 1))}
        style={s.arrow}
      >
        <Icon name="chevron-forward" size={18} color={c.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  arrow: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: c.text,
    minWidth: 110,
    textAlign: "center",
  },
});
