import { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useApp } from "../data/store";
import { localDate } from "../domain/meals";
import {
  clearRest,
  completeSet,
  discardWorkout,
  elapsedSeconds,
  finishWorkout,
  formatWorkoutTime,
  pauseWorkout,
  restSecondsLeft,
  resumeWorkout,
  updateActive,
  workoutNumber,
  workoutSummary,
  type WorkoutData,
  type WorkoutExercise,
} from "../domain/workouts";
import { DetailSheet, MobileFrame } from "../components/MobileFrame";
import { Button, Copy, Field, Icon, Notice } from "../components/ui";
import {
  coachOf,
  exerciseHistory,
  lastPerformance,
  sessionRecords,
} from "../domain/workout-coach";
import {
  SessionGuidance,
  type Hold,
} from "../components/workouts/SessionGuidance";
import {
  AddExercise,
  ExerciseEditor,
} from "../components/workouts/ExerciseEditor";
import {
  WorkoutInputs,
  useWorkoutInputs,
} from "../components/workouts/WorkoutInputs";
import {
  DateLabel,
  SmallButton,
  useWorkoutActions,
  useWorkoutClock,
  WorkoutHeading,
  ws,
} from "../components/workouts/shared";
import { WorkoutLoggingHelp } from "../components/workouts/WorkoutVisuals";
import { RoutineFocus } from "../components/workouts/WorkoutFocus";
import { colors as c } from "../theme";

export default function WorkoutSessionScreen() {
  const { ready, state } = useApp();
  if (!ready || state.onboarding !== "complete") return <Redirect href="/" />;
  return (
    <WorkoutInputs>
      <Session />
    </WorkoutInputs>
  );
}
function Session() {
  const { data, run, error, setError, saving } = useWorkoutActions();
  const { flush } = useWorkoutInputs();
  const now = useWorkoutClock(1000, data.active);
  const [sheet, setSheet] = useState<"finish" | "discard" | "exercise" | null>(
    null,
  );
  const [removeId, setRemoveId] = useState("");
  const [duration, setDuration] = useState("");
  const [actualDate, setActualDate] = useState("");
  const [finished, setFinished] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [hold, setHold] = useState<Hold | null>(null);
  const history = useMemo(
    () => exerciseHistory(data.sessions),
    [data.sessions],
  );
  const active = data.active;
  async function action(change: (data: WorkoutData) => WorkoutData) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    try {
      if (!(await flush())) {
        setError("Check your entries before continuing.");
        return false;
      }
      return await run(change);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  if (finished)
    return (
      <MobileFrame header={<WorkoutHeading title="Workout saved" />}>
        <View style={ws.banner}>
          <Text style={ws.title}>That one’s in the books.</Text>
          <Copy>
            Your completed sets and actual duration are saved on this device.
          </Copy>
          {sessionRecords(data.sessions, finished).map((record) => (
            <View key={record.name} style={[ws.row, { gap: 8 }]}>
              <Icon name="trophy" color={c.accent} size={20} />
              <Text style={[ws.name, { fontSize: 15 }]}>
                New best: {record.name} · {record.reps} reps
              </Text>
            </View>
          ))}
          <Button
            onPress={() =>
              router.replace({
                pathname: "/workouts",
                params: { view: "history" },
              })
            }
          >
            View workout history
          </Button>
        </View>
        <Button secondary onPress={() => router.replace("/(tabs)/today")}>
          Back to Today
        </Button>
      </MobileFrame>
    );
  if (!active)
    return (
      <MobileFrame header={<WorkoutHeading title="Your workout" />}>
        <Copy>No workout in progress.</Copy>
        <Button onPress={() => router.replace("/workouts")}>
          Choose a routine
        </Button>
      </MobileFrame>
    );
  const elapsed = elapsedSeconds(active, now);
  const rest = restSecondsLeft(active, now);
  const summary = workoutSummary(active);
  const totalSets = active.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.length,
    0,
  );
  const disabled = busy || saving;
  const plan = coachOf(data).plan;
  const notes = plan?.sessionId === active.id ? plan.notes : {};
  async function stopHold() {
    const current = hold;
    if (!current) return;
    const seconds = Math.max(
      1,
      Math.round((Date.now() - current.startedAt) / 1000),
    );
    if (
      await action((previous) => {
        const live = previous.active;
        if (!live || live.id !== active!.id)
          throw new Error("This workout is no longer active.");
        const timed = updateActive(previous, {
          ...live,
          exercises: live.exercises.map((exercise) =>
            exercise.id === current.exerciseId
              ? {
                  ...exercise,
                  sets: exercise.sets.map((set) =>
                    set.id === current.setId ? { ...set, seconds } : set,
                  ),
                }
              : exercise,
          ),
        });
        return completeSet(timed, current.exerciseId, current.setId, true);
      })
    )
      setHold(null);
  }
  function changeExercise(
    exerciseId: string,
    edit: (item: WorkoutExercise) => WorkoutExercise,
  ) {
    return run((previous) => {
      const current = previous.active;
      if (!current || current.id !== active!.id)
        throw new Error("This workout is no longer active.");
      return updateActive(previous, {
        ...current,
        exercises: current.exercises.map((exercise) =>
          exercise.id === exerciseId ? edit(exercise) : exercise,
        ),
      });
    });
  }
  async function reviewFinish() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      if (!(await flush())) {
        setError("Check your entries before finishing.");
        return;
      }
      if (
        await run((previous) => {
          if (!previous.active || !workoutSummary(previous.active).sets)
            throw new Error("Complete at least one set before finishing.");
          return pauseWorkout(previous);
        })
      ) {
        setDuration(String(Math.max(1, Math.round(elapsed / 60))));
        setActualDate(active!.date);
        setSheet("finish");
      }
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return (
    <MobileFrame
      header={
        <WorkoutHeading
          title={active.name}
          subtitle="Enter what you did. Tap Done after each set."
        />
      }
      footer={
        <View style={{ gap: 10 }}>
          <Text style={ws.muted}>
            {summary.sets
              ? `${summary.sets} sets done · Ready when you are`
              : "Mark a set Done below, then finish to save your workout."}
          </Text>
          <Button
            icon="checkmark"
            disabled={disabled || summary.sets === 0}
            onPress={() => void reviewFinish()}
          >
            Finish workout
          </Button>
          <SmallButton
            disabled={disabled}
            onPress={() =>
              void (async () => {
                if (await action((previous) => pauseWorkout(previous)))
                  router.replace("/workouts");
              })()
            }
          >
            Save & leave
          </SmallButton>
        </View>
      }
    >
      {error ? <Notice error>{error}</Notice> : null}
      <View style={ws.banner}>
        <View
          style={[
            ws.row,
            { justifyContent: "space-between", flexWrap: "wrap" },
          ]}
        >
          <View>
            <Text style={ws.label}>
              {active.runningSince ? "WORKOUT TIME" : "PAUSED"}
            </Text>
            <Text style={ws.metric}>{formatWorkoutTime(elapsed)}</Text>
          </View>
          <View>
            <Text style={ws.label}>SETS CHECKED</Text>
            <Text style={ws.metric}>
              {summary.sets}
              <Text style={{ fontSize: 16, color: c.muted }}>
                {" "}
                / {totalSets}
              </Text>
            </Text>
          </View>
        </View>
        <SmallButton
          disabled={disabled}
          onPress={() =>
            void action((previous) =>
              previous.active?.runningSince
                ? pauseWorkout(previous)
                : resumeWorkout(previous),
            )
          }
        >
          {active.runningSince ? "Pause workout" : "Resume timer"}
        </SmallButton>
      </View>
      {rest > 0 ? (
        <View style={ws.card}>
          <View style={[ws.row, { justifyContent: "space-between" }]}>
            <View>
              <Text style={ws.label}>
                {active.runningSince ? "REST" : "REST PAUSED"}
              </Text>
              <Text style={ws.metric}>{formatWorkoutTime(rest)}</Text>
            </View>
            <SmallButton
              disabled={disabled}
              onPress={() => void run(clearRest)}
            >
              Skip rest
            </SmallButton>
          </View>
        </View>
      ) : null}
      <DateLabel date={active.date} />
      <RoutineFocus exercises={active.exercises} />
      <WorkoutLoggingHelp
        unit={active.unit}
        timedOnly={active.exercises.every(
          (exercise) => exercise.kind === "duration",
        )}
      />
      {active.exercises.map((exercise) => (
        <ExerciseEditor
          key={exercise.id}
          exercise={exercise}
          unit={active.unit}
          disabled={disabled}
          guidance={
            <SessionGuidance
              exercise={exercise}
              last={
                lastPerformance(history, exercise.name, active.unit)?.label ??
                null
              }
              note={notes[exercise.id]?.reason ?? null}
              hold={hold}
              now={now}
              disabled={disabled}
              onStartHold={(setId) =>
                setHold({
                  exerciseId: exercise.id,
                  setId,
                  startedAt: Date.now(),
                })
              }
              onStopHold={() => void stopHold()}
              onCancelHold={() => setHold(null)}
            />
          }
          onChange={(edit) => changeExercise(exercise.id, edit)}
          onToggle={(setId, completed) =>
            void action((previous) =>
              completeSet(previous, exercise.id, setId, completed),
            )
          }
          onRemove={() => {
            setRemoveId(exercise.id);
            setSheet("exercise");
          }}
        />
      ))}
      <AddExercise
        disabled={disabled || active.exercises.length >= 40}
        onAdd={(exercise) =>
          action((previous) =>
            updateActive(previous, {
              ...previous.active!,
              exercises: [...previous.active!.exercises, exercise],
            }),
          )
        }
      />
      <Copy muted style={{ fontSize: 12 }}>
        Values save when you leave a field; set actions save immediately. Only
        sets marked Done count. Editing a routine keeps your past logs.
      </Copy>
      <SmallButton
        danger
        disabled={disabled}
        onPress={() => setSheet("discard")}
      >
        Discard workout…
      </SmallButton>
      <DetailSheet
        title="Finish workout"
        visible={sheet === "finish"}
        onClose={() => {
          if (!disabled) setSheet(null);
        }}
      >
        {error ? <Notice error>{error}</Notice> : null}
        <Text style={ws.name}>{active.name}</Text>
        <Copy>
          {summary.sets} completed sets
          {summary.reps ? ` · ${summary.reps} reps` : ""}
        </Copy>
        <Field
          label="Actual duration (minutes)"
          value={duration}
          onChangeText={setDuration}
          keyboardType="decimal-pad"
        />
        <Field
          label="Workout date (YYYY-MM-DD)"
          value={actualDate}
          onChangeText={setActualDate}
          maxLength={10}
        />
        <Copy muted>
          Your timer is paused for review. Unchecked sets stay marked as not
          completed.
        </Copy>
        <Button
          busy={disabled}
          onPress={() =>
            void (async () => {
              if (
                await action((previous) => {
                  const minutes = workoutNumber(duration);
                  if (!minutes || minutes > 10080)
                    throw new Error(
                      "Enter actual minutes from 0.01 to 10,080.",
                    );
                  if (actualDate > localDate())
                    throw new Error(
                      "A completed workout cannot be dated in the future.",
                    );
                  const dated = {
                    ...previous,
                    active: { ...previous.active!, date: actualDate },
                  };
                  return finishWorkout(
                    dated,
                    active.id,
                    Math.max(1, Math.round(minutes * 60)),
                  );
                })
              ) {
                setSheet(null);
                setFinished(active.id);
              }
            })()
          }
        >
          Save completed workout
        </Button>
        <Button secondary disabled={disabled} onPress={() => setSheet(null)}>
          Back to session
        </Button>
      </DetailSheet>
      <DetailSheet
        title="Discard workout?"
        visible={sheet === "discard"}
        onClose={() => setSheet(null)}
      >
        {error ? <Notice error>{error}</Notice> : null}
        <Copy>
          This removes your active session and its sets. Your routine and
          planned workouts stay saved.
        </Copy>
        <Button
          disabled={disabled}
          onPress={() =>
            void (async () => {
              if (await run(discardWorkout)) router.replace("/workouts");
            })()
          }
        >
          Discard this workout
        </Button>
        <Button secondary onPress={() => setSheet(null)}>
          Keep workout
        </Button>
      </DetailSheet>
      <DetailSheet
        title="Remove exercise?"
        visible={sheet === "exercise"}
        onClose={() => setSheet(null)}
      >
        {error ? <Notice error>{error}</Notice> : null}
        <Copy>Remove this exercise and its sets from this session?</Copy>
        <Button
          disabled={disabled || active.exercises.length <= 1}
          onPress={() =>
            void (async () => {
              if (
                await run((previous) =>
                  updateActive(previous, {
                    ...previous.active!,
                    exercises: previous.active!.exercises.filter(
                      (item) => item.id !== removeId,
                    ),
                  }),
                )
              )
                setSheet(null);
            })()
          }
        >
          Remove exercise from session
        </Button>
        {active.exercises.length <= 1 ? (
          <Copy muted>
            Add another exercise first. A workout needs at least one.
          </Copy>
        ) : null}
        <Button secondary onPress={() => setSheet(null)}>
          Keep exercise
        </Button>
      </DetailSheet>
    </MobileFrame>
  );
}
