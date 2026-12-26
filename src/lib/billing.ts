import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";
import { Platform } from "react-native";
import type { InvoiceDTO } from "@/contracts";
import { api } from "./api";
import { reachableUrl } from "./config";

export const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export type PickedFile = { uri: string; name: string; type: string; size: number };

/** Today's date in India (YYYY-MM-DD), which is what the server checks paidOn against. */
export const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Reads a picked file's bytes (native: expo-file-system; web preview: the blob: URL). */
async function readBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS === "web") return new Uint8Array(await (await globalThis.fetch(uri)).arrayBuffer());
  return new Uint8Array(await new File(uri).arrayBuffer());
}

/**
 * The real type from the file's first bytes. The picker's mimeType can't be trusted: Android re-encodes
 * a PNG screenshot as JPEG when it compresses, but still reports image/png, and the server checks the bytes.
 */
export function sniffImageType(b: Uint8Array): (typeof PROOF_TYPES)[number] | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/** Uploads a receipt through the server's presigned URL and returns its storage key. */
export async function uploadProof(invoiceId: string, file: PickedFile) {
  const bytes = await readBytes(file.uri);
  const contentType = sniffImageType(bytes);
  if (!contentType) throw new Error("Attach a JPG, PNG or WebP screenshot");
  if (bytes.length > MAX_PROOF_BYTES) throw new Error("The receipt must be under 5 MB");
  const up = await api<{ key: string; upload: { url: string; method: string; headers: Record<string, string> } }>(`/invoices/${invoiceId}/proof-upload-url`, {
    method: "POST",
    json: { contentType, sizeBytes: bytes.length },
  });
  // expo/fetch sends the raw bytes as they are (React Native's fetch can mangle binary bodies).
  const res = await expoFetch(reachableUrl(up.upload.url), { method: up.upload.method, headers: up.upload.headers, body: bytes as Uint8Array<ArrayBuffer> });
  if (!res.ok) throw new Error(`The receipt didn't upload (${res.status}). Try again.`);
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
