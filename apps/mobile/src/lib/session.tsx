import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, DEMO_MODE, setSessionToken, setUnauthorizedHandler } from "./api";
import { ApiError } from "./http";
import { localApi } from "./localApi";
import { clearToken, loadToken, saveToken } from "./tokenStore";
import type { User } from "./types";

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
    return { user: await api.me(), error: null };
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

  const forget = useCallback(async () => {
    setSessionToken(null);
    setUser(null);
    await clearToken();
  }, []);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setUnauthorizedHandler(() => {
      void forget();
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
      signIn: async (email, password) =>
        start(await api.login({ email, password })),
      signUp: async (name, email, password) =>
        start(await api.register({ name, email, password })),
      signInWithGoogle: async (idToken) => start(await api.google({ idToken })),
      trySample: DEMO_MODE
        ? async () => start(await localApi.sample())
        : undefined,
      signOut: async () => {
        try {
          await api.logout();
        } catch {
          // Signing out on the phone still works when the server can't be reached.
        }
        await forget();
      },
      deleteAccount: async (password) => {
        await api.deleteAccount(password);
        await forget();
      },
    }),
    [ready, startupError, user, start, forget],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
