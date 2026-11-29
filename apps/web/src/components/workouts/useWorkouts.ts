import { useEffect, useState } from "react";
import { useStore } from "../../lib/store";
import { updateWorkouts } from "../../lib/workout-records";
import {
  emptyWorkouts,
  type WorkoutData,
} from "../../../../mobile/src/domain/workouts";

export function useWorkouts() {
  const { state, update, busy, user } = useStore();
  const [error, setError] = useState("");
  async function run(
    change: (data: WorkoutData) => WorkoutData,
    message = "Workout saved",
  ) {
    setError("");
    let reason = "";
    const ok = await update((previous) => {
      try {
        return updateWorkouts(previous, change);
      } catch (cause) {
        reason =
          cause instanceof Error
            ? cause.message
            : "Check your workout and try again.";
        throw cause;
      }
    }, message);
    if (!ok)
      setError(
        reason ||
          "Couldn’t save this change. Your entries are still here. Check your connection and try again.",
      );
    return ok;
  }
  return {
    data: state.workouts ?? emptyWorkouts(),
    busy,
    run,
    error,
    setError,
    owner: user?.uid ?? "guest",
    connected: !!user,
  };
}
export function useWorkoutTime(interval = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, interval);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [interval]);
  return now;
}
