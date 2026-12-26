import { useQueryClient } from "@tanstack/react-query";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import type { PushDeviceInput } from "@/contracts";
import { api } from "./api";
import { noticeHref } from "./account";
import { useSession } from "./session";

/**
 * Push notifications. After sign-in the app asks for permission once, gets this phone's Expo push token and sends it
 * to the server (POST /notifications/devices), which pushes every new notification through Expo. Tapping a push
 * opens the matching screen. Signing out removes the token so the next account's phone doesn't get them.
 *
 * Needs a development or store build with an EAS project id (`eas init`): Expo Go on Android has no remote pushes
 * since SDK 53, and web has none. In those cases this quietly does nothing.
 */

// Show pushes as banners while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let registered: string | null = null;

/** Why pushes can't work on this install, or null when they can. */
export function pushUnavailableReason(): string | null {
  if (Platform.OS === "web") return "Push notifications need the phone app.";
  if (!Device.isDevice) return "Push notifications need a real phone, not a simulator.";
  if (isRunningInExpoGo() && Platform.OS === "android") return "Expo Go on Android can't get push notifications. Use a development build.";
  if (!projectId()) return "This build has no EAS project id yet (run eas init).";
  return null;
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/** Asks for permission (once; the phone remembers a "no") and registers this phone. Returns the token or null. */
export async function registerForPush(): Promise<string | null> {
  const why = pushUnavailableReason();
  if (why) {
    if (__DEV__) console.log(`[push] ${why}`);
    return null;
  }
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "HomeLedger",
      importance: AndroidImportance.HIGH,
      lightColor: "#5046e5",
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status === "undetermined") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;
  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId: projectId(),
  });
  const body: PushDeviceInput = {
    token,
    platform: Platform.OS === "ios" ? "ios" : "android",
  };
  await api("/notifications/devices", { method: "POST", json: body });
  registered = token;
  return token;
}

/** Stops pushes to this phone. Called before signing out, while the session still works. */
export async function unregisterPush() {
  if (!registered) return;
  const token = registered;
  registered = null;
  await api("/notifications/devices", {
    method: "DELETE",
    json: { token },
  }).catch(() => undefined);
}

function openFromPush(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as { link?: string | null } | undefined;
  router.push(noticeHref(data?.link ?? null) ?? "/notifications");
}

/** Root-layout hook: registers when signed in, refreshes the bell when a push arrives, and opens tapped pushes. */
export function usePushNotifications() {
  const qc = useQueryClient();
  const signedIn = useSession((s) => s.status === "signedIn");
  const last = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    registerForPush().catch((e) => __DEV__ && console.warn("[push] registration failed", e));
  }, [signedIn]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = Notifications.addNotificationReceivedListener(() => qc.invalidateQueries({ queryKey: ["notifications"] }));
    return () => sub.remove();
  }, [qc]);

  // Covers both a tap while running and the tap that launched the app.
  useEffect(() => {
    if (!signedIn || !last) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    openFromPush(last);
  }, [signedIn, last]);
}
