import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "../../features/auth/session";
import { colors as c, radius, shadow, space } from "./theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export function Icon({
  name,
  size = 20,
  color = c.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}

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

/** A tab screen: header, then scrolling content on the warm background. */
export function Screen({
  children,
  header = true,
}: {
  children: ReactNode;
  header?: boolean;
}) {
  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {header ? <AppHeader /> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** A modal screen with a title and a close button. */
export function Sheet({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
      <View style={s.sheetHeader}>
        <Text style={s.sheetTitle} accessibilityRole="header">
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={12}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          style={s.close}
        >
          <Icon name="close" size={22} color={c.muted} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={s.sheetBody}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={s.eyebrow}>{children}</Text>;
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text style={s.title} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted = false,
}: {
  children: ReactNode;
  muted?: boolean;
}) {
  return <Text style={[s.body, muted && { color: c.muted }]}>{children}</Text>;
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function CardTitle({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={s.cardTitleRow}>
      <Text style={s.cardTitle} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress(): void;
  kind?: "primary" | "secondary" | "ghost" | "danger";
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  kind = "primary",
  icon,
  disabled,
  busy,
  small,
  accessibilityLabel,
}: ButtonProps) {
  const fg =
    kind === "primary"
      ? c.onPrimary
      : kind === "danger"
        ? c.danger
        : kind === "ghost"
          ? c.primary
          : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        small && s.buttonSmall,
        kind === "primary" && {
          backgroundColor: pressed ? c.primaryPressed : c.primary,
          boxShadow: disabled || busy ? undefined : shadow.button,
        },
        kind === "secondary" && {
          backgroundColor: pressed ? c.border : c.sage,
        },
        kind === "ghost" && {
          backgroundColor: pressed ? c.sage : "transparent",
          paddingHorizontal: 8,
        },
        kind === "danger" && {
          backgroundColor: pressed ? c.dangerSoft : "transparent",
          borderWidth: 1,
          borderColor: c.danger,
        },
        (disabled || busy) && { opacity: 0.5 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Text
            style={[s.buttonText, small && { fontSize: 14 }, { color: fg }]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const content = (
    <Text style={[s.chipText, selected && { color: c.onPrimary }]}>
      {label}
    </Text>
  );
  if (!onPress)
    return (
      <View style={[s.chip, s.chipStatic, selected && s.chipOn]}>
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        s.chip,
        selected && s.chipOn,
        pressed && { opacity: 0.7 },
      ]}
    >
      {content}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  style,
  ...input
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View style={[{ gap: 6 }, style as StyleProp<ViewStyle>]}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor={c.faint}
        accessibilityLabel={label}
        {...input}
        style={[s.input, !!error && { borderColor: c.danger }]}
      />
      {error ? (
        <Text style={s.error}>{error}</Text>
      ) : hint ? (
        <Text style={s.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function ProgressBar({
  value,
  color = c.primary,
}: {
  value: number;
  color?: string;
}) {
  return (
    <View
      style={s.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <View
        style={[
          s.fill,
          { width: `${Math.round(value * 100)}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
}

export function Notice({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <View style={s.notice} accessibilityRole="alert">
      <Text style={s.noticeText}>{children}</Text>
      {onRetry ? (
        <Button label="Try again" kind="ghost" small onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 24, alignItems: "center" }}>
      <ActivityIndicator color={c.primary} />
    </View>
  );
}

export function LinkText({
  label,
  onPress,
}: {
  label: string;
  onPress(): void;
}) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  scroll: {
    padding: space.screen,
    paddingBottom: 40,
    gap: space.gap,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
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
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.screen,
    paddingVertical: 14,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.4,
  },
  close: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  sheetBody: {
    padding: space.screen,
    gap: space.gap,
    paddingBottom: 40,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  footer: {
    padding: space.screen,
    paddingTop: 12,
    gap: 8,
    backgroundColor: c.surface,
    boxShadow: "0px -6px 18px rgba(28, 40, 24, 0.06)",
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: c.muted,
    textTransform: "uppercase",
    marginBottom: -8,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.8,
  },
  body: { fontSize: 15, lineHeight: 22, color: c.text },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: space.card,
    gap: 12,
    boxShadow: shadow.card,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.2,
  },
  button: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: 14 },
  buttonText: { fontSize: 16, fontWeight: "700" },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  chipStatic: { backgroundColor: c.surfaceAlt, borderColor: c.surfaceAlt },
  chipOn: { backgroundColor: c.primary, borderColor: c.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: c.primary },
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  input: {
    minHeight: 48,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    paddingHorizontal: 16,
    fontSize: 16,
    color: c.text,
  },
  error: { fontSize: 13, color: c.danger },
  hint: { fontSize: 13, color: c.muted },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: c.track,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4 },
  notice: {
    backgroundColor: c.dangerSoft,
    borderRadius: radius.field,
    padding: 14,
    gap: 6,
  },
  noticeText: { color: c.danger, fontSize: 14, lineHeight: 20 },
  link: { color: c.primary, fontWeight: "700", fontSize: 14 },
});
