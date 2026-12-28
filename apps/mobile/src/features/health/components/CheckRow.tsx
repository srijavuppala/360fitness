import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "../../../shared/ui/components";
import { colors as c, radius } from "../../../shared/ui/theme";

/** One answer in a "pick all that apply" list, read out as a checkbox. */
export function CheckRow({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        checked && s.rowOn,
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={[s.box, checked && s.boxOn]}>
        {checked ? (
          <Icon name="checkmark" size={16} color={c.onPrimary} />
        ) : null}
      </View>
      <Text style={s.label}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  rowOn: { borderColor: c.primary, backgroundColor: c.sage },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: c.faint,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { borderColor: c.primary, backgroundColor: c.primary },
  label: { flex: 1, fontSize: 15, color: c.text },
});
