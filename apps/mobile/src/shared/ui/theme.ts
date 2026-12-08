import type { Activity } from "../../features/workouts/logic/workouts";

/** Calm forest green on a soft warm white, with one warm accent for timers. */
export const colors = {
  background: "#F6F6F1",
  surface: "#FFFFFF",
  surfaceAlt: "#F0F2EA",
  border: "#E9EBE2",
  primary: "#2F5233",
  primaryPressed: "#24402A",
  onPrimary: "#FFFFFF",
  sage: "#E3ECDB",
  text: "#161B14",
  muted: "#6A7064",
  faint: "#9AA094",
  track: "#E9ECE3",
  accent: "#E07A3A",
  accentSoft: "#FBEADF",
  protein: "#2F5233",
  carbs: "#8FB069",
  fat: "#D9A04F",
  danger: "#B0442C",
  dangerSoft: "#F8E6E0",
  figure: "#DDE2D7",
};

export const radius = { card: 22, pill: 999, field: 14, tile: 16 };
export const space = { screen: 20, card: 18, gap: 16 };

/** Soft lift for cards, buttons and the tab bar. */
export const shadow = {
  card: "0px 6px 18px rgba(28, 40, 24, 0.06)",
  raised: "0px 10px 24px rgba(28, 40, 24, 0.10)",
  button: "0px 6px 14px rgba(47, 82, 51, 0.22)",
};

/** Icon and colours for each kind of session. */
export const activityStyle: Record<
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
