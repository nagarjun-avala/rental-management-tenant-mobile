import type { InvoiceDTO } from "@/contracts";

/** "5 Jan" in Indian English. Dates from the API are YYYY-MM-DD (calendar days) or ISO timestamps. */
export function shortDate(s: string) {
  const d = s.length === 10 ? new Date(`${s}T00:00:00Z`) : new Date(s);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: s.length === 10 ? "UTC" : undefined });
}

/** "January rent" / "Security deposit". */
export function invoiceTitle(i: Pick<InvoiceDTO, "kind" | "periodStart">) {
  if (i.kind === "DEPOSIT") return "Security deposit";
  return `${new Date(`${i.periodStart}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" })} rent`;
}
