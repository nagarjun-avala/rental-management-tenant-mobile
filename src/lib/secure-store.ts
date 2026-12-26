import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * The refresh token is kept in the device keychain (iOS) or keystore-backed storage (Android).
 * Web builds are only for quick previews and keep nothing.
 */
const KEY = "hl.tenant.refreshToken";
const native = Platform.OS === "ios" || Platform.OS === "android";

export async function readRefreshToken(): Promise<string | null> {
  if (!native) return null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveRefreshToken(token: string | null): Promise<void> {
  if (!native) return;
  if (token) await SecureStore.setItemAsync(KEY, token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  else await SecureStore.deleteItemAsync(KEY);
}
