/**
 * The one place screens get data from: `api` answers every call in the
 * contract, from the server, or from this device in demo mode.
 */
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Api } from "./contract";
import { demoApi, setDemoToken, setDemoUnauthorizedHandler } from "./demoApi";
import { createClient } from "./http";
import { createServerApi } from "./server";

/**
 * Where the API runs. Set EXPO_PUBLIC_API_URL for a deployed server.
 * In development we reuse the computer address Expo is already serving from,
 * so a phone on the same Wi-Fi finds the API on port 4000 without setup.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
  if (devHost) return `http://${devHost}:4000`;
  if (Platform.OS === "web" && typeof window !== "undefined")
    return `http://${window.location.hostname}:4000`;
  return "http://localhost:4000";
}

export const API_URL = resolveApiUrl();

/** Demo mode keeps every account and log on this device, for the public demo link. */
export const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO_MODE === "1";

let token: string | null = null;
let onUnauthorized: ((message?: string) => void) | undefined;

export function setSessionToken(value: string | null) {
  token = value;
  setDemoToken(value);
}
export function setUnauthorizedHandler(handler: (message?: string) => void) {
  onUnauthorized = handler;
  setDemoUnauthorizedHandler(handler);
}

const request = createClient({
  baseUrl: API_URL,
  getToken: () => token,
  onUnauthorized: (message) => onUnauthorized?.(message),
});

export const api: Api = DEMO_MODE ? demoApi : createServerApi(request);

export type { Api } from "./contract";
export type { Page, PageRequest } from "./pagination";
