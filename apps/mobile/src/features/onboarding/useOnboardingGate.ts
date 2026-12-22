import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { justOnboarded, needsOnboarding } from "./logic/onboarding";

/**
 * Asks the server once per sign-in whether this account has saved a goal yet.
 * A new account hasn't, so it is sent to onboarding. If the server can't be
 * reached we don't block the app: each screen shows its own error.
 */
export function useOnboardingGate(userId: string | undefined): {
  checking: boolean;
  needs: boolean;
} {
  const [result, setResult] = useState<{
    userId: string;
    needs: boolean;
  } | null>(null);

  useEffect(() => {
    if (!userId || justOnboarded(userId)) return;
    let live = true;
    api.goals
      .get()
      .then((goals) => {
        if (live) setResult({ userId, needs: needsOnboarding(goals) });
      })
      .catch(() => {
        if (live) setResult({ userId, needs: false });
      });
    return () => {
      live = false;
    };
  }, [userId]);

  if (!userId) return { checking: false, needs: false };
  if (justOnboarded(userId)) return { checking: false, needs: false };
  if (!result || result.userId !== userId)
    return { checking: true, needs: false };
  return { checking: false, needs: result.needs };
}
