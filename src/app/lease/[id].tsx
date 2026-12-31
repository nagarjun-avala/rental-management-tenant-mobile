import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, Building2, ChevronLeft, ChevronRight, FileCheck } from "lucide-react-native";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { formatINR, label, lateFeeTermsText, type LeaseDTO } from "@/contracts";
import { Pill, type Tone } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { MessageButton } from "@/components/message-button";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { monthsBetween, openAgreement, ordinal, useLease, useLeaseAction } from "@/lib/lease";
import { longDate } from "@/lib/listings";
import { usePalette } from "@/theme/colors";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING_TENANT: { label: "Awaiting you", tone: "warn" },
  ACTIVE: { label: "Active", tone: "good" },
  NOTICE: { label: "Notice given", tone: "warn" },
  ENDED: { label: "Ended", tone: "muted" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  DRAFT: { label: "Draft", tone: "muted" },
};

export default function LeaseScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lease = useLease(id);
  const l = lease.data;
  const act = useLeaseAction(id);
  const [notice, setNotice] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [agreementError, setAgreementError] = useState<string | null>(null);

  function accept() {
    if (!l) return;
    Alert.alert("Accept this lease?", `Your tenancy at ${l.property.title} starts ${longDate(l.startDate)}. Your deposit invoice is created right away.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Accept", onPress: () => act.mutate({ action: "accept" }, { onSuccess: () => Alert.alert("Lease accepted", "Your deposit invoice is on the Rent tab, and the agreement PDF is ready here.") }) },
    ]);
  }

  function decline() {
    Alert.alert("Decline this lease?", "The owner is told. They can send you a new one.", [
      { text: "Keep it", style: "cancel" },
      { text: "Decline", style: "destructive", onPress: () => act.mutate({ action: "decline" }) },
    ]);
  }

  async function agreement() {
    setAgreementError(null);
    try {
      await openAgreement(id);
    } catch (e) {
      setAgreementError(e instanceof Error ? e.message : "Couldn't open the agreement");
    }
  }

  const rows: [string, string][] = l
    ? [
        ["Monthly rent", formatINR(l.rentPaise)],
        ["Maintenance", l.maintenancePaise ? formatINR(l.maintenancePaise) : "Included"],
        ["Security deposit", formatINR(l.depositPaise)],
        ["Rent due", `${ordinal(l.rentDueDay)} of every month`],
        ["Late fee", lateFeeTermsText(l)],
        ["Notice period", `${l.noticePeriodDays} days`],
        ...(l.lockInMonths ? ([["Lock-in", `${l.lockInMonths} months`]] as [string, string][]) : []),
        ["Yearly increase", `${(l.escalationBps / 100).toLocaleString("en-IN")}%`],
        ["Repair credit cap", `${l.repairCreditCapBps / 100}% of a month's rent`],
        ["Deposit back within", `${l.depositRefundDays} days of move-out`],
      ]
    : [];

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Lease</Text>
        {l ? (
          <View className="justify-center">
            <Pill tone={STATUS[l.status]?.tone ?? "muted"}>{STATUS[l.status]?.label ?? label(l.status)}</Pill>
          </View>
        ) : null}
      </View>

      {lease.isLoading ? (
        <View className="gap-3 px-5">
          <Skeleton className="h-80 rounded-card" />
        </View>
      ) : !l ? (
        <View className="px-5">
          <Banner tone="bad">{"Couldn't load this lease."}</Banner>
        </View>
      ) : (
        <>
          <ScrollView contentContainerClassName="gap-4 px-5 pb-6">
            <Card flush className="overflow-hidden">
              <LinearGradient colors={[p.primary2, p.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingVertical: 18 }}>
                <View className="flex-row items-center gap-2.5">
                  <Building2 size={20} color="#fff" />
                  <Text className="flex-1 font-jk-800 text-[17px] text-white" numberOfLines={2}>
                    {l.property.title}
                  </Text>
                </View>
                <Text className="mt-1 font-jk-500 text-[13px] text-white/80">
                  {l.property.addressLine1 ? `${l.property.addressLine1}, ` : ""}
                  {l.property.locality}, {l.property.city} · Owner {l.owner.name}
                </Text>
              </LinearGradient>
              <View className="gap-3.5 p-4">
                <View className="flex-row items-center justify-between border-b border-border pb-3.5">
                  <View>
                    <Text className="font-jk-600 text-[13px] text-muted">Term</Text>
                    <View className="flex-row items-center gap-2">
                      <Text className="font-jk-800 text-[16px] text-fg">{longDate(l.startDate)}</Text>
                      <ArrowRight size={16} color={p.fg} />
                      <Text className="font-jk-800 text-[16px] text-fg">{longDate(l.endDate)}</Text>
                    </View>
                  </View>
                  <Pill tone="accent">{`${monthsBetween(l.startDate, l.endDate)} months`}</Pill>
                </View>
                {rows.map(([k, v]) => (
                  <View key={k} className="flex-row justify-between gap-4">
                    <Text className="font-jk-500 text-[15px] text-muted">{k}</Text>
                    <Text className="flex-1 text-right font-jk-700 text-[15px] text-fg">{v}</Text>
                  </View>
                ))}
                <MessageButton userId={l.owner.id} title={`Message ${l.owner.name.split(" ")[0]}`} />
              </View>
            </Card>

            {l.renewedFromId ? <Banner tone="info">{`This renews your earlier lease.${l.depositCarried || l.status === "PENDING_TENANT" ? " A deposit you've already paid carries over; only an increase is billed." : ""}`}</Banner> : null}
            {l.renewal ? (
              <Pressable onPress={() => router.push(`/lease/${l.renewal!.id}`)} className="active:opacity-85">
                <Banner tone="info">{l.renewal.status === "PENDING_TENANT" ? `${l.owner.name} offered to renew this lease. Tap to review.` : "You've renewed. Tap to see the new lease, which takes over after this one ends."}</Banner>
              </Pressable>
            ) : null}
            {l.status === "NOTICE" && l.moveOutDate ? <Banner tone="info">{`Move-out on ${longDate(l.moveOutDate)}. Rent after that date isn't billed.`}</Banner> : null}

            {["ACTIVE", "NOTICE", "ENDED"].includes(l.status) ? (
              <Pressable onPress={agreement} className="active:opacity-85">
                <Card className="flex-row items-center gap-3.5">
                  <View className="h-12 w-12 items-center justify-center rounded-2xl bg-accent">
                    <FileCheck size={22} color={p.accentFg} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-jk-700 text-[16px] text-fg">Rental agreement</Text>
                    <Text className="font-jk-500 text-[13px] text-muted">PDF with both your names and these terms</Text>
                  </View>
                  <Text className="font-jk-700 text-[15px] text-primary">View</Text>
                </Card>
              </Pressable>
            ) : null}
            {agreementError ? <Banner tone="bad">{agreementError}</Banner> : null}

            {l.terms ? (
              <Card className="gap-2">
                <Pressable onPress={() => setShowTerms((v) => !v)} className="flex-row items-center justify-between">
                  <Text className="font-jk-800 text-[16px] text-fg">{"Owner's terms"}</Text>
                  <ChevronRight size={18} color={p.muted} style={{ transform: [{ rotate: showTerms ? "90deg" : "0deg" }] }} />
                </Pressable>
                <Text className="font-jk-500 text-[14px] leading-[21px] text-fg" numberOfLines={showTerms ? undefined : 3}>
                  {l.terms}
                </Text>
              </Card>
            ) : null}

            {l.status === "PENDING_TENANT" ? (
              <Card className="gap-1">
                <Text className="mb-2 font-jk-800 text-[16px] text-fg">Before you accept</Text>
                <Step state="done" title={`${l.owner.name} sent the lease`} sub={l.sentAt ? longDate(l.sentAt) : ""} />
                <Step state="now" title="You accept the lease" sub="Your deposit invoice is created right away, and rent from the start date" />
                <Step state="next" title="Move-in inspection" sub={`You and ${l.owner.name.split(" ")[0]} sign the room checklist`} last />
              </Card>
            ) : null}

            {act.error ? <Banner tone="bad">{act.error.message}</Banner> : null}
          </ScrollView>

          {l.status === "PENDING_TENANT" ? (
            <View className="flex-row gap-3 border-t border-border px-5 pt-3">
              <Button className="flex-1" variant="secondary" title="Decline" disabled={act.isPending} onPress={decline} />
              <Button className="flex-[1.6]" title="Accept lease" loading={act.isPending && act.variables?.action === "accept"} onPress={accept} />
            </View>
          ) : l.status === "ACTIVE" && !l.renewed && !(l.renewedFromId && l.startDate > new Date().toISOString().slice(0, 10)) ? (
            <View className="border-t border-border px-5 pt-3">
              <Button variant="secondary" title="Give notice to move out" onPress={() => setNotice(true)} />
            </View>
          ) : null}
        </>
      )}

      {l ? <NoticeSheet lease={l} visible={notice} onClose={() => setNotice(false)} /> : null}
    </Screen>
  );
}

function Step({ state, title, sub, last }: { state: "done" | "now" | "next"; title: string; sub: string; last?: boolean }) {
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View className={`h-6 w-6 rounded-full border-[3px] ${state === "done" ? "border-good" : state === "now" ? "border-primary" : "border-input"}`} />
        {!last ? <View className="w-0.5 flex-1 bg-border" /> : null}
      </View>
      <View className="flex-1 pb-4">
        <Text className="font-jk-700 text-[15px] text-fg">{title}</Text>
        {sub ? <Text className="font-jk-500 text-[13px] text-muted">{sub}</Text> : null}
      </View>
    </View>
  );
}

const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

function NoticeSheet({ lease: l, visible, onClose }: { lease: LeaseDTO; visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const act = useLeaseAction(l.id);
  const [today] = useState(() => Date.now());
  const earliest = isoDay(today + l.noticePeriodDays * DAY);
  const end = l.endDate.slice(0, 10);
  // Earliest allowed, then a month later, then the end of the lease: whichever exist and are in range.
  const choices = [...new Set([earliest, isoDay(today + (l.noticePeriodDays + 30) * DAY), end])].filter((d) => d >= earliest && d <= end).sort();
  const [date, setDate] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  function submit() {
    if (!date) return;
    act.mutate({ action: "notice", body: { moveOutDate: date, reason: reason.trim() || undefined } }, { onSuccess: onClose });
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => (setDate(null), setReason(""), act.reset())}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-hero bg-card px-5 pb-10 pt-5">
          <Text className="font-jk-800 text-[20px] text-fg">Give notice</Text>
          <Text className="-mt-2 font-jk-500 text-[14px] text-muted">
            {choices.length ? `Your notice period is ${l.noticePeriodDays} days, so the earliest move-out is ${longDate(earliest)}.` : "Your lease ends before the notice period would. It ends on its own."}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {choices.map((d) => (
              <Pressable
                key={d}
                onPress={() => setDate(d)}
                accessibilityRole="radio"
                accessibilityState={{ checked: date === d }}
                className={`rounded-full border px-3.5 py-2 ${date === d ? "border-primary bg-accent" : "border-border bg-card"}`}
              >
                <Text className={`font-jk-700 text-[14px] ${date === d ? "text-accent-fg" : "text-fg"}`}>
                  {longDate(d)}
                  {d === end ? " (lease end)" : ""}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Reason (optional), shared with your owner"
            placeholderTextColor={p.muted}
            multiline
            maxLength={1000}
            className="min-h-20 rounded-field border border-input px-4 py-3 font-jk-500 text-[15px] text-fg"
            style={{ textAlignVertical: "top" }}
          />
          {act.error ? <Banner tone="bad">{act.error.message}</Banner> : null}
          <Button title="Give notice" disabled={!date} loading={act.isPending} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
