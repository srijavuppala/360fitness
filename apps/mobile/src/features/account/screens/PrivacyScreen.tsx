import { router } from "expo-router";
import { useState } from "react";
import { Platform, Share, StyleSheet, Text, View } from "react-native";
import {
  Body,
  Button,
  Card,
  CardTitle,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { api, DEMO_MODE } from "../../../api/client";
import { ApiError } from "../../../api/http";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";
import { fileNameFor, readableAction } from "../logic/privacy";
import { refreshGoal } from "../../health/refreshGoal";

/** Saves the JSON as a file in a browser, or opens the share sheet on a phone. */
async function deliver(json: string) {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = fileNameFor(new Date());
    link.click();
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ message: json, title: fileNameFor(new Date()) });
}

export default function PrivacyScreen() {
  const activity = useLoader(() => api.account.activity({ limit: 10 }));
  const health = useLoader(() => api.health.get());
  const [busy, setBusy] = useState<"export" | "health" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "export" | "health", work: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "That didn't work. Try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  const download = () =>
    run("export", async () => {
      await deliver(JSON.stringify(await api.account.exportData(), null, 2));
      setMessage("Your data file is ready.");
    });

  const removeHealth = () =>
    run("health", async () => {
      await api.health.remove();
      health.reload();
      try {
        // Like the Health screen: a goal worked out from the plan goes back
        // to the general estimate once the health answers are gone.
        await refreshGoal(null);
      } catch {
        setError(
          "Your health answers were removed, but your goal couldn't be updated. Open Your goal and save it again.",
        );
        return;
      }
      setMessage(
        "Your health answers were removed. Your goals, meals and workouts stay.",
      );
    });

  const events = activity.data?.items ?? [];
  return (
    <Sheet title="Privacy and your data">
      <Body>
        You decide what we keep. You can download everything we store about you,
        remove your health answers, or delete your account at any time.
      </Body>
      {message ? <Notice>{message}</Notice> : null}
      {error ? <Notice>{error}</Notice> : null}

      <Card>
        <CardTitle>What we store</CardTitle>
        <Body muted>
          {DEMO_MODE
            ? "Your name, email, goals, health answers, meals and workouts. In this demo they stay in this browser and are not sent anywhere."
            : "Your name, email, goals, health answers, meals and workouts. Names, emails, notes and health answers are encrypted on our server. We don't sell your data or use it for ads."}
        </Body>
      </Card>

      <Card>
        <CardTitle>Download my data</CardTitle>
        <Body muted>
          A single file with your account, goals, health answers, meals and
          workouts.
        </Body>
        <Button
          label="Download my data"
          kind="secondary"
          icon="download-outline"
          onPress={download}
          busy={busy === "export"}
        />
      </Card>

      <Card>
        <CardTitle>Health information</CardTitle>
        <Body muted>
          {health.data
            ? "You shared health answers. Removing them also withdraws your consent. Your daily goal goes back to a general estimate."
            : "You haven't shared any health answers."}
        </Body>
        {health.data ? (
          <Button
            label="Remove my health information"
            kind="secondary"
            icon="trash-outline"
            onPress={removeHealth}
            busy={busy === "health"}
          />
        ) : null}
      </Card>

      <Card>
        <CardTitle>Who opened my record</CardTitle>
        {activity.error ? (
          <Notice onRetry={activity.reload}>{activity.error}</Notice>
        ) : events.length === 0 ? (
          <Body muted>Nothing yet. Only you have opened your record.</Body>
        ) : (
          <View style={s.list}>
            {events.map((e, i) => (
              <View key={`${e.at}-${i}`} style={s.item}>
                <Text style={s.itemTitle}>{readableAction(e.action)}</Text>
                <Text style={s.itemMeta}>
                  {new Date(e.at).toLocaleString()} · by {e.by}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Button
        label="Delete my account"
        kind="danger"
        onPress={() => router.push("/account")}
      />
    </Sheet>
  );
}

const s = StyleSheet.create({
  list: { gap: 10 },
  item: { gap: 2 },
  itemTitle: { fontSize: 15, fontWeight: "600", color: c.text },
  itemMeta: { fontSize: 13, color: c.muted },
});
