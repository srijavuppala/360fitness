/**
 * The questions a new person answers before they see a daily calorie goal:
 * sex, age, height, weight, goal weight, how active a usual day is, and any
 * health conditions they choose to share. This file only checks and converts
 * the answers; the calories come from planTargets (targets.ts) and healthGoal.
 *
 * People type numbers as text, so the form keeps text and parses it here.
 * Weights and heights are saved in kg and cm, whatever units were typed.
 */
import type {
  ActivityLevel,
  Direction,
  GoalPlan,
  Goals,
  Pace,
  Sex,
  Units,
} from "../../../api/types";
import {
  ftInToCm,
  limits,
  lbToKg,
  MAINTAIN_TOLERANCE_KG,
  kgToLb,
} from "../../nutrition/logic/targets";

/** One question per screen, then the result. */
export const steps = [
  "name",
  "gender",
  "age",
  "height",
  "weight",
  "goal",
  "activity",
  "health",
  "result",
] as const;
export type Step = (typeof steps)[number];
/** The older two-screen groups, still used to check several answers at once. */
type Group = "about" | "body";

export type OnboardingForm = {
  sex: Sex | null;
  units: Units;
  age: string;
  /** Metric height, in cm. */
  heightCm: string;
  /** US height, feet and inches. */
  heightFt: string;
  heightIn: string;
  weight: string;
  target: string;
  pace: Pace;
  activity: ActivityLevel | null;
};

export function emptyForm(units: Units = "us"): OnboardingForm {
  return {
    sex: null,
    units,
    age: "",
    heightCm: "",
    heightFt: "",
    heightIn: "",
    weight: "",
    target: "",
    pace: 0.5,
    activity: null,
  };
}

export type Errors = Record<string, string>;

/** A number typed by a person: "70", "70.5" or "70,5". Null when it isn't one. */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

const unitName = (units: Units) => (units === "us" ? "lb" : "kg");
const round1 = (n: number) => Math.round(n * 10) / 10;

function readAge(text: string): { value?: number; error?: string } {
  const n = parseNumber(text);
  if (n === null || !Number.isInteger(n))
    return { error: "Enter your age in whole years" };
  if (n < limits.ageYears[0])
    return { error: "This app is for adults 19 and over" };
  if (n > limits.ageYears[1]) return { error: "Check your age" };
  return { value: n };
}

function readHeight(form: OnboardingForm): { value?: number; error?: string } {
  let cm: number;
  if (form.units === "us") {
    const ft = parseNumber(form.heightFt);
    const inches = form.heightIn.trim() === "" ? 0 : parseNumber(form.heightIn);
    if (ft === null || !Number.isInteger(ft))
      return { error: "Enter your height in feet and inches" };
    if (inches === null || inches < 0 || inches >= 12)
      return { error: "Inches go from 0 to 11" };
    cm = ftInToCm(ft, inches);
  } else {
    const n = parseNumber(form.heightCm);
    if (n === null) return { error: "Enter your height in cm" };
    cm = Math.round(n);
  }
  const [min, max] = limits.heightCm;
  if (cm < min || cm > max) return { error: "Check your height" };
  return { value: cm };
}

function readWeight(
  text: string,
  units: Units,
  what: string,
): { value?: number; error?: string } {
  const n = parseNumber(text);
  if (n === null) return { error: `Enter ${what} in ${unitName(units)}` };
  const kg = units === "us" ? lbToKg(n) : round1(n);
  const [min, max] = limits.weightKg;
  if (kg < min || kg > max) return { error: `Check ${what}` };
  return { value: kg };
}

/** Lose, gain or keep, from where you are and where you want to be. */
export function directionFor(weightKg: number, targetKg: number): Direction {
  const change = targetKg - weightKg;
  if (Math.abs(change) <= MAINTAIN_TOLERANCE_KG) return "maintain";
  return change < 0 ? "lose" : "gain";
}

/** What is wrong with the answers on one step, or an empty object. */
export function stepErrors(step: Step | Group, form: OnboardingForm): Errors {
  const errors: Errors = {};
  if (step === "name") {
    // Needs the name typed on screen; checked there.
  }
  if (step === "gender") {
    if (!form.sex) errors.sex = "Pick one";
  }
  if (step === "age") {
    const age = readAge(form.age);
    if (age.error) errors.age = age.error;
  }
  if (step === "height") {
    const height = readHeight(form);
    if (height.error) errors.height = height.error;
  }
  if (step === "weight") {
    const weight = readWeight(form.weight, form.units, "your weight");
    if (weight.error) errors.weight = weight.error;
  }
  if (step === "goal") {
    const target = readWeight(form.target, form.units, "your goal weight");
    if (target.error) errors.target = target.error;
  }
  if (step === "about") {
    if (!form.sex) errors.sex = "Pick one";
    const age = readAge(form.age);
    if (age.error) errors.age = age.error;
  }
  if (step === "body") {
    const height = readHeight(form);
    if (height.error) errors.height = height.error;
    const weight = readWeight(form.weight, form.units, "your weight");
    if (weight.error) errors.weight = weight.error;
    const target = readWeight(form.target, form.units, "your goal weight");
    if (target.error) errors.target = target.error;
  }
  if (step === "activity") {
    if (!form.activity) errors.activity = "Pick the one that fits best";
  }
  return errors;
}

export type BuiltPlan =
  { ok: true; plan: GoalPlan } | { ok: false; errors: Errors };

/** The goal plan for the answers, or what to fix. */
export function buildPlan(form: OnboardingForm): BuiltPlan {
  const errors = {
    ...stepErrors("about", form),
    ...stepErrors("body", form),
    ...stepErrors("activity", form),
  };
  if (Object.keys(errors).length) return { ok: false, errors };
  const age = readAge(form.age).value as number;
  const heightCm = readHeight(form).value as number;
  const weightKg = readWeight(form.weight, form.units, "").value as number;
  const target = readWeight(form.target, form.units, "").value as number;
  const direction = directionFor(weightKg, target);
  return {
    ok: true,
    plan: {
      direction,
      sex: form.sex as Sex,
      ageYears: age,
      heightCm,
      weightKg,
      // Keeping weight means the goal weight is today's weight.
      targetWeightKg: direction === "maintain" ? weightKg : target,
      activity: form.activity as ActivityLevel,
      pace: form.pace,
      units: form.units,
    },
  };
}

/** The direction the typed weights point to, or null until both are valid. */
export function directionOf(form: OnboardingForm): Direction | null {
  const weight = readWeight(form.weight, form.units, "").value;
  const target = readWeight(form.target, form.units, "").value;
  if (weight === undefined || target === undefined) return null;
  return directionFor(weight, target);
}

/** Switching units converts what is already typed, so nothing is lost. */
export function switchUnits(
  form: OnboardingForm,
  units: Units,
): OnboardingForm {
  if (units === form.units) return form;
  const next = { ...form, units };
  const convert = (text: string): string => {
    const n = parseNumber(text);
    if (n === null) return text;
    return units === "us" ? String(kgToLb(n)) : String(round1(lbToKg(n)));
  };
  next.weight = convert(form.weight);
  next.target = convert(form.target);
  const height = readHeight(form).value;
  if (height !== undefined) {
    if (units === "us") {
      const total = Math.round(height / 2.54);
      next.heightFt = String(Math.floor(total / 12));
      next.heightIn = String(total % 12);
    } else next.heightCm = String(height);
  }
  return next;
}

/**
 * A new account has never saved a goal. Anyone who has saved one (from a plan
 * or from a doctor's numbers) has finished onboarding.
 */
export function needsOnboarding(goals: Pick<Goals, "updatedAt">): boolean {
  return goals.updatedAt === null || goals.updatedAt === undefined;
}

// Remembers who just finished, so Today doesn't send them back before the
// server answer is read again.
let finishedFor: string | null = null;
export const markOnboarded = (userId: string) => {
  finishedFor = userId;
};
export const justOnboarded = (userId: string) => finishedFor === userId;

/** The first name typed on the first question, or an error to show. */
export function checkName(text: string): { name?: string; error?: string } {
  const name = text.trim().replace(/\s+/g, " ");
  if (!name || name.includes("@") || name.length > 40)
    return { error: "Enter your first name" };
  return { name };
}
