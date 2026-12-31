import { router, useLocalSearchParams } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Ban, Calendar, CheckCheck, ChevronLeft, CircleCheck, Ellipsis, ImagePlus, Receipt, RotateCcw, SendHorizontal, ShieldAlert, Star, TriangleAlert, Wrench } from "lucide-react-native";
import { useRef, useState } from "react";
import { ActionSheetIOS, Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { formatINR, maintenanceLabel, type ExpenseDTO, type TicketDTO, type TicketEventDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { shortDate } from "@/lib/format";
import { usePendingTicketReview } from "@/lib/lease";
import {
  CATEGORY_UI,
  EXPENSE_UI,
  STATUS_UI,
  isOpenTicket,
  urgencyTone,
  useAddPhotos,
  useComment,
  useEscalate,
  useExpenses,
  useTicket,
  useTicketAction,
  useWithdrawBill,
} from "@/lib/repairs";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

type Ask = { kind: "reopen" | "cancel" | "escalate"; title: string; hint: string; button: string; min: number };
const ASKS: Record<Ask["kind"], Ask> = {
  reopen: { kind: "reopen", title: "What's still wrong?", hint: "e.g. It's dripping again", button: "Reopen request", min: 3 },
  cancel: { kind: "cancel", title: "Why cancel?", hint: "e.g. I fixed it myself", button: "Cancel request", min: 3 },
  escalate: { kind: "escalate", title: "Ask HomeLedger to step in", hint: "What happened, and what you'd like done (at least 10 characters)", button: "Send to HomeLedger", min: 10 },
};

export default function TicketScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ticket = useTicket(id);
  const t = ticket.data;
  const me = useSession((s) => s.user?.id);
  const [draft, setDraft] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const comment = useComment(id, () => setDraft(""));
  const action = useTicketAction(id);
  const escalate = useEscalate(id);
  const addPhotos = useAddPhotos(t);
  const expenses = useExpenses(t?.leaseId);
  const bills = (expenses.data?.items ?? []).filter((e) => e.ticketId === id);
  const withdraw = useWithdrawBill();
  const toRate = usePendingTicketReview(t?.status === "CONFIRMED" ? id : undefined);
  const claimBill = () => router.push(`/repair/bill?ticketId=${id}`);

  const open = t ? isOpenTicket(t) : false;
  const closed = t ? t.status === "CONFIRMED" || t.status === "CANCELLED" : true;

  function more() {
    if (!t) return;
    const items: { label: string; run: () => void; destructive?: boolean }[] = [];
    if (!closed && t.photos.length < 6) items.push({ label: "Add photos", run: () => addPhotos.mutate() });
    if (open) items.push({ label: "Ask HomeLedger to step in", run: () => setAsk(ASKS.escalate) });
    if (t.status === "OPEN" || t.status === "ACKNOWLEDGED") items.push({ label: "Cancel request", run: () => setAsk(ASKS.cancel), destructive: true });
    if (!items.length) return Alert.alert("This request is closed", "Raise a new request if something else needs fixing.");
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: [...items.map((i) => i.label), "Close"], cancelButtonIndex: items.length, destructiveButtonIndex: items.findIndex((i) => i.destructive) },
        (n) => items[n]?.run(),
      );
    } else {
      Alert.alert(t.title, undefined, [...items.map((i) => ({ text: i.label, onPress: i.run, style: i.destructive ? ("destructive" as const) : ("default" as const) })), { text: "Close", style: "cancel" }]);
    }
  }

  async function submitAsk(reason: string) {
    if (!ask) return;
    if (ask.kind === "escalate") {
      await escalate.mutateAsync(reason);
      Alert.alert("Sent to HomeLedger", "We'll look at it and reply in Repairs, under Disputes.");
    } else {
      await action.mutateAsync({ action: ask.kind, reason });
    }
    setAsk(null);
  }

  const err = comment.error ?? action.error ?? addPhotos.error ?? withdraw.error;
  const canClaim = !!t && t.status !== "CANCELLED" && !bills.some((b) => b.status !== "WITHDRAWN" && b.status !== "REJECTED");

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
          <Text className="flex-1 font-jk-800 text-[20px] text-fg" numberOfLines={1}>
            {t?.title ?? "Repair"}
          </Text>
          {t ? <IconButton icon={Ellipsis} label="More" onPress={more} /> : null}
        </View>

        {ticket.isLoading ? (
          <View className="gap-3 px-5">
            <Skeleton className="h-14 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-40 rounded-card" />
          </View>
        ) : !t ? (
          <View className="px-5">
            <Banner tone="bad">{"Couldn't load this request."}</Banner>
          </View>
        ) : (
          <>
            <ScrollView ref={scroll} contentContainerClassName="px-5 pb-4 gap-3" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
              <Card className="flex-row items-center gap-2.5 px-3.5 py-3">
                {t.urgency === "URGENT" || t.urgency === "HIGH" ? <Pill tone={urgencyTone(t.urgency)}>{maintenanceLabel(t.urgency)}</Pill> : null}
                <Text className="flex-1 font-jk-700 text-[14px] text-fg" numberOfLines={1}>
                  {CATEGORY_UI[t.category].label} · {t.number}
                </Text>
                <Pill tone={STATUS_UI[t.status].tone}>{STATUS_UI[t.status].label}</Pill>
              </Card>

              {t.photos.length || !closed ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5">
                  {t.photos.map((ph) => (
                    <Pressable key={ph.id} accessibilityLabel="Open photo" onPress={() => setPhoto(reachableUrl(ph.url))}>
                      <Image source={{ uri: reachableUrl(ph.url) }} className="h-28 w-36 rounded-2xl bg-soft" />
                    </Pressable>
                  ))}
                  {!closed && t.photos.length < 6 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Add photos"
                      onPress={() => addPhotos.mutate()}
                      disabled={addPhotos.isPending}
                      className="h-28 w-28 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-input active:opacity-80"
                    >
                      <ImagePlus size={24} color={p.muted} />
                      <Text className="font-jk-600 text-[13px] text-muted">{addPhotos.isPending ? "Uploading…" : "Add photo"}</Text>
                    </Pressable>
                  ) : null}
                </ScrollView>
              ) : null}

              <Thread t={t} me={me} />

              {t.status === "FIXED" ? (
                <Card className="gap-3">
                  <View className="gap-1">
                    <Text className="font-jk-800 text-[16px] text-fg">{t.owner.name} marked this fixed. Is it?</Text>
                    <Text className="font-jk-500 text-[13px] text-muted">
                      {`If you don't answer, it closes itself ${t.reopenUntil ? `on ${shortDate(t.reopenUntil)}` : "in 7 days"}.`}
                    </Text>
                  </View>
                  <View className="flex-row gap-2.5">
                    <Button className="flex-1" title="Yes, it's fixed" loading={action.isPending && action.variables?.action === "confirm"} onPress={() => action.mutate({ action: "confirm" })} />
                    <Button className="flex-1" variant="secondary" title="Reopen" onPress={() => setAsk(ASKS.reopen)} />
                  </View>
                </Card>
              ) : open ? (
                t.resolveBreached ? (
                  <Card className="gap-2.5">
                    <View className="flex-row items-center gap-2">
                      <TriangleAlert size={18} color={p.bad} />
                      <Text className="flex-1 font-jk-800 text-[15px] text-fg">Not fixed by {shortDate(t.resolveDueAt)}</Text>
                    </View>
                    <Text className="font-jk-500 text-[13px] text-muted">You can repair it yourself and claim the bill from your rent, or ask HomeLedger to step in.</Text>
                    <View className="flex-row gap-2.5">
                      {canClaim ? <Button className="flex-1" icon={Receipt} title="Claim bill" onPress={claimBill} /> : null}
                      <Button className="flex-1" variant="secondary" icon={ShieldAlert} title="Ask HomeLedger" onPress={() => setAsk(ASKS.escalate)} />
                    </View>
                  </Card>
                ) : (
                  <Card className="gap-1">
                    <View className="flex-row items-center justify-between">
                      <Text className="font-jk-800 text-[15px] text-fg">Not fixed by {shortDate(t.resolveDueAt)}?</Text>
                      <Text className="font-jk-700 text-[13px] text-muted">{daysLeft(t.resolveDueAt)}</Text>
                    </View>
                    <Text className="font-jk-500 text-[13px] text-muted">Repair it yourself, keep the bill, and claim it as credit on your next rent.</Text>
                    {canClaim ? (
                      <Pressable accessibilityRole="button" onPress={claimBill} hitSlop={6} className="mt-1.5 flex-row items-center gap-1.5 self-start">
                        <Receipt size={16} color={p.primary} />
                        <Text className="font-jk-700 text-[14px] text-primary">I paid for a repair, claim the bill</Text>
                      </Pressable>
                    ) : null}
                  </Card>
                )
              ) : null}

              {toRate ? (
                <Card className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-2xl bg-warn-bg">
                    <Star size={20} color={p.warn} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-jk-800 text-[15px] text-fg">How did {toRate.ratee.name.split(" ")[0]} handle it?</Text>
                    <Text className="font-jk-500 text-[13px] text-muted">Rate this repair by {shortDate(toRate.closesAt)}</Text>
                  </View>
                  <Button title="Rate" className="px-1" onPress={() => router.push("/reviews")} />
                </Card>
              ) : null}

              {bills.length ? <Bills bills={bills} onWithdraw={(b) => confirmWithdraw(b, () => withdraw.mutate(b.id))} busy={withdraw.isPending} /> : null}

              {closed && t.status === "CONFIRMED" && canClaim ? (
                <Pressable accessibilityRole="button" onPress={claimBill} hitSlop={6} className="flex-row items-center justify-center gap-1.5 py-1">
                  <Receipt size={16} color={p.primary} />
                  <Text className="font-jk-700 text-[14px] text-primary">Paid for this repair yourself? Claim the bill</Text>
                </Pressable>
              ) : null}

              {err ? <Banner tone="bad">{err.message}</Banner> : null}
            </ScrollView>

            {closed ? (
              <View className="border-t border-border px-5 py-3">
                <Text className="text-center font-jk-500 text-[13px] text-muted">This request is {t.status === "CANCELLED" ? "cancelled" : "closed"}. Messages are off.</Text>
              </View>
            ) : (
              <View className="flex-row items-end gap-2.5 border-t border-border bg-bg px-4 py-3">
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Write a message…"
                  placeholderTextColor={p.muted}
                  multiline
                  maxLength={2000}
                  className="max-h-28 min-h-12 flex-1 rounded-3xl border border-input bg-card px-4 py-3 font-jk-500 text-[15px] text-fg"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                  disabled={!draft.trim() || comment.isPending}
                  onPress={() => comment.mutate(draft.trim())}
                  className={`h-12 w-12 items-center justify-center rounded-full bg-primary active:opacity-85 ${!draft.trim() || comment.isPending ? "opacity-50" : ""}`}
                >
                  <SendHorizontal size={20} color="#fff" />
                </Pressable>
              </View>
            )}
          </>
        )}
      </KeyboardAvoidingView>

      <ReasonModal ask={ask} onClose={() => setAsk(null)} onSubmit={submitAsk} busy={action.isPending || escalate.isPending} error={(ask?.kind === "escalate" ? escalate.error : action.error)?.message} />

      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <Pressable className="flex-1 items-center justify-center bg-black/90 p-4" onPress={() => setPhoto(null)} accessibilityLabel="Close photo">
          {photo ? <Image source={{ uri: photo }} className="h-full w-full" resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}

function confirmWithdraw(b: ExpenseDTO, run: () => void) {
  Alert.alert("Withdraw this bill?", `${b.number} for ${formatINR(b.amountPaise)} goes back to you. You can send it again later.`, [
    { text: "Keep it", style: "cancel" },
    { text: "Withdraw", style: "destructive", onPress: run },
  ]);
}

/** Bills the tenant claimed for this repair, with where each one stands. */
function Bills({ bills, onWithdraw, busy }: { bills: ExpenseDTO[]; onWithdraw: (b: ExpenseDTO) => void; busy: boolean }) {
  const p = usePalette();
  return (
    <Card flush>
      {bills.map((b, i) => {
        const ui = EXPENSE_UI[b.status];
        const partly = b.status === "PARTLY_APPROVED";
        return (
          <View key={b.id} className={`gap-2 px-4 py-3.5 border-border ${i ? "border-t" : ""}`}>
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-accent">
                <Receipt size={20} color={p.accentFg} />
              </View>
              <View className="flex-1">
                <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
                  {formatINR(partly ? b.approvedPaise : b.amountPaise)} {partly ? `of ${formatINR(b.amountPaise)}` : "repair bill"}
                </Text>
                <Text className="font-jk-500 text-[12px] text-muted" numberOfLines={2}>
                  {b.number} · paid {shortDate(b.paidOn)}
                  {b.status === "PENDING" ? ` · answer due ${shortDate(b.reviewDueAt)}` : ""}
                </Text>
              </View>
              <Pill tone={ui.tone}>{b.autoApproved ? "Auto-approved" : ui.label}</Pill>
            </View>
            {b.reviewNote ? <Text className="font-jk-500 text-[13px] text-muted">{`Owner: "${b.reviewNote}"`}</Text> : null}
            {b.status === "PENDING" ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => onWithdraw(b)} hitSlop={6} className="self-start">
                <Text className="font-jk-700 text-[13px] text-muted">Withdraw</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

/** The ticket's history as a chat: messages as bubbles, status changes as chips, a day label when the day changes. */
function Thread({ t, me }: { t: TicketDTO; me?: string }) {
  return (
    <View className="gap-3">
      {t.events.map((e, i) => {
        const day = dayLabel(e.createdAt);
        const showDay = i === 0 || day !== dayLabel(t.events[i - 1].createdAt);
        return (
          <View key={e.id} className="gap-3">
            {showDay ? <Text className="mt-1 text-center font-jk-700 text-[13px] text-muted">{day}</Text> : null}
            <EventRow e={e} t={t} mine={!!me && e.actor?.id === me} />
          </View>
        );
      })}
    </View>
  );
}

function EventRow({ e, t, mine }: { e: TicketEventDTO; t: TicketDTO; mine: boolean }) {
  const p = usePalette();
  const time = new Date(e.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const who = mine ? "You" : (e.actor?.name ?? "HomeLedger");

  if (e.kind === "COMMENT" || (e.kind === "RAISED" && e.body)) {
    if (mine)
      return (
        <View className="ml-12 self-end overflow-hidden rounded-3xl rounded-br-md">
          <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text className="font-jk-500 text-[15px] leading-[22px] text-white">{e.body}</Text>
            <Text className="mt-1 self-end font-jk-500 text-[12px] text-white/70">{time}</Text>
          </LinearGradient>
        </View>
      );
    return (
      <View className="mr-10 flex-row items-end gap-2">
        <Avatar name={e.actor?.name ?? "HomeLedger"} size={32} />
        <View className="flex-1 rounded-3xl rounded-bl-md border border-border bg-card px-4 py-3">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-fg">{e.body}</Text>
          <Text className="mt-1 font-jk-500 text-[12px] text-muted">{time}</Text>
        </View>
      </View>
    );
  }

  const chip: Record<string, { icon: LucideIcon; text: string }> = {
    RAISED: { icon: Wrench, text: `${who} raised this request` },
    ACKNOWLEDGED: { icon: CheckCheck, text: `${who} acknowledged` },
    SCHEDULED: { icon: Calendar, text: e.body || "Visit booked" },
    FIXED: { icon: CircleCheck, text: `${who} marked it fixed${e.body ? `: ${e.body}` : ""}` },
    CONFIRMED: { icon: CircleCheck, text: t.autoConfirmed && !e.actor ? "Closed automatically after 7 days" : `${who} confirmed it's fixed` },
    REOPENED: { icon: RotateCcw, text: `${who} reopened it${e.body ? `: ${e.body}` : ""}` },
    CANCELLED: { icon: Ban, text: `${who} cancelled it${e.body ? `: ${e.body}` : ""}` },
    SLA_BREACHED: { icon: TriangleAlert, text: e.body || "Response time missed" },
  };
  const c = chip[e.kind] ?? { icon: Wrench, text: e.body || maintenanceLabel(e.kind) };
  const Icon = c.icon;
  return (
    <View className="flex-row items-center gap-2.5 self-center rounded-2xl border border-dashed border-input bg-card px-4 py-2.5">
      <Icon size={17} color={e.kind === "SLA_BREACHED" ? p.bad : p.primary} />
      <Text className="shrink font-jk-700 text-[13px] text-fg">{c.text}</Text>
      <Text className="font-jk-500 text-[12px] text-muted">{time}</Text>
    </View>
  );
}

function ReasonModal({ ask, onClose, onSubmit, busy, error }: { ask: Ask | null; onClose: () => void; onSubmit: (reason: string) => Promise<void>; busy: boolean; error?: string }) {
  const p = usePalette();
  const [text, setText] = useState("");
  const ok = text.trim().length >= (ask?.min ?? 3);
  return (
    <Modal visible={!!ask} transparent animationType="slide" onRequestClose={onClose} onShow={() => setText("")}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-hero bg-card px-5 pb-8 pt-5">
          <Text className="font-jk-800 text-[18px] text-fg">{ask?.title}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={ask?.hint}
            placeholderTextColor={p.muted}
            multiline
            autoFocus
            maxLength={ask?.kind === "escalate" ? 2000 : 500}
            className="min-h-24 rounded-field border border-input bg-bg px-4 py-3 font-jk-500 text-[15px] text-fg"
            style={{ textAlignVertical: "top" }}
          />
          {error ? <Banner tone="bad">{error}</Banner> : null}
          <View className="flex-row gap-2.5">
            <Button className="flex-1" variant="secondary" title="Back" onPress={onClose} />
            <Button className="flex-1" title={ask?.button ?? "Send"} disabled={!ok} loading={busy} onPress={() => onSubmit(text.trim()).catch(() => undefined)} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return shortDate(iso);
}

function daysLeft(iso: string) {
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  return d <= 0 ? "Today" : d === 1 ? "1 day left" : `${d} days left`;
}
