import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors as c, radius } from "../../../shared/ui/theme";
import { Icon } from "../../../shared/ui/components";

/**
 * A number with − and + buttons beside it, so people can tap instead of
 * typing. Typing still works; a value outside the range shows a gentle note
 * and is not kept.
 */
export function NumberStepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  hint,
}: {
  label: string;
  value: number;
  onChange(n: number): void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
}) {
  const [text, setText] = useState(String(value));
  const [error, setError] = useState<string | null>(null);
  // When the value changes from outside (a button, a unit switch), show it.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(String(value));
    setError(null);
  }

  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, Math.round(n * 10) / 10));
    setError(null);
    onChange(next);
  };
  const typed = (t: string) => {
    setText(t);
    const cleaned = t.trim();
    if (!/^\d{1,3}(\.\d)?$/.test(cleaned)) {
      setError(cleaned ? "Use a number" : null);
      return;
    }
    const n = Number(cleaned);
    if (n < min || n > max) {
      setError(`Between ${min} and ${max}`);
      return;
    }
    setError(null);
    onChange(n);
  };
  const name = label.toLowerCase();

  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Less ${name}`}
          disabled={value <= min}
          onPress={() => set(value - step)}
          hitSlop={6}
          style={({ pressed }) => [
            s.btn,
            value <= min && { opacity: 0.4 },
            pressed && { opacity: 0.6 },
          ]}
        >
          <Icon name="remove" size={22} color={c.primary} />
        </Pressable>
        <View style={[s.box, !!error && { borderColor: c.danger }]}>
          <TextInput
            accessibilityLabel={label}
            value={text}
            onChangeText={typed}
            onBlur={() => {
              setText(String(value));
              setError(null);
            }}
            keyboardType="decimal-pad"
            style={s.input}
            selectTextOnFocus
          />
          {unit ? <Text style={s.unit}>{unit}</Text> : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More ${name}`}
          disabled={value >= max}
          onPress={() => set(value + step)}
          hitSlop={6}
          style={({ pressed }) => [
            s.btn,
            value >= max && { opacity: 0.4 },
            pressed && { opacity: 0.6 },
          ]}
        >
          <Icon name="add" size={22} color={c.primary} />
        </Pressable>
      </View>
      {error ? (
        <Text style={s.error}>{error}</Text>
      ) : hint ? (
        <Text style={s.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  btn: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.sage,
  },
  box: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: c.text,
    textAlign: "center",
    minWidth: 40,
  },
  unit: { fontSize: 14, color: c.muted },
  error: { fontSize: 13, color: c.danger },
  hint: { fontSize: 13, color: c.muted },
});
