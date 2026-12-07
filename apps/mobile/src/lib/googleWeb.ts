/**
 * Google sign-in for the web build, using Google's own sign-in button.
 * Google hands back an ID token; it is checked (signature, audience, issuer,
 * expiry) before any account is created or opened.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";

export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";

/**
 * Google only accepts sign-in from the web addresses listed on the client.
 * Preview links (one per deploy) are not listed, so hide the button there
 * instead of showing Google's "origin_mismatch" error page.
 */
const GOOGLE_ORIGINS: string[] = String(
  process.env.EXPO_PUBLIC_GOOGLE_ORIGINS ??
    "https://360fitness-mobile.vercel.app,http://localhost:8081",
)
  .split(",")
  .map((o: string) => o.trim())
  .filter(Boolean);

export function googleAllowedHere(): boolean {
  const origin = (globalThis as { location?: { origin?: string } }).location
    ?.origin;
  return !!GOOGLE_WEB_CLIENT_ID && !!origin && GOOGLE_ORIGINS.includes(origin);
}

type Gis = {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
        ux_mode?: "popup" | "redirect";
      }): void;
      renderButton(el: HTMLElement, options: Record<string, unknown>): void;
    };
  };
};

let loading: Promise<Gis> | null = null;

export function loadGoogle(): Promise<Gis> {
  const w = globalThis as unknown as { google?: Gis; document?: Document };
  if (w.google?.accounts) return Promise.resolve(w.google);
  loading ??= new Promise((resolve, reject) => {
    const script = w.document!.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve(w.google!);
    script.onerror = () => reject(new Error("Google sign-in did not load."));
    w.document!.head.appendChild(script);
  });
  return loading;
}

export async function renderGoogleButton(
  el: HTMLElement,
  onToken: (idToken: string) => void,
) {
  const g = await loadGoogle();
  g.accounts.id.initialize({
    client_id: GOOGLE_WEB_CLIENT_ID,
    callback: (r) => onToken(r.credential),
    ux_mode: "popup",
  });
  g.accounts.id.renderButton(el, {
    theme: "outline",
    size: "large",
    shape: "pill",
    text: "continue_with",
    width: Math.min(el.clientWidth || 320, 400),
  });
}

const jwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

export async function verifyGoogleToken(idToken: string) {
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: GOOGLE_WEB_CLIENT_ID,
  });
  if (payload.email_verified !== true || typeof payload.email !== "string")
    throw new Error("Your Google email is not verified.");
  return {
    sub: String(payload.sub),
    email: payload.email.toLowerCase(),
    name: typeof payload.name === "string" ? payload.name : "",
  };
}
