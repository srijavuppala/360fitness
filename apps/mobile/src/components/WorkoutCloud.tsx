import { useEffect, useRef, useState } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { router } from "expo-router";
import { Button, Copy, Notice } from "./ui";
import { useApp } from "../data/store";
import { emptyWorkouts } from "../domain/workouts";
import { cloudConfigured, firebaseClient } from "../services/cloud/firebase";
import {
  CloudWorkouts,
  restoreWorkouts,
  workoutRepository,
} from "../services/cloud/workout-repository";

type Remote = { uid: string; cloud: CloudWorkouts | null; cached: boolean };
export function WorkoutCloud() {
  const { state, update } = useApp();
  const [remote, setRemote] = useState<Remote | null>(null);
  const [status, setStatus] = useState(
    cloudConfigured
      ? "Connecting to your account…"
      : "Firebase hasn’t been connected to this build yet.",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<Remote | null>(null);
  const current = useRef<Remote | null>(null);
  const working = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    let stopPlan = () => {};
    let activeSession = "";
    let epoch = 0;
    if (!cloudConfigured)
      return () => {
        mounted.current = false;
      };
    const stopAuth = onIdTokenChanged(firebaseClient().auth, (user) => {
      const session = `${user?.uid}:${user?.emailVerified}:${user?.isAnonymous}`;
      if (activeSession === session) return;
      activeSession = session;
      const token = ++epoch;
      stopPlan();
      current.current = null;
      setRemote(null);
      setConfirmRestore(null);
      if (!user || user.isAnonymous || !user.emailVerified) {
        setStatus("Sign in and verify your email to back up workouts.");
        return;
      }
      setStatus("Connecting to your cloud backup…");
      stopPlan = workoutRepository(firebaseClient().db, user.uid).watch(
        (cloud, cached) => {
          if (!mounted.current || token !== epoch) return;
          const next = { uid: user.uid, cloud, cached };
          current.current = next;
          setRemote(next);
          setStatus(
            cached
              ? "Offline · showing the last cloud copy"
              : cloud
                ? `Cloud backup v${cloud.revision} · ${cloud.workouts.sessions.length} workouts · ${cloud.workouts.routines.length} routines`
                : "Connected · no cloud backup yet",
          );
        },
        () => {
          if (mounted.current && token === epoch) {
            current.current = null;
            setRemote(null);
            setStatus(
              "Couldn’t connect to the cloud backup. Reopen this screen to retry.",
            );
          }
        },
      );
    });
    return () => {
      mounted.current = false;
      epoch++;
      stopPlan();
      stopAuth();
    };
  }, []);
  async function run(restore: boolean) {
    const snapshot = restore ? confirmRestore : remote;
    if (working.current || !snapshot || snapshot.cached) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      const assertCurrent = () => {
        if (
          firebaseClient().auth.currentUser?.uid !== snapshot.uid ||
          !firebaseClient().auth.currentUser?.emailVerified ||
          current.current?.uid !== snapshot.uid ||
          current.current?.cloud?.revision !== snapshot.cloud?.revision ||
          current.current?.cloud?.generation !== snapshot.cloud?.generation
        )
          throw new Error(
            "Your account or cloud backup changed. Review the latest version and try again.",
          );
      };
      assertCurrent();
      if (restore && snapshot.cloud) {
        await update((previous) => {
          assertCurrent();
          return {
            ...previous,
            workouts: restoreWorkouts(
              previous.workouts,
              snapshot.cloud!.workouts,
            ),
          };
        });
        if (mounted.current)
          setStatus("Cloud workouts restored to this device.");
      } else {
        await workoutRepository(firebaseClient().db, snapshot.uid).save(
          state.workouts ?? emptyWorkouts(),
          snapshot.cloud?.revision ?? 0,
          snapshot.cloud?.generation ?? null,
        );
        if (mounted.current)
          setStatus("Your workouts are backed up to Firebase.");
      }
      if (mounted.current) setConfirmRestore(null);
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Cloud action failed. Your local workouts are unchanged.",
        );
    } finally {
      working.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <>
      <Copy>{status}</Copy>
      <Copy muted style={{ fontSize: 13 }}>
        Workouts always work offline on this device. Backup copies routines,
        your calendar, history, goals and coach settings — not an in-progress
        session. Backing up or restoring is always your choice.
      </Copy>
      {remote && !remote.cached ? (
        <>
          <Button
            busy={busy}
            icon="cloud-upload-outline"
            onPress={() => void run(false)}
          >
            {`Back up ${state.workouts?.sessions.length ?? 0} workouts`}
          </Button>
          {remote.cloud ? (
            <Button
              secondary
              icon="cloud-download-outline"
              disabled={busy}
              onPress={() => setConfirmRestore(remote)}
            >
              Restore from cloud
            </Button>
          ) : null}
          {confirmRestore ? (
            <>
              <Notice>
                Restore replaces this device’s routines, calendar and history
                with cloud backup v{confirmRestore.cloud?.revision} (
                {confirmRestore.cloud?.workouts.sessions.length} workouts). An
                in-progress workout is kept.
              </Notice>
              <Button busy={busy} onPress={() => void run(true)}>
                Confirm restore
              </Button>
              <Button secondary onPress={() => setConfirmRestore(null)}>
                Keep this device’s workouts
              </Button>
            </>
          ) : null}
        </>
      ) : (
        <Button secondary onPress={() => router.push("/account")}>
          Open account settings
        </Button>
      )}
      {error ? <Notice error>{error}</Notice> : null}
    </>
  );
}
