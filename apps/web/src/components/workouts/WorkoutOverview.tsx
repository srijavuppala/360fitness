import { Link } from "react-router-dom";
import { Dumbbell } from "lucide-react";
import { useStore } from "../../lib/store";
import { lastDays, localDate } from "../../lib/model";
import { workoutSummary } from "../../../../mobile/src/domain/workouts";
import { useWorkoutTime } from "./useWorkouts";

export function WorkoutOverview() {
  const { state } = useStore();
  const today = localDate(useWorkoutTime(30000)),
    data = state.workouts;
  const complete =
    data?.sessions.filter((session) => session.date === today) ?? [];
  const planned =
    data?.schedule.filter(
      (item) =>
        item.date === today &&
        !item.skipped &&
        !data.sessions.some((session) => session.scheduleId === item.id),
    ) ?? [];
  return (
    <section className="panel workout-overview">
      <span className="workout-list-icon">
        <Dumbbell size={24} />
      </span>
      <div className="grow">
        <span className="eyebrow">YOUR MOVEMENT TODAY</span>
        <h2>{data?.active ? data.active.name : "Make room for movement."}</h2>
        <p className="muted">
          {data?.active
            ? `${workoutSummary(data.active).sets} sets checked · ready to resume`
            : `${planned.length} planned · ${complete.length} completed · ${Math.round(complete.reduce((sum, item) => sum + item.durationSeconds, 0) / 60)} min logged`}
        </p>
      </div>
      <Link
        className="button secondary"
        to={data?.active ? "/app/workouts/session" : "/app/workouts"}
      >
        {data?.active ? "Resume workout" : "Open workouts"}
      </Link>
    </section>
  );
}
export function WorkoutProgress({ period }: { period: number }) {
  const { state } = useStore();
  const days = lastDays(period, useWorkoutTime(30000));
  const sessions =
    state.workouts?.sessions.filter((session) => days.includes(session.date)) ??
    [];
  return (
    <section className="panel workout-progress">
      <div className="section-top">
        <div>
          <span className="eyebrow">YOUR LOGGED MOVEMENT</span>
          <h2>Training over {period} days</h2>
        </div>
        <Link
          className="button small secondary"
          to="/app/workouts?view=history"
        >
          Workout history
        </Link>
      </div>
      <div className="workout-progress-stats">
        <div>
          <strong>{sessions.length}</strong>
          <span>Workouts completed</span>
        </div>
        <div>
          <strong>
            {Math.round(
              sessions.reduce(
                (sum, session) => sum + session.durationSeconds,
                0,
              ) / 60,
            )}
          </strong>
          <span>Minutes logged</span>
        </div>
        <div>
          <strong>
            {sessions.reduce(
              (sum, session) => sum + workoutSummary(session).sets,
              0,
            )}
          </strong>
          <span>Sets completed</span>
        </div>
      </div>
      {!sessions.length ? (
        <p className="muted">
          No completed workouts recorded in this period. Planned and unfinished
          sessions are not counted.
        </p>
      ) : null}
    </section>
  );
}
