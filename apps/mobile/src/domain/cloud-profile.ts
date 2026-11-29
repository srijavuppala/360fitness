import {
  migrateSavedProfile,
  PersonalProfile,
  validateProfile,
  validateAnswerShape,
  profileSteps,
  stepErrors,
} from "./profile";

export type CloudProfile = {
  schemaVersion: 1;
  revision: number;
  generation: string;
  profile: PersonalProfile;
  /** Older v2 profiles retain their actual answers and need one new answer on restore. */
  needsExactAge?: boolean;
};
export function parseCloudProfile(value: unknown): CloudProfile {
  if (!value || typeof value !== "object")
    throw new Error("Invalid cloud profile.");
  const data = value as CloudProfile;
  if (
    data.schemaVersion !== 1 ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 1 ||
    typeof data.generation !== "string" ||
    !/^[A-Za-z0-9]{20}$/.test(data.generation)
  )
    throw new Error("This cloud profile needs a newer app version.");
  if ((data.profile as { version?: unknown })?.version === 1) {
    const { profile } = migrateSavedProfile(data.profile, undefined);
    if (!profile)
      throw new Error(
        "This cloud copy was saved before weight goals were added. Save your current profile to replace it.",
      );
    data.profile = profile;
  }
  let needsExactAge = false;
  if (
    data.profile?.version === 2 &&
    data.profile.answers?.ageYears === undefined
  ) {
    validateAnswerShape(data.profile.answers);
    const errors = Object.assign(
      {},
      ...profileSteps.map((_, index) =>
        stepErrors(data.profile.answers, index),
      ),
    );
    delete errors.ageYears;
    if (
      Object.keys(errors).length ||
      typeof data.profile.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(data.profile.updatedAt))
    )
      throw new Error("Saved cloud profile answers could not be opened.");
    needsExactAge = true;
  } else validateProfile(data.profile);
  return {
    schemaVersion: 1,
    revision: data.revision,
    generation: data.generation,
    profile: data.profile,
    ...(needsExactAge ? { needsExactAge: true } : {}),
  };
}
export function assertRevision(actual: number, expected: number) {
  if (actual !== expected)
    throw new Error(
      "Your cloud profile changed on another device. Review the latest version before saving again.",
    );
}

export function assertGeneration(
  actual: string | null,
  expected: string | null,
) {
  if (actual !== expected)
    throw new Error(
      "Your cloud profile changed on another device. Review the latest version before saving again.",
    );
}
