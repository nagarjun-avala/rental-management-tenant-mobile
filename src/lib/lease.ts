import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import type { LeaseDTO, MyReviewsDTO, ReviewDTO, ReviewInput } from "@/contracts";
import { api } from "./api";
import { reachableUrl } from "./config";
import { useSession } from "./session";

export function useLease(id?: string) {
  return useQuery({ queryKey: ["lease", id], queryFn: () => api<LeaseDTO>(`/leases/${id}`), enabled: !!id });
}

/** Accept or decline an offered lease, or give notice on an active one. */
export function useLeaseAction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, body }: { action: "accept" | "decline" | "notice"; body?: { moveOutDate: string; reason?: string } }) =>
      api<LeaseDTO>(`/leases/${id}/${action}`, { method: "POST", json: body ?? {} }),
    onSuccess: (l) => {
      qc.setQueryData(["lease", id], l);
      qc.invalidateQueries({ queryKey: ["leases"] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
    },
  });
}

/** Opens the rental agreement PDF (a short-lived link) in the in-app browser. */
export async function openAgreement(leaseId: string) {
  const { url } = await api<{ url: string; fileName: string }>(`/leases/${leaseId}/agreement`);
  await WebBrowser.openBrowserAsync(reachableUrl(url));
}

export function useMyReviews() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["reviews", "me", userId], queryFn: () => api<MyReviewsDTO>("/reviews/me"), enabled: !!userId });
}

/** The repair rating still to write for this ticket, if any. */
export function usePendingTicketReview(ticketId?: string) {
  const r = useMyReviews();
  return ticketId ? r.data?.pending.find((p) => p.kind === "TICKET" && p.ticketId === ticketId) : undefined;
}

export function useSubmitReview(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<ReviewInput> & Pick<ReviewInput, "kind" | "leaseId" | "rating">) => api<ReviewDTO>("/reviews", { method: "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews"] });
      onDone();
    },
  });
}

export function useReportReview(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/reviews/${id}/report`, { method: "POST", json: { reason } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews"] });
      onDone();
    },
  });
}

/** 5 -> "5th", 22 -> "22nd". */
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

/** Whole months between two YYYY-MM-DD dates, rounded. */
export function monthsBetween(a: string, b: string) {
  return Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / (30.44 * 86_400_000)));
}
