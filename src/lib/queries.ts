import { useQuery } from "@tanstack/react-query";
import type { InvoiceDTO, InvoiceListDTO, LeaseDTO, ScoreDTO, TicketDTO, UtilityChargeListDTO } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";

type Items<T> = { items: T[] };

export function useLeases() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["leases", userId], queryFn: () => api<Items<LeaseDTO>>("/leases"), enabled: !!userId });
}

/** A renewal that hasn't started yet: the lease it follows is still the current one. */
export const isUpcoming = (l: LeaseDTO) => !!l.renewedFromId && l.startDate > new Date().toISOString().slice(0, 10);

/** The lease the tenant lives under now (active or serving notice). */
export function useHomeLease() {
  const q = useLeases();
  const items = q.data?.items ?? [];
  const live = items.filter((l) => l.status === "ACTIVE" || l.status === "NOTICE");
  return { ...q, home: live.find((l) => !isUpcoming(l)) ?? live[0], offers: items.filter((l) => l.status === "PENDING_TENANT") };
}

export function useOpenInvoices(leaseId?: string) {
  return useQuery({
    // Not just this lease's: around a renewal the old and new lease can both have something to pay.
    queryKey: ["invoices", "mine", "open"],
    queryFn: () => api<InvoiceListDTO>("/invoices?filter=OPEN"),
    enabled: !!leaseId,
    select: (d): InvoiceDTO[] => [...d.items].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  });
}

export function useMyScore() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["score", "me", userId], queryFn: () => api<ScoreDTO>("/scores/me"), enabled: !!userId, staleTime: 60_000 });
}

export function useTickets(q: { open?: boolean } = {}) {
  const userId = useSession((s) => s.user?.id);
  return useQuery({
    queryKey: ["tickets", q, userId],
    queryFn: () => api<Items<TicketDTO>>(`/tickets${q.open ? "?open=true" : ""}`),
    enabled: !!userId,
  });
}

/** Every invoice on a lease, newest first (history and yearly totals). */
/** Utility bills on this lease; the ones without an invoice go on the next rent invoice. */
export function useUtilityBills(leaseId?: string) {
  return useQuery({
    queryKey: ["utility-charges", leaseId],
    queryFn: () => api<UtilityChargeListDTO>(`/utility-charges?leaseId=${leaseId}`),
    enabled: !!leaseId,
  });
}

export function useInvoices(leaseId?: string) {
  return useQuery({
    queryKey: ["invoices", "mine", "all"],
    queryFn: () => api<InvoiceListDTO>("/invoices?pageSize=100"),
    enabled: !!leaseId,
    select: (d): InvoiceDTO[] => [...d.items].sort((a, b) => b.periodStart.localeCompare(a.periodStart)),
  });
}

export function useInvoice(id?: string) {
  return useQuery({ queryKey: ["invoice", id], queryFn: () => api<InvoiceDTO>(`/invoices/${id}`), enabled: !!id });
}
