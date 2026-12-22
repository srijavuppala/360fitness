import { useState } from "react";
import { AppHeader } from "../../account/components/AppHeader";
import {
  Body,
  Eyebrow,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { DateSwitcher } from "../../../shared/ui/DateSwitcher";
import { HealthCard } from "../components/HealthCard";
import { MealsCard } from "../components/MealsCard";
import { MoveCard } from "../components/MoveCard";
import { NutritionCard } from "../../nutrition/components/NutritionCard";
import { api } from "../../../api/client";
import { today } from "../../../shared/lib/dates";
import { useSession } from "../../auth/session";
import { useLoader } from "../../../shared/hooks/useLoader";

export default function TodayScreen() {
  const { user } = useSession();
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
  const isToday = day === today();
  const first = user?.name.split(" ")[0] ?? "there";

  return (
    <Screen header={<AppHeader />}>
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
          <NutritionCard summary={data.summary} health={data.health} />
          <HealthCard health={data.health} />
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
