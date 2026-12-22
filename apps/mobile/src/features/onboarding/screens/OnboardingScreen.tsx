import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, DEMO_MODE } from "../../../api/client";
import { ApiError } from "../../../api/http";
import { useSession } from "../../auth/session";
import {
  Body,
  Button,
  Chip,
  Field,
  Notice,
  ProgressBar,
  Title,
} from "../../../shared/ui/components";
import { colors as c, radius, space } from "../../../shared/ui/theme";
import { CheckRow } from "../../health/components/CheckRow";
import { NoticeBox } from "../../health/components/NoticeBox";
import {
  answersFrom,
  conditionOptions,
  OTHER_CONDITION,
  OTHER_MAX_LENGTH,
  toggleCondition,
  type Condition,
} from "../../health/logic/health";
import {
  CONSENT_DEMO,
  CONSENT_SERVER,
  ESTIMATE_DISCLAIMER,
  FLAG_NOTE,
  HEALTH_INTRO,
  HEALTH_NOTICE,
  noticeText,
} from "../../health/logic/healthCopy";
import { MacroRing } from "../components/MacroRing";
import { healthGoal } from "../../health/logic/healthGoal";
import { shortDate } from "../../../shared/lib/dates";
import {
  activityOptions,
  directionText,
  choosablePaces,
  paceText,
} from "../../nutrition/logic/targets";
import {
  buildPlan,
  directionOf,
  emptyForm,
  markOnboarded,
  stepErrors,
  steps,
  switchUnits,
  type Errors,
  type OnboardingForm,
} from "../logic/onboarding";

const paceNames = ["Gentle", "Steady", "Faster"];

/**
 * The questions a new account answers before it sees Today: about you, body,
 * activity, health, then the estimated daily calories.
 */
export default function OnboardingScreen() {
  const { user, setUser } = useSession();
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const [form, setForm] = useState<OnboardingForm>(emptyForm());
  const [selected, setSelected] = useState<Condition[]>([]);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // What was typed, or null until they type: then the saved name is shown.
  const [typedName, setTypedName] = useState<string | null>(null);
  const nameText =
    typedName ?? (user && !user.name.includes("@") ? user.name : "");

  const update = (patch: Partial<OnboardingForm>) => {
    setForm({ ...form, ...patch });
    setErrors({});
  };

  const built = useMemo(() => buildPlan(form), [form]);
  const goal = useMemo(
    () =>
      built.ok ? healthGoal(built.plan, answersFrom(selected, note)) : null,
    [built, selected, note],
  );

  const next = async () => {
    if (step === "name") {
      const typed = nameText.trim();
      if (!typed || typed.includes("@") || typed.length > 40) {
        setErrors({ name: "Enter your first name" });
        return;
      }
      setBusy(true);
      try {
        if (typed !== user?.name)
          setUser(await api.account.update({ name: typed }));
        setErrors({});
        setIndex(index + 1);
      } catch (e) {
        setErrors({
          name:
            e instanceof ApiError
              ? (e.fields.name ?? e.message)
              : "Couldn’t save your name.",
        });
      } finally {
        setBusy(false);
      }
      return;
    }
    const found: Errors =
      step === "health"
        ? selected.length === 0
          ? { conditions: "Pick at least one answer" }
          : {}
        : stepErrors(step, form);
    setErrors(found);
    if (Object.keys(found).length === 0) setIndex(index + 1);
  };
  const back = () => {
    setErrors({});
    setFormError(null);
    setIndex(index - 1);
  };

  const save = async () => {
    if (!built.ok || !goal || goal.outcome.status !== "ok") return;
    const t = goal.outcome.targets;
    setBusy(true);
    setFormError(null);
    try {
      await api.health.save(answersFrom(selected, note));
      await api.goals.save({
        kcal: t.kcal,
        proteinG: t.proteinG,
        carbsG: t.carbsG,
        fatG: t.fatG,
        workoutsPerWeek: 3,
        note: null,
        plan: built.plan,
      });
      if (user) markOnboarded(user.id);
      router.replace("/today");
    } catch (e) {
      setFormError(
        e instanceof ApiError ? e.message : "Couldn’t save. Please try again.",
      );
      setBusy(false);
    }
  };

  const us = form.units === "us";
  const direction = directionOf(form);
  const outcome = goal?.outcome;
  const canSave = outcome?.status === "ok";

  return (
    <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
      <View style={s.top}>
        <Text style={s.stepText}>
          Step {index + 1} of {steps.length}
        </Text>
        <ProgressBar value={(index + 1) / steps.length} />
      </View>
      <ScrollView
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        {step === "name" ? (
          <>
            <Title>Welcome</Title>
            <Body muted>
              A few questions so we can estimate your daily calories. It takes
              about a minute.
            </Body>
            <Text style={s.question}>What should we call you?</Text>
            <Field
              label="First name"
              value={nameText}
              onChangeText={(t) => {
                setTypedName(t);
                setErrors({});
              }}
              autoComplete="given-name"
              maxLength={40}
              error={errors.name}
            />
          </>
        ) : null}

        {step === "gender" ? (
          <>
            <Title>{`Welcome, ${user?.name.split(" ")[0] ?? ""}`}</Title>
            <Text style={s.question}>What is your gender?</Text>
            <View style={s.wrap}>
              <Chip
                label="Female"
                selected={form.sex === "female"}
                onPress={() => update({ sex: "female" })}
              />
              <Chip
                label="Male"
                selected={form.sex === "male"}
                onPress={() => update({ sex: "male" })}
              />
            </View>
            {errors.sex ? <Text style={s.error}>{errors.sex}</Text> : null}
          </>
        ) : null}

        {step === "age" ? (
          <>
            <Text style={s.question}>How old are you?</Text>
            <Field
              label="Age"
              value={form.age}
              onChangeText={(age) => update({ age })}
              keyboardType="number-pad"
              maxLength={3}
              error={errors.age}
            />
          </>
        ) : null}

        {step === "height" ? (
          <>
            <Text style={s.question}>How tall are you?</Text>
            <View style={s.wrap}>
              <Chip
                label="lb and feet"
                selected={us}
                onPress={() => {
                  setForm(switchUnits(form, "us"));
                  setErrors({});
                }}
              />
              <Chip
                label="kg and cm"
                selected={!us}
                onPress={() => {
                  setForm(switchUnits(form, "metric"));
                  setErrors({});
                }}
              />
            </View>
            {us ? (
              <View style={s.row}>
                <Field
                  label="Feet"
                  value={form.heightFt}
                  onChangeText={(heightFt) => update({ heightFt })}
                  keyboardType="number-pad"
                  maxLength={1}
                  style={{ flex: 1 }}
                  error={errors.height}
                />
                <Field
                  label="Inches"
                  value={form.heightIn}
                  onChangeText={(heightIn) => update({ heightIn })}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={{ flex: 1 }}
                />
              </View>
            ) : (
              <Field
                label="Height (cm)"
                value={form.heightCm}
                onChangeText={(heightCm) => update({ heightCm })}
                keyboardType="number-pad"
                maxLength={3}
                error={errors.height}
              />
            )}
          </>
        ) : null}

        {step === "weight" ? (
          <>
            <Text style={s.question}>How much do you weigh?</Text>
            <Field
              label={`Current weight (${us ? "lb" : "kg"})`}
              value={form.weight}
              onChangeText={(weight) => update({ weight })}
              keyboardType="decimal-pad"
              maxLength={6}
              error={errors.weight}
              hint="It’s OK to estimate. You can update it later."
            />
          </>
        ) : null}

        {step === "goal" ? (
          <>
            <Text style={s.question}>What’s your goal weight?</Text>
            <Field
              label={`Goal weight (${us ? "lb" : "kg"})`}
              value={form.target}
              onChangeText={(target) => update({ target })}
              keyboardType="decimal-pad"
              maxLength={6}
              error={errors.target}
              hint="Enter the same number as your weight to keep your weight steady."
            />
            {direction && direction !== "maintain" ? (
              <>
                <Text style={s.heading}>How fast?</Text>
                <View style={s.wrap}>
                  {choosablePaces.map((p, i) => (
                    <Chip
                      key={p}
                      label={`${paceNames[i]} · ${paceText(p, form.units)}`}
                      selected={form.pace === p}
                      onPress={() => update({ pace: p })}
                    />
                  ))}
                </View>
                <Text style={s.hint}>A slower pace is easier to keep up.</Text>
              </>
            ) : null}
          </>
        ) : null}

        {step === "activity" ? (
          <>
            <Title>How active is a usual day?</Title>
            <Body muted>Not counting workouts. We count those separately.</Body>
            <View style={{ gap: 10 }} accessibilityRole="radiogroup">
              {activityOptions.map((a) => (
                <Pressable
                  key={a.key}
                  accessibilityRole="radio"
                  accessibilityLabel={`${a.label}: ${a.hint}`}
                  accessibilityState={{ selected: form.activity === a.key }}
                  onPress={() => update({ activity: a.key })}
                  style={[s.choice, form.activity === a.key && s.choiceOn]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.choiceTitle}>{a.label}</Text>
                    <Text style={s.hint}>{a.hint}</Text>
                  </View>
                  <View
                    style={[s.radio, form.activity === a.key && s.radioOn]}
                  />
                </Pressable>
              ))}
            </View>
            {errors.activity ? (
              <Text style={s.error}>{errors.activity}</Text>
            ) : null}
          </>
        ) : null}

        {step === "health" ? (
          <>
            <Title>Your health</Title>
            <Body>{HEALTH_INTRO}</Body>
            <NoticeBox>{HEALTH_NOTICE}</NoticeBox>
            <Text style={s.heading} accessibilityRole="header">
              Do any of these apply to you?
            </Text>
            <View style={{ gap: 8 }} accessibilityLabel="Health conditions">
              {conditionOptions.map((option) => (
                <CheckRow
                  key={option}
                  label={option}
                  checked={selected.includes(option)}
                  onPress={() => {
                    setSelected(toggleCondition(selected, option));
                    setErrors({});
                  }}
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
                hint={`Up to ${OTHER_MAX_LENGTH} characters.`}
              />
            ) : null}
            <Text style={s.consent}>
              {DEMO_MODE ? CONSENT_DEMO : CONSENT_SERVER}
            </Text>
          </>
        ) : null}

        {step === "result" ? (
          <>
            <Title>Your daily estimate</Title>
            {outcome?.status === "ok" && built.ok ? (
              <View style={s.result} accessibilityLiveRegion="polite">
                <Text style={s.kicker}>ESTIMATED DAILY CALORIES</Text>
                <MacroRing
                  kcal={outcome.targets.kcal}
                  proteinG={outcome.targets.proteinG}
                  carbsG={outcome.targets.carbsG}
                  fatG={outcome.targets.fatG}
                  flagged={goal?.flagged}
                />
                <Text style={s.resultLine}>
                  {directionText(
                    outcome.targets.direction,
                    outcome.targets.weeklyChangeKg,
                    built.plan.units,
                  )}
                  {outcome.targets.weeksToGoal && outcome.targets.goalDate
                    ? `, about ${outcome.targets.weeksToGoal} weeks (around ${shortDate(outcome.targets.goalDate)})`
                    : ""}
                  .
                </Text>
                {outcome.targets.notes
                  .filter((n) => !n.startsWith("That pace was slowed"))
                  .map((n) => (
                    <Text key={n} style={s.warn}>
                      {n}
                    </Text>
                  ))}
                {goal?.flagged.length ? (
                  <Text style={s.hint}>{FLAG_NOTE}</Text>
                ) : null}
                {goal?.notices
                  .filter((n) => noticeText[n])
                  .map((n) => (
                    <Text key={n} style={s.hint}>
                      {noticeText[n]}
                    </Text>
                  ))}
                <Text style={s.hint}>{ESTIMATE_DISCLAIMER}</Text>
              </View>
            ) : outcome && outcome.status !== "ok" ? (
              <Notice>{outcome.message}</Notice>
            ) : (
              <Notice>Go back and check your answers.</Notice>
            )}
            {formError ? <Notice>{formError}</Notice> : null}
          </>
        ) : null}
      </ScrollView>

      <View style={s.footer}>
        {index > 0 ? (
          <View style={{ flex: 1 }}>
            <Button
              label="Back"
              kind="secondary"
              onPress={back}
              disabled={busy}
            />
          </View>
        ) : null}
        <View style={{ flex: 2 }}>
          {step === "result" ? (
            <Button
              label="Save and start"
              onPress={save}
              busy={busy}
              disabled={!canSave}
            />
          ) : (
            <Button label="Next" onPress={next} busy={busy} />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  top: {
    gap: 8,
    paddingHorizontal: space.screen,
    paddingTop: 14,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  stepText: { fontSize: 12, fontWeight: "700", color: c.muted },
  body: {
    padding: space.screen,
    paddingBottom: 32,
    gap: space.gap,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: space.screen,
    paddingTop: 12,
    backgroundColor: c.surface,
    boxShadow: "0px -6px 18px rgba(28, 40, 24, 0.06)",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  question: { fontSize: 26, fontWeight: "800", color: c.text },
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
  warn: { fontSize: 13, color: c.danger, lineHeight: 18 },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.tile,
    borderWidth: 2,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  choiceOn: { borderColor: c.primary, backgroundColor: c.sage },
  choiceTitle: { fontSize: 16, fontWeight: "700", color: c.text },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: c.faint,
  },
  radioOn: { borderColor: c.primary, backgroundColor: c.primary },
  result: {
    gap: 12,
    alignItems: "center",
    padding: 16,
    borderRadius: radius.tile,
    backgroundColor: c.sage,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.primary,
  },
  kcal: { fontSize: 36, fontWeight: "800", color: c.text },
  unit: { fontSize: 15, fontWeight: "600", color: c.muted },
  resultLine: {
    fontSize: 15,
    fontWeight: "600",
    color: c.text,
    textAlign: "center",
  },
  macros: { fontSize: 14, color: c.text },
});
