/**
 * Which general estimates may be shown as they are, which should be checked
 * for a person's health, and which should come from their care team.
 * Carried over from the main branch (apps/mobile/src/domain/health-context.ts
 * there) for the answers this app asks.
 *
 * It holds no nutrition numbers and no medical thresholds, only a reviewable
 * map from each condition to the nutrients it may affect. Conditions are
 * combined by taking the stricter class for a nutrient, never by averaging.
 */
import type { HealthAnswers } from "../../../api/types";
import { DIABETES, exclusiveConditions, KIDNEY, PREFER_NOT } from "./health";
import type { Condition } from "./health";

export type NutrientKey = "kcal" | "protein" | "carbs" | "fat" | "fiber";
export type Impact = "UNAFFECTED" | "CONDITION_SENSITIVE" | "CLINICIAN_DEFINED";
export type Assessment =
  /** No health answers yet. */
  | "NOT_ASSESSED"
  /** The person preferred not to say. */
  | "UNDETERMINED"
  | "NO_CONDITIONS_DECLARED"
  | "CONDITIONS_DECLARED";
export type NoticeKey =
  "kidney" | "sensitive" | "general-condition" | "conflict" | "unknown";

export type ConditionRule = {
  impacts: Partial<Record<NutrientKey, Exclude<Impact, "UNAFFECTED">>>;
  notice: NoticeKey;
  /** The protein goal is set lower than the general share (see healthGoal). */
  lowerProtein?: boolean;
  /** Keep weight steady instead of aiming to lose or gain. */
  holdWeight?: boolean;
};

export const conditionRules: Partial<Record<Condition, ConditionRule>> = {
  // Protein needs are usually lower with a kidney condition, so the protein
  // goal is set lower and shown as a plain estimate (no "*"). Needs can be
  // higher on dialysis, and the notice says so. Weight is kept steady.
  [KIDNEY]: {
    impacts: {},
    notice: "kidney",
    lowerProtein: true,
    holdWeight: true,
  },
  // Carbohydrate guidance depends on the care team's plan, so no low-carb
  // share is invented. The usual number is shown, with a note (no "*").
  [DIABETES]: { impacts: {}, notice: "sensitive" },
  // No approved calorie or macro change for these, so they only get a notice.
  // Sodium and fluid are not tracked.
  "Liver-related condition": { impacts: {}, notice: "general-condition" },
  "High blood pressure (Hypertension)": {
    impacts: {},
    notice: "general-condition",
  },
  "Heart-related condition": { impacts: {}, notice: "general-condition" },
  "Thyroid-related condition": { impacts: {}, notice: "general-condition" },
  "Other health condition": { impacts: {}, notice: "general-condition" },
};

export type HealthContext = {
  assessment: Assessment;
  /** Conditions that matched a rule. "None" and "Prefer not" are left out. */
  conditions: Condition[];
  impact: Record<NutrientKey, Impact>;
  conditionSensitive: NutrientKey[];
  clinicianDefined: NutrientKey[];
  /** Nutrients two conditions classify differently. No number is chosen. */
  conflicts: NutrientKey[];
  notices: NoticeKey[];
  /** A condition asks for a lower protein goal. */
  lowerProtein: boolean;
  /** A condition asks to keep weight steady. */
  holdWeight: boolean;
};

export const nutrients: NutrientKey[] = [
  "kcal",
  "protein",
  "carbs",
  "fat",
  "fiber",
];
const rank: Record<Impact, number> = {
  UNAFFECTED: 0,
  CONDITION_SENSITIVE: 1,
  CLINICIAN_DEFINED: 2,
};
const unique = <T>(items: T[]) => [...new Set(items)];
const unaffected = () =>
  Object.fromEntries(nutrients.map((k) => [k, "UNAFFECTED"])) as Record<
    NutrientKey,
    Impact
  >;

/**
 * Combines rules without averaging or inventing gram targets. A stricter
 * class replaces a weaker one. Two different classes on one nutrient are a
 * conflict, left clinician-defined so no personal number is produced.
 */
export function mergeConditionRules(rules: readonly ConditionRule[]): {
  impact: Record<NutrientKey, Impact>;
  conflicts: NutrientKey[];
  notices: NoticeKey[];
} {
  const impact = unaffected();
  const conflicts: NutrientKey[] = [];
  const notices: NoticeKey[] = [];
  const seen: Partial<Record<NutrientKey, Exclude<Impact, "UNAFFECTED">>> = {};
  for (const rule of rules) {
    notices.push(rule.notice);
    for (const key of nutrients) {
      const level = rule.impacts[key];
      if (!level) continue;
      if (seen[key] && seen[key] !== level) conflicts.push(key);
      seen[key] = level;
      if (rank[level] > rank[impact[key]]) impact[key] = level;
    }
  }
  for (const key of conflicts) impact[key] = "CLINICIAN_DEFINED";
  if (conflicts.length) notices.push("conflict");
  return { impact, conflicts: unique(conflicts), notices: unique(notices) };
}

/**
 * Missing health answers are never read as "no conditions": they are
 * NOT_ASSESSED, and the goal says it doesn't take health into account.
 */
export function evaluateHealthContext(
  health: HealthAnswers | null | undefined,
  rules: Partial<Record<Condition, ConditionRule>> = conditionRules,
): HealthContext {
  const declared = (health?.conditions ?? []).filter(
    (c) => !exclusiveConditions.includes(c),
  );
  const matched = declared.filter((c) => rules[c]);
  const merged = mergeConditionRules(matched.map((c) => rules[c]!));
  let assessment: Assessment;
  if (!health || health.conditions.length === 0) assessment = "NOT_ASSESSED";
  else if (declared.length) assessment = "CONDITIONS_DECLARED";
  else if (health.conditions.includes(PREFER_NOT)) assessment = "UNDETERMINED";
  else assessment = "NO_CONDITIONS_DECLARED";
  const notices = [...merged.notices];
  if (assessment === "NOT_ASSESSED" || assessment === "UNDETERMINED")
    notices.push("unknown");
  const of = (level: Impact) =>
    nutrients.filter((k) => merged.impact[k] === level);
  return {
    assessment,
    conditions: matched,
    impact: merged.impact,
    conditionSensitive: of("CONDITION_SENSITIVE"),
    clinicianDefined: of("CLINICIAN_DEFINED"),
    conflicts: merged.conflicts,
    notices: unique(notices),
    lowerProtein: matched.some((c) => rules[c]?.lowerProtein),
    holdWeight: matched.some((c) => rules[c]?.holdWeight),
  };
}
