import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react-native";
import { Bug, CircleHelp, Droplets, Hammer, Lock, PaintRoller, Refrigerator, Zap } from "lucide-react-native";
import {
  OPEN_TICKET_STATUSES,
  type DisputeDTO,
  type ExpenseDTO,
  type ExpenseStatus,
  type LeaseCreditDTO,
  type TicketCategory,
  type TicketDTO,
  type TicketInput,
  type TicketStatus,
  type TicketUrgency,
} from "@/contracts";
import type { Tone } from "@/components/pill";
import { api } from "./api";
import { useSession } from "./session";
import { pickImages, putBytes, readImage, type PickedFile, type PresignedUpload } from "./upload";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const OPEN = new Set<string>(OPEN_TICKET_STATUSES);
export const isOpenTicket = (t: Pick<TicketDTO, "status">) => OPEN.has(t.status);

export const CATEGORY_UI: Record<TicketCategory, { label: string; icon: LucideIcon }> = {
  PLUMBING: { label: "Plumbing", icon: Droplets },
  ELECTRICAL: { label: "Electrical", icon: Zap },
  APPLIANCE: { label: "Appliance", icon: Refrigerator },
  CARPENTRY: { label: "Carpentry", icon: Hammer },
  PAINTING: { label: "Painting", icon: PaintRoller },
  PEST: { label: "Pest", icon: Bug },
  SECURITY: { label: "Locks", icon: Lock },
  OTHER: { label: "Other", icon: CircleHelp },
};

/** Low to urgent, the order the picker shows. */
export const URGENCY_ORDER: TicketUrgency[] = ["LOW", "NORMAL", "HIGH", "URGENT"];

export const STATUS_UI: Record<TicketStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "Waiting for owner", tone: "warn" },
  ACKNOWLEDGED: { label: "Acknowledged", tone: "info" },
  SCHEDULED: { label: "Visit booked", tone: "accent" },
  FIXED: { label: "Marked fixed", tone: "good" },
  CONFIRMED: { label: "Closed", tone: "muted" },
  REOPENED: { label: "Reopened", tone: "warn" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
};

export const urgencyTone = (u: TicketUrgency): Tone => (u === "URGENT" ? "bad" : u === "HIGH" ? "warn" : "muted");

/** Raised, Seen, Visit, Fixed: how many steps are done. */
export function ticketStep(t: TicketDTO) {
  if (t.status === "FIXED" || t.status === "CONFIRMED") return 4;
  if (t.status === "SCHEDULED") return 3;
  if (t.acknowledgedAt) return 2;
  return 1;
}

export function useTicket(id?: string) {
  return useQuery({ queryKey: ["ticket", id], queryFn: () => api<TicketDTO>(`/tickets/${id}`), enabled: !!id });
}

export function useDisputes() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["disputes", userId], queryFn: () => api<{ items: DisputeDTO[] }>("/disputes"), enabled: !!userId });
}

/** Uploads photos one by one (upload URL, PUT, confirm) and returns the ticket after the last one. */
async function uploadTicketPhotos(ticketId: string, files: PickedFile[]) {
  let latest: TicketDTO | null = null;
  for (const f of files) {
    const { bytes, contentType } = await readImage(f, MAX_PHOTO_BYTES);
    const r = await api<{ photoId: string; upload: PresignedUpload }>(`/tickets/${ticketId}/photos/upload-url`, {
      method: "POST",
      json: { contentType, sizeBytes: bytes.length },
    });
    await putBytes(r.upload, bytes);
    latest = await api<TicketDTO>(`/tickets/${ticketId}/photos/${r.photoId}/confirm`, { method: "POST" });
  }
  return latest;
}

function useRefresh() {
  const qc = useQueryClient();
  return (t?: TicketDTO | null) => {
    if (t) qc.setQueryData(["ticket", t.id], t);
    qc.invalidateQueries({ queryKey: ["tickets"] });
  };
}

/** Raises a ticket, then uploads its photos. A photo that fails doesn't undo the ticket, so it comes back as photoError. */
export function useCreateTicket(onDone: (t: TicketDTO, photoError?: string) => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ input, photos }: { input: TicketInput; photos: PickedFile[] }) => {
      const t = await api<TicketDTO>("/tickets", { method: "POST", json: input });
      try {
        return { ticket: (await uploadTicketPhotos(t.id, photos)) ?? t };
      } catch (e) {
        return { ticket: t, photoError: e instanceof Error ? e.message : "Try again" };
      }
    },
    onSuccess: ({ ticket, photoError }) => {
      refresh(ticket);
      onDone(ticket, photoError);
    },
  });
}

export function useAddPhotos(ticket?: TicketDTO) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async () => {
      if (!ticket) return null;
      const files = await pickImages(Math.max(1, 6 - ticket.photos.length));
      return uploadTicketPhotos(ticket.id, files);
    },
    onSuccess: refresh,
  });
}

export function useComment(ticketId: string, onDone: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: string) => api<TicketDTO>(`/tickets/${ticketId}/comments`, { method: "POST", json: { body } }),
    onSuccess: (t) => {
      refresh(t);
      onDone();
    },
  });
}

/** Tenant steps: confirm a fix, reopen it, or cancel the request. */
export function useTicketAction(ticketId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ action, reason }: { action: "confirm" | "reopen" | "cancel"; reason?: string }) =>
      api<TicketDTO>(`/tickets/${ticketId}/${action}`, { method: "POST", json: reason ? { reason } : {} }),
    onSuccess: refresh,
  });
}

/** Ask HomeLedger to step in on a ticket. */
export function useEscalate(ticketId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (statement: string) => api<DisputeDTO>("/disputes", { method: "POST", json: { kind: "TICKET", subjectId: ticketId, statement } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["disputes"] }),
  });
}

// ---------- Repair bills (tenant paid for the repair and claims it as rent credit) ----------

export const EXPENSE_UI: Record<ExpenseStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Waiting for owner", tone: "warn" },
  APPROVED: { label: "Approved", tone: "good" },
  PARTLY_APPROVED: { label: "Partly approved", tone: "info" },
  DISPUTED: { label: "With HomeLedger", tone: "bad" },
  REJECTED: { label: "Rejected", tone: "bad" },
  WITHDRAWN: { label: "Withdrawn", tone: "muted" },
};

export function useExpenses(leaseId?: string) {
  return useQuery({ queryKey: ["expenses", leaseId], queryFn: () => api<{ items: ExpenseDTO[] }>(`/expenses?leaseId=${leaseId}`), enabled: !!leaseId });
}

/** The lease's rent credit: the cap per invoice and what's left to come off. */
export function useLeaseCredit(leaseId?: string) {
  return useQuery({ queryKey: ["credit", leaseId], queryFn: () => api<LeaseCreditDTO>(`/leases/${leaseId}/credit`), enabled: !!leaseId });
}

export type BillClaim = { leaseId: string; ticketId?: string; description: string; vendorName: string; paidOn: string; amountPaise: number; bill: PickedFile };

function useRefreshBills() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["expenses", "credit", "ticket", "tickets"]) qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Uploads the bill photo (upload URL, PUT), then sends the claim to the owner. */
export function useClaimBill(onDone: (e: ExpenseDTO) => void) {
  const refresh = useRefreshBills();
  return useMutation({
    mutationFn: async ({ bill, ...input }: BillClaim) => {
      const { bytes, contentType } = await readImage(bill, MAX_PHOTO_BYTES, "The bill");
      const r = await api<{ key: string; upload: PresignedUpload }>("/expenses/bill-upload-url", {
        method: "POST",
        json: { leaseId: input.leaseId, contentType, sizeBytes: bytes.length },
      });
      await putBytes(r.upload, bytes, "The bill");
      return api<ExpenseDTO>("/expenses", { method: "POST", json: { ...input, billKey: r.key } });
    },
    onSuccess: (e) => {
      refresh();
      onDone(e);
    },
  });
}

/** Takes back a bill the owner hasn't answered yet. */
export function useWithdrawBill() {
  const refresh = useRefreshBills();
  return useMutation({ mutationFn: (id: string) => api<ExpenseDTO>(`/expenses/${id}/withdraw`, { method: "POST" }), onSuccess: refresh });
}
