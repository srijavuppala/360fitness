import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../api/client";
import type { Meal, WorkoutLog } from "../../../api/types";
import { usePagedList } from "../../../shared/hooks/usePagedList";
import { dayLabel } from "../../../shared/lib/dates";
import {
  Button,
  Card,
  Chip,
  Eyebrow,
  Icon,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { colors as c } from "../../../shared/ui/theme";
import { MealRow } from "../../nutrition/components/MealRow";
import { SessionRow } from "../../workouts/components/SessionRow";
import { groupByDay, historyTabs, type HistoryTab } from "../logic/history";

const PAGE_SIZE = 20;

/** Everything logged, newest first, loading more as they ask for it. */
export default function HistoryScreen() {
  const [tab, setTab] = useState<HistoryTab>("meals");
  const list = usePagedList<Meal | WorkoutLog>(
    (cursor) =>
      tab === "meals"
        ? api.meals.history({ limit: PAGE_SIZE, cursor })
        : api.workoutLogs.history({ limit: PAGE_SIZE, cursor }),
    tab,
  );
  const days = groupByDay(list.items);

  return (
    <Screen>
      <Pressable
        accessibilityRole="link"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/diary")
        }
        style={s.back}
        hitSlop={8}
      >
        <Icon name="arrow-back" size={18} color={c.primary} />
        <Text style={s.backText}>Diary</Text>
      </Pressable>
      <Eyebrow>Your record</Eyebrow>
      <Title>History</Title>
      <View style={s.tabs}>
        {historyTabs.map((t) => (
          <Chip
            key={t.key}
            label={t.label}
            selected={tab === t.key}
            onPress={() => setTab(t.key)}
          />
        ))}
      </View>

      {list.error ? <Notice onRetry={list.reload}>{list.error}</Notice> : null}
      {!list.loaded ? (
        list.error ? null : (
          <Loading />
        )
      ) : days.length === 0 ? (
        <Card>
          <Text style={s.muted}>
            {tab === "meals"
              ? "No meals logged yet."
              : "No workouts logged yet."}
          </Text>
        </Card>
      ) : (
        days.map((day) => (
          <Card key={day.date}>
            <Text style={s.day}>{dayLabel(day.date)}</Text>
            {day.items.map((item) =>
              "mealType" in item ? (
                <MealRow key={item.id} meal={item} onRemoved={list.reload} />
              ) : (
                <SessionRow key={item.id} log={item} onChanged={list.reload} />
              ),
            )}
          </Card>
        ))
      )}
      {list.loaded && list.hasMore ? (
        <Button
          label="Show older"
          kind="secondary"
          icon="chevron-down"
          busy={list.loadingMore}
          onPress={() => void list.loadMore()}
        />
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  backText: { color: c.primary, fontWeight: "700", fontSize: 15 },
  tabs: { flexDirection: "row", gap: 8 },
  day: { fontSize: 13, fontWeight: "700", color: c.muted },
  muted: { color: c.muted, fontSize: 14, lineHeight: 20 },
});
