import { router } from "expo-router";
import { AppHeader } from "../../account/components/AppHeader";
import { useState } from "react";
import { Text } from "react-native";
import { DateSwitcher } from "../../../shared/ui/DateSwitcher";
import { MealRow } from "../components/MealRow";
import {
  Body,
  Button,
  Card,
  CardTitle,
  Eyebrow,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { today } from "../../../shared/lib/dates";
import { leftText, mealBudget, mealTypes, num } from "../logic/nutrition";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";

export default function MealsScreen() {
  const [day, setDay] = useState(today());
  const { data, error, reload } = useLoader(() => api.meals.onDay(day), day);
  const goals = useLoader(() => api.goals.get());
  const total = data?.reduce((sum, m) => sum + m.kcal, 0) ?? 0;
  const goal = goals.data?.kcal ?? null;

  return (
    <Screen header={<AppHeader />}>
      <Eyebrow>Meals</Eyebrow>
      <Title>What you ate</Title>
      <Body muted>
        {data
          ? goal
            ? `${num(total)} kcal logged, ${leftText(goal - total, day === today() ? "today" : "that day")}.`
            : `${num(total)} kcal logged.`
          : " "}{" "}
        Add to any meal in a couple of taps.
      </Body>
      <DateSwitcher day={day} onChange={setDay} />
      {error ? <Notice onRetry={reload}>{error}</Notice> : null}
      {!data ? (
        error ? null : (
          <Loading />
        )
      ) : (
        mealTypes.map((t) => {
          const items = data.filter((m) => m.mealType === t.key);
          const kcal = items.reduce((sum, m) => sum + m.kcal, 0);
          return (
            <Card key={t.key}>
              <CardTitle
                right={
                  <Button
                    label="Add"
                    icon="add"
                    kind="secondary"
                    small
                    accessibilityLabel={`Add to ${t.label}`}
                    onPress={() =>
                      router.push({
                        pathname: "/add-food",
                        params: { date: day, mealType: t.key },
                      })
                    }
                  />
                }
              >
                {t.label}
              </CardTitle>
              {items.length ? (
                <>
                  {items.map((m) => (
                    <MealRow
                      key={m.id}
                      meal={m}
                      showType={false}
                      onRemoved={reload}
                    />
                  ))}
                  <Text style={{ color: c.muted, fontSize: 13 }}>
                    {goal
                      ? budgetLine(kcal, mealBudget(goal, t.key), t.label)
                      : `${num(kcal)} kcal`}
                  </Text>
                </>
              ) : (
                <Text style={{ color: c.muted, fontSize: 14 }}>
                  {goal
                    ? `Nothing yet. About ${num(mealBudget(goal, t.key))} kcal fits your goal.`
                    : "Nothing here yet."}
                </Text>
              )}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

/** "320 of about 510 kcal planned for breakfast", or how far over it went. */
function budgetLine(kcal: number, budget: number, label: string) {
  const meal = label.toLowerCase();
  const over = kcal - budget;
  return over > 0
    ? `${num(kcal)} kcal, about ${num(over)} over the ${num(budget)} planned for ${meal}`
    : `${num(kcal)} of about ${num(budget)} kcal planned for ${meal}`;
}
