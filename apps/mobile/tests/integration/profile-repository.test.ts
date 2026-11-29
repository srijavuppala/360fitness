import { strict as assert } from "node:assert";
import { after, test } from "node:test";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  getDoc,
  doc,
  getFirestore,
  terminate,
} from "firebase/firestore";
import { profileRepository } from "../../src/services/cloud/profile-repository";
import { parseCloudProfile } from "../../src/domain/cloud-profile";
import { saveProfile } from "../../src/domain/profile";
import {
  completeProfileAnswers,
  initialState,
} from "../../src/domain/fixtures";

const profile = saveProfile(initialState(), {
  ...completeProfileAnswers,
  primaryGoal: "Build consistent habits",
  outcome: "Cook at home",
}).profile!;
const uid = `repository-${Date.now()}`;
const apps = [1, 2, 3, 4].map((number) =>
  initializeApp({ projectId: "demo-nourish" }, `test-device-${number}`),
);
const clients = apps.map((app, index) => {
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", index === 3 ? 65530 : 8080, {
    mockUserToken: {
      sub: index === 2 ? "other-person" : uid,
      email_verified: true,
    },
  });
  return db;
});
after(async () => {
  await Promise.all(clients.map(terminate));
  await Promise.all(apps.map(deleteApp));
});

test(
  "legacy v2 cloud answers can be reviewed, replaced and deleted without guessing age",
  { timeout: 20000 },
  async () => {
    assert.ok(
      process.env.FIRESTORE_EMULATOR_HOST,
      "Use the local Firebase emulator.",
    );
    const legacy = structuredClone(profile);
    delete legacy.answers.ageYears;
    const generation = "legacygenerationabcd";
    function wire(value: unknown): unknown {
      if (typeof value === "number") return { integerValue: String(value) };
      if (typeof value === "string") return { stringValue: value };
      if (Array.isArray(value))
        return { arrayValue: { values: value.map(wire) } };
      return {
        mapValue: {
          fields: Object.fromEntries(
            Object.entries(value as object).map(([key, item]) => [
              key,
              wire(item),
            ]),
          ),
        },
      };
    }
    async function seed(revision: number) {
      const values = {
        schemaVersion: 1,
        revision,
        generation,
        profile: legacy,
      };
      const response = await fetch(
        `http://127.0.0.1:8080/v1/projects/demo-nourish/databases/(default)/documents/mobileProfiles/${uid}`,
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer owner",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fields: Object.fromEntries(
              Object.entries(values).map(([key, item]) => [key, wire(item)]),
            ),
          }),
        },
      );
      assert.equal(response.ok, true, await response.text());
    }
    await seed(7);
    const repository = profileRepository(clients[0], uid);
    const opened = parseCloudProfile(
      (await getDoc(doc(clients[0], "mobileProfiles", uid))).data(),
    );
    assert.equal(opened.needsExactAge, true);
    assert.equal(opened.profile.answers.ageYears, undefined);
    await repository.save(profile, 7, generation);
    assert.equal(
      (await getDoc(doc(clients[0], "mobileProfiles", uid))).data()!.revision,
      8,
    );
    await seed(9);
    await repository.remove(9, generation);
    assert.equal(
      (await getDoc(doc(clients[0], "mobileProfiles", uid))).exists(),
      false,
    );
  },
);

test(
  "two devices observe profile saves, reject stale overwrites, restore and delete",
  { timeout: 20000 },
  async () => {
    const writer = profileRepository(clients[0], uid);
    const reader = profileRepository(clients[1], uid);
    await writer.save(profile, 0);
    const generation = (
      await getDoc(doc(clients[0], "mobileProfiles", uid))
    ).data()!.generation;
    const received = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        stop();
        reject(new Error("No live update received"));
      }, 10000);
      const stop = reader.watch((value, cached) => {
        if (!cached && value?.revision === 2) {
          try {
            assert.equal(value.profile.answers.outcome, "Walk daily");
            clearTimeout(timer);
            stop();
            resolve();
          } catch (error) {
            reject(error);
          }
        }
      }, reject);
    });
    await writer.save(
      { ...profile, answers: { ...profile.answers, outcome: "Walk daily" } },
      1,
      generation,
    );
    await received;
    await assert.rejects(
      reader.save(profile, 1, generation),
      /changed on another device/,
    );
    await assert.rejects(
      profileRepository(clients[2], uid).save(profile, 2, generation),
    );
    await reader.remove(2, generation);
    const absent = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        stop();
        reject(new Error("Deletion not observed"));
      }, 5000);
      const stop = writer.watch((value, cached) => {
        if (!cached && value === null) {
          clearTimeout(timer);
          stop();
          resolve();
        }
      }, reject);
    });
    await absent;
    await writer.save(profile, 0);
    await assert.rejects(
      reader.save(profile, 1, generation),
      /changed on another device/,
    );
    await assert.rejects(
      reader.remove(1, generation),
      /changed on another device/,
    );
  },
);
test(
  "offline save reports failure instead of claiming cloud persistence",
  { timeout: 30000 },
  async () => {
    // An unreachable local endpoint models network failure without touching the live database.
    await assert.rejects(profileRepository(clients[3], uid).save(profile, 0));
  },
);
