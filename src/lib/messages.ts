import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { ConversationDTO, ConversationLinkDTO, MessageContactDTO, MessageDTO, MessagePageDTO } from "@/contracts";
import { api } from "@/lib/api";

/** Direct messages with the other side (server contracts/messages.ts). Polls while a screen is open. */
export const useConversations = () =>
  useQuery({ queryKey: ["conversations"], queryFn: () => api<{ items: ConversationDTO[] }>("/conversations"), refetchInterval: 15_000 });

export const useUnreadMessages = () =>
  useQuery({ queryKey: ["conversations", "unread"], queryFn: () => api<{ count: number }>("/conversations/unread"), refetchInterval: 30_000 });

export const useContacts = (enabled: boolean) =>
  useQuery({ queryKey: ["conversations", "contacts"], queryFn: () => api<{ items: MessageContactDTO[] }>("/conversations/contacts"), enabled });

/** Latest page of a conversation; reading it marks it read. */
export const useMessages = (id: string) =>
  useQuery({ queryKey: ["conversation", id], queryFn: () => api<MessagePageDTO>(`/conversations/${id}/messages`), refetchInterval: 5_000 });

export const olderMessages = (id: string, before: string) => api<MessagePageDTO>(`/conversations/${id}/messages?before=${encodeURIComponent(before)}`);

export function useSendMessage(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api<MessageDTO>(`/conversations/${id}/messages`, { method: "POST", json: { body } }),
    onSuccess: (m) => {
      qc.setQueryData<MessagePageDTO>(["conversation", id], (p) => (p ? { ...p, items: [...p.items.filter((x) => x.id !== m.id), m] } : p));
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

/** Opens (or creates) the conversation with someone and goes to it. */
export function useOpenConversation() {
  return useMutation({
    mutationFn: (userId: string) => api<ConversationDTO>("/conversations", { method: "POST", json: { userId } }),
    onSuccess: (c) => router.push(`/messages/${c.id}`),
  });
}

export const linkText = (links: ConversationLinkDTO[]) => links.map((l) => `${l.kind === "LEASE" ? "Lease" : "Enquiry"} · ${l.label}`).join(", ");

export function listTime(s: string) {
  const d = new Date(s);
  return new Date().toDateString() === d.toDateString()
    ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
export const stamp = (s: string) => new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
