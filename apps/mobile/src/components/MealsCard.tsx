import { useState } from "react";
import { Text } from "react-native";
import { byMealType } from "../lib/nutrition";
import type { Meal } from "../lib/types";
import { colors as c } from "../theme";
import { MealRow } from "./MealRow";
import { QuickAdd } from "./QuickAdd";
import { Button, Card, CardTitle } from "./ui";

/** "Your meals": the day's log, with the inline add panel. */
export function MealsCard({
  day,
  meals,
  isToday,
  onChanged,
}: {
  day: string;
  meals: Meal[];
  isToday: boolean;
  onChanged(): void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <Card>
      <CardTitle
        right={
          <Button
            label={adding ? "Done" : "Add food"}
            icon={adding ? undefined : "add"}
            kind="secondary"
            small
            onPress={() => setAdding((v) => !v)}
          />
        }
      >
        Your meals
      </CardTitle>
      {adding ? <QuickAdd day={day} onAdded={onChanged} /> : null}
      {meals.length === 0 ? (
        <Text style={{ color: c.muted, fontSize: 14 }}>
          {isToday
            ? "Nothing logged yet today."
            : "Nothing logged for this day."}
        </Text>
      ) : (
        byMealType(meals).map((m) => (
          <MealRow key={m.id} meal={m} onRemoved={onChanged} />
        ))
      )}
    </Card>
  );
}
