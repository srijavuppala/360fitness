import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform, View } from "react-native";
import {
  api,
  DEMO_MODE,
  setSessionToken,
  setUnauthorizedHandler,
} from "../../api/client";
import { ApiError } from "../../api/http";
import { IDLE_NOTICE, idleCheck } from "./idle";
import { signInToSample } from "../../api/demoApi";
import { clearToken, loadToken, saveToken } from "./tokenStore";
import type { User } from "../../api/types";

type Session = {
  ready: boolean;
  /** Set when a saved sign-in could not be checked because the server was unreachable. */
  startupError: string | null;
  retry(): void;
  user: User | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<void>;
  signInWithGoogle(idToken: string): Promise<void>;
  /** Demo builds only: opens the made-up sample account. */
  trySample?: () => Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  setUser(user: User): void;
  /** Why the person was signed out, shown on the sign-in screen. */
  notice: string | null;
  /** Counts as activity, such as a guided workout that is running. */
  keepActive(): void;
};

const SessionContext = createContext<Session | null>(null);

/** Checks the sign-in saved on this phone, if any, with the server. */
async function checkSavedSignIn(): Promise<{
  user: User | null;
  error: string | null;
}> {
  try {
    const saved = await loadToken();
    if (!saved) return { user: null, error: null };
    setSessionToken(saved);
    return { user: await api.account.me(), error: null };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      setSessionToken(null);
      await clearToken();
      return { user: null, error: null };
    }
    return {
      user: null,
      error: e instanceof ApiError ? e.message : "Something went wrong.",
    };
  }
}

/** Keeps who is signed in. Nothing else is cached on the phone, so accounts never mix. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const forget = useCallback(async (why?: string) => {
    setSessionToken(null);
    setUser(null);
    setNotice(why ?? null);
    await clearToken();
  }, []);

  // ---- Auto sign-out after 15 quiet minutes -----------------------------
  const lastActivity = useRef(0);
  const lastPing = useRef(0);
  const keepActive = useCallback(() => {
    lastActivity.current = Date.now();
  }, []);

  useEffect(() => {
    if (!user) return;
    lastActivity.current = Date.now();
    lastPing.current = Date.now();
    let stopped = false;
    const check = () => {
      if (stopped) return;
      const next = idleCheck(
        Date.now(),
        lastActivity.current,
        lastPing.current,
      );
      if (next === "sign-out") {
        stopped = true;
        void api.auth
          .logout()
          .catch(() => undefined)
          .finally(() => void forget(IDLE_NOTICE));
      } else if (next === "ping") {
        lastPing.current = Date.now();
        // Lets the server know someone is still here; a 401 signs out.
        void api.account.me().catch(() => undefined);
      }
    };
    const timer = setInterval(check, 30_000);
    // Timers sleep in the background, so check again on coming back.
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    const cleanups = [() => clearInterval(timer), () => app.remove()];
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const events = ["keydown", "wheel", "pointerdown", "touchstart"];
      for (const e of events)
        document.addEventListener(e, keepActive, { passive: true });
      const onVisible = () => {
        if (document.visibilityState === "visible") check();
      };
      document.addEventListener("visibilitychange", onVisible);
      cleanups.push(() => {
        for (const e of events) document.removeEventListener(e, keepActive);
        document.removeEventListener("visibilitychange", onVisible);
      });
    }
    return () => {
      stopped = true;
      for (const clean of cleanups) clean();
    };
  }, [user, forget, keepActive]);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setUnauthorizedHandler((message) => {
      void forget(message);
    });
    void checkSavedSignIn().then((result) => {
      if (!live) return;
      setUser(result.user);
      setStartupError(result.error);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [attempt, forget]);

  const start = useCallback(async (result: { token: string; user: User }) => {
    await saveToken(result.token);
    setSessionToken(result.token);
    setNotice(null);
    setUser(result.user);
  }, []);

  const value = useMemo<Session>(
    () => ({
      ready,
      startupError,
      retry: () => {
        setReady(false);
        setAttempt((n) => n + 1);
      },
      user,
      setUser,
      notice,
      keepActive,
      signIn: async (email, password) =>
        start(await api.auth.login({ email, password })),
      signUp: async (name, email, password) =>
        start(await api.auth.register({ name, email, password })),
      signInWithGoogle: async (idToken) =>
        start(await api.auth.google({ idToken })),
      trySample: DEMO_MODE
        ? async () => start(await signInToSample())
        : undefined,
      signOut: async () => {
        try {
          await api.auth.logout();
        } catch {
          // Signing out on the phone still works when the server can't be reached.
        }
        await forget();
      },
      deleteAccount: async (password) => {
        await api.account.remove(password);
        await forget();
      },
    }),
    [ready, startupError, user, start, forget, notice, keepActive],
  );

  return (
    <SessionContext.Provider value={value}>
      {/* Any touch or scroll counts as activity; it never takes the touch. */}
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={() => {
          keepActive();
          return false;
        }}
        onMoveShouldSetResponderCapture={() => {
          keepActive();
          return false;
        }}
      >
        {children}
      </View>
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
