import { router } from "expo-router";
import { MessageCircle, SquarePen, X } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import type { ConversationDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { BackHeader } from "@/components/back-header";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { OTHER_SIDE } from "@/lib/messages-copy";
import { linkText, listTime, useContacts, useConversations, useOpenConversation } from "@/lib/messages";
import { usePalette } from "@/theme/colors";

export default function Messages() {
  const q = useConversations();
  const [picking, setPicking] = useState(false);
  const items = q.data?.items ?? [];
  return (
    <Screen edges={["top", "bottom"]}>
      <BackHeader title="Messages" right={<IconButton icon={SquarePen} label="New message" onPress={() => setPicking(true)} />} />
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8" refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        {q.isLoading ? (
          <Skeleton className="h-40 rounded-card" />
        ) : q.error ? (
          <Banner tone="bad">{q.error.message}</Banner>
        ) : items.length ? (
          <Card flush>
            {items.map((c, i) => (
              <ConversationRow key={c.id} c={c} last={i === items.length - 1} />
            ))}
          </Card>
        ) : (
          <ComingSoon icon={MessageCircle} title="No messages yet" body={`Message ${OTHER_SIDE} you have a lease or an enquiry with. Tap the pen to start.`} />
        )}
      </ScrollView>
      <NewMessage open={picking} onClose={() => setPicking(false)} />
    </Screen>
  );
}

function ConversationRow({ c, last }: { c: ConversationDTO; last: boolean }) {
  const unread = c.unread > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.other.name}${unread ? `, ${c.unread} unread` : ""}`}
      onPress={() => router.push(`/messages/${c.id}`)}
      className={`flex-row items-center gap-3 px-4 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}
    >
      <Avatar name={c.other.name} size={44} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className={`flex-1 text-[16px] text-fg ${unread ? "font-jk-800" : "font-jk-700"}`} numberOfLines={1}>
            {c.other.name}
          </Text>
          {c.lastMessage ? <Text className="font-jk-500 text-[12px] text-muted">{listTime(c.lastMessage.createdAt)}</Text> : null}
        </View>
        <View className="flex-row items-center gap-2">
          <Text className={`flex-1 font-jk-500 text-[13px] ${unread ? "text-fg" : "text-muted"}`} numberOfLines={1}>
            {c.lastMessage ? `${c.lastMessage.fromMe ? "You: " : ""}${c.lastMessage.body}` : linkText(c.links)}
          </Text>
          {unread ? (
            <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5">
              <Text className="font-jk-800 text-[11px] text-white">{c.unread}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function NewMessage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = usePalette();
  const contacts = useContacts(open);
  const start = useOpenConversation();
  const items = contacts.data?.items ?? [];
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="max-h-[75%] gap-3 rounded-t-3xl bg-card px-5 pb-10 pt-5">
          <View className="flex-row items-center justify-between">
            <Text className="font-jk-800 text-[20px] text-fg">New message</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
              <X size={22} color={p.muted} />
            </Pressable>
          </View>
          <Text className="font-jk-500 text-[14px] text-muted">You can message {OTHER_SIDE} you have a lease or an enquiry with.</Text>
          {contacts.isLoading ? (
            <Skeleton className="h-24 rounded-card" />
          ) : contacts.error ? (
            <Banner tone="bad">{contacts.error.message}</Banner>
          ) : items.length ? (
            <ScrollView contentContainerClassName="gap-1">
              {items.map((c) => (
                <Pressable
                  key={c.userId}
                  accessibilityRole="button"
                  disabled={start.isPending}
                  onPress={() => start.mutate(c.userId, { onSuccess: onClose })}
                  className="flex-row items-center gap-3 rounded-2xl py-2.5 active:opacity-70"
                >
                  <Avatar name={c.name} size={40} />
                  <View className="flex-1">
                    <Text className="font-jk-700 text-[15px] text-fg">{c.name}</Text>
                    <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                      {linkText(c.links)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Text className="py-6 text-center font-jk-500 text-[14px] text-muted">No one to message yet.</Text>
          )}
          {start.error ? <Banner tone="bad">{start.error.message}</Banner> : null}
        </View>
      </View>
    </Modal>
  );
}
