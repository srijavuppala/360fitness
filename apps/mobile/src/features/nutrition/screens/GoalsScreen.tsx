import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { NumberStepper } from "../components/NumberStepper";
import {
  Body,
  Button,
  Chip,
  Field,
  LinkText,
  Loading,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { shortDate } from "../../../shared/lib/dates";
import { ApiError } from "../../../api/http";
import { parseWhole } from "../logic/nutrition";
import {
  activityOptions,
  cmToFtIn,
  directionOptions,
  directionText,
  ftInToCm,
  kgToLb,
  lbToKg,
  limits,
  choosablePaces,
  paceText,
  startingPlan,
  targetFor,
  type GoalPlan,
} from "../logic/targets";
import type { Goals, HealthProfile } from "../../../api/types";
import { conditionsLine } from "../../health/logic/health";
import { FLAG_NOTE, noticeText } from "../../health/logic/healthCopy";
import { healthGoal } from "../../health/logic/healthGoal";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c, radius } from "../../../shared/ui/theme";

type Mode = "plan" | "doctor";

const fields: {
  key: "kcal" | "proteinG" | "carbsG" | "fatG";
  label: string;
}[] = [
  { key: "kcal", label: "Calories a day (kcal)" },
  { key: "proteinG", label: "Protein (g)" },
  { key: "carbsG", label: "Carbs (g)" },
  { key: "fatG", label: "Fat (g)" },
];

const paceNames = ["Gentle", "Steady", "Faster"];

export default function GoalsScreen() {
  const { data, error, reload } = useLoader(async () => {
    const [goals, health] = await Promise.all([
      api.goals.get(),
      api.health.get(),
    ]);
    return { goals, health };
  });
  if (data) return <GoalsForm initial={data.goals} health={data.health} />;
  return (
    <Sheet
      title="Your goal"
      footer={<Button label="Save goal" onPress={() => {}} disabled />}
    >
      {error ? <Notice onRetry={reload}>{error}</Notice> : <Loading />}
    </Sheet>
  );
}

function GoalsForm({
  initial,
  health,
}: {
  initial: Goals;
  /** Updates when the person comes back from Health conditions. */
  health: HealthProfile | null;
}) {
  const [mode, setMode] = useState<Mode>(
    initial.plan || !initial.note ? "plan" : "doctor",
  );
  const [plan, setPlan] = useState<GoalPlan>(initial.plan ?? startingPlan);
  const [workouts, setWorkouts] = useState(initial.workoutsPerWeek);
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(fields.map((f) => [f.key, String(initial[f.key])])),
    note: initial.note ?? "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goal = useMemo(() => healthGoal(plan, health), [plan, health]);
  const { outcome } = goal;
  const mark = (key: "protein" | "carbs" | "fat") =>
    goal.flagged.includes(key) ? "*" : "";
  const notices = goal.notices.filter((n) => n !== "unknown");
  const us = plan.units === "us";
  const height = cmToFtIn(plan.heightCm);
  const update = (patch: Partial<GoalPlan>) => {
    const next = { ...plan, ...patch };
    // Keeping weight means the target is today's weight.
    if (next.direction === "maintain") next.targetWeightKg = next.weightKg;
    setPlan(next);
  };

  const save = async () => {
    setFormError(null);
    let body: Goals;
    if (mode === "plan") {
      if (outcome.status !== "ok") return;
      const t = outcome.targets;
      body = {
        kcal: t.kcal,
        proteinG: t.proteinG,
        carbsG: t.carbsG,
        fatG: t.fatG,
        workoutsPerWeek: workouts,
        note: null,
        plan,
      };
    } else {
      const next: Record<string, string> = {};
      const values: Record<string, number> = {};
      for (const f of fields) {
        const n = parseWhole(form[f.key]);
        if (n === null) next[f.key] = "Use a whole number";
        else values[f.key] = n;
      }
      setErrors(next);
      if (Object.keys(next).length) return;
      body = {
        kcal: values.kcal,
        proteinG: values.proteinG,
        carbsG: values.carbsG,
        fatG: values.fatG,
        workoutsPerWeek: workouts,
        note: form.note.trim() || null,
        plan: null,
      };
    }
    setBusy(true);
    try {
      await api.goals.save(body);
      router.back();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        setFormError(e.message);
      } else setFormError("Couldn’t save your goal.");
      setBusy(false);
    }
  };

  const weightStepper = (
    label: string,
    kg: number,
    onKg: (kg: number) => void,
  ) =>
    us ? (
      <NumberStepper
        label={label}
        value={kgToLb(kg)}
        onChange={(lb) => onKg(lbToKg(lb))}
        min={kgToLb(limits.weightKg[0])}
        max={kgToLb(limits.weightKg[1])}
        unit="lb"
      />
    ) : (
      <NumberStepper
        label={label}
        value={kg}
        onChange={onKg}
        min={limits.weightKg[0]}
        max={limits.weightKg[1]}
        unit="kg"
      />
    );

  return (
    <Sheet
      title="Your goal"
      footer={
        <Button
          label="Save goal"
          onPress={save}
          busy={busy}
          disabled={mode === "plan" && outcome.status !== "ok"}
        />
      }
    >
      <View style={s.wrap}>
        <Chip
          label="Work it out for me"
          selected={mode === "plan"}
          onPress={() => setMode("plan")}
        />
        <Chip
          label="Use my doctor’s numbers"
          selected={mode === "doctor"}
          onPress={() => setMode("doctor")}
        />
      </View>

      {mode === "plan" ? (
        <>
          <Text style={s.heading}>What’s your goal?</Text>
          <View style={s.wrap}>
            {directionOptions.map((d) => (
              <Chip
                key={d.key}
                label={d.label}
                selected={plan.direction === d.key}
                onPress={() =>
                  update({
                    direction: d.key,
                    targetWeightKg: targetFor(d.key, plan.weightKg),
                  })
                }
              />
            ))}
          </View>

          <Text style={s.heading}>About you</Text>
          <View style={s.wrap}>
            <Chip
              label="lb and feet"
              selected={us}
              onPress={() => update({ units: "us" })}
            />
            <Chip
              label="kg and cm"
              selected={!us}
              onPress={() => update({ units: "metric" })}
            />
          </View>
          <Text style={s.label}>Calorie formula</Text>
          <View style={s.wrap}>
            <Chip
              label="Female"
              selected={plan.sex === "female"}
              onPress={() => update({ sex: "female" })}
            />
            <Chip
              label="Male"
              selected={plan.sex === "male"}
              onPress={() => update({ sex: "male" })}
            />
          </View>
          <Text style={s.hint}>
            The standard formula has one version for each. Pick the one that
            best matches your body.
          </Text>
          <NumberStepper
            label="Age"
            value={plan.ageYears}
            onChange={(n) => update({ ageYears: Math.round(n) })}
            min={18}
            max={limits.ageYears[1]}
            unit="years"
          />
          {us ? (
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <NumberStepper
                  label="Height (feet)"
                  value={height.ft}
                  onChange={(ft) =>
                    update({ heightCm: ftInToCm(Math.round(ft), height.in) })
                  }
                  min={4}
                  max={7}
                  unit="ft"
                />
              </View>
              <View style={{ flex: 1 }}>
                <NumberStepper
                  label="Height (inches)"
                  value={height.in}
                  onChange={(n) =>
                    update({ heightCm: ftInToCm(height.ft, Math.round(n)) })
                  }
                  min={0}
                  max={11}
                  unit="in"
                />
              </View>
            </View>
          ) : (
            <NumberStepper
              label="Height"
              value={plan.heightCm}
              onChange={(n) => update({ heightCm: Math.round(n) })}
              min={limits.heightCm[0]}
              max={limits.heightCm[1]}
              unit="cm"
            />
          )}
          {weightStepper("Weight now", plan.weightKg, (kg) =>
            update({ weightKg: kg }),
          )}
          {plan.direction !== "maintain" ? (
            <>
              {weightStepper("Goal weight", plan.targetWeightKg, (kg) =>
                update({ targetWeightKg: kg }),
              )}
              <Text style={s.label}>How fast?</Text>
              <View style={s.wrap}>
                {choosablePaces.map((p, i) => (
                  <Chip
                    key={p}
                    label={`${paceNames[i]} · ${paceText(p, plan.units)}`}
                    selected={plan.pace === p}
                    onPress={() => update({ pace: p })}
                  />
                ))}
              </View>
              <Text style={s.hint}>A slower pace is easier to keep up.</Text>
            </>
          ) : null}
          <View style={s.healthRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.label}>Health conditions</Text>
              <Text style={s.healthValue}>{conditionsLine(health)}</Text>
            </View>
            <LinkText
              label={health ? "Edit" : "Add"}
              onPress={() => router.push("/health")}
            />
          </View>
          {goal.assessment === "NOT_ASSESSED" ||
          goal.assessment === "UNDETERMINED" ? (
            <Text style={s.hint}>{noticeText.unknown}</Text>
          ) : null}
          <Text style={s.label}>How active is a usual day?</Text>
          <View style={s.wrap}>
            {activityOptions.map((a) => (
              <Chip
                key={a.key}
                label={a.label}
                selected={plan.activity === a.key}
                onPress={() => update({ activity: a.key })}
                accessibilityLabel={`${a.label}: ${a.hint}`}
              />
            ))}
          </View>
          <Text style={s.hint}>
            {activityOptions.find((a) => a.key === plan.activity)?.hint}
          </Text>

          {outcome.status === "ok" ? (
            <View style={s.result} accessibilityLiveRegion="polite">
              <Text style={s.kicker}>YOUR DAILY GOAL</Text>
              <Text style={s.kcal}>
                {outcome.targets.kcal.toLocaleString("en-US")}
                <Text style={s.unit}> kcal a day</Text>
              </Text>
              <Text style={s.resultLine}>
                {directionText(
                  outcome.targets.direction,
                  outcome.targets.weeklyChangeKg,
                  plan.units,
                )}
                {outcome.targets.weeksToGoal && outcome.targets.goalDate
                  ? `, about ${outcome.targets.weeksToGoal} weeks (around ${shortDate(outcome.targets.goalDate)})`
                  : ""}
                .
              </Text>
              <Text style={s.macros}>
                Protein{mark("protein")} {outcome.targets.proteinG} g · Carbs
                {mark("carbs")} {outcome.targets.carbsG} g · Fat{mark("fat")}{" "}
                {outcome.targets.fatG} g
              </Text>
              {outcome.targets.notes.map((n) => (
                <Text key={n} style={s.note}>
                  {n}
                </Text>
              ))}
              {goal.flagged.length ? (
                <Text style={s.hint}>{FLAG_NOTE}</Text>
              ) : null}
              {notices.map((n) => (
                <Text key={n} style={s.hint}>
                  {noticeText[n]}
                </Text>
              ))}
              <Text style={s.hint}>
                An estimate from standard formulas, not medical advice. If your
                doctor gave you numbers, use those instead.
              </Text>
            </View>
          ) : (
            <Notice>{outcome.message}</Notice>
          )}
        </>
      ) : (
        <>
          <Body muted>
            Type the targets you agreed with your doctor or care team. You can
            change them any time.
          </Body>
          <Field
            label={fields[0].label}
            value={form.kcal}
            onChangeText={(t) => setForm({ ...form, kcal: t })}
            keyboardType="number-pad"
            error={errors.kcal}
          />
          <View style={s.row}>
            {fields.slice(1).map((f) => (
              <Field
                key={f.key}
                label={f.label}
                value={form[f.key]}
                onChangeText={(t) => setForm({ ...form, [f.key]: t })}
                keyboardType="number-pad"
                error={errors[f.key]}
                style={{ flex: 1 }}
              />
            ))}
          </View>
          <Field
            label="Note (optional)"
            placeholder="e.g. Set with your doctor on Dec 7"
            value={form.note}
            onChangeText={(t) => setForm({ ...form, note: t })}
            multiline
            error={errors.note}
          />
        </>
      )}

      <NumberStepper
        label="Workouts a week"
        value={workouts}
        onChange={(n) => setWorkouts(Math.round(n))}
        min={0}
        max={14}
      />
      {formError ? <Notice>{formError}</Notice> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  hint: { fontSize: 13, color: c.muted, lineHeight: 18 },
  result: {
    gap: 6,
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
  kcal: { fontSize: 32, fontWeight: "800", color: c.text },
  unit: { fontSize: 15, fontWeight: "600", color: c.muted },
  resultLine: { fontSize: 15, fontWeight: "600", color: c.text },
  macros: { fontSize: 14, color: c.text },
  healthRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  healthValue: { fontSize: 15, fontWeight: "600", color: c.text },
  note: { fontSize: 13, color: c.danger, lineHeight: 18 },
});
