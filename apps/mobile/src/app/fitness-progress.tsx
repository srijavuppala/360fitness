import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Redirect } from "expo-router";
import { MobileFrame, DetailSheet } from "../components/MobileFrame";
import { Button, Copy, Field } from "../components/ui";
import {
  WorkoutHeading,
  useWorkoutActions,
  useWorkoutClock,
  ws,
} from "../components/workouts/shared";
import { useApp } from "../data/store";
import { localDate } from "../domain/local-records";
import { type WorkoutData } from "../domain/workouts";
import {
  fitnessCards,
  fitnessGoalDraft,
  fitnessGoalFields,
  saveFitnessGoals,
  logWeighIn,
  fromKg,
} from "../domain/fitness-goals";
import { colors as c } from "../theme";

export default function FitnessProgress() {
  const { ready, state } = useApp();
  return ready && state.onboarding === "complete" ? (
    <ProgressScreen />
  ) : (
    <Redirect href="/" />
  );
}
function ProgressScreen() {
  const { data, run, saving, error } = useWorkoutActions();
  const today = localDate(useWorkoutClock(30000));
  const [editing, setEditing] = useState(false),
    [date, setDate] = useState(today),
    [weight, setWeight] = useState(""),
    [message, setMessage] = useState("");
  const [unit] = useState(data.unit),
    lock = useRef(false);
  async function weighIn() {
    if (lock.current) return;
    lock.current = true;
    setMessage("");
    if (
      await run((current) => ({
        ...current,
        tracking: logWeighIn(current.tracking, date, weight, unit, localDate()),
      }))
    ) {
      setWeight("");
      setMessage("Weigh-in saved.");
    }
    lock.current = false;
  }
  return (
    <MobileFrame
      header={
        <WorkoutHeading
          title="Goals & progress"
          subtitle="Your consistency, strength and body-weight trend."
        />
      }
    >
      <Button secondary onPress={() => setEditing(true)}>
        Edit fitness goals
      </Button>
      {error ? (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      ) : null}
      {message ? <Copy>{message}</Copy> : null}
      {fitnessCards(data, today).map((card) => (
        <View key={card.title} style={ws.card}>
          <Text style={ws.name}>{card.title}</Text>
          <Text style={ws.metric}>{card.value}</Text>
          <Copy muted>{card.detail}</Copy>
          {card.percent !== null ? (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={card.title}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(card.percent * 100),
              }}
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: c.border,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: 8,
                  width: `${card.percent * 100}%`,
                  backgroundColor: c.accent,
                }}
              />
            </View>
          ) : null}
          {card.lines.map((line) => (
            <Copy key={line} muted style={{ fontSize: 12 }}>
              {line}
            </Copy>
          ))}
        </View>
      ))}
      <View style={ws.card}>
        <Text style={ws.name}>Log a weigh-in</Text>
        <Copy muted style={{ fontSize: 12 }}>
          Saved on this device. Saving a date again corrects that day’s weight.
        </Copy>
        <Field
          label="Weigh-in date (YYYY-MM-DD)"
          value={date}
          maxLength={10}
          editable={!saving}
          onChangeText={setDate}
          placeholder={today}
        />
        <Field
          label={`Body weight (${unit})`}
          value={weight}
          keyboardType="decimal-pad"
          maxLength={12}
          editable={!saving}
          onChangeText={setWeight}
          placeholder="Your measured weight"
        />
        <Button
          disabled={saving || !weight.trim()}
          onPress={() => void weighIn()}
        >
          Save weigh-in
        </Button>
      </View>
      {data.tracking?.weighIns.length ? (
        <View style={ws.card}>
          <Text style={ws.name}>Recent weigh-ins</Text>
          {[...data.tracking.weighIns]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 7)
            .map((item) => (
              <View
                key={item.date}
                style={[ws.row, { justifyContent: "space-between" }]}
              >
                <Copy muted>{item.date}</Copy>
                <Text style={ws.label}>
                  {Math.round(fromKg(item.kg, data.unit) * 100) / 100}{" "}
                  {data.unit}
                </Text>
              </View>
            ))}
        </View>
      ) : null}
      {editing ? (
        <GoalEditor data={data} onClose={() => setEditing(false)} />
      ) : null}
    </MobileFrame>
  );
}
function GoalEditor({ data, onClose }: { data: WorkoutData; onClose(): void }) {
  const { run, saving, error } = useWorkoutActions();
  const [unit] = useState(data.unit),
    [draft, setDraft] = useState(() =>
      fitnessGoalDraft(data.tracking, data.unit),
    );
  const lock = useRef(false);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    if (
      await run((current) => ({
        ...current,
        tracking: saveFitnessGoals(current.tracking, draft, unit, localDate()),
      }))
    )
      onClose();
    lock.current = false;
  }
  return (
    <DetailSheet title="Your fitness goals" visible onClose={onClose}>
      <Copy muted style={{ fontSize: 12 }}>
        Each goal is optional. To remove one, clear all its fields. Weight goals
        do not change your nutrition profile or prescribe a pace.
      </Copy>
      {fitnessGoalFields(unit).map((group) => (
        <View key={group.title} style={ws.card}>
          <Text style={ws.name}>{group.title}</Text>
          <Copy muted style={{ fontSize: 12 }}>
            {group.help}
          </Copy>
          {group.fields.map((field) => (
            <Field
              key={field.key}
              label={field.label}
              value={draft[field.key]}
              maxLength={field.key === "strengthName" ? 100 : 12}
              keyboardType={
                field.key === "strengthName" ? "default" : "decimal-pad"
              }
              editable={!saving}
              placeholder={field.placeholder}
              onChangeText={(value) =>
                setDraft({ ...draft, [field.key]: value })
              }
            />
          ))}
        </View>
      ))}
      {error ? (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      ) : null}
      <Button disabled={saving} onPress={() => void save()}>
        Save fitness goals
      </Button>
    </DetailSheet>
  );
}
