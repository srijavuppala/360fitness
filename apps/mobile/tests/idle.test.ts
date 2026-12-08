import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  IDLE_MS,
  IDLE_NOTICE,
  PING_MS,
  idleCheck,
} from "../src/features/auth/idle";

describe("auto sign-out", () => {
  const start = Date.parse("2026-12-07T12:00:00Z");
  const min = 60_000;

  it("waits while someone is active", () => {
    assert.equal(idleCheck(start + 2 * min, start + min, start), "wait");
    assert.equal(idleCheck(start + 14 * min, start, start), "wait");
  });

  it("signs out after 15 quiet minutes", () => {
    assert.equal(IDLE_MS, 15 * min);
    assert.equal(idleCheck(start + 15 * min, start, start), "sign-out");
    assert.match(IDLE_NOTICE, /15 minutes without activity/);
  });

  it("tells the server every few minutes while active, so it doesn't sign out first", () => {
    assert.equal(PING_MS, 5 * min);
    // Active a minute ago, last told the server 5 minutes ago.
    assert.equal(idleCheck(start + 5 * min, start + 4 * min, start), "ping");
    // Not active since the last check-in: nothing to report.
    assert.equal(
      idleCheck(start + 10 * min, start + 4 * min, start + 5 * min),
      "wait",
    );
  });
});
