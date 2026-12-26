import { useQuery } from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { fyOf, type LeaseStatementDTO, type ReceiptListDTO } from "@/contracts";
import { api, apiFile } from "./api";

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

/**
 * Downloads a PDF from the API and hands it to the phone's share sheet (save to Files, open in a PDF app, send).
 * On web it downloads in the browser.
 */
export async function saveDocument(path: string, fileName: string) {
  const bytes = await apiFile(path);
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(new Uint8Array(bytes));
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing isn't available on this phone");
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: fileName,
  });
}
