import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { DateSwitcher } from "../../components/DateSwitcher";
import { MealRow } from "../../components/MealRow";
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
} from "../../components/ui";
import { api } from "../../lib/api";
import { today } from "../../lib/dates";
import { mealTypes } from "../../lib/nutrition";
import { useLoader } from "../../lib/useLoader";
import { colors as c } from "../../theme";

export default function MealsScreen() {
  const [day, setDay] = useState(today());
  const { data, error, reload } = useLoader(() => api.meals(day), day);
  const total = data?.reduce((sum, m) => sum + m.kcal, 0) ?? 0;

  return (
    <Screen>
      <Eyebrow>Meals</Eyebrow>
      <Title>What you ate</Title>
      <Body muted>
        {data ? `${total} kcal logged.` : " "} Add to any meal in a couple of
        taps.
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
                    {kcal} kcal
                  </Text>
                </>
              ) : (
                <Text style={{ color: c.muted, fontSize: 14 }}>
                  Nothing here yet.
                </Text>
              )}
            </Card>
          );
        })
      )}
    </Screen>
  );
}
