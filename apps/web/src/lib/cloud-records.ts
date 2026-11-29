import {
  doc,
  runTransaction,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { changedRecords, recordMap, type WebState } from "./model";
import { assertRecordUnchanged } from "./workout-records";

/** Workout metadata is a shared revision guard for cross-record invariants. */
export async function saveRecordChanges(
  db: Firestore,
  uid: string,
  before: WebState,
  after: WebState,
) {
  const changes = changedRecords(before, after);
  if (changes.length > 450)
    throw new Error(
      "This operation changes too many records at once. Export your data and contact support.",
    );
  if (changes.some(({ key }) => key.startsWith("workout-"))) {
    const expected = recordMap(before);
    const meta = recordMap(after)["workout-meta"] as
      { kind: string; value: Record<string, unknown> } | undefined;
    // Always read and change the guard, even when only a set or calendar item changed.
    // A concurrent routine deletion and schedule insertion cannot both commit.
    const writes = changes.filter(({ key }) => key !== "workout-meta");
    writes.push({
      key: "workout-meta",
      value: meta
        ? { ...meta, value: { ...meta.value, revision: crypto.randomUUID() } }
        : null,
    });
    await runTransaction(db, async (transaction) => {
      const refs = writes.map(({ key }) =>
        doc(db, "users", uid, "webRecords", key),
      );
      const saved = await Promise.all(refs.map((ref) => transaction.get(ref)));
      writes.forEach(({ key }, index) =>
        assertRecordUnchanged(
          expected[key],
          saved[index].exists() ? saved[index].data() : undefined,
        ),
      );
      writes.forEach(({ value }, index) => {
        if (value === null) transaction.delete(refs[index]);
        else transaction.set(refs[index], value as Record<string, unknown>);
      });
    });
    return;
  }
  const batch = writeBatch(db);
  changes.forEach(({ key, value }) => {
    const ref = doc(db, "users", uid, "webRecords", key);
    if (value === null) batch.delete(ref);
    else batch.set(ref, value as Record<string, unknown>);
  });
  await batch.commit();
}
