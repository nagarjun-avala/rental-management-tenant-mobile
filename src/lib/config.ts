/** Where the HomeLedger API lives. Set EXPO_PUBLIC_API_URL in .env (see .env.example) or in the EAS build profile. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");

/** This app signs in tenants only, like the tenant web app. */
export const APP_NAME = "tenant" as const;

/** The tenant web app, for pages the phone app links out to (Terms, Privacy, forgot password). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * In development the server builds upload and file links from its PUBLIC_API_URL, often http://localhost:4000.
 * On a phone, localhost is the phone itself, so point such links at the API address this app uses instead.
 */
export function reachableUrl(url: string): string {
  if (!url.startsWith("http")) return `${API_URL}${url}`;
  if (!__DEV__) return url;
  const m = url.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/);
  return m ? `${API_URL}${m[3] ?? ""}` : url;
}
