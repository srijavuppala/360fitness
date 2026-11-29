import { useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { localDate, newId } from "../../domain/meals";
import { workoutStarters, starterRoutine } from "../../domain/workout-library";
import { RoutineFocus } from "./WorkoutFocus";
import {
  changeWeek,
  deleteRoutine,
  deleteSession,
  duplicateRoutine,
  formatWorkoutTime,
  removeSchedule,
  rescheduleWorkout,
  repeatWorkout,
  saveRoutine,
  scheduleWorkout,
  skipSchedule,
  startWorkout,
  workoutSummary,
  workoutWeek,
  type WorkoutRoutine,
  type WorkoutSchedule,
  type WorkoutSession,
} from "../../domain/workouts";
import { DetailSheet, MobileFrame, SettingsRow } from "../MobileFrame";
import { Button, Copy, Field, Notice } from "../ui";
import {
  StarterCard,
  StarterPreview,
  WorkoutSteps,
  workoutArt,
} from "./WorkoutVisuals";
import { RoutineEditor } from "./RoutineEditor";
import {
  DateLabel,
  SmallButton,
  useWorkoutActions,
  useWorkoutClock,
  WorkoutHeading,
  ws,
} from "./shared";
import { colors as c } from "../../theme";

export function WorkoutPlanner() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const { data, run, saving, error, setError } = useWorkoutActions();
  const now = useWorkoutClock(30000);
  const today = localDate(now);
  const tab = view === "history" || view === "week" ? view : "routines";
  function setTab(value: "week" | "routines" | "history") {
    router.setParams({ view: value });
  }
  const starterLock = useRef(false);
  const [starter, setStarter] = useState<{
    index: number;
    routine: WorkoutRoutine;
  } | null>(null);
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<WorkoutRoutine | null>(null);
  const [planning, setPlanning] = useState<{
    routineId: string;
    scheduleId?: string;
    operationId?: string;
    date: string;
  } | null>(null);
  const [slot, setSlot] = useState<WorkoutSchedule | null>(null);
  const [review, setReview] = useState<WorkoutSession | null>(null);
  const [confirm, setConfirm] = useState<
    "routine" | "session" | "schedule" | null
  >(null);
  const [routineMenu, setRoutineMenu] = useState<WorkoutRoutine | null>(null);
  const [historyLimit, setHistoryLimit] = useState(10);
  const days = workoutWeek(selected);
  const weeklySessions = data.sessions.filter((session) =>
    days.includes(session.date),
  );
  const daySlots = data.schedule.filter((item) => item.date === selected);
  const daySessions = data.sessions.filter(
    (session) => session.date === selected,
  );
  const history = [...data.sessions].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt),
  );
  function openEditor(routine: WorkoutRoutine) {
    setRoutineMenu(null);
    setEditing(routine);
    setError("");
  }
  async function begin(routineId: string, scheduleId?: string) {
    if (
      await run((previous) =>
        startWorkout(previous, routineId, today, new Date(), scheduleId),
      )
    ) {
      setSlot(null);
      router.push("/workout-session");
    }
  }
  async function repeat(session: WorkoutSession) {
    if (await run((previous) => repeatWorkout(previous, session.id, today))) {
      setReview(null);
      router.push("/workout-session");
    }
  }
  async function saveStarter(start: boolean) {
    if (!starter || starterLock.current) return;
    starterLock.current = true;
    try {
      const routine = starter.routine;
      if (
        await run((previous) => {
          const saved = saveRoutine(previous, routine);
          return start ? startWorkout(saved, routine.id, today) : saved;
        })
      ) {
        setStarter(null);
        setTab("routines");
        if (start) router.push("/workout-session");
      }
    } finally {
      starterLock.current = false;
    }
  }
  const summary = review ? workoutSummary(review) : null;
  return (
    <MobileFrame
      bottomInset={false}
      header={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <WorkoutHeading
              back={false}
              title="Your workouts"
              subtitle="Pick a workout. Log what you do. See your progress."
            />
          </View>
          <Image
            source={workoutArt[0]}
            resizeMode="contain"
            accessible={false}
            style={{ width: 72, height: 72, borderRadius: 16 }}
          />
        </View>
      }
      footer={
        <Button
          secondary
          icon="add"
          disabled={saving}
          onPress={() => {
            setEditing({
              id: newId(),
              name: "",
              unit: data.unit,
              exercises: [],
            });
            setError("");
          }}
        >
          Build my own workout
        </Button>
      }
    >
      {error ? <Notice error>{error}</Notice> : null}
      {data.active ? (
        <View style={ws.banner}>
          <Text style={ws.name}>Your workout is waiting</Text>
          <Copy muted>
            {data.active.name} · {workoutSummary(data.active).sets} sets checked
          </Copy>
          <Button onPress={() => router.push("/workout-session")}>
            Resume workout
          </Button>
        </View>
      ) : null}
      {tab === "routines" ? <WorkoutSteps /> : null}
      <SmallButton onPress={() => router.push("/fitness-progress")}>
        Goals & progress
      </SmallButton>
      <View style={ws.tabs}>
        {(["routines", "week", "history"] as const).map((value) => (
          <View key={value} style={{ flex: 1 }}>
            <SmallButton selected={tab === value} onPress={() => setTab(value)}>
              {value === "week"
                ? "My week"
                : value === "routines"
                  ? "Workouts"
                  : "History"}
            </SmallButton>
          </View>
        ))}
      </View>
      {tab === "week" ? (
        <>
          <View style={ws.card}>
            <View style={[ws.row, { justifyContent: "space-between" }]}>
              <SmallButton
                label="Previous workout week"
                onPress={() => setSelected(changeWeek(selected, -1))}
              >
                ‹
              </SmallButton>
              <Text style={ws.label}>
                {new Date(`${days[0]}T12:00:00`).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </Text>
              <SmallButton
                label="Next workout week"
                onPress={() => setSelected(changeWeek(selected, 1))}
              >
                ›
              </SmallButton>
            </View>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {days.map((date) => {
                const completed = data.sessions.some(
                  (session) => session.date === date,
                );
                const planned = data.schedule.some(
                  (item) => item.date === date && !item.skipped,
                );
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityLabel={`${date}${completed ? ", completed workout" : planned ? ", planned workout" : ""}`}
                    accessibilityState={{ selected: selected === date }}
                    aria-pressed={selected === date}
                    onPress={() => setSelected(date)}
                    style={{
                      flex: 1,
                      minHeight: 70,
                      gap: 5,
                      borderRadius: 12,
                      paddingVertical: 9,
                      alignItems: "center",
                      backgroundColor:
                        date === selected ? c.accent : c.background,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        color: date === selected ? c.onAccent : c.muted,
                      }}
                    >
                      {new Date(`${date}T12:00:00`).toLocaleDateString(
                        "en-US",
                        { weekday: "narrow" },
                      )}
                    </Text>
                    <Text
                      style={{
                        color: date === selected ? c.onAccent : c.text,
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      {Number(date.slice(-2))}
                    </Text>
                    <Text
                      style={{
                        color: date === selected ? c.onAccent : c.accent,
                        fontSize: 10,
                      }}
                    >
                      {completed ? "✓" : planned ? "•" : " "}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Copy muted style={{ fontSize: 13 }}>
              {weeklySessions.length} completed ·{" "}
              {Math.round(
                weeklySessions.reduce(
                  (sum, session) => sum + session.durationSeconds,
                  0,
                ) / 60,
              )}{" "}
              min logged this week
            </Copy>
            <SmallButton onPress={() => setSelected(today)}>Today</SmallButton>
          </View>
          <DateLabel date={selected} />
          {!daySlots.length && !daySessions.length ? (
            <View style={ws.card}>
              <Text style={ws.name}>Room to move. Or rest.</Text>
              <Copy muted>No workout planned for this day.</Copy>
            </View>
          ) : null}
          {daySlots.map((item) => {
            const routine = data.routines.find((r) => r.id === item.routineId)!;
            const finished = data.sessions.find(
              (s) => s.scheduleId === item.id,
            );
            return (
              <SettingsRow
                key={item.id}
                title={routine.name}
                detail={
                  finished
                    ? "Completed · view log"
                    : data.active?.scheduleId === item.id
                      ? "In progress · resume"
                      : item.skipped
                        ? "Skipped · tap to change"
                        : "Planned · not yet completed"
                }
                icon={finished ? "checkmark-circle-outline" : "barbell-outline"}
                onPress={() => {
                  setError("");
                  setConfirm(null);
                  if (finished) setReview(finished);
                  else if (data.active?.scheduleId === item.id)
                    router.push("/workout-session");
                  else setSlot(item);
                }}
              />
            );
          })}
          {daySessions
            .filter(
              (session) =>
                !daySlots.some((item) => item.id === session.scheduleId),
            )
            .map((session) => (
              <SettingsRow
                key={session.id}
                title={session.name}
                detail={`Completed · ${Math.round(session.durationSeconds / 60)} min`}
                icon="checkmark-circle-outline"
                onPress={() => {
                  setConfirm(null);
                  setReview(session);
                }}
              />
            ))}
          <Button
            secondary
            icon="calendar-outline"
            disabled={saving || !data.routines.length}
            onPress={() => {
              setError("");
              setPlanning({
                routineId: data.routines[0].id,
                date: selected,
                operationId: newId(),
              });
            }}
          >
            Plan a workout
          </Button>
          {!data.routines.length ? (
            <Copy muted>Start with an editable routine below.</Copy>
          ) : null}
        </>
      ) : null}
      {tab === "routines" ? (
        <>
          {data.routines.length ? (
            <Text style={ws.name}>Your saved workouts</Text>
          ) : null}
          {data.routines.length ? (
            <Copy muted>Tap Start workout to begin logging.</Copy>
          ) : null}
          {data.routines.map((routine) => (
            <View key={routine.id} style={ws.card}>
              <Text style={ws.name}>{routine.name}</Text>
              <RoutineFocus exercises={routine.exercises} />
              <Copy muted>
                {routine.exercises.length} exercises ·{" "}
                {routine.exercises.reduce((sum, e) => sum + e.sets.length, 0)}{" "}
                sets · {routine.unit}
              </Copy>
              <Text style={ws.muted}>
                {routine.exercises.map((exercise) => exercise.name).join(" · ")}
              </Text>
              <Button
                icon="play"
                disabled={saving || !!data.active}
                onPress={() => void begin(routine.id)}
              >
                Start workout
              </Button>
              {data.active ? (
                <Copy muted>
                  Resume or finish your current workout to start another.
                </Copy>
              ) : null}
              <View style={ws.wrap}>
                <SmallButton
                  onPress={() => {
                    setRoutineMenu(routine);
                    setConfirm(null);
                    setError("");
                  }}
                  label={`Edit or schedule ${routine.name}`}
                >
                  Edit or schedule
                </SmallButton>
              </View>
            </View>
          ))}
          {!data.routines.length ? (
            <Copy>
              You haven’t saved a routine yet. Pick an example or create your
              own.
            </Copy>
          ) : null}
        </>
      ) : null}
      {tab === "history" ? (
        <>
          <Copy muted>
            {data.sessions.length} completed workouts. Only checked sets count
            toward your totals.
          </Copy>
          {!data.sessions.length ? (
            <View style={ws.card}>
              <Text style={ws.name}>Your first workout starts here.</Text>
              <Copy muted>
                Finish a session to see your sets, time and progress.
              </Copy>
              <SmallButton onPress={() => setTab("routines")}>
                Choose a routine
              </SmallButton>
            </View>
          ) : null}
          {history.slice(0, historyLimit).map((session) => (
            <SettingsRow
              key={session.id}
              title={session.name}
              detail={`${session.date} · ${Math.round(session.durationSeconds / 60)} min · ${workoutSummary(session).sets} sets`}
              icon="fitness-outline"
              onPress={() => {
                setConfirm(null);
                setReview(session);
              }}
            />
          ))}
          {history.length > historyLimit ? (
            <SmallButton onPress={() => setHistoryLimit(historyLimit + 10)}>
              Show more workouts
            </SmallButton>
          ) : null}
        </>
      ) : null}
      {tab === "routines" ? (
        <>
          <Text accessibilityRole="header" style={ws.name}>
            Choose a workout to try
          </Text>
          <Copy muted>
            Preview the exercises first. Start as-is or make it your own.
          </Copy>
          {workoutStarters.map((item, index) => (
            <StarterCard
              key={item.name}
              index={index}
              onPress={() => {
                setError("");
                setStarter({
                  index,
                  routine: starterRoutine(index, data.unit),
                });
              }}
            />
          ))}
        </>
      ) : null}
      <Text style={ws.muted}>
        Saved on this device. Workouts do not change your food target. Timers
        have no background sound or notifications.
      </Text>

      <DetailSheet
        title={starter?.routine.name ?? "Preview workout"}
        visible={!!starter}
        onClose={() => {
          if (!saving) setStarter(null);
        }}
      >
        {starter ? (
          <>
            <StarterPreview index={starter.index} routine={starter.routine} />
            {error ? <Notice error>{error}</Notice> : null}
            <Button
              icon="play"
              disabled={saving || !!data.active}
              onPress={() => void saveStarter(true)}
            >
              Save & start workout
            </Button>
            {data.active ? (
              <Copy muted>
                Resume or finish your current workout before starting another.
              </Copy>
            ) : null}
            <Button
              secondary
              disabled={saving}
              onPress={() => {
                const routine = starter.routine;
                setStarter(null);
                openEditor(routine);
              }}
            >
              Customize first
            </Button>
            <SmallButton
              disabled={saving}
              onPress={() => void saveStarter(false)}
            >
              Save for later
            </SmallButton>
          </>
        ) : null}
      </DetailSheet>
      <DetailSheet
        title="Edit routine"
        visible={!!editing}
        onClose={() => {
          if (!saving) setEditing(null);
        }}
      >
        {editing ? (
          <RoutineEditor
            key={editing.id}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={(routine) =>
              run((previous) => saveRoutine(previous, routine))
            }
          />
        ) : null}
      </DetailSheet>
      <DetailSheet
        title={routineMenu?.name ?? "Routine"}
        visible={!!routineMenu}
        onClose={() => setRoutineMenu(null)}
      >
        {routineMenu ? (
          <>
            {error ? <Notice error>{error}</Notice> : null}
            <Button
              disabled={saving || !!data.active}
              onPress={() => {
                void (async () => {
                  await begin(routineMenu.id);
                  setRoutineMenu(null);
                })();
              }}
            >
              Start workout
            </Button>
            <Button secondary onPress={() => openEditor(routineMenu)}>
              Edit routine
            </Button>
            <Button
              secondary
              onPress={() => {
                setPlanning({
                  routineId: routineMenu.id,
                  date: selected,
                  operationId: newId(),
                });
                setRoutineMenu(null);
              }}
            >
              Add to my week
            </Button>
            <Button
              secondary
              disabled={saving}
              onPress={() =>
                void (async () => {
                  if (
                    await run((previous) =>
                      duplicateRoutine(previous, routineMenu.id),
                    )
                  )
                    setRoutineMenu(null);
                })()
              }
            >
              Duplicate routine
            </Button>
            {confirm === "routine" ? (
              <>
                <Notice>
                  Delete this routine and its calendar entries? Your completed
                  logs and active workout stay saved.
                </Notice>
                <Button
                  disabled={saving}
                  onPress={() =>
                    void (async () => {
                      if (
                        await run((previous) =>
                          deleteRoutine(previous, routineMenu.id),
                        )
                      )
                        setRoutineMenu(null);
                    })()
                  }
                >
                  Delete routine
                </Button>
                <SmallButton onPress={() => setConfirm(null)}>
                  Keep routine
                </SmallButton>
              </>
            ) : (
              <SmallButton danger onPress={() => setConfirm("routine")}>
                Delete routine…
              </SmallButton>
            )}
          </>
        ) : null}
      </DetailSheet>
      <DetailSheet
        title={planning?.scheduleId ? "Move workout" : "Plan a workout"}
        visible={!!planning}
        onClose={() => {
          if (!saving) setPlanning(null);
        }}
      >
        {planning ? (
          <>
            {error ? <Notice error>{error}</Notice> : null}
            <Field
              label="Workout date (YYYY-MM-DD)"
              value={planning.date}
              onChangeText={(date) => setPlanning({ ...planning, date })}
              maxLength={10}
              placeholder="2026-11-28"
            />
            {!planning.scheduleId
              ? data.routines.map((routine) => (
                  <SmallButton
                    key={routine.id}
                    selected={planning.routineId === routine.id}
                    onPress={() =>
                      setPlanning({ ...planning, routineId: routine.id })
                    }
                  >
                    {routine.name}
                  </SmallButton>
                ))
              : null}
            <Button
              busy={saving}
              onPress={() =>
                void (async () => {
                  if (
                    await run((previous) =>
                      planning.scheduleId
                        ? rescheduleWorkout(
                            previous,
                            planning.scheduleId,
                            planning.date,
                          )
                        : scheduleWorkout(
                            previous,
                            planning.routineId,
                            planning.date,
                            planning.operationId,
                          ),
                    )
                  ) {
                    setSelected(planning.date);
                    setPlanning(null);
                    setTab("week");
                  }
                })()
              }
            >
              Save to my week
            </Button>
          </>
        ) : null}
      </DetailSheet>
      <DetailSheet
        title="Planned workout"
        visible={!!slot}
        onClose={() => setSlot(null)}
      >
        {slot ? (
          <>
            {error ? <Notice error>{error}</Notice> : null}
            <Text style={ws.name}>
              {
                data.routines.find((routine) => routine.id === slot.routineId)
                  ?.name
              }
            </Text>
            <DateLabel date={slot.date} />
            {slot.date === today && !slot.skipped ? (
              <Button
                disabled={saving || !!data.active}
                onPress={() => void begin(slot.routineId, slot.id)}
              >
                Start workout
              </Button>
            ) : (
              <Copy muted>
                {slot.skipped
                  ? "This workout is skipped."
                  : "Move this workout to today when you’re ready to start."}
              </Copy>
            )}
            <Button
              secondary
              disabled={saving}
              onPress={() => {
                setPlanning({
                  routineId: slot.routineId,
                  scheduleId: slot.id,
                  date: slot.date,
                });
                setSlot(null);
              }}
            >
              Move to another day
            </Button>
            <Button
              secondary
              disabled={saving}
              onPress={() =>
                void (async () => {
                  if (
                    await run((previous) =>
                      skipSchedule(previous, slot.id, !slot.skipped),
                    )
                  )
                    setSlot(null);
                })()
              }
            >
              {slot.skipped ? "Undo skip" : "Skip workout"}
            </Button>
            {confirm === "schedule" ? (
              <>
                <Notice>Remove this workout from your calendar?</Notice>
                <Button
                  disabled={saving}
                  onPress={() =>
                    void (async () => {
                      if (
                        await run((previous) =>
                          removeSchedule(previous, slot.id),
                        )
                      )
                        setSlot(null);
                    })()
                  }
                >
                  Remove planned workout
                </Button>
                <SmallButton onPress={() => setConfirm(null)}>
                  Keep it
                </SmallButton>
              </>
            ) : (
              <SmallButton danger onPress={() => setConfirm("schedule")}>
                Remove from calendar…
              </SmallButton>
            )}
          </>
        ) : null}
      </DetailSheet>
      <DetailSheet
        title="Workout log"
        visible={!!review}
        onClose={() => setReview(null)}
      >
        {review && summary ? (
          <>
            {error ? <Notice error>{error}</Notice> : null}
            <Text style={ws.title}>{review.name}</Text>
            <DateLabel date={review.date} />
            <Copy>
              {Math.round(review.durationSeconds / 60)} min · {summary.sets}{" "}
              sets{summary.reps ? ` · ${summary.reps} reps` : ""}
            </Copy>
            {summary.volume > 0 ? (
              <Copy muted>
                {summary.volume.toLocaleString()} {review.unit} lifted across
                recorded sets
              </Copy>
            ) : null}
            {summary.timedSeconds > 0 ? (
              <Copy muted>
                {formatWorkoutTime(summary.timedSeconds)} in timed exercises
              </Copy>
            ) : null}
            {review.exercises.map((exercise) => (
              <View key={exercise.id} style={ws.card}>
                <Text style={ws.name}>{exercise.name}</Text>
                {exercise.sets.map((set, index) => (
                  <Copy key={set.id} muted={!set.completed}>
                    {index + 1}. {set.completed ? "✓" : "Not completed ·"}{" "}
                    {exercise.kind === "strength"
                      ? `${set.reps ?? "—"} reps · ${set.weight === null ? "load not recorded" : `${set.weight} ${review.unit}`}`
                      : formatWorkoutTime(set.seconds ?? 0)}
                  </Copy>
                ))}
              </View>
            ))}
            <Button
              disabled={saving || !!data.active}
              onPress={() => void repeat(review)}
            >
              Repeat as a new workout
            </Button>
            {confirm === "session" ? (
              <>
                <Notice>
                  Delete this completed log? This also removes it from your
                  totals.
                </Notice>
                <Button
                  disabled={saving}
                  onPress={() =>
                    void (async () => {
                      if (
                        await run((previous) =>
                          deleteSession(previous, review.id),
                        )
                      )
                        setReview(null);
                    })()
                  }
                >
                  Delete workout log
                </Button>
                <SmallButton onPress={() => setConfirm(null)}>
                  Keep log
                </SmallButton>
              </>
            ) : (
              <SmallButton danger onPress={() => setConfirm("session")}>
                Delete log…
              </SmallButton>
            )}
          </>
        ) : null}
      </DetailSheet>
    </MobileFrame>
  );
}
