import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "../../../shared/ui/components";
import { colors as c } from "../../../shared/ui/theme";
import { useSession } from "../../auth/session";

/** Leaf mark, app name and the avatar that opens More. */
export function AppHeader() {
  const { user } = useSession();
  const initial = (user?.name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <View style={s.header}>
      <View style={s.brand}>
        <View style={s.leaf}>
          <Icon name="leaf" size={16} color={c.onPrimary} />
        </View>
        <Text style={s.brandText}>360 fitness</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open your account"
        onPress={() => router.navigate("/more")}
        style={s.avatar}
      >
        <Text style={s.avatarText}>{initial}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  leaf: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontSize: 17,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.3,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: c.primary, fontWeight: "700", fontSize: 15 },
});
