import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, Icon } from "../../../shared/ui/components";
import { colors as c } from "../../../shared/ui/theme";

/** A summary card on Today that opens another tab when tapped. */
export function TapCard({
  title,
  hint,
  onPress,
  children,
}: {
  title: string;
  hint: string;
  onPress(): void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      onPress={onPress}
      style={({ pressed }) => (pressed ? s.pressed : undefined)}
    >
      <Card>
        <View style={s.head}>
          <Text style={s.title} accessibilityRole="header">
            {title}
          </Text>
          <Icon name="chevron-forward" size={20} color={c.muted} />
        </View>
        {children}
      </Card>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pressed: { opacity: 0.7 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 18, fontWeight: "800", color: c.text },
});
