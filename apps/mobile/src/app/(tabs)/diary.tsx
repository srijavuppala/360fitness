import { useState } from "react";
import { Text, View } from "react-native";
import { DateSwitcher } from "../../components/DateSwitcher";
import { MealRow } from "../../components/MealRow";
import { NutritionCard } from "../../components/NutritionCard";
import { SessionRow } from "../../components/SessionRow";
import {
  Card,
  CardTitle,
  Eyebrow,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../components/ui";
import { WeekChart } from "../../components/WeekChart";
import { api } from "../../lib/api";
import { today } from "../../lib/dates";
import { mealTypes } from "../../lib/nutrition";
import { useLoader } from "../../lib/useLoader";
import { colors as c } from "../../theme";

export default function DiaryScreen() {
  const [day, setDay] = useState(today());
  const { data, error, reload } = useLoader(async () => {
    const [summary, meals, sessions] = await Promise.all([
      api.summary(day),
      api.meals(day),
      api.workoutLogs(day, day),
    ]);
    return { summary, meals, sessions };
  }, day);

  return (
    <Screen>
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
          <NutritionCard summary={data.summary} />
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
        </>
      )}
    </Screen>
  );
}
