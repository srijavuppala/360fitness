import { router } from "expo-router";
import { AppHeader } from "../components/AppHeader";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Body,
  Button,
  Card,
  CardTitle,
  Eyebrow,
  Field,
  LinkText,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { api, DEMO_MODE } from "../../../api/client";
import { ApiError } from "../../../api/http";
import { useSession } from "../../auth/session";
import { num } from "../../nutrition/logic/nutrition";
import { conditionsLine } from "../../health/logic/health";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";

export default function MoreScreen() {
  const { user, setUser, signOut } = useSession();
  const goals = useLoader(() => api.goals.get());
  const health = useLoader(() => api.health.get());
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const saveName = async () => {
    setBusy(true);
    setError(null);
    try {
      setUser(await api.account.update({ name: name.trim() }));
      setEditing(false);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? (e.fields.name ?? e.message)
          : "Couldn't save your name.",
      );
    } finally {
      setBusy(false);
    }
  };

  const g = goals.data;
  return (
    <Screen header={<AppHeader />}>
      <Eyebrow>Settings</Eyebrow>
      <Title>More</Title>

      <Card>
        <CardTitle
          right={
            editing ? null : (
              <LinkText label="Edit" onPress={() => setEditing(true)} />
            )
          }
        >
          Your profile
        </CardTitle>
        {editing ? (
          <>
            <Field
              label="First name"
              value={name}
              onChangeText={setName}
              error={error ?? undefined}
            />
            <View style={s.row}>
              <Button
                label="Cancel"
                kind="ghost"
                onPress={() => {
                  setEditing(false);
                  setName(user?.name ?? "");
                  setError(null);
                }}
              />
              <Button label="Save" onPress={saveName} busy={busy} />
            </View>
          </>
        ) : (
          <>
            <Text style={s.value}>{user?.name}</Text>
            <Text style={s.muted}>{user?.email}</Text>
          </>
        )}
      </Card>

      <Card>
        <CardTitle
          right={
            <LinkText
              label="Edit goals"
              onPress={() => router.push("/goals")}
            />
          }
        >
          Your goals
        </CardTitle>
        {goals.error ? (
          <Notice onRetry={goals.reload}>{goals.error}</Notice>
        ) : null}
        {g ? (
          <>
            <Text style={s.value}>{num(g.kcal)} kcal a day</Text>
            <Text style={s.muted}>
              Protein {g.proteinG} g · Carbs {g.carbsG} g · Fat {g.fatG} g
            </Text>
            <Text style={s.muted}>{g.workoutsPerWeek} workouts a week</Text>
            {g.note ? <Text style={s.note}>Note: {g.note}</Text> : null}
          </>
        ) : null}
      </Card>

      <Card>
        <CardTitle
          right={
            <LinkText
              label={health.data ? "Edit" : "Add"}
              onPress={() => router.push("/health")}
            />
          }
        >
          Health conditions
        </CardTitle>
        {health.error ? (
          <Notice onRetry={health.reload}>{health.error}</Notice>
        ) : null}
        {health.data !== undefined ? (
          <>
            <Text style={s.value}>{conditionsLine(health.data)}</Text>
            <Text style={s.muted}>
              Optional. Helps us show when a general goal may not suit you.
            </Text>
          </>
        ) : null}
      </Card>

      <Card>
        <CardTitle>About your data</CardTitle>
        <Body muted>
          {DEMO_MODE
            ? "This is a demo. Your account, goals, health conditions, meals and workouts stay in this browser on this device and are not sent anywhere. Clearing the browser's data removes them. Use made-up data only: the demo is not set up for medical records (HIPAA)."
            : "Your account, goals, health conditions, meals and workouts are saved on your 360 Fitness server so you can see them on any phone you sign in on. Nothing is shared with anyone else. This early version is for testing and is not yet set up for medical records (HIPAA)."}
        </Body>
      </Card>

      <Button
        label="Privacy and your data"
        kind="secondary"
        icon="shield-checkmark-outline"
        onPress={() => router.push("/privacy")}
      />
      <Button
        label="Sign out"
        kind="secondary"
        icon="log-out-outline"
        onPress={() => void signOut()}
      />
      <Button
        label="Delete account"
        kind="danger"
        onPress={() => router.push("/account")}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
  value: { fontSize: 17, fontWeight: "700", color: c.text },
  muted: { fontSize: 14, color: c.muted },
  note: { fontSize: 14, color: c.text, lineHeight: 20 },
});
