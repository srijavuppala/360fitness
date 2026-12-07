import { useState } from "react";
import {
  Body,
  Eyebrow,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../components/ui";
import { DateSwitcher } from "../../components/DateSwitcher";
import { MealsCard } from "../../components/MealsCard";
import { MoveCard } from "../../components/MoveCard";
import { NutritionCard } from "../../components/NutritionCard";
import { api } from "../../lib/api";
import { today } from "../../lib/dates";
import { useSession } from "../../lib/session";
import { useLoader } from "../../lib/useLoader";

export default function TodayScreen() {
  const { user } = useSession();
  const [day, setDay] = useState(today());
  const { data, error, reload } = useLoader(async () => {
    const [summary, meals, sessions] = await Promise.all([
      api.summary(day),
      api.meals(day),
      api.workoutLogs(day, day),
    ]);
    return { summary, meals, sessions };
  }, day);
  const isToday = day === today();
  const first = user?.name.split(" ")[0] ?? "there";

  return (
    <Screen>
      <Eyebrow>A little better, every day</Eyebrow>
      <Title>{isToday ? "Today" : "Your day"}</Title>
      <Body muted>Hi {first}, here’s how your day is going.</Body>
      <DateSwitcher day={day} onChange={setDay} />
      {error ? <Notice onRetry={reload}>{error}</Notice> : null}
      {!data ? (
        error ? null : (
          <Loading />
        )
      ) : (
        <>
          <NutritionCard summary={data.summary} />
          <MoveCard
            summary={data.summary}
            sessions={data.sessions}
            onChanged={reload}
          />
          <MealsCard
            day={day}
            meals={data.meals}
            isToday={isToday}
            onChanged={reload}
          />
        </>
      )}
    </Screen>
  );
}
