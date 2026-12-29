import { useQuery } from "@tanstack/react-query";
import { fyOf, type LeaseStatementDTO, type ReceiptListDTO } from "@/contracts";
import { api } from "./api";

/** What the tenant owes on a lease, newest line first, with the running balance. */
export function useStatement(leaseId?: string) {
  return useQuery({
    queryKey: ["statement", leaseId],
    queryFn: () => api<LeaseStatementDTO>(`/leases/${leaseId}/statement`),
    enabled: !!leaseId,
  });
}

/** Paid rent months in one financial year, for HRA. */
export function useReceipts(leaseId: string | undefined, fy: number) {
  return useQuery({
    queryKey: ["receipts", leaseId, fy],
    queryFn: () => api<ReceiptListDTO>(`/receipts?leaseId=${leaseId}&fy=${fy}`),
    enabled: !!leaseId,
  });
}

/** Today's financial year in India (FY 2026 = Apr 2026 to Mar 2027). */
export const currentFy = () => fyOf(new Date(Date.now() + 330 * 60_000));

/** Financial years a lease has touched, newest first (start year to now, never before the lease began). */
export function leaseFys(startDate: string) {
  const first = fyOf(new Date(`${startDate}T00:00:00Z`));
  const last = Math.max(first, currentFy());
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
}

/** Line labels for ledger transaction kinds. Unknown kinds fall back to the memo alone. */
export const LEDGER_KIND: Record<string, string> = {
  INVOICE_ISSUED: "Invoice",
  LATE_FEE: "Late fee",
  INVOICE_VOID: "Invoice cancelled",
  PAYMENT_OFFLINE: "Payment",
  PAYMENT_ONLINE: "Payment",
  REPAIR_CREDIT_APPLIED: "Repair credit",
  DEPOSIT_TO_RENT: "Paid from deposit",
  REFUND: "Refund",
  SETTLEMENT_REVERSAL: "Payment reversed",
};

export { saveDocument } from "./files";
