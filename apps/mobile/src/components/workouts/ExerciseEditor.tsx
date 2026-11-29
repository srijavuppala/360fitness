import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { newId } from "../../domain/meals";
import {
  newExercise,
  workoutNumber,
  type WorkoutExercise,
  type WeightUnit,
} from "../../domain/workouts";
import { colors as c } from "../../theme";
import { Copy, Field, Icon } from "../ui";
import { SmallButton, ws } from "./shared";
import { useWorkoutInputs } from "./WorkoutInputs";
import { ExerciseFocus } from "./WorkoutFocus";

/** Keep invalid/unsaved typing visible; only apply validated values on blur. */
function NumberField({
  value,
  label,
  integer,
  onCommit,
  disabled,
  max = 10000,
  shortLabel,
}: {
  value: number | null;
  label: string;
  integer?: boolean;
  onCommit(value: number | null): void | boolean | Promise<boolean>;
  disabled?: boolean;
  max?: number;
  shortLabel?: string;
}) {
  const [input, setInput] = useState(value === null ? "" : String(value));
  const [error, setError] = useState("");
  const focused = useRef(false);
  const dirty = useRef(false);
  const { register } = useWorkoutInputs();
  const key = useId();
  const commit = useRef(async () => true);
  useLayoutEffect(() => {
    commit.current = async () => {
      if (!dirty.current) return true;
      try {
        const next = workoutNumber(input, integer);
        if (next !== null && next > max)
          throw new Error(`Enter no more than ${max.toLocaleString()}.`);
        if ((await onCommit(next)) === false) return false;
        dirty.current = false;
        setError("");
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Check this value.");
        return false;
      }
    };
  }, [input, integer, max, onCommit]);
  useEffect(() => register(key, () => commit.current()), [key, register]);
  useEffect(() => {
    if (!focused.current) setInput(value === null ? "" : String(value));
  }, [value]);
  return (
    <View style={{ flex: 1, minWidth: 60, gap: 4 }}>
      <Text style={ws.muted}>{shortLabel ?? label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        value={input}
        keyboardType={integer ? "number-pad" : "decimal-pad"}
        placeholder="—"
        placeholderTextColor={c.muted}
        onFocus={() => {
          focused.current = true;
        }}
        onChangeText={(text) => {
          dirty.current = true;
          setInput(text);
          setError("");
        }}
        onBlur={() => {
          focused.current = false;
          void commit.current();
        }}
        style={{
          borderWidth: 1,
          borderColor: error ? c.danger : c.border,
          borderRadius: 10,
          minHeight: 48,
          paddingVertical: 10,
          paddingHorizontal: 6,
          fontSize: 16,
          color: c.text,
          backgroundColor: c.surface,
        }}
      />
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ color: c.danger, fontSize: 12 }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
export function ExerciseEditor({
  exercise,
  unit,
  onChange,
  onRemove,
  onMove,
  onToggle,
  disabled,
  planning = false,
  guidance,
}: {
  /** Optional coaching content shown under the exercise name. */
  guidance?: ReactNode;
  exercise: WorkoutExercise;
  unit: WeightUnit;
  onChange(
    change: (exercise: WorkoutExercise) => WorkoutExercise,
  ): void | Promise<boolean>;
  onRemove(): void;
  onMove?(direction: -1 | 1): void;
  onToggle?(setId: string, completed: boolean): void;
  disabled?: boolean;
  planning?: boolean;
}) {
  function setField(
    setId: string,
    field: "reps" | "weight" | "seconds",
    value: number | null,
  ) {
    return onChange((current) => ({
      ...current,
      sets: current.sets.map((set) =>
        set.id === setId ? { ...set, [field]: value } : set,
      ),
    }));
  }
  function addSet() {
    onChange((current) => ({
      ...current,
      sets: [
        ...current.sets,
        {
          ...current.sets[current.sets.length - 1],
          id: newId(),
          completed: false,
        },
      ],
    }));
  }
  return (
    <View style={ws.card}>
      {planning ? (
        <Field
          label="Exercise name"
          value={exercise.name}
          maxLength={100}
          editable={!disabled}
          onChangeText={(name) => onChange((current) => ({ ...current, name }))}
          placeholder="e.g. Squat or walking"
        />
      ) : (
        <Text style={ws.name}>{exercise.name}</Text>
      )}
      <ExerciseFocus name={exercise.name} />
      {guidance}
      {planning ? (
        <View style={ws.wrap}>
          {(["strength", "duration"] as const).map((kind) => (
            <SmallButton
              key={kind}
              selected={exercise.kind === kind}
              disabled={disabled}
              onPress={() =>
                onChange((current) => {
                  if (current.kind === kind) return current;
                  return { ...newExercise(current.name, kind), id: current.id };
                })
              }
            >
              {kind === "strength" ? "Reps & weight" : "Time"}
            </SmallButton>
          ))}
        </View>
      ) : null}
      {exercise.sets.map((set, index) => (
        <View key={set.id} style={{ gap: 5 }}>
          <View style={[ws.row, { gap: 6 }]}>
            <Text style={[ws.label, { width: 18 }]}>{index + 1}</Text>
            {exercise.kind === "strength" ? (
              <>
                <NumberField
                  label={`${exercise.name || "Exercise"} set ${index + 1} reps`}
                  shortLabel="Reps"
                  value={set.reps}
                  integer
                  max={1000}
                  disabled={disabled}
                  onCommit={(value) => setField(set.id, "reps", value)}
                />
                <NumberField
                  label={`${exercise.name || "Exercise"} weight (${unit}) · set ${index + 1}`}
                  shortLabel={`Weight ${unit}`}
                  value={set.weight}
                  disabled={disabled}
                  onCommit={(value) => setField(set.id, "weight", value)}
                />
              </>
            ) : (
              <NumberField
                label={`${exercise.name || "Exercise"} set ${index + 1} seconds`}
                shortLabel="Seconds"
                value={set.seconds}
                integer
                max={86400}
                disabled={disabled}
                onCommit={(value) => setField(set.id, "seconds", value)}
              />
            )}
            {onToggle ? (
              <Pressable
                accessibilityRole="checkbox"
                aria-checked={set.completed}
                accessibilityLabel={`Complete ${exercise.name} set ${index + 1}`}
                accessibilityState={{
                  checked: set.completed,
                  disabled: !!disabled,
                }}
                disabled={disabled}
                onPress={() => onToggle(set.id, !set.completed)}
                style={{
                  width: 48,
                  height: 48,
                  marginTop: 20,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: set.completed ? c.accent : c.border,
                  backgroundColor: set.completed ? c.accentSoft : c.background,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Icon
                  name={set.completed ? "checkmark-circle" : "ellipse-outline"}
                  color={c.accent}
                  size={20}
                />
                <Text
                  style={{ fontSize: 10, color: c.accent, fontWeight: "600" }}
                >
                  Done
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${exercise.name || "exercise"} set ${index + 1}`}
              disabled={disabled || exercise.sets.length <= 1}
              onPress={() =>
                onChange((current) => ({
                  ...current,
                  sets: current.sets.filter((item) => item.id !== set.id),
                }))
              }
              style={[
                ws.iconButton,
                {
                  width: 32,
                  marginTop: 20,
                  opacity: exercise.sets.length <= 1 ? 0.3 : 1,
                },
              ]}
            >
              <Icon name="remove" size={18} color={c.muted} />
            </Pressable>
          </View>
        </View>
      ))}
      {exercise.kind === "strength" ? (
        <Text style={ws.muted}>No weights? Leave Weight blank.</Text>
      ) : null}
      <View style={ws.wrap}>
        <SmallButton
          disabled={disabled || exercise.sets.length >= 50}
          onPress={addSet}
        >
          + Add set
        </SmallButton>
        {onMove ? (
          <>
            <SmallButton
              disabled={disabled}
              label={`Move ${exercise.name} up`}
              onPress={() => onMove(-1)}
            >
              ↑
            </SmallButton>
            <SmallButton
              disabled={disabled}
              label={`Move ${exercise.name} down`}
              onPress={() => onMove(1)}
            >
              ↓
            </SmallButton>
          </>
        ) : null}
        <SmallButton
          disabled={disabled}
          danger
          label={`Remove ${exercise.name || "exercise"}`}
          onPress={onRemove}
        >
          Remove
        </SmallButton>
      </View>
      {planning ? (
        <NumberField
          label="Rest between sets (seconds)"
          value={exercise.restSeconds}
          integer
          max={600}
          disabled={disabled}
          onCommit={(restSeconds) => {
            if (restSeconds === null || restSeconds > 600)
              throw new Error("Enter rest from 0 to 600 seconds.");
            return onChange((current) => ({ ...current, restSeconds }));
          }}
        />
      ) : (
        <Copy muted style={{ fontSize: 12 }}>
          {exercise.restSeconds
            ? `${exercise.restSeconds}s rest after each completed set`
            : "No automatic rest timer"}
        </Copy>
      )}
    </View>
  );
}

export function AddExercise({
  onAdd,
  disabled,
}: {
  onAdd(exercise: WorkoutExercise): void | Promise<boolean>;
  disabled?: boolean;
}) {
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const lock = useRef(false);
  async function add(kind: WorkoutExercise["kind"]) {
    if (lock.current) return;
    lock.current = true;
    setAdding(true);
    try {
      if ((await onAdd(newExercise(name.trim(), kind))) !== false) setName("");
    } finally {
      lock.current = false;
      setAdding(false);
    }
  }
  return (
    <View style={[ws.card, { backgroundColor: c.background }]}>
      <Field
        label="Add an exercise"
        placeholder="e.g. Squat, cycling, plank"
        value={name}
        onChangeText={setName}
        maxLength={100}
        editable={!disabled && !adding}
      />
      <View style={ws.wrap}>
        <SmallButton
          disabled={disabled || adding || !name.trim()}
          onPress={() => void add("strength")}
        >
          + Reps & weight
        </SmallButton>
        <SmallButton
          disabled={disabled || adding || !name.trim()}
          onPress={() => void add("duration")}
        >
          + Timed exercise
        </SmallButton>
      </View>
    </View>
  );
}
