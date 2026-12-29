import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AccountClosureCheckDTO,
  ConsentStatusDTO,
  EmailChangeStatusDTO,
  NotificationCategory,
  NotificationPreferencesDTO,
  NotificationPreferencesInput,
  UserDTO,
} from "@/contracts";
import { api, clearSession } from "./api";
import { shareFile } from "./files";
import { readRefreshToken } from "./secure-store";
import { useSession } from "./session";

/** Settings data is per account: keyed by the signed-in user so a new sign-in never sees the last one's. */
function useUserKey(...key: unknown[]) {
  const userId = useSession((s) => s.user?.id);
  return { key: ["settings", userId, ...key], userId };
}

// ---------- Profile ----------
export function useSaveProfile() {
  return useMutation({
    mutationFn: (body: { name: string; phone: string | null }) => api<{ user: UserDTO }>("/auth/me", { method: "PATCH", json: body }),
    onSuccess: ({ user }) => {
      const s = useSession.getState();
      if (s.accessToken) s.setSignedIn(s.accessToken, user);
    },
  });
}

export function useEmailChange() {
  const { key, userId } = useUserKey("email-change");
  return useQuery({ queryKey: key, queryFn: () => api<EmailChangeStatusDTO>("/auth/email/change"), enabled: !!userId });
}

export function useRequestEmailChange(onDone: () => void) {
  const qc = useQueryClient();
  const { key } = useUserKey("email-change");
  return useMutation({
    mutationFn: (body: { newEmail: string; currentPassword: string }) => api<EmailChangeStatusDTO>("/auth/email/change", { method: "POST", json: body }),
    onSuccess: (d) => {
      qc.setQueryData(key, d);
      onDone();
    },
  });
}

export function useCancelEmailChange() {
  const qc = useQueryClient();
  const { key } = useUserKey("email-change");
  return useMutation({
    mutationFn: () => api("/auth/email/change", { method: "DELETE" }),
    onSuccess: () => qc.setQueryData<EmailChangeStatusDTO>(key, (s) => s && { ...s, pending: null }),
  });
}

// ---------- Password ----------
/** Other devices are signed out. Sending this phone's refresh token keeps this one signed in. */
export function useChangePassword(onDone: () => void) {
  return useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) =>
      api("/auth/password/change", { method: "POST", json: { ...body, refreshToken: (await readRefreshToken()) ?? undefined } }),
    onSuccess: onDone,
  });
}

/** Always succeeds the same way whether or not the email has an account. The emailed link opens the website. */
export function useForgotPassword(onDone: (email: string) => void) {
  return useMutation({
    mutationFn: (email: string) => api("/auth/password/forgot", { method: "POST", json: { email } }),
    onSuccess: (_d, email) => onDone(email),
  });
}

// ---------- Email notifications ----------
export function useNotificationPrefs() {
  const { key, userId } = useUserKey("notification-preferences");
  return useQuery({ queryKey: key, queryFn: () => api<NotificationPreferencesDTO>("/notifications/preferences"), enabled: !!userId });
}

/** Flips the switch at once and rolls back if the save fails. */
export function useSetNotificationPref() {
  const qc = useQueryClient();
  const { key } = useUserKey("notification-preferences");
  return useMutation({
    mutationFn: ({ category, email }: { category: NotificationCategory; email: boolean }) =>
      api<NotificationPreferencesDTO>("/notifications/preferences", { method: "PUT", json: { email: { [category]: email } } satisfies NotificationPreferencesInput }),
    onMutate: async ({ category, email }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<NotificationPreferencesDTO>(key);
      if (before) qc.setQueryData<NotificationPreferencesDTO>(key, { ...before, categories: before.categories.map((c) => (c.category === category ? { ...c, email } : c)) });
      return { before };
    },
    onError: (_e, _v, ctx) => ctx?.before && qc.setQueryData(key, ctx.before),
    onSuccess: (d) => qc.setQueryData(key, d),
  });
}

// ---------- Privacy ----------
export function useConsents() {
  const { key, userId } = useUserKey("consents");
  return useQuery({ queryKey: key, queryFn: () => api<ConsentStatusDTO>("/auth/consents"), enabled: !!userId });
}

/** Everything HomeLedger holds about this account, as a JSON file for the share sheet. */
export function useDownloadMyData() {
  return useMutation({
    mutationFn: async () => {
      const data = await api<unknown>("/auth/me/export");
      const user = useSession.getState().user;
      const name = `homeledger-${user?.role === "OWNER" ? "owner" : "tenant"}-data-${new Date().toISOString().slice(0, 10)}.json`;
      await shareFile(JSON.stringify(data, null, 2), name, "json");
    },
  });
}

export function useClosureCheck(enabled: boolean) {
  const { key, userId } = useUserKey("close-check");
  return useQuery({ queryKey: key, queryFn: () => api<AccountClosureCheckDTO>("/auth/me/close"), enabled: enabled && !!userId, staleTime: 0 });
}

/** Closes the account on the server, then forgets this phone's session (the server already ended every session). */
export function useCloseAccount(beforeSignOut?: () => Promise<void>) {
  return useMutation({
    mutationFn: (body: { password: string; confirm: string }) => api("/auth/me/close", { method: "POST", json: body }),
    onSuccess: async () => {
      await beforeSignOut?.().catch(() => undefined);
      await clearSession();
    },
  });
}
