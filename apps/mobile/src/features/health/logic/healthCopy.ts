/** Health wording, kept in one place so it can be reviewed together. */
import type { NoticeKey } from "./healthContext";

export const HEALTH_INTRO =
  "Share any health conditions that may affect your nutrition. We use them only to set your daily goal.";

export const HEALTH_NOTICE =
  "Your goals are general estimates, not medical advice.";

/** Truthful for each build: the server keeps answers, the demo doesn't. */
export const CONSENT_SERVER =
  "Your answers are kept encrypted in your fitness account and used only to set your goal. They aren't shared or used for analytics. You can change or remove them any time, and they're deleted with your account.";
export const CONSENT_DEMO =
  "This is a demo, so your answers stay in this browser on this device and aren't sent anywhere. Use made-up answers only. You can change or remove them here any time.";

/** Shown under a goal when a nutrient is marked "*". */
export const FLAG_NOTE = "* Please check this number with your doctor.";

export const noticeText: Record<NoticeKey, string> = {
  kidney:
    "For a kidney condition, protein is set lower (about 0.8 g per kg of body weight).",
  sensitive:
    "With diabetes, carbohydrate needs can differ from person to person.",
  // Other conditions change no numbers, so there is nothing extra to say.
  "general-condition": "",
  conflict: "Please check these numbers with your doctor.",
  unknown: "No health information was shared, so this is a general estimate.",
};

/** The closing line under every estimate. */
export const ESTIMATE_DISCLAIMER =
  "This is an estimate, not medical advice. Please consult your doctor.";
