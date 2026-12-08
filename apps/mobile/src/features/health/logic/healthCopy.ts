/** Health wording, kept in one place so it can be reviewed together. */
import type { NoticeKey } from "./healthContext";

export const HEALTH_INTRO =
  "Share any health conditions that may affect your nutrition. We use your answers only to decide how to show your daily goal.";

export const HEALTH_NOTICE =
  "Your goals are general estimates, not medical advice. If you have a health condition, check with your doctor or registered dietitian before changing what you eat.";

/** Truthful for each build: the server keeps answers, the demo doesn't. */
export const CONSENT_SERVER =
  "When you save, your answers are kept with your 360 Fitness account, encrypted, and used only to decide how to show your goal. They aren't shared with anyone or used for analytics. You can change or remove them here any time, and they're deleted with your account.";
export const CONSENT_DEMO =
  "This is a demo, so your answers stay in this browser on this device and aren't sent anywhere. Use made-up answers only. You can change or remove them here any time.";

/** Shown under a goal when a nutrient is marked "*". */
export const FLAG_NOTE =
  "* May need a personal target for your health. Check it with your doctor or registered dietitian.";

export const noticeText: Record<NoticeKey, string> = {
  kidney:
    "A kidney condition can change how much protein is right for you. Protein is marked * for your care team to check, and the goal keeps your weight steady instead of aiming to lose or gain. If your kidney care team gave you numbers, choose “Use my doctor’s numbers”.",
  sensitive:
    "Because of a condition you shared, some targets may need a personal value. They’re marked *. This is a general starting estimate, so please check it with your doctor or registered dietitian.",
  "general-condition":
    "You told us about a health condition. This is a general estimate, and your doctor or registered dietitian can tell you whether it suits you.",
  conflict:
    "The conditions you shared need different guidance, so no personal target was worked out. Please check with your doctor or registered dietitian.",
  unknown:
    "We don’t have health information from you, so this is a general estimate. It doesn’t take any health condition into account.",
};
