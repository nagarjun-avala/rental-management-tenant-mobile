/** Where the HomeLedger API lives. Set EXPO_PUBLIC_API_URL in .env (see .env.example) or in the EAS build profile. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");

/** This app signs in tenants only, like the tenant web app. */
export const APP_NAME = "tenant" as const;

/** The tenant web app, for pages the phone app links out to (Terms, Privacy, forgot password). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/+$/, "");
