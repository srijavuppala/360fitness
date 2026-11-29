import type { AppState } from "./meals";
import type { CloudHealth } from "./cloud-health";
import { validateHealthProfile } from "./health";

export class HealthRestoreError extends Error {}
const localCopy = (state: AppState) =>
  JSON.stringify({ health: state.health, unreadable: state.healthUnreadable });
export type HealthRestoreReview = {
  uid: string;
  backup: CloudHealth;
  local: string;
};
export function prepareHealthRestore(
  state: AppState,
  backup: CloudHealth,
  uid: string,
): HealthRestoreReview {
  validateHealthProfile(backup.health);
  return {
    uid,
    backup: JSON.parse(JSON.stringify(backup)),
    local: localCopy(state),
  };
}
export function confirmHealthRestore(
  state: AppState,
  review: HealthRestoreReview,
  latest: CloudHealth | null,
  uid: string,
): AppState {
  if (uid !== review.uid || !uid)
    throw new HealthRestoreError(
      "Your account changed. Review the health backup again.",
    );
  if (
    !latest ||
    latest.revision !== review.backup.revision ||
    latest.generation !== review.backup.generation ||
    JSON.stringify(latest.health) !== JSON.stringify(review.backup.health)
  )
    throw new HealthRestoreError(
      "Your health backup changed. Review the latest copy before restoring.",
    );
  if (localCopy(state) !== review.local)
    throw new HealthRestoreError(
      "Your health information changed on this device. Review the restore again.",
    );
  validateHealthProfile(review.backup.health);
  const { healthUnreadable: _unreadable, ...rest } = state;
  return { ...rest, health: JSON.parse(JSON.stringify(review.backup.health)) };
}
