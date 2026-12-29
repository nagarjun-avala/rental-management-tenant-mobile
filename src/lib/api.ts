import { APP_HEADER, CLIENT_HEADER, NATIVE_CLIENT, type ApiErrorBody, type AuthResponse } from "@/contracts";
import { API_URL, APP_NAME } from "./config";
import { readRefreshToken, saveRefreshToken } from "./secure-store";
import { useSession } from "./session";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  /** Field errors from Zod validation, if any. */
  get fieldErrors(): Record<string, string[]> {
    const d = this.details as { fieldErrors?: Record<string, string[]> } | undefined;
    return d?.fieldErrors ?? {};
  }
}

/** /auth routes that need a session; the others answer 401 for bad credentials, so they must not refresh and retry. */
const SIGNED_IN_AUTH_ROUTES = new Set(["/auth/password/change", "/auth/me", "/auth/email/change", "/auth/consents", "/auth/me/close", "/auth/me/export"]);

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(APP_HEADER, APP_NAME);
  headers.set(CLIENT_HEADER, NATIVE_CLIENT);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const token = useSession.getState().accessToken;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: "omit" });
}

async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => ({}))) as Partial<ApiErrorBody>;
  const e = body.error ?? {
    code: `HTTP_${res.status}`,
    message: res.statusText || "Something went wrong",
  };
  return new ApiError(res.status, e.code, e.message, e.details);
}

/** Stores a fresh session: refresh token to SecureStore, access token and user to memory. */
export async function applySession(r: AuthResponse) {
  if (r.refreshToken) await saveRefreshToken(r.refreshToken);
  useSession.getState().setSignedIn(r.accessToken, r.user);
}

/** Forgets this phone's session without telling the server (it already ended it, e.g. the account was closed). */
export async function clearSession() {
  await saveRefreshToken(null);
  useSession.getState().setSignedOut();
}

let refreshing: Promise<boolean> | null = null;

/** Swaps the stored refresh token for a new pair. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const refreshToken = await readRefreshToken();
      if (!refreshToken) {
        await clearSession();
        return false;
      }
      const res = await raw("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        // 401 means the session is over. Anything else (server asleep, no signal) keeps the token for next time.
        if (res.status === 401) await clearSession();
        else if (useSession.getState().status === "loading") useSession.getState().setSignedOut();
        return false;
      }
      await applySession((await res.json()) as AuthResponse);
      return true;
    } catch {
      if (useSession.getState().status === "loading") useSession.getState().setSignedOut();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Starts the session restore again ("Try again" on the launch screen), not waiting for a request that may hang. */
export function restartSessionRestore(): Promise<boolean> {
  refreshing = null;
  return refreshSession();
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const req: RequestInit = {
    ...rest,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  };
  let res = await raw(path, req);
  if (res.status === 401 && (!path.startsWith("/auth/") || SIGNED_IN_AUTH_ROUTES.has(path))) {
    if (await refreshSession()) res = await raw(path, req);
  }
  if (res.status === 204) return undefined as T;
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

/** A file from the API (a PDF by default), with the same sign-in refresh as api(). */
export async function apiFile(path: string, accept = "application/pdf"): Promise<ArrayBuffer> {
  const init: RequestInit = { headers: { Accept: accept } };
  let res = await raw(path, init);
  if (res.status === 401 && (await refreshSession())) res = await raw(path, init);
  if (!res.ok) throw await toError(res);
  return res.arrayBuffer();
}

export async function login(email: string, password: string) {
  const r = await api<AuthResponse>("/auth/login", {
    method: "POST",
    json: { email, password },
  });
  await applySession(r);
  return r;
}

export async function logout() {
  const refreshToken = await readRefreshToken();
  if (refreshToken) await api("/auth/logout", { method: "POST", json: { refreshToken } }).catch(() => undefined);
  await clearSession();
}

/** What to show when the API can't be reached. In development it names the URL, the usual culprit on a phone. */
export function offlineMessage() {
  return __DEV__
    ? `Couldn't reach the API at ${API_URL}. Is the server running, and is EXPO_PUBLIC_API_URL right for this device?`
    : "Couldn't reach HomeLedger. Check your connection and try again.";
}
