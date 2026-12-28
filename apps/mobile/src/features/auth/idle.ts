/**
 * Auto sign-out: health data shouldn't stay open on a phone or computer that
 * was put down. Matches the server, which also ends a quiet sign-in.
 */
export const IDLE_MINUTES = 15;
export const IDLE_MS = IDLE_MINUTES * 60_000;
/** While someone is active, tell the server every few minutes so it agrees. */
export const PING_MS = 5 * 60_000;

export const IDLE_NOTICE = `You were signed out after ${IDLE_MINUTES} minutes without activity, to keep your health data private.`;

export type IdleCheck = "sign-out" | "ping" | "wait";

/** What to do now, given the last tap or key press and the last server check. */
export function idleCheck(
  now: number,
  lastActivity: number,
  lastPing: number,
  idleMs = IDLE_MS,
  pingMs = PING_MS,
): IdleCheck {
  if (now - lastActivity >= idleMs) return "sign-out";
  if (lastActivity > lastPing && now - lastPing >= pingMs) return "ping";
  return "wait";
}
