import { router } from "expo-router";
import { AppHeader } from "../../account/components/AppHeader";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { PlanCard } from "../components/PlanCard";
import { SessionRow } from "../components/SessionRow";
import {
  Button,
  Card,
  CardTitle,
  Eyebrow,
  Icon,
  Loading,
  Notice,
  Screen,
  Title,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import {
  addDays,
  dayLabel,
  fromDay,
  today,
  weekDays,
  weekdayShort,
  weekLabel,
} from "../../../shared/lib/dates";
import { ApiError } from "../../../api/http";
import { useLoader } from "../../../shared/hooks/useLoader";
import { usePagedList } from "../../../shared/hooks/usePagedList";
import { templateSections, type WorkoutPlan } from "../logic/workouts";
import { colors as c } from "../../../shared/ui/theme";

/** How many saved workouts show before "Show more". */
const SAVED_PAGE = 5;

export default function TrainScreen() {
  const [selected, setSelected] = useState(today());
  const days = weekDays(selected);
  const { data, error, reload } = useLoader(
    async () => ({ logs: await api.workoutLogs.inRange(days[0], days[6]) }),
    days[0],
  );
  // Saved workouts can grow without limit, so they load a few at a time.
  const saved = usePagedList((cursor) =>
    api.workouts.list({ limit: SAVED_PAGE, cursor }),
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const schedule = async (plan: WorkoutPlan, source: "template" | "custom") => {
    setBusyId(plan.id);
    setMessage(null);
    try {
      await api.workoutLogs.add({
        date: selected,
        title: plan.name,
        minutes: plan.minutes,
        source,
        refId: plan.id,
        status: "planned",
      });
      setMessage(`${plan.name} added to ${dayLabel(selected)}.`);
      await reload();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Couldn't schedule it.");
    } finally {
      setBusyId(null);
    }
  };

  const dayLogs = data?.logs.filter((l) => l.date === selected) ?? [];
  const dayName = selected === today() ? "today" : weekdayShort(selected);
  const isPlanned = (id: string) =>
    dayLogs.some((l) => l.refId === id && l.status === "planned");

  return (
    <Screen header={<AppHeader />}>
      <Eyebrow>Your schedule</Eyebrow>
      <View style={s.titleRow}>
        <Title>Workout</Title>
        <Button
          label="Create workout"
          icon="add"
          small
          onPress={() =>
            router.push({
              pathname: "/create-workout",
              params: { date: selected },
            })
          }
        />
      </View>

      <View style={s.weekRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          onPress={() => setSelected(addDays(selected, -7))}
          hitSlop={8}
        >
          <Icon name="chevron-back" color={c.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to this week"
          onPress={() => setSelected(today())}
        >
          <Text style={s.weekLabel}>{weekLabel(selected)}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next week"
          onPress={() => setSelected(addDays(selected, 7))}
          hitSlop={8}
        >
          <Icon name="chevron-forward" color={c.primary} />
        </Pressable>
      </View>
      <View style={s.days}>
        {days.map((d) => {
          const active = d === selected;
          const has = data?.logs.some((l) => l.date === d);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={dayLabel(d)}
              onPress={() => setSelected(d)}
              style={[s.day, active && { backgroundColor: c.primary }]}
            >
              <Text style={[s.dayName, active && { color: c.onPrimary }]}>
                {weekdayShort(d)}
              </Text>
              <Text style={[s.dayNum, active && { color: c.onPrimary }]}>
                {fromDay(d).getDate()}
              </Text>
              <View
                style={[
                  s.dot,
                  {
                    backgroundColor: has
                      ? active
                        ? c.onPrimary
                        : c.primary
                      : "transparent",
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      {error ? <Notice onRetry={reload}>{error}</Notice> : null}
      {message ? <Text style={s.message}>{message}</Text> : null}

      <Card>
        <CardTitle>{dayLabel(selected)}</CardTitle>
        {!data ? (
          <Loading />
        ) : dayLogs.length ? (
          dayLogs.map((log) => (
            <SessionRow key={log.id} log={log} onChanged={reload} />
          ))
        ) : (
          <Text style={s.muted}>
            Nothing planned yet. Start a session now or plan one below.
          </Text>
        )}
        <Button
          label="Start a session"
          icon="play"
          onPress={() =>
            router.push({
              pathname: "/log-workout",
              params: { date: selected },
            })
          }
        />
      </Card>

      <Text style={s.section}>My workouts</Text>
      {saved.error ? (
        <Notice onRetry={saved.reload}>{saved.error}</Notice>
      ) : null}
      {!saved.loaded ? (
        saved.error ? null : (
          <Loading />
        )
      ) : saved.items.length === 0 ? (
        <Card>
          <Text style={s.muted}>No saved workouts yet.</Text>
          <Button
            label="Create your first workout"
            icon="add"
            kind="secondary"
            onPress={() =>
              router.push({
                pathname: "/create-workout",
                params: { date: selected },
              })
            }
          />
        </Card>
      ) : (
        saved.items.map((w) => (
          <PlanCard
            key={w.id}
            plan={w}
            busy={busyId === w.id}
            dayName={dayName}
            planned={isPlanned(w.id)}
            onSchedule={() => schedule(w, "custom")}
          />
        ))
      )}
      {saved.hasMore ? (
        <Button
          label="Show more of my workouts"
          kind="secondary"
          icon="chevron-down"
          busy={saved.loadingMore}
          onPress={() => void saved.loadMore()}
        />
      ) : null}

      {templateSections.map((section) => (
        <View key={section.title} style={{ gap: 12 }}>
          <Text style={s.section}>{section.title}</Text>
          {section.plans.map((p) => (
            <PlanCard
              key={p.id}
              plan={p}
              busy={busyId === p.id}
              dayName={dayName}
              planned={isPlanned(p.id)}
              onSchedule={() => schedule(p, "template")}
            />
          ))}
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  weekLabel: { fontSize: 15, fontWeight: "700", color: c.text },
  days: { flexDirection: "row", gap: 6 },
  day: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    gap: 3,
  },
  dayName: { fontSize: 11, color: c.muted, fontWeight: "600" },
  dayNum: { fontSize: 16, color: c.text, fontWeight: "700" },
  dot: { width: 5, height: 5, borderRadius: 3 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 20 },
  message: { color: c.primary, fontWeight: "600" },
  section: {
    fontSize: 19,
    fontWeight: "800",
    color: c.text,
    marginTop: 10,
    letterSpacing: -0.3,
  },
});
