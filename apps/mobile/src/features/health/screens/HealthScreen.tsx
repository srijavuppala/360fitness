import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Body,
  Button,
  Field,
  Loading,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { api, DEMO_MODE } from "../../../api/client";
import { ApiError } from "../../../api/http";
import type { HealthAnswers, HealthProfile } from "../../../api/types";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";
import { CheckRow } from "../components/CheckRow";
import { NoticeBox } from "../components/NoticeBox";
import {
  answersFrom,
  conditionOptions,
  OTHER_CONDITION,
  OTHER_MAX_LENGTH,
  toggleCondition,
  type Condition,
} from "../logic/health";
import {
  CONSENT_DEMO,
  CONSENT_SERVER,
  HEALTH_INTRO,
  HEALTH_NOTICE,
} from "../logic/healthCopy";
import { goalsAfterHealthChange } from "../logic/healthGoal";

export default function HealthScreen() {
  const { data, error, reload } = useLoader(() => api.health.get());
  if (data !== undefined) return <HealthForm initial={data} />;
  return (
    <Sheet title="Health conditions">
      {error ? <Notice onRetry={reload}>{error}</Notice> : <Loading />}
    </Sheet>
  );
}

/**
 * When the goal was worked out from a plan, work it out again with the new
 * answers, so Today shows the right numbers straight away.
 */
async function refreshGoal(health: HealthAnswers | null) {
  const goals = await api.goals.get();
  const next = goalsAfterHealthChange(goals, health);
  if (next) await api.goals.save(next);
}

function HealthForm({ initial }: { initial: HealthProfile | null }) {
  const [selected, setSelected] = useState<Condition[]>(
    initial?.conditions ?? [],
  );
  const [note, setNote] = useState(initial?.conditionOther ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);

  const run = async (
    kind: "save" | "remove",
    action: () => Promise<HealthAnswers | null>,
  ) => {
    setBusy(kind);
    setErrors({});
    setFormError(null);
    let saved: HealthAnswers | null;
    try {
      saved = await action();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        setFormError(e.message);
      } else
        setFormError(
          kind === "save"
            ? "Couldn’t save your answers."
            : "Couldn’t remove your answers.",
        );
      setBusy(null);
      return;
    }
    try {
      await refreshGoal(saved);
      router.back();
    } catch {
      setFormError(
        "Your answers were saved, but your goal couldn’t be updated. Open Your goal and save it again.",
      );
      setBusy(null);
    }
  };

  const save = () =>
    run("save", () => api.health.save(answersFrom(selected, note)));
  const remove = () =>
    run("remove", async () => {
      await api.health.remove();
      return null;
    });

  return (
    <Sheet
      title="Health conditions"
      footer={
        <View style={{ gap: 10 }}>
          <Button
            label="Save"
            onPress={save}
            busy={busy === "save"}
            disabled={selected.length === 0 || busy !== null}
          />
          {initial ? (
            <Button
              label="Remove my health information"
              kind="ghost"
              onPress={remove}
              busy={busy === "remove"}
              disabled={busy !== null}
            />
          ) : null}
        </View>
      }
    >
      <Body>{HEALTH_INTRO}</Body>
      <NoticeBox>{HEALTH_NOTICE}</NoticeBox>
      <Text style={s.heading} accessibilityRole="header">
        Do any of these apply to you?
      </Text>
      <Text style={s.hint}>Pick all that apply. You can skip this.</Text>
      <View style={{ gap: 8 }} accessibilityLabel="Health conditions">
        {conditionOptions.map((option) => (
          <CheckRow
            key={option}
            label={option}
            checked={selected.includes(option)}
            onPress={() => setSelected(toggleCondition(selected, option))}
          />
        ))}
      </View>
      {errors.conditions ? (
        <Text style={s.error}>{errors.conditions}</Text>
      ) : null}
      {selected.includes(OTHER_CONDITION) ? (
        <Field
          label="Other condition (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={OTHER_MAX_LENGTH}
          autoComplete="off"
          autoCorrect={false}
          error={errors.conditionOther}
          hint={`Up to ${OTHER_MAX_LENGTH} characters.`}
        />
      ) : null}
      <Text style={s.consent}>{DEMO_MODE ? CONSENT_DEMO : CONSENT_SERVER}</Text>
      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  consent: { fontSize: 12, color: c.muted, lineHeight: 17 },
  hint: { fontSize: 13, color: c.muted, lineHeight: 18 },
  error: { fontSize: 13, color: c.danger },
});
