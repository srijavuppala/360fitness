import { useRef, useState, type FormEvent } from "react";
import { Dialog, Notice } from "../ui";
import { useStore } from "../../lib/store";
import { localDate } from "../../lib/model";
import {
  updateWorkouts,
  assertRecordUnchanged,
} from "../../lib/workout-records";
import {
  emptyWorkouts,
  type WorkoutData,
} from "../../../../mobile/src/domain/workouts";
import {
  fitnessCards,
  fitnessGoalDraft,
  fitnessGoalFields,
  saveFitnessGoals,
  logWeighIn,
  fromKg,
} from "../../../../mobile/src/domain/fitness-goals";
import { useWorkoutTime } from "./useWorkouts";

export function FitnessGoals() {
  const { state, user, busy, update } = useStore();
  const data = state.workouts ?? emptyWorkouts();
  const today = localDate(useWorkoutTime(30000));
  const [editing, setEditing] = useState(false),
    [date, setDate] = useState(today),
    [value, setValue] = useState(""),
    [error, setError] = useState("");
  const [unit] = useState(data.unit);
  const lock = useRef(false);
  async function weighIn(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setError("");
    try {
      logWeighIn(data.tracking, date, value, unit, today);
      if (
        await update(
          (state) =>
            updateWorkouts(state, (data) => ({
              ...data,
              tracking: logWeighIn(
                data.tracking,
                date,
                value,
                unit,
                localDate(),
              ),
            })),
          "Weigh-in saved.",
        )
      )
        setValue("");
      else
        setError(
          "Couldn’t save this weigh-in. Your entry is still here; try again.",
        );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your entry.");
    } finally {
      lock.current = false;
    }
  }
  return (
    <section className="fitness-goals" aria-label="Fitness goals and progress">
      <div className="section-top">
        <div>
          <span className="eyebrow">YOUR GOALS, YOUR PACE</span>
          <h2>Goals & progress</h2>
          <p className="muted small-copy">
            Consistency, strength and body weight in one place.
          </p>
        </div>
        <button className="button secondary" onClick={() => setEditing(true)}>
          Edit fitness goals
        </button>
      </div>
      <div className="fitness-goal-grid">
        {fitnessCards(data, today).map((card) => (
          <section className="panel fitness-goal-card" key={card.title}>
            <h3>{card.title}</h3>
            <strong>{card.value}</strong>
            <p className="muted">{card.detail}</p>
            {card.percent !== null ? (
              <progress aria-label={card.title} max={1} value={card.percent} />
            ) : null}
            {card.lines.map((line) => (
              <p className="muted small-copy" key={line}>
                {line}
              </p>
            ))}
          </section>
        ))}
      </div>
      <section className="panel fitness-weigh-in">
        <div>
          <h3>Log a weigh-in</h3>
          <p className="muted small-copy">
            Saving a date again corrects that day’s weight.{" "}
            {user ? "Saved to your account." : "Saved in this browser."}
          </p>
        </div>
        <form onSubmit={(event) => void weighIn(event)}>
          <label>
            Date
            <input
              type="date"
              value={date}
              max={today}
              required
              disabled={busy}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Body weight ({unit})
            <input
              inputMode="decimal"
              value={value}
              maxLength={12}
              required
              disabled={busy}
              placeholder="Your measured weight"
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <button className="button" disabled={busy}>
            Save weigh-in
          </button>
        </form>
        {error ? <Notice error>{error}</Notice> : null}
        {data.tracking?.weighIns.length ? (
          <details>
            <summary>Recent weigh-ins</summary>
            <ul className="fitness-weight-history">
              {[...data.tracking.weighIns]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 7)
                .map((item) => (
                  <li key={item.date}>
                    <span>{item.date}</span>
                    <strong>
                      {Math.round(fromKg(item.kg, data.unit) * 100) / 100}{" "}
                      {data.unit}
                    </strong>
                  </li>
                ))}
            </ul>
          </details>
        ) : null}
      </section>
      {editing ? (
        <GoalEditor data={data} onClose={() => setEditing(false)} />
      ) : null}
    </section>
  );
}
function GoalEditor({ data, onClose }: { data: WorkoutData; onClose(): void }) {
  const { busy, update } = useStore();
  const [unit] = useState(data.unit),
    [draft, setDraft] = useState(() =>
      fitnessGoalDraft(data.tracking, data.unit),
    ),
    [error, setError] = useState("");
  const expected = useRef(data.tracking?.goals),
    lock = useRef(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setError("");
    try {
      saveFitnessGoals(data.tracking, draft, unit, localDate());
      const saved = await update(
        (state) =>
          updateWorkouts(state, (current) => {
            assertRecordUnchanged(expected.current, current.tracking?.goals);
            return {
              ...current,
              tracking: saveFitnessGoals(
                current.tracking,
                draft,
                unit,
                localDate(),
              ),
            };
          }),
        "Fitness goals saved.",
      );
      if (saved) onClose();
      else
        setError(
          "Couldn’t save. Your entries are still here. If goals changed elsewhere, close and reopen this editor to load them.",
        );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your goals.");
    } finally {
      lock.current = false;
    }
  }
  return (
    <Dialog
      title="Your fitness goals"
      eyebrow="MAKE IT PERSONAL"
      onClose={onClose}
    >
      <form
        className="fitness-goal-form"
        onSubmit={(event) => void save(event)}
      >
        <p className="muted small-copy">
          Each goal is optional. To remove one, clear all its fields. Weight
          goals do not change your nutrition profile or prescribe a pace.
        </p>
        {fitnessGoalFields(unit).map((group) => (
          <fieldset key={group.title}>
            <legend>{group.title}</legend>
            <p className="muted small-copy">{group.help}</p>
            {group.fields.map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  value={draft[field.key]}
                  inputMode={field.key === "strengthName" ? "text" : "decimal"}
                  maxLength={field.key === "strengthName" ? 100 : 12}
                  placeholder={field.placeholder}
                  disabled={busy}
                  onChange={(e) =>
                    setDraft({ ...draft, [field.key]: e.target.value })
                  }
                />
              </label>
            ))}
          </fieldset>
        ))}
        {error ? <Notice error>{error}</Notice> : null}
        <button className="button full" disabled={busy}>
          Save fitness goals
        </button>
      </form>
    </Dialog>
  );
}
