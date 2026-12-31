import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronRight, Clock, Plus, Scale, Wrench } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { maintenanceLabel, type DisputeDTO, type TicketDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { TabHeader } from "@/components/tab-header";
import { Card, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { useMyReviews } from "@/lib/lease";
import { useHomeLease, useTickets } from "@/lib/queries";
import { CATEGORY_UI, isOpenTicket, ticketStep, useDisputes } from "@/lib/repairs";
import { usePalette } from "@/theme/colors";

type Tab = "open" | "closed" | "disputes";
const STEPS = ["Raised", "Seen", "Visit", "Fixed"];

export default function Repairs() {
  const p = usePalette();
  const qc = useQueryClient();
  const lease = useHomeLease();
  const tickets = useTickets();
  const disputes = useDisputes();
  const [tab, setTab] = useState<Tab>("open");
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const all = tickets.data?.items ?? [];
  // Waiting on the tenant (marked fixed) counts as open: they still have to confirm or reopen.
  const open = all.filter((t) => isOpenTicket(t) || t.status === "FIXED").sort((a, b) => a.resolveDueAt.localeCompare(b.resolveDueAt));
  const closed = all.filter((t) => !open.includes(t));
  const disputeItems = disputes.data?.items ?? [];
  const canRaise = !!lease.home;

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-28" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <TabHeader title="Repairs" />
        <View className="mb-4 flex-row rounded-2xl bg-soft p-1">
          {(
            [
              ["open", `Open · ${open.length}`],
              ["closed", `Closed · ${closed.length}`],
              ["disputes", disputeItems.length ? `Disputes · ${disputeItems.length}` : "Disputes"],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              onPress={() => setTab(key)}
              className={`flex-1 items-center rounded-xl py-2.5 ${tab === key ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
            >
              <Text className={`font-jk-700 text-[14px] ${tab === key ? "text-fg" : "text-muted"}`}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {tickets.isLoading || lease.isLoading ? (
          <View className="gap-3">
            <Skeleton className="h-52 rounded-card" />
            <Skeleton className="h-24 rounded-card" />
          </View>
        ) : tab === "open" ? (
          open.length ? (
            <View className="gap-3">
              {open.map((t) => (
                <OpenCard key={t.id} t={t} />
              ))}
              {closed.length ? (
                <>
                  <View className="mt-4 flex-row items-center justify-between">
                    <Text className="font-jk-800 text-[18px] text-fg">Recently closed</Text>
                    <Pressable hitSlop={8} onPress={() => setTab("closed")}>
                      <Text className="font-jk-700 text-[15px] text-primary">See all</Text>
                    </Pressable>
                  </View>
                  <ClosedList items={closed.slice(0, 3)} />
                </>
              ) : null}
            </View>
          ) : (
            <View className="gap-4">
              <ComingSoon
                icon={Wrench}
                title={canRaise ? "Nothing to fix" : "No home yet"}
                body={canRaise ? "If something breaks, raise a request with photos and your owner is told right away." : "You can raise repairs once you accept a lease."}
              />
              {closed.length ? <ClosedList items={closed.slice(0, 3)} /> : null}
            </View>
          )
        ) : tab === "closed" ? (
          closed.length ? (
            <ClosedList items={closed} />
          ) : (
            <ComingSoon icon={Wrench} title="Nothing closed yet" body="Requests show here once they're fixed or cancelled." />
          )
        ) : disputes.isLoading ? (
          <Skeleton className="h-24 rounded-card" />
        ) : disputeItems.length ? (
          <DisputeList items={disputeItems} />
        ) : (
          <ComingSoon icon={Scale} title="No disputes" body="If your owner misses the fix date, open the request and ask HomeLedger to step in." />
        )}
      </ScrollView>

      {canRaise ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New repair request"
          onPress={() => router.push("/repair/new")}
          className="absolute bottom-5 right-5 overflow-hidden rounded-2xl shadow-lg shadow-primary/40 active:opacity-90"
        >
          <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View className="h-14 flex-row items-center gap-2 px-5">
              <Plus size={22} color="#fff" />
              <Text className="font-jk-700 text-[16px] text-white">New request</Text>
            </View>
          </LinearGradient>
        </Pressable>
      ) : null}
    </Screen>
  );
}

function OpenCard({ t }: { t: TicketDTO }) {
  const p = usePalette();
  const step = ticketStep(t);
  const cat = CATEGORY_UI[t.category];
  const Icon = cat.icon;
  const seen = t.acknowledgedAt ? ` · ${t.owner.name} acknowledged ${ackAfter(t.createdAt, t.acknowledgedAt)}` : "";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.title} onPress={() => router.push(`/repair/${t.id}`)} className="active:opacity-90">
      <Card className="gap-3 p-4">
        <View className="flex-row items-center justify-between">
          <View className={`flex-row items-center gap-1.5 rounded-full px-2.5 py-1 ${t.urgency === "URGENT" ? "bg-bad-bg" : "bg-warn-bg"}`}>
            <Icon size={14} color={t.urgency === "URGENT" ? p.bad : p.warn} />
            <Text className={`font-jk-700 text-[13px] ${t.urgency === "URGENT" ? "text-bad" : "text-warn"}`}>
              {cat.label} · {maintenanceLabel(t.urgency)}
            </Text>
          </View>
          <Text className="font-jk-700 text-[13px] text-muted">#{t.number}</Text>
        </View>
        <View className="gap-0.5">
          <Text className="font-jk-800 text-[18px] text-fg">{t.title}</Text>
          <Text className="font-jk-500 text-[14px] text-muted">
            Raised {shortDate(t.createdAt)}
            {seen}
          </Text>
        </View>
        <View className="flex-row gap-2">
          {STEPS.map((s, i) => (
            <View key={s} className="flex-1 gap-1.5">
              <View className="h-1.5 overflow-hidden rounded-full bg-soft">
                <View className={`h-full rounded-full bg-primary ${i < step ? "w-full" : i === step ? "w-1/3" : "w-0"}`} />
              </View>
              <Text className={`font-jk-600 text-[12px] ${i < step ? "text-fg" : "text-muted"}`}>{s}</Text>
            </View>
          ))}
        </View>
        {t.status === "FIXED" ? (
          <View className="rounded-2xl bg-good-bg px-3.5 py-3">
            <Text className="font-jk-700 text-[14px] text-good">{t.owner.name} marked this fixed. Tap to confirm or reopen.</Text>
          </View>
        ) : (
          <View className={`flex-row items-center gap-2.5 rounded-2xl px-3.5 py-3 ${t.resolveBreached ? "bg-bad-bg" : "bg-soft"}`}>
            <Clock size={18} color={t.resolveBreached ? p.bad : p.warn} />
            <Text className="flex-1 font-jk-500 text-[14px] text-muted">
              <Text className={`font-jk-700 ${t.resolveBreached ? "text-bad" : "text-fg"}`}>
                {t.resolveBreached ? `Past the fix date (${shortDate(t.resolveDueAt)}).` : `Fix by ${shortDate(t.resolveDueAt)}.`}
              </Text>{" "}
              {t.resolveBreached ? "You can ask HomeLedger to step in." : "After that you can repair it and claim credit."}
            </Text>
          </View>
        )}
      </Card>
    </Pressable>
  );
}

function ClosedList({ items }: { items: TicketDTO[] }) {
  const p = usePalette();
  const reviews = useMyReviews();
  const toRate = new Set((reviews.data?.pending ?? []).flatMap((r) => (r.kind === "TICKET" && r.ticketId ? [r.ticketId] : [])));
  return (
    <Card flush>
      {items.map((t, i) => {
        const Icon = CATEGORY_UI[t.category].icon;
        const cancelled = t.status === "CANCELLED";
        const when = cancelled ? `Cancelled ${shortDate(t.cancelledAt ?? t.updatedAt)}` : `Fixed ${shortDate(t.fixedAt ?? t.updatedAt)}${t.fixedAt ? ` · in ${daysBetween(t.createdAt, t.fixedAt)}` : ""}`;
        return (
          <Pressable
            key={t.id}
            onPress={() => router.push(`/repair/${t.id}`)}
            className={`flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-80 border-border ${i ? "border-t" : ""}`}
          >
            <View className={`h-12 w-12 items-center justify-center rounded-2xl ${cancelled ? "bg-soft" : "bg-good-bg"}`}>
              <Icon size={22} color={cancelled ? p.muted : p.good} />
            </View>
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                {t.title}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted">{when}</Text>
            </View>
            {toRate.has(t.id) ? <Pill tone="warn">Rate</Pill> : t.expenseIds.length ? <Pill tone="good">Bill claimed</Pill> : <ChevronRight size={20} color={p.muted} />}
          </Pressable>
        );
      })}
    </Card>
  );
}

function DisputeList({ items }: { items: DisputeDTO[] }) {
  return (
    <Card flush>
      {items.map((d, i) => (
        <View key={d.id} className={`gap-1 px-4 py-3.5 border-border ${i ? "border-t" : ""}`}>
          <View className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 font-jk-700 text-[16px] text-fg" numberOfLines={1}>
              {d.subjectLabel}
            </Text>
            <Pill tone={d.status === "RESOLVED" ? "good" : d.status === "WITHDRAWN" ? "muted" : "warn"}>{maintenanceLabel(d.status)}</Pill>
          </View>
          <Text className="font-jk-500 text-[13px] text-muted">
            {d.number} · {maintenanceLabel(d.kind)} · {shortDate(d.createdAt)}
          </Text>
          {d.outcomeNote ? (
            <Text className="font-jk-500 text-[13px] text-fg" numberOfLines={2}>
              {maintenanceLabel(d.outcome ?? "")}: {d.outcomeNote}
            </Text>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function ackAfter(from: string, to: string) {
  const mins = Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
  if (mins < 60) return `in ${mins} min`;
  const h = Math.round(mins / 60);
  return h < 48 ? `in ${h} h` : `in ${Math.round(h / 24)} days`;
}

function daysBetween(from: string, to: string) {
  const d = Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000));
  return d === 1 ? "1 day" : `${d} days`;
}

