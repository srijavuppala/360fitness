import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "fitness360.session";

/**
 * The sign-in token lives in the phone's keychain/keystore. On web it lives
 * in this tab only (sessionStorage), so closing the tab signs out and a
 * shared computer doesn't keep someone signed in.
 */
function webStore(): Storage | undefined {
  const tab = globalThis.sessionStorage;
  const old = globalThis.localStorage;
  // Older builds kept it in localStorage: move it over once, then remove it.
  const legacy = old?.getItem(KEY);
  if (legacy !== null && legacy !== undefined) {
    if (!tab?.getItem(KEY)) tab?.setItem(KEY, legacy);
    old?.removeItem(KEY);
  }
  return tab;
}

export async function loadToken(): Promise<string | null> {
  if (Platform.OS === "web") return webStore()?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveToken(token: string): Promise<void> {
  if (Platform.OS === "web") return webStore()?.setItem(KEY, token);
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.removeItem(KEY);
    return globalThis.sessionStorage?.removeItem(KEY);
  }
  await SecureStore.deleteItemAsync(KEY);
}
