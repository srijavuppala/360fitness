import assert from "node:assert/strict";
import test from "node:test";
import { initialState } from "../src/domain/fixtures";
import { draftFromHealth, healthFromDraft } from "../src/domain/health";
import {
  prepareHealthRestore,
  confirmHealthRestore,
} from "../src/domain/health-restore";
import type { CloudHealth } from "../src/domain/cloud-health";
const health = healthFromDraft(
  { ...draftFromHealth(undefined), conditions: ["None of the above"] },
  undefined,
  new Date("2026-11-28T12:00:00Z"),
);
const backup: CloudHealth = {
  schemaVersion: 1,
  revision: 2,
  generation: "a".repeat(20),
  health,
};
test("health restore is reviewed, preserves unrelated data and clears unreadable data on confirmation", () => {
  const local = { ...initialState(), healthUnreadable: { version: 99 } };
  const review = prepareHealthRestore(local, backup, "owner");
  assert.equal(local.health, undefined);
  const restored = confirmHealthRestore(local, review, backup, "owner");
  assert.deepEqual(restored.health, health);
  assert.equal(restored.healthUnreadable, undefined);
  assert.deepEqual(restored.entries, local.entries);
  assert.deepEqual(local.healthUnreadable, { version: 99 });
});
test("health restore rejects account, local-answer and cloud-backup changes since review", () => {
  const local = { ...initialState(), health };
  const review = prepareHealthRestore(local, backup, "owner");
  assert.throws(() => confirmHealthRestore(local, review, backup, "other"));
  assert.throws(() =>
    confirmHealthRestore(
      { ...local, health: undefined },
      review,
      backup,
      "owner",
    ),
  );
  assert.throws(() =>
    confirmHealthRestore(local, review, { ...backup, revision: 3 }, "owner"),
  );
  assert.throws(() => confirmHealthRestore(local, review, null, "owner"));
});
