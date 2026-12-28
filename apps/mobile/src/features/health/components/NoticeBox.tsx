import { StyleSheet, Text, View } from "react-native";
import { colors as c, radius } from "../../../shared/ui/theme";

/** A short note on a light highlighted background. */
export function NoticeBox({ children }: { children: string }) {
  return (
    <View style={s.box}>
      <Text style={s.text}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    backgroundColor: c.sage,
    borderRadius: radius.tile,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  text: { fontSize: 14, lineHeight: 20, color: c.primary, fontWeight: "600" },
});
