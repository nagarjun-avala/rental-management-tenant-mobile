import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { CircleCheck, Clock, Smartphone, TriangleAlert, Wallet, XCircle } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, type InvoiceDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Pill, type Tone } from "@/components/pill";
import { Ledger } from "@/components/rent/ledger";
import { Statement } from "@/components/rent/statement";
import { Skeleton } from "@/components/skeleton";
import { TabHeader } from "@/components/tab-header";
import { Button, Card, Screen } from "@/components/ui";
import { invoiceTitle, shortDate } from "@/lib/format";
import { useHomeLease, useInvoices, useUtilityBills } from "@/lib/queries";
import { usePalette } from "@/theme/colors";

const DAY = 86_400_000;
const OPEN = new Set(["ISSUED", "PARTLY_PAID"]);
const TABS = [
  ["invoices", "Invoices"],
  ["ledger", "Ledger"],
  ["statement", "Statement"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function Rent() {
  const p = usePalette();
  const qc = useQueryClient();
  const lease = useHomeLease();
  const invoices = useInvoices(lease.home?.id);
  const bills = useUtilityBills(lease.home && lease.home.status !== "ENDED" ? lease.home.id : undefined);
  const waiting = (bills.data?.items ?? []).filter((b) => !b.invoiceId);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>("invoices");

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const all = (invoices.data ?? []).filter((i) => i.status !== "VOID");
  const open = all.filter((i) => OPEN.has(i.status)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const earlier = all.filter((i) => !open.includes(i));
  const year = new Date().getFullYear();
  const paidThisYear = all.filter((i) => i.kind === "RENT" && i.paidAt && new Date(i.paidAt).getFullYear() === year);
  const paidTotal = paidThisYear.reduce((s, i) => s + i.paidPaise, 0);
  const onTime = paidThisYear.filter((i) => i.paidOnTime).length;

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <TabHeader title="Rent" />
        {lease.isLoading || invoices.isLoading ? (
          <View className="gap-3">
            <Skeleton className="h-48 rounded-card" />
            <Skeleton className="h-24 rounded-card" />
          </View>
        ) : !lease.home ? (
          <ComingSoon icon={Wallet} title="No rent yet" body="Your invoices show here once you accept a lease from your owner." />
        ) : (
          <>
            <View className="mb-4 flex-row rounded-2xl bg-soft p-1">
              {TABS.map(([key, text]) => (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === key }}
                  onPress={() => setTab(key)}
                  className={`flex-1 items-center rounded-xl py-2.5 ${tab === key ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
                >
                  <Text className={`font-jk-700 text-[14px] ${tab === key ? "text-fg" : "text-muted"}`}>{text}</Text>
                </Pressable>
              ))}
            </View>
            {tab === "ledger" ? (
              <Ledger leaseId={lease.home.id} />
            ) : tab === "statement" ? (
              <Statement lease={lease.home} />
            ) : (
              <>
                {waiting.length ? (
                  <Card className="mb-3 gap-1.5">
                    <Text className="font-jk-700 text-[14px] text-fg">On your next rent invoice</Text>
                    {waiting.map((b) => (
                      <View key={b.id} className="flex-row justify-between gap-3">
                        <Text className="flex-1 font-jk-500 text-[13px] text-muted">{b.label}</Text>
                        <Text className="font-jk-600 text-[13px] text-fg">{formatINR(b.amountPaise)}</Text>
                      </View>
                    ))}
                  </Card>
                ) : null}
                {open.length ? (
                  open.map((i) => <DueCard key={i.id} invoice={i} />)
                ) : (
                  <Card className="items-center gap-2 py-7">
                    <CircleCheck size={28} color={p.good} />
                    <Text className="font-jk-800 text-[17px] text-fg">All paid</Text>
                    <Text className="text-center font-jk-500 text-[14px] text-muted">
                      {formatINR(lease.home.rentPaise + lease.home.maintenancePaise)} a month, due on day {lease.home.rentDueDay}.
                    </Text>
                  </Card>
                )}

                <View className="mt-3 flex-row gap-3">
                  <Card className="flex-1">
                    <Text className="font-jk-600 text-[13px] text-muted">Paid this year</Text>
                    <Text className="mt-1 font-jk-800 text-[20px] text-fg">{formatINR(paidTotal)}</Text>
                    <Text className="mt-0.5 font-jk-600 text-[13px] text-good">
                      {paidThisYear.length ? `${onTime} of ${paidThisYear.length} on time` : "Nothing yet"}
                    </Text>
                  </Card>
                  <Card className="flex-1">
                    <Text className="font-jk-600 text-[13px] text-muted">Deposit</Text>
                    <Text className="mt-1 font-jk-800 text-[20px] text-fg">{formatINR(lease.home.depositPaise)}</Text>
                    <Text className="mt-0.5 font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                      With {lease.home.owner.name}
                    </Text>
                  </Card>
                </View>

                {earlier.length ? (
                  <>
                    <Text className="mb-3 ml-1 mt-7 font-jk-800 text-[17px] text-fg">Earlier invoices</Text>
                    <Card className="px-4 py-1">
                      {earlier.map((i, n) => (
                        <HistoryRow key={i.id} invoice={i} last={n === earlier.length - 1} />
                      ))}
                    </Card>
                  </>
                ) : null}
              </>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function dueBadge(i: InvoiceDTO): { tone: Tone; text: string } {
  if (i.outstandingPaise - i.pendingPaise <= 0) return { tone: "info", text: "Waiting for owner" };
  if (i.displayStatus === "OVERDUE")
    return {
      tone: "bad",
      text: `Overdue ${i.daysLate} ${i.daysLate === 1 ? "day" : "days"}`,
    };
  const days = Math.ceil((new Date(`${i.dueDate}T00:00:00+05:30`).getTime() - Date.now()) / DAY);
  if (days <= 0) return { tone: "warn", text: "Due today" };
  return {
    tone: days <= 3 ? "warn" : "info",
    text: `Due in ${days} ${days === 1 ? "day" : "days"}`,
  };
}

function DueCard({ invoice: i }: { invoice: InvoiceDTO }) {
  const p = usePalette();
  const badge = dueBadge(i);
  const payable = i.outstandingPaise - i.pendingPaise;
  return (
    <Card className="mb-3 border-primary p-5">
      <View className="flex-row items-center justify-between">
        <Pill tone={badge.tone}>{badge.text}</Pill>
        <Text className="font-jk-600 text-[13px] text-muted">{i.number}</Text>
      </View>
      <Text className="mt-4 font-jk-600 text-[14px] text-muted">{invoiceTitle(i)}</Text>
      <View className="flex-row items-end justify-between">
        <Text className="font-jk-800 text-[34px] tracking-tight text-fg">{formatINR(i.outstandingPaise)}</Text>
        <View className="items-end pb-1.5">
          <Text className="font-jk-500 text-[13px] text-muted">Due {shortDate(i.dueDate)}</Text>
          <Text className="font-jk-500 text-[13px] text-muted">Pay to {i.owner.name}</Text>
        </View>
      </View>
      {i.utilities.length ? (
        <View className="mt-2 gap-1">
          {i.utilities.map((b) => (
            <View key={b.id} className="flex-row justify-between gap-3">
              <Text className="flex-1 font-jk-500 text-[13px] text-muted">Includes {b.label}</Text>
              <Text className="font-jk-600 text-[13px] text-fg">{formatINR(b.amountPaise)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {i.lateFeePaise ? <Text className="mt-1 font-jk-600 text-[13px] text-bad">Includes {formatINR(i.lateFeePaise)} late fee</Text> : null}
      {i.pendingPaise > 0 ? (
        <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-info-bg px-3 py-2.5">
          <Clock size={16} color={p.info} />
          <Text className="flex-1 font-jk-600 text-[13px] text-info">
            {formatINR(i.pendingPaise)} sent, waiting for {i.owner.name} to confirm
          </Text>
        </View>
      ) : null}
      {payable > 0 ? (
        i.upi ? (
          <Button
            className="mt-4"
            icon={Smartphone}
            title={`Pay ${formatINR(payable)} by UPI`}
            onPress={() => router.push({ pathname: "/pay/[id]", params: { id: i.id } })}
          />
        ) : (
          <View className="mt-4 flex-row items-center gap-2 rounded-xl bg-warn-bg px-3 py-2.5">
            <TriangleAlert size={16} color={p.warn} />
            <Text className="flex-1 font-jk-600 text-[13px] text-warn">{"Your owner hasn't added a UPI ID yet. Ask them to add one in the owner app."}</Text>
          </View>
        )
      ) : null}
    </Card>
  );
}

function historyStatus(i: InvoiceDTO): {
  tone: Tone;
  text: string;
  sub: string;
} {
  const last = [...i.payments].sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))[0];
  const how = last?.method === "UPI" ? " · UPI" : "";
  if (i.status === "PAID") {
    const credit = i.creditPaise ? ` · less ${formatINR(i.creditPaise)} repair` : "";
    return {
      tone: i.paidOnTime === false ? "warn" : "good",
      text: i.paidOnTime === false ? "Paid late" : "Paid",
      sub: `${i.paidAt ? `Paid ${shortDate(i.paidAt)}` : "Paid"}${how}${credit}`,
    };
  }
  if (i.pendingPaise > 0)
    return {
      tone: "info",
      text: "Confirming",
      sub: last?.paidAt ? `Proof sent ${shortDate(last.paidAt)}` : "Proof sent",
    };
  if (last?.status === "REJECTED")
    return {
      tone: "bad",
      text: "Rejected",
      sub: last.rejectReason ?? "Your owner didn't confirm this payment",
    };
  return { tone: "muted", text: "Closed", sub: `Due ${shortDate(i.dueDate)}` };
}

function HistoryRow({ invoice: i, last }: { invoice: InvoiceDTO; last: boolean }) {
  const p = usePalette();
  const s = historyStatus(i);
  const Icon = s.tone === "good" || s.tone === "warn" ? CircleCheck : s.tone === "info" ? Clock : s.tone === "bad" ? XCircle : CircleCheck;
  const color = {
    good: p.good,
    warn: p.warn,
    info: p.info,
    bad: p.bad,
    accent: p.accentFg,
    muted: p.muted,
  }[s.tone];
  const bg = {
    good: "bg-good-bg",
    warn: "bg-warn-bg",
    info: "bg-info-bg",
    bad: "bg-bad-bg",
    accent: "bg-accent",
    muted: "bg-soft",
  }[s.tone];
  const title =
    i.kind === "DEPOSIT"
      ? "Security deposit"
      : new Date(`${i.periodStart}T00:00:00Z`).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        });
  return (
    <View className={`flex-row items-center gap-4 py-3.5 border-border ${last ? "" : "border-b"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-xl ${bg}`}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg">{title}</Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {s.sub}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="font-jk-800 text-[15px] text-fg">{formatINR(i.totalPaise)}</Text>
        <Pill tone={s.tone}>{s.text}</Pill>
      </View>
    </View>
  );
}
