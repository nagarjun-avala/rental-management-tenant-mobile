import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { InvoiceDTO } from "@/contracts";
import { api } from "./api";
import { putBytes, readImage, type PickedFile, type PresignedUpload } from "./upload";

export type { PickedFile } from "./upload";
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

/** Today's date in India (YYYY-MM-DD), which is what the server checks paidOn against. */
export const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Uploads a receipt through the server's presigned URL and returns its storage key. */
export async function uploadProof(invoiceId: string, file: PickedFile) {
  const { bytes, contentType } = await readImage(file, MAX_PROOF_BYTES, "The receipt");
  const up = await api<{ key: string; upload: PresignedUpload }>(`/invoices/${invoiceId}/proof-upload-url`, {
    method: "POST",
    json: { contentType, sizeBytes: bytes.length },
  });
  await putBytes(up.upload, bytes, "The receipt");
  return up.key;
}

/** "I've paid by UPI": uploads the receipt, then reports the payment for the owner to confirm. */
export function useReportUpiPayment(invoice: InvoiceDTO | undefined, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ amountPaise, reference, proof }: { amountPaise: number; reference: string; proof: PickedFile }) => {
      if (!invoice) throw new Error("Invoice not loaded");
      const proofKey = await uploadProof(invoice.id, proof);
      return api(`/invoices/${invoice.id}/offline`, { method: "POST", json: { amountPaise, method: "UPI", reference, paidOn: istToday(), proofKey } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["invoice"] });
      onDone?.();
    },
  });
}

/** Standard UPI link. `pa` stays unencoded: some UPI apps reject %40 for @ (the server only allows safe characters). */
export function upiQuery(payeeId: string, payeeName: string, amountPaise: number, note: string) {
  return `pa=${payeeId}&pn=${encodeURIComponent(payeeName)}&am=${(amountPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note.slice(0, 50))}`;
}

/** UPI apps by their own link schemes (needed on iOS, where upi:// has no single handler). */
export const UPI_APPS = [
  { id: "gpay", name: "GPay", letter: "G", color: "#4285f4", bg: "bg-[#4285f4]/15", scheme: "gpay://upi/pay?" },
  { id: "phonepe", name: "PhonePe", letter: "P", color: "#5f259f", bg: "bg-[#5f259f]/15", scheme: "phonepe://pay?" },
  { id: "paytm", name: "Paytm", letter: "P", color: "#00b9f1", bg: "bg-[#00b9f1]/15", scheme: "paytmmp://pay?" },
  { id: "bhim", name: "Other app", letter: "₹", color: "#f97316", bg: "bg-[#f97316]/15", scheme: "upi://pay?" },
] as const;
