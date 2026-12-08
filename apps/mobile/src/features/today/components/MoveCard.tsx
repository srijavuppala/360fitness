import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { progress } from "../../nutrition/logic/nutrition";
import type { Summary, WorkoutLog } from "../../../api/types";
import { colors as c } from "../../../shared/ui/theme";
import { SessionRow } from "../../workouts/components/SessionRow";
import {
  Button,
  Card,
  CardTitle,
  ProgressBar,
} from "../../../shared/ui/components";

/** "Move your way": today's sessions and the week's workout goal. */
export function MoveCard({
  summary,
  sessions,
  onChanged,
}: {
  summary: Summary;
  sessions: WorkoutLog[];
  onChanged(): void;
}) {
  const { week } = summary;
  const n = summary.workoutsDone;
  return (
    <Card>
      <CardTitle>Move your way</CardTitle>
      <Text style={s.big}>
        {n} {n === 1 ? "session" : "sessions"} completed
      </Text>
      <View style={{ gap: 6 }}>
        <View style={s.row}>
          <Text style={s.label}>This week</Text>
          <Text style={s.value}>
            {week.workoutsDone} of {week.target} workouts
          </Text>
        </View>
        <ProgressBar value={progress(week.workoutsDone, week.target)} />
      </View>
      {sessions.map((log) => (
        <SessionRow key={log.id} log={log} onChanged={onChanged} />
      ))}
      <Button
        label="Start a workout"
        icon="play"
        onPress={() => router.push("/log-workout")}
      />
      <Button
        label="See your week"
        kind="ghost"
        small
        onPress={() => router.navigate("/train")}
      />
    </Card>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 22, fontWeight: "800", color: c.text, letterSpacing: -0.3 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontSize: 14, color: c.muted, fontWeight: "600" },
  value: { fontSize: 14, color: c.text, fontWeight: "600" },
});
