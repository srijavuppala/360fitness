import { Redirect, useLocalSearchParams } from "expo-router";
import { workoutView } from "../components/workouts/WorkoutPlanner";

/** Keep links from the first workout release working inside the main tab shell. */
export default function Workouts() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  return (
    <Redirect
      href={{
        pathname: "/(tabs)/training",
        params: {
          view: workoutView(view),
        },
      }}
    />
  );
}
