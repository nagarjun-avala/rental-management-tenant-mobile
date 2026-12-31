import { useLocalSearchParams } from "expo-router";
import { SendHorizontal } from "lucide-react-native";
import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { MESSAGE_MAX_LENGTH, type MessageDTO } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Skeleton } from "@/components/skeleton";
import { Banner, Screen } from "@/components/ui";
import { linkText, olderMessages, stamp, useMessages, useSendMessage } from "@/lib/messages";
import { usePalette } from "@/theme/colors";

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePalette();
  const q = useMessages(id);
  const send = useSendMessage(id);
  const [body, setBody] = useState("");
  const [older, setOlder] = useState<{ items: MessageDTO[]; cursor: string | null } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const stick = useRef(true);

  const c = q.data?.conversation;
  const cursor = older ? older.cursor : (q.data?.olderCursor ?? null);
  const all = [...(older?.items ?? []), ...(q.data?.items ?? [])];

  async function loadOlder() {
    if (!cursor) return;
    setLoadingOlder(true);
    stick.current = false;
    try {
      const page = await olderMessages(id, cursor);
      setOlder((o) => ({ items: [...page.items, ...(o?.items ?? [])], cursor: page.olderCursor }));
    } finally {
      setLoadingOlder(false);
    }
  }
  function submit() {
    const text = body.trim();
    if (!text || send.isPending) return;
    stick.current = true;
    send.mutate(text, { onSuccess: () => setBody("") });
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <BackHeader title={c?.other.name ?? "Messages"} fallback="/messages" />
        {c?.links.length ? (
          <Text className="-mt-2 px-5 pb-2 pl-[76px] font-jk-500 text-[13px] text-muted" numberOfLines={1}>
            {linkText(c.links)}
          </Text>
        ) : null}
        {q.isLoading ? (
          <View className="gap-3 px-5">
            <Skeleton className="h-14 w-3/4 rounded-2xl" />
            <Skeleton className="h-14 w-2/3 self-end rounded-2xl" />
          </View>
        ) : q.error ? (
          <View className="px-5">
            <Banner tone="bad">{q.error.message}</Banner>
          </View>
        ) : (
          <ScrollView
            ref={scroll}
            className="flex-1"
            contentContainerClassName="gap-2 px-4 pb-4 pt-2"
            onContentSizeChange={() => stick.current && scroll.current?.scrollToEnd({ animated: false })}
            onScrollBeginDrag={() => (stick.current = false)}
            keyboardShouldPersistTaps="handled"
          >
            {cursor ? (
              <Pressable accessibilityRole="button" onPress={loadOlder} disabled={loadingOlder} className="items-center py-2">
                <Text className="font-jk-700 text-[14px] text-primary">{loadingOlder ? "Loading…" : "Load earlier messages"}</Text>
              </Pressable>
            ) : null}
            {all.length ? (
              all.map((m) => <Bubble key={m.id} m={m} />)
            ) : (
              <Text className="px-6 py-10 text-center font-jk-500 text-[14px] leading-[20px] text-muted">
                Say hello to {c?.other.name}. Rent and repairs keep their own records; use messages for everything else.
              </Text>
            )}
          </ScrollView>
        )}
        {c && !c.canSend ? (
          <Text className="border-t border-border px-5 py-4 text-center font-jk-500 text-[14px] text-muted">This account is closed, so it can&apos;t get messages.</Text>
        ) : (
          <View className="gap-2 border-t border-border bg-card px-4 py-3">
            {send.error ? <Banner tone="bad">{send.error.message}</Banner> : null}
            <View className="flex-row items-end gap-2">
              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder={c ? `Message ${c.other.name}…` : "Message…"}
                placeholderTextColor={p.muted}
                multiline
                maxLength={MESSAGE_MAX_LENGTH}
                accessibilityLabel="Message"
                className="max-h-32 min-h-11 flex-1 rounded-field border border-input bg-bg px-4 py-2.5 font-jk-500 text-[15px] text-fg"
                style={{ textAlignVertical: "center" }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send"
                disabled={!body.trim() || send.isPending}
                onPress={submit}
                style={{ backgroundColor: p.primary, opacity: !body.trim() || send.isPending ? 0.5 : 1 }}
                className="h-11 w-11 items-center justify-center rounded-full"
              >
                {send.isPending ? <ActivityIndicator color="#fff" /> : <SendHorizontal size={20} color="#fff" />}
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Bubble({ m }: { m: MessageDTO }) {
  const p = usePalette();
  return (
    <View
      style={{ backgroundColor: m.fromMe ? p.primary : p.card, alignSelf: m.fromMe ? "flex-end" : "flex-start", borderColor: p.border, borderWidth: m.fromMe ? 0 : 1 }}
      className="max-w-[80%] rounded-2xl px-3.5 py-2"
    >
      <Text style={{ color: m.fromMe ? "#fff" : p.fg }} className="font-jk-500 text-[15px] leading-[21px]">
        {m.body}
      </Text>
      <Text style={{ color: m.fromMe ? "rgba(255,255,255,0.75)" : p.muted }} className="mt-0.5 text-right font-jk-500 text-[11px]">
        {stamp(m.createdAt)}
      </Text>
    </View>
  );
}
