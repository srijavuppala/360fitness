import { View } from "react-native";
import type { Activity } from "../logic/workouts";
import { Icon } from "../../../shared/ui/components";

/** Icon and colours for each kind of session. */
const activityStyle: Record<
  Activity,
  {
    icon:
      "walk" | "flash" | "bicycle" | "water" | "flower" | "body" | "barbell";
    bg: string;
    fg: string;
  }
> = {
  walk: { icon: "walk", bg: "#E3ECDB", fg: "#2F5233" },
  run: { icon: "flash", bg: "#FBE6D8", fg: "#B4561C" },
  cycle: { icon: "bicycle", bg: "#DEEAF5", fg: "#2C5E8A" },
  swim: { icon: "water", bg: "#D9EEF0", fg: "#1F6C73" },
  yoga: { icon: "flower", bg: "#ECE4F4", fg: "#62468A" },
  stretch: { icon: "body", bg: "#F6E2E8", fg: "#9A3D5C" },
  strength: { icon: "barbell", bg: "#E6E8EE", fg: "#3A4458" },
};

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
