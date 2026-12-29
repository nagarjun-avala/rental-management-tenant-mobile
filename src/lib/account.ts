import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { EnquiryDTO, KycDocType, KycDocumentDTO, KycMeDTO, NotificationListDTO, ReferenceDTO, ScoreEventDTO, ScoreHistoryDTO } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";
import { putBytes, readBytes, sniffImageType, type PickedFile, type PresignedUpload } from "./upload";

const KYC_MAX = 10 * 1024 * 1024;

function useUserId() {
  return useSession((s) => s.user?.id);
}

export function useScoreHistory() {
  const userId = useUserId();
  return useQuery({ queryKey: ["score", "history", userId], queryFn: () => api<ScoreHistoryDTO>("/scores/me/history"), enabled: !!userId, staleTime: 60_000 });
}

export function useScoreEvents() {
  const userId = useUserId();
  return useQuery({ queryKey: ["score", "events", userId], queryFn: () => api<{ items: ScoreEventDTO[] }>("/scores/me/events?limit=20"), enabled: !!userId, staleTime: 60_000 });
}

export function useKyc() {
  const userId = useUserId();
  return useQuery({ queryKey: ["kyc", userId], queryFn: () => api<KycMeDTO>("/kyc/me"), enabled: !!userId });
}

export type KycUpload = { type: KycDocType; file: PickedFile; pan?: string; last4?: string; monthlyIncomePaise?: number; employer?: string };

/** Uploads an ID or income document (photo of it) and sends it for review. */
export function useUploadKyc(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, ...input }: KycUpload) => {
      const bytes = await readBytes(file.uri);
      const contentType = sniffImageType(bytes);
      if (!contentType) throw new Error("Attach a JPG, PNG or WebP photo of the document");
      if (bytes.length > KYC_MAX) throw new Error("The photo must be under 10 MB");
      const up = await api<{ key: string; upload: PresignedUpload }>("/kyc/documents/upload-url", { method: "POST", json: { type: input.type, contentType, sizeBytes: bytes.length } });
      await putBytes(up.upload, bytes, "The document");
      return api<KycDocumentDTO>("/kyc/documents", { method: "POST", json: { ...input, key: up.key } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kyc"] });
      onDone();
    },
  });
}

export function useWithdrawKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/kyc/documents/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["kyc"] }),
  });
}

export function useAddReference(onDone: (r: ReferenceDTO) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; relation: string; phone?: string; email?: string }) => api<ReferenceDTO>("/kyc/references", { method: "POST", json: body }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["kyc"] });
      onDone(r);
    },
  });
}

export function useRemoveReference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/kyc/references/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["kyc"] }),
  });
}

export function useNotifications() {
  const userId = useUserId();
  return useQuery({ queryKey: ["notifications", userId], queryFn: () => api<NotificationListDTO>("/notifications"), enabled: !!userId, refetchInterval: 60_000 });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { ids?: string[]; all?: boolean }) => api("/notifications/read", { method: "POST", json: body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useShareScore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, share }: { id: string; share: boolean }) => api<EnquiryDTO>(`/enquiries/${id}/share-score`, { method: share ? "POST" : "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["enquiries"] }),
  });
}

export type NoticeGroup = "rent" | "repairs" | "enquiries" | "other";

export function noticeGroup(type: string): NoticeGroup {
  const [kind] = type.split(".");
  if (["rent", "invoice", "payment", "deposit"].includes(kind)) return "rent";
  if (["ticket", "expense", "dispute", "inspection"].includes(kind)) return "repairs";
  if (["lease", "enquiry", "listing"].includes(kind)) return "enquiries";
  return "other";
}

/** Maps a web-app link from a notification to the matching screen in this app. */
export function noticeHref(link: string | null): Href | null {
  if (!link) return null;
  const path = link.split(/[?#]/)[0];
  const chat = path.match(/^\/messages\/([^/]+)$/);
  if (chat) return `/messages/${chat[1]}`;
  if (path.startsWith("/messages")) return "/messages";
  const m = path.match(/^\/maintenance\/([^/]+)$/);
  if (m) return `/repair/${m[1]}`;
  const l = path.match(/^\/listings\/([^/]+)$/);
  if (l) return `/listing/${l[1]}`;
  if (path.startsWith("/maintenance") || path.startsWith("/disputes")) return "/repairs";
  if (path.startsWith("/rent") || path.startsWith("/payments")) return "/rent";
  if (path.startsWith("/verification")) return "/verification";
  if (path.startsWith("/hometrust") || path.startsWith("/score")) return "/hometrust";
  const lease = path.match(/^\/leases\/([^/]+)$/);
  if (lease) return `/lease/${lease[1]}`;
  if (path.startsWith("/reviews")) return "/reviews";
  if (path.startsWith("/leases")) return "/";
  return null;
}
