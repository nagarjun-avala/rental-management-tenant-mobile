import { useQuery } from "@tanstack/react-query";
import type { InvoiceDTO, InvoiceListDTO, LeaseDTO, ScoreDTO, TicketDTO } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";

type Items<T> = { items: T[] };

export function useLeases() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["leases", userId], queryFn: () => api<Items<LeaseDTO>>("/leases"), enabled: !!userId });
}

/** The lease the tenant lives under now (active or serving notice). */
export function useHomeLease() {
  const q = useLeases();
  const items = q.data?.items ?? [];
  return { ...q, home: items.find((l) => l.status === "ACTIVE" || l.status === "NOTICE"), offers: items.filter((l) => l.status === "PENDING_TENANT") };
}

export function useOpenInvoices(leaseId?: string) {
  return useQuery({
    queryKey: ["invoices", leaseId, "open"],
    queryFn: () => api<InvoiceListDTO>(`/invoices?leaseId=${leaseId}&filter=OPEN`),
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
export function useInvoices(leaseId?: string) {
  return useQuery({
    queryKey: ["invoices", leaseId, "all"],
    queryFn: () => api<InvoiceListDTO>(`/invoices?leaseId=${leaseId}&pageSize=100`),
    enabled: !!leaseId,
    select: (d): InvoiceDTO[] => [...d.items].sort((a, b) => b.periodStart.localeCompare(a.periodStart)),
  });
}

export function useInvoice(id?: string) {
  return useQuery({ queryKey: ["invoice", id], queryFn: () => api<InvoiceDTO>(`/invoices/${id}`), enabled: !!id });
}
