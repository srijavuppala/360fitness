import { View } from "react-native";
import type { Activity } from "../logic/workouts";
import { activityStyle } from "../../../shared/ui/theme";
import { Icon } from "../../../shared/ui/components";

/** Rounded square with the session's icon in its own colour. */
export function ActivityTile({
  activity,
  size = 52,
}: {
  activity: Activity;
  size?: number;
}) {
  const a = activityStyle[activity];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: a.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={a.icon} size={Math.round(size * 0.46)} color={a.fg} />
    </View>
  );
}
