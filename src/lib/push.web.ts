/** Web previews have no push notifications: same exports as push.ts, doing nothing. */
export function pushUnavailableReason(): string | null {
  return "Push notifications need the phone app.";
}
export async function registerForPush(): Promise<string | null> {
  return null;
}
export async function unregisterPush() {}
export function usePushNotifications() {}
