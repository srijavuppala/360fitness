import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "fitness360.session";

/** The sign-in token lives in the phone's keychain/keystore; on web, in the browser. */
export async function loadToken(): Promise<string | null> {
  if (Platform.OS === "web")
    return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveToken(token: string): Promise<void> {
  if (Platform.OS === "web")
    return globalThis.localStorage?.setItem(KEY, token);
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === "web") return globalThis.localStorage?.removeItem(KEY);
  await SecureStore.deleteItemAsync(KEY);
}
