import { Redirect, useLocalSearchParams } from "expo-router";

/** Keep links from the first workout release working inside the main tab shell. */
export default function Workouts() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  return (
    <Redirect
      href={{
        pathname: "/(tabs)/training",
        params: {
          view: view === "history" || view === "week" ? view : "routines",
        },
      }}
    />
  );
}
