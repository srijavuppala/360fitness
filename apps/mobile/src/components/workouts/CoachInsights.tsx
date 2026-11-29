import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BodyArea } from "../../domain/workout-focus";
import {
  groupLabels,
  muscleArea,
  muscleGroups,
  muscleList,
  muscles as muscleNames,
  type MuscleGroup,
} from "../../domain/exercise-catalog";
import {
  monthGrid,
  muscleRecovery,
  recoveryState,
  shiftMonth,
  targetHistory,
  weeklyTargets,
  workoutStats,
} from "../../domain/workout-coach";
import { localDate } from "../../domain/local-records";
import type { WorkoutData, WorkoutSession } from "../../domain/workouts";
import { colors as c } from "../../theme";
import { Copy, Icon, type IconName } from "../ui";
import {
  BodyFigure,
  coachColors,
  ProgressRing,
  recoveryColor,
  StatTile,
} from "./CoachVisuals";
import { ws } from "./shared";

/* ------------------------------ Body ------------------------------ */

export function BodyRecovery({ data }: { data: WorkoutData }) {
  const recovery = useMemo(
    () => muscleRecovery(data.sessions),
    [data.sessions],
  );
  // An area shows its least-recovered muscle (e.g. thighs = quads/hamstrings).
  const fill = useMemo(() => {
    const worst: Partial<Record<BodyArea, number>> = {};
    for (const m of muscleList) {
      const area = muscleArea[m];
      worst[area] = Math.min(worst[area] ?? 100, recovery[m]);
    }
    return Object.fromEntries(
      Object.entries(worst).map(([area, p]) => [area, recoveryColor(p!)]),
    ) as Partial<Record<BodyArea, string>>;
  }, [recovery]);
  const sorted = [...muscleList].sort((a, b) => recovery[a] - recovery[b]);
  const ready = muscleList.filter((m) => recovery[m] >= 90).length;
  return (
    <>
      <View style={ws.card}>
        <Text accessibilityRole="header" style={ws.name}>
          Muscle recovery
        </Text>
        <Copy muted>
          {ready === muscleList.length
            ? "Everything is fresh — a great day for a full workout."
            : `${ready} of ${muscleList.length} muscle groups are ready to train.`}
        </Copy>
        <View style={i.figures} accessible={false}>
          {(["front", "back"] as const).map((side) => (
            <View key={side} style={{ alignItems: "center", gap: 4 }}>
              <BodyFigure side={side} fill={fill} width={110} />
              <Text style={ws.muted}>
                {side === "front" ? "Front" : "Back"}
              </Text>
            </View>
          ))}
        </View>
        <View style={i.legend}>
          {[
            ["Ready", coachColors.ready],
            ["Recovering", coachColors.recovering],
            ["Fatigued", coachColors.fatigued],
          ].map(([label, color]) => (
            <View key={label} style={ws.row}>
              <View style={[i.dot, { backgroundColor: color }]} />
              <Text style={ws.muted}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={ws.card}>
        {sorted.map((m) => (
          <View
            key={m}
            style={{ gap: 6 }}
            accessible
            accessibilityLabel={`${muscleNames[m]} ${recovery[m]}% recovered, ${recoveryState(recovery[m])}`}
          >
            <View style={[ws.row, { justifyContent: "space-between" }]}>
              <Text style={i.muscle}>{muscleNames[m]}</Text>
              <Text style={[i.percent, { color: recoveryColor(recovery[m]) }]}>
                {recovery[m]}% · {recoveryState(recovery[m])}
              </Text>
            </View>
            <View style={i.track}>
              <View
                style={[
                  i.bar,
                  {
                    width: `${recovery[m]}%`,
                    backgroundColor: recoveryColor(recovery[m]),
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
      <Text style={ws.muted}>
        Estimated from your completed sets over the last 3 days: big muscles
        take about 72 hours to recover, smaller ones about 48. Sleep, stress and
        soreness matter too — trust how you feel.
      </Text>
    </>
  );
}

/* ----------------------------- Targets ----------------------------- */

const groupIcons: Record<MuscleGroup, IconName> = {
  push: "arrow-up-circle-outline",
  pull: "arrow-down-circle-outline",
  legs: "walk-outline",
  core: "ellipse-outline",
};
export function WeeklyTargets({ data }: { data: WorkoutData }) {
  const today = localDate();
  const targets = useMemo(() => weeklyTargets(data, today), [data, today]);
  const history = useMemo(() => targetHistory(data, today), [data, today]);
  const [open, setOpen] = useState<MuscleGroup | null>(null);
  return (
    <>
      <View style={[ws.card, { alignItems: "center" }]}>
        <ProgressRing progress={targets.progress} size={168} stroke={14}>
          <Text style={i.big}>{Math.round(targets.progress * 100)}%</Text>
          <Text style={ws.muted}>of weekly sets</Text>
        </ProgressRing>
        <Copy muted style={{ textAlign: "center" }}>
          {new Date(`${targets.start}T12:00:00`).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}{" "}
          –{" "}
          {new Date(`${targets.end}T12:00:00`).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}{" "}
          · about 10+ hard sets per muscle each week supports strength and
          muscle gains.
        </Copy>
      </View>
      {targets.groups.map((g) => (
        <View key={g.group} style={ws.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${groupLabels[g.group]}: ${g.done} of ${g.target} sets, ${g.left} to go`}
            accessibilityState={{ expanded: open === g.group }}
            onPress={() => setOpen(open === g.group ? null : g.group)}
            style={[ws.row, { gap: 14 }]}
          >
            <ProgressRing
              progress={g.progress}
              size={52}
              stroke={6}
              color={coachColors[g.group]}
            >
              <Icon
                name={groupIcons[g.group]}
                size={20}
                color={coachColors[g.group]}
              />
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text style={ws.name}>{groupLabels[g.group]}</Text>
              <Text style={ws.muted}>
                {g.done} / {g.target} sets
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={i.left}>{g.left || "✓"}</Text>
              <Text style={ws.muted}>{g.left ? "to go" : "done"}</Text>
            </View>
            <Icon
              name={open === g.group ? "chevron-up" : "chevron-forward"}
              size={18}
              color={c.muted}
            />
          </Pressable>
          {open === g.group
            ? muscleGroups[g.group].map((m) => (
                <View
                  key={m}
                  style={[
                    ws.row,
                    { justifyContent: "space-between", paddingLeft: 66 },
                  ]}
                >
                  <Text style={i.muscle}>{muscleNames[m]}</Text>
                  <Text style={ws.muted}>{targets.muscles[m]} sets</Text>
                </View>
              ))
            : null}
        </View>
      ))}
      <Text style={ws.name}>Previous weeks</Text>
      <View style={[ws.row, { justifyContent: "space-between" }]}>
        {history.map((h) => (
          <View key={h.start} style={{ alignItems: "center", gap: 6 }}>
            <ProgressRing progress={h.progress} size={58} stroke={6}>
              <Text style={i.small}>{Math.round(h.progress * 100)}%</Text>
            </ProgressRing>
            <Text style={ws.muted}>
              {new Date(`${h.start}T12:00:00`).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </Text>
          </View>
        ))}
      </View>
      <Text style={ws.muted}>
        A set counts toward a group when that group does the main work.
        Assisting muscles count as half a set in the detail view. Targets scale
        with your experience and workout days.
      </Text>
    </>
  );
}

/* ------------------------------- Log ------------------------------- */

export function WorkoutLog({
  data,
  onOpenSession,
}: {
  data: WorkoutData;
  onOpenSession(session: WorkoutSession): void;
}) {
  const today = localDate();
  const stats = useMemo(() => workoutStats(data, today), [data, today]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const grid = useMemo(() => monthGrid(month), [month]);
  const byDate = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const s of data.sessions)
      map.set(s.date, [...(map.get(s.date) ?? []), s]);
    return map;
  }, [data.sessions]);
  const [day, setDay] = useState<string | null>(null);
  const unitVolume =
    data.unit === "lb"
      ? `${Math.round(stats.volumeKg * 2.2046226218).toLocaleString()} lb`
      : `${stats.volumeKg.toLocaleString()} kg`;
  return (
    <>
      <View style={i.tiles}>
        <StatTile
          icon="barbell-outline"
          label="Workouts"
          value={String(stats.total)}
          detail={`${Math.round(stats.minutes / 60)} h trained`}
        />
        <StatTile
          icon="calendar-outline"
          label="Weekly goal"
          value={`${stats.thisWeek}/${stats.goal}`}
          detail="days this week"
        />
        <StatTile
          icon="flame-outline"
          label="Streak"
          value={`${stats.streak} ${stats.streak === 1 ? "week" : "weeks"}`}
          detail={`Best ${stats.bestStreak}`}
        />
        <StatTile
          icon="podium-outline"
          label="Lifted"
          value={unitVolume}
          detail="total volume"
        />
      </View>

      <View style={ws.card}>
        <Text style={ws.name}>Milestones</Text>
        <View style={i.badges}>
          {stats.milestones.map((m) => (
            <View
              key={m.id}
              style={i.badgeCell}
              accessible
              accessibilityLabel={`${m.label}${m.achieved ? ", achieved" : `, ${Math.round(m.progress * 100)}% there`}`}
            >
              <View style={[i.badge, m.achieved ? i.badgeOn : null]}>
                <Icon
                  name={m.icon as IconName}
                  size={22}
                  color={m.achieved ? c.onAccent : c.muted}
                />
              </View>
              <Text
                style={[i.badgeLabel, !m.achieved && { color: c.muted }]}
                numberOfLines={2}
              >
                {m.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={ws.card}>
        <View style={[ws.row, { justifyContent: "space-between" }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => setMonth(shiftMonth(month, -1))}
            style={ws.iconButton}
          >
            <Icon name="chevron-back" color={c.accent} />
          </Pressable>
          <Text style={ws.name}>
            {new Date(`${month}-01T12:00:00`).toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => setMonth(shiftMonth(month, 1))}
            style={ws.iconButton}
          >
            <Icon name="chevron-forward" color={c.accent} />
          </Pressable>
        </View>
        <View style={i.week}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, k) => (
            <Text key={k} style={i.weekday}>
              {d}
            </Text>
          ))}
        </View>
        {grid.map((week, w) => (
          <View key={w} style={i.week}>
            {week.map((date, k) => {
              if (!date) return <View key={k} style={i.cell} />;
              const has = byDate.has(date);
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={`${date}${has ? `, ${byDate.get(date)!.length} workout` : ""}`}
                  accessibilityState={{ selected: day === date }}
                  onPress={() => setDay(day === date ? null : date)}
                  style={[
                    i.cell,
                    has && i.cellDone,
                    date === today && i.cellToday,
                    day === date && i.cellSelected,
                  ]}
                >
                  <Text
                    style={[
                      i.cellText,
                      has && { color: c.onAccent, fontWeight: "700" },
                    ]}
                  >
                    {Number(date.slice(-2))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
        {day
          ? (byDate.get(day)?.map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                onPress={() => onOpenSession(s)}
                style={i.dayRow}
              >
                <Icon name="checkmark-circle" color={c.accent} size={20} />
                <Text style={[ws.name, { fontSize: 15, flex: 1 }]}>
                  {s.name}
                </Text>
                <Text style={ws.muted}>
                  {Math.round(s.durationSeconds / 60)} min
                </Text>
              </Pressable>
            )) ?? <Copy muted>No workout logged on this day.</Copy>)
          : null}
      </View>

      {stats.records.best.length ? (
        <View style={ws.card}>
          <View style={ws.row}>
            <Icon name="trophy-outline" color={c.accent} />
            <Text style={ws.name}>Best lifts</Text>
          </View>
          {[...stats.records.best]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 6)
            .map((r) => {
              const weight =
                data.unit === "lb"
                  ? Math.round(r.kg * 2.2046226218 * 10) / 10
                  : Math.round(r.kg * 10) / 10;
              const e1 =
                data.unit === "lb"
                  ? Math.round(r.e1rmKg * 2.2046226218)
                  : Math.round(r.e1rmKg);
              return (
                <View
                  key={r.name}
                  style={[ws.row, { justifyContent: "space-between" }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={i.muscle}>{r.name}</Text>
                    <Text style={ws.muted}>
                      {r.reps} × {weight} {data.unit} · {r.date}
                    </Text>
                  </View>
                  <Text style={i.percent}>
                    ~{e1} {data.unit} 1RM
                  </Text>
                </View>
              );
            })}
          <Text style={ws.muted}>
            Estimated one-rep max (Epley formula) — a progress indicator, not a
            number to test.
          </Text>
        </View>
      ) : null}
    </>
  );
}

const i = StyleSheet.create({
  figures: { flexDirection: "row", justifyContent: "center", gap: 28 },
  legend: { flexDirection: "row", justifyContent: "center", gap: 16 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  muscle: { fontSize: 15, fontWeight: "600", color: c.text },
  percent: {
    fontSize: 13,
    fontWeight: "700",
    color: c.accent,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: c.elevated,
    overflow: "hidden",
  },
  bar: { height: 8, borderRadius: 4 },
  big: { fontSize: 40, fontWeight: "800", color: c.text, fontStyle: "italic" },
  small: { fontSize: 13, fontWeight: "700", color: c.text },
  left: {
    fontSize: 20,
    fontWeight: "700",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  badges: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  badgeCell: {
    width: "25%",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 2,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: c.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOn: { backgroundColor: c.accent },
  badgeLabel: {
    fontSize: 11,
    textAlign: "center",
    color: c.text,
    fontWeight: "600",
  },
  week: { flexDirection: "row", gap: 4 },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: c.muted,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cellDone: { backgroundColor: c.accent },
  cellToday: { borderWidth: 2, borderColor: c.accent },
  cellSelected: { borderWidth: 2, borderColor: c.text },
  cellText: { fontSize: 13, color: c.text, fontVariant: ["tabular-nums"] },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
});
