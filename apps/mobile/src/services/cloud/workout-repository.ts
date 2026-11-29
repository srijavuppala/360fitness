import {
  collection,
  doc,
  Firestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { validateWorkouts, type WorkoutData } from "../../domain/workouts";

/** Keep in sync with validWorkoutBackup() in firestore.rules. */
export const WORKOUT_PAYLOAD_LIMIT = 800000;
export type CloudWorkouts = {
  revision: number;
  generation: string;
  workouts: WorkoutData;
};

/**
 * The in-progress session and today's generated plan are device-local: they
 * change every few seconds and would race between devices. Everything else
 * (routines, calendar, history, goals, coach settings) is backed up.
 */
export function serializeWorkoutBackup(data: WorkoutData): string {
  const { active: _active, coach, ...rest } = data;
  const backup: WorkoutData = { ...rest };
  if (coach) {
    const { plan: _plan, ...settings } = coach;
    backup.coach = settings;
  }
  validateWorkouts(backup);
  const payload = JSON.stringify(backup);
  if (payload.length > WORKOUT_PAYLOAD_LIMIT)
    throw new Error(
      "Your workout history is too large for one cloud backup. Export it from Settings instead.",
    );
  return payload;
}
export function parseCloudWorkouts(raw: unknown): CloudWorkouts {
  if (!raw || typeof raw !== "object")
    throw new Error("Invalid cloud workouts.");
  const data = raw as Record<string, unknown>;
  if (
    data.schemaVersion !== 1 ||
    !Number.isSafeInteger(data.revision) ||
    (data.revision as number) < 1 ||
    typeof data.generation !== "string" ||
    !/^[A-Za-z0-9]{20}$/.test(data.generation) ||
    typeof data.payload !== "string" ||
    data.payload.length > WORKOUT_PAYLOAD_LIMIT
  )
    throw new Error("This cloud backup could not be opened.");
  const workouts = JSON.parse(data.payload) as WorkoutData;
  validateWorkouts(workouts);
  if (workouts.active || workouts.coach?.plan)
    throw new Error("This cloud backup could not be opened.");
  return {
    revision: data.revision as number,
    generation: data.generation,
    workouts,
  };
}
/** Restore replaces records but keeps this device's live session and plan. */
export function restoreWorkouts(
  local: WorkoutData | undefined,
  cloud: WorkoutData,
): WorkoutData {
  const next: WorkoutData = { ...cloud };
  if (local?.active) {
    if (cloud.sessions.some((s) => s.id === local.active!.id))
      throw new Error(
        "The cloud backup already contains your in-progress workout. Finish or discard it first.",
      );
    // A scheduled slot that no longer exists must not stay linked.
    next.active = cloud.schedule.some((s) => s.id === local.active!.scheduleId)
      ? local.active
      : { ...local.active, scheduleId: undefined };
  }
  if (local?.coach?.plan)
    next.coach = { ...(cloud.coach ?? local.coach), plan: local.coach.plan };
  validateWorkouts(next);
  return next;
}

export function workoutRepository(db: Firestore, uid: string) {
  if (!uid || uid.includes("/"))
    throw new Error("Sign in to back up your workouts.");
  const reference = doc(db, "mobileWorkouts", uid);
  return {
    watch(
      next: (value: CloudWorkouts | null, cached: boolean) => void,
      error: (cause: Error) => void,
    ) {
      return onSnapshot(
        reference,
        { includeMetadataChanges: true },
        (snapshot) => {
          try {
            next(
              snapshot.exists() ? parseCloudWorkouts(snapshot.data()) : null,
              snapshot.metadata.fromCache,
            );
          } catch {
            error(
              new Error(
                "The cloud backup could not be opened. Your local workouts are unchanged.",
              ),
            );
          }
        },
        error,
      );
    },
    async save(data: WorkoutData, revision: number, generation: string | null) {
      const payload = serializeWorkoutBackup(data);
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(reference);
        const current = snapshot.exists()
          ? parseCloudWorkouts(snapshot.data())
          : null;
        if (
          (current?.revision ?? 0) !== revision ||
          (current?.generation ?? null) !== generation
        )
          throw new Error(
            "Your workouts changed on another device. Review the latest cloud version before saving again.",
          );
        transaction.set(reference, {
          schemaVersion: 1,
          revision: revision + 1,
          generation:
            current?.generation ?? doc(collection(db, "mobileWorkouts")).id,
          payload,
          updatedAt: serverTimestamp(),
        });
      });
    },
  };
}
