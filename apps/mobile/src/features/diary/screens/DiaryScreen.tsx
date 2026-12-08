import { router } from "expo-router";
import { AppHeader } from "../../account/components/AppHeader";
import { useState } from "react";
import { Text, View } from "react-native";
import { DateSwitcher } from "../../../shared/ui/DateSwitcher";
import { MealRow } from "../../nutrition/components/MealRow";
import { NutritionCard } from "../../nutrition/components/NutritionCard";
import { SessionRow } from "../../workouts/components/SessionRow";
import {
  Button,
  Card,
  CardTitle,
  Eyebrow,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { WeekChart } from "../components/WeekChart";
import { api } from "../../../api/client";
import { today } from "../../../shared/lib/dates";
import { mealTypes } from "../../nutrition/logic/nutrition";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";

export default function DiaryScreen() {
  const [day, setDay] = useState(today());
  const { data, error, reload } = useLoader(async () => {
    const [summary, meals, sessions, health] = await Promise.all([
      api.summary.forDay(day),
      api.meals.onDay(day),
      api.workoutLogs.inRange(day, day),
      api.health.get(),
    ]);
    return { summary, meals, sessions, health };
  }, day);

  return (
    <Screen header={<AppHeader />}>
      <Eyebrow>Your record</Eyebrow>
      <Title>Diary</Title>
      <DateSwitcher day={day} onChange={setDay} />
      {error ? <Notice onRetry={reload}>{error}</Notice> : null}
      {!data ? (
        error ? null : (
          <Loading />
        )
      ) : (
        <>
          <NutritionCard summary={data.summary} health={data.health} />
          <Card>
            <CardTitle>Meals</CardTitle>
            {data.meals.length === 0 ? (
              <Text style={{ color: c.muted }}>
                Nothing logged for this day.
              </Text>
            ) : (
              mealTypes.map((t) => {
                const items = data.meals.filter((m) => m.mealType === t.key);
                if (!items.length) return null;
                const total = items.reduce((sum, m) => sum + m.kcal, 0);
                return (
                  <View key={t.key}>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: c.muted,
                        marginTop: 6,
                      }}
                    >
                      {t.label} · {total} kcal
                    </Text>
                    {items.map((m) => (
                      <MealRow
                        key={m.id}
                        meal={m}
                        showType={false}
                        onRemoved={reload}
                      />
                    ))}
                  </View>
                );
              })
            )}
          </Card>
          <Card>
            <CardTitle>Workouts</CardTitle>
            {data.sessions.length === 0 ? (
              <Text style={{ color: c.muted }}>No workouts on this day.</Text>
            ) : (
              data.sessions.map((log) => (
                <SessionRow key={log.id} log={log} onChanged={reload} />
              ))
            )}
          </Card>
          <WeekChart summary={data.summary} selected={day} />
          <Button
            label="See all history"
            kind="secondary"
            icon="time-outline"
            onPress={() => router.push("/history")}
          />
        </>
      )}
    </Screen>
  );
}
