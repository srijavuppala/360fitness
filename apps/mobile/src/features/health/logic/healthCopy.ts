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
export const FLAG_NOTE =
  "* May need a personal target for your health. Check it with your doctor or registered dietitian.";

export const noticeText: Record<NoticeKey, string> = {
  kidney:
    "Because of a kidney condition, your protein goal is set lower than usual, at about 0.8 g for each kg of your body weight. This is a general estimate, and needs can be higher, for example on dialysis, so please check it with your care team. The goal also keeps your weight steady instead of aiming to lose or gain. If your care team gave you numbers, choose “Use my doctor’s numbers”.",
  sensitive:
    "With diabetes, the right amount of carbohydrate can differ from person to person. These numbers are a general starting estimate, so please check them with your doctor or registered dietitian.",
  "general-condition":
    "You told us about a health condition. This is a general estimate, and your doctor or registered dietitian can tell you whether it suits you.",
  conflict:
    "The conditions you shared need different guidance, so no personal target was worked out. Please check with your doctor or registered dietitian.",
  unknown:
    "We don’t have health information from you, so this is a general estimate. It doesn’t take any health condition into account.",
};
