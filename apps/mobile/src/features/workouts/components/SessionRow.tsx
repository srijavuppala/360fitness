import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../api/client";
import { ApiError } from "../../../api/http";
import type { WorkoutLog } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { Button, Icon } from "../../../shared/ui/components";

/** A planned or finished session, with Mark done and remove. */
export function SessionRow({
  log,
  onChanged,
}: {
  log: WorkoutLog;
  onChanged(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = log.status === "done";

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.row}>
      {done ? (
        <Icon name="checkmark-circle" size={22} color={c.primary} />
      ) : (
        // Did it without the app? Tick it off in one tap.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tick off ${log.title} as done`}
          hitSlop={10}
          disabled={busy}
          onPress={() =>
            act(() => api.workoutLogs.update(log.id, { status: "done" }))
          }
          style={({ pressed }) => pressed && { opacity: 0.6 }}
        >
          <Icon name="ellipse-outline" size={22} color={c.muted} />
        </Pressable>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title}>{log.title}</Text>
        <Text style={s.meta}>
          {log.minutes} min · {done ? "Done" : "Planned"}
        </Text>
        {error ? <Text style={s.error}>{error}</Text> : null}
      </View>
      {confirm ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Button
            label="Keep"
            kind="ghost"
            small
            onPress={() => setConfirm(false)}
          />
          <Button
            label="Remove"
            kind="danger"
            small
            busy={busy}
            onPress={() => act(() => api.workoutLogs.remove(log.id))}
          />
        </View>
      ) : (
        <>
          {!done && log.refId ? (
            <Button
              label="Start"
              icon="play"
              small
              onPress={() =>
                router.push({
                  pathname: "/session/[id]",
                  params: { id: log.refId as string, logId: log.id },
                })
              }
              accessibilityLabel={`Start ${log.title}`}
            />
          ) : done ? (
            <Button
              label="Undo"
              kind="ghost"
              small
              busy={busy}
              onPress={() =>
                act(() => api.workoutLogs.update(log.id, { status: "planned" }))
              }
              accessibilityLabel={`Mark ${log.title} as not done`}
            />
          ) : (
            <Button
              label="Mark done"
              kind="secondary"
              small
              busy={busy}
              onPress={() =>
                act(() => api.workoutLogs.update(log.id, { status: "done" }))
              }
              accessibilityLabel={`Mark ${log.title} done`}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${log.title}`}
            hitSlop={10}
            onPress={() => setConfirm(true)}
            style={s.trash}
          >
            <Icon name="trash-outline" size={18} color={c.muted} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  title: { fontSize: 15, fontWeight: "600", color: c.text },
  meta: { fontSize: 12, color: c.muted },
  error: { fontSize: 12, color: c.danger },
  trash: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
