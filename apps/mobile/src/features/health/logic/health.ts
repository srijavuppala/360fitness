/**
 * The health conditions a person may choose to share, carried over from the
 * health section on the main branch (apps/mobile/src/domain/health.ts there).
 * Only the answers a rule uses are asked for: the conditions, and a short
 * note with "Other health condition".
 */
import type { Condition, HealthAnswers } from "../../../api/types";

export type { Condition, HealthAnswers };

export const conditionOptions = [
  "Kidney-related condition",
  "Diabetes (Type 1 / Type 2)",
  "High blood pressure (Hypertension)",
  "Liver-related condition",
  "Thyroid-related condition",
  "Heart-related condition",
  "Other health condition",
  "None of the above",
  "Prefer not to disclose",
] as const satisfies readonly Condition[];

export const KIDNEY: Condition = "Kidney-related condition";
export const DIABETES: Condition = "Diabetes (Type 1 / Type 2)";
export const OTHER_CONDITION: Condition = "Other health condition";
export const NONE: Condition = "None of the above";
export const PREFER_NOT: Condition = "Prefer not to disclose";
/** Picking either of these clears (and is cleared by) every other answer. */
export const exclusiveConditions: readonly Condition[] = [NONE, PREFER_NOT];
export const OTHER_MAX_LENGTH = 100;

/** Short names for one-line summaries. */
const shortNames: Record<Condition, string> = {
  "Kidney-related condition": "Kidney",
  "Diabetes (Type 1 / Type 2)": "Diabetes",
  "High blood pressure (Hypertension)": "High blood pressure",
  "Liver-related condition": "Liver",
  "Thyroid-related condition": "Thyroid",
  "Heart-related condition": "Heart",
  "Other health condition": "Other",
  "None of the above": "None",
  "Prefer not to disclose": "Prefer not to say",
};

export function toggleCondition(
  selected: readonly Condition[],
  value: Condition,
): Condition[] {
  if (selected.includes(value)) return selected.filter((c) => c !== value);
  if (exclusiveConditions.includes(value)) return [value];
  return [...selected.filter((c) => !exclusiveConditions.includes(c)), value];
}

/**
 * The answers to save from what's on screen. A note is kept only with
 * "Other health condition", trimmed, and an empty note is dropped.
 */
export function answersFrom(
  selected: readonly Condition[],
  note: string,
): HealthAnswers {
  const conditions = conditionOptions.filter((c) => selected.includes(c));
  const trimmed = note.trim();
  return {
    conditions,
    conditionOther:
      conditions.includes(OTHER_CONDITION) && trimmed ? trimmed : null,
  };
}

/** A problem with health answers. The message never repeats what was sent. */
export class HealthInputError extends Error {
  constructor(
    message: string,
    readonly field: "conditions" | "conditionOther",
  ) {
    super(message);
    this.name = "HealthInputError";
  }
}

/**
 * Checks answers the way the server does and returns them tidied (note
 * trimmed). Throws HealthInputError, whose message never echoes a value, so
 * health answers can't leak into error text or logs.
 */
export function checkHealthAnswers(value: unknown): HealthAnswers {
  const pick = () => new HealthInputError("Pick from the list", "conditions");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw pick();
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some((k) => k !== "conditions" && k !== "conditionOther"))
    throw pick();
  const list = v.conditions;
  if (!Array.isArray(list)) throw pick();
  if (list.length === 0)
    throw new HealthInputError("Pick at least one answer", "conditions");
  if (!list.every((c) => (conditionOptions as readonly unknown[]).includes(c)))
    throw pick();
  const conditions = list as Condition[];
  if (new Set(conditions).size !== conditions.length)
    throw new HealthInputError("Pick each answer once", "conditions");
  if (
    conditions.length > 1 &&
    conditions.some((c) => exclusiveConditions.includes(c))
  )
    throw new HealthInputError(
      "“None of the above” and “Prefer not to disclose” can't be picked with other answers",
      "conditions",
    );
  let conditionOther: string | null = null;
  if (v.conditionOther !== undefined && v.conditionOther !== null) {
    if (typeof v.conditionOther !== "string")
      throw new HealthInputError("Use a short note", "conditionOther");
    conditionOther = v.conditionOther.trim();
    if (!conditionOther)
      throw new HealthInputError("Use a short note", "conditionOther");
    if (conditionOther.length > OTHER_MAX_LENGTH)
      throw new HealthInputError(
        "Keep the note under 100 characters",
        "conditionOther",
      );
    if (!conditions.includes(OTHER_CONDITION))
      throw new HealthInputError(
        "Add a note only with “Other health condition”",
        "conditionOther",
      );
  }
  return { conditions, conditionOther };
}

/** One line for a summary row, like "Kidney and Diabetes". */
export function conditionsLine(health: HealthAnswers | null): string {
  if (!health || health.conditions.length === 0) return "Not shared";
  const names = health.conditions.map((c) => shortNames[c]);
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
