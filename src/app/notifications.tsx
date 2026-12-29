import { router } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { BadgeCheck, Bell, CalendarDays, ChevronLeft, CircleCheck, FileText, House, MessageCircle, Star, TrendingUp, Wrench } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import type { NotificationDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { noticeGroup, noticeHref, useMarkRead, useNotifications, type NoticeGroup } from "@/lib/account";
import { shortDate } from "@/lib/format";
import { usePalette } from "@/theme/colors";

const FILTERS: { key: NoticeGroup | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "rent", label: "Rent" },
  { key: "repairs", label: "Repairs" },
  { key: "enquiries", label: "Leases" },
];

export default function Notifications() {
  const p = usePalette();
  const list = useNotifications();
  const mark = useMarkRead();
  const [filter, setFilter] = useState<NoticeGroup | "all">("all");
  const [refreshing, setRefreshing] = useState(false);
  const items = (list.data?.items ?? []).filter((n) => filter === "all" || noticeGroup(n.type) === filter);
  const today = new Date().toDateString();
  const groups = [
    { title: "Today", items: items.filter((n) => new Date(n.createdAt).toDateString() === today) },
    { title: "Earlier", items: items.filter((n) => new Date(n.createdAt).toDateString() !== today) },
  ].filter((g) => g.items.length);

  function open(n: NotificationDTO) {
    if (!n.readAt) mark.mutate({ ids: [n.id] });
    const href = noticeHref(n.link);
    if (href) router.push(href);
  }

  async function refresh() {
    setRefreshing(true);
    await list.refetch();
    setRefreshing(false);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Notifications</Text>
        {list.data?.unread ? (
          <Pressable hitSlop={8} onPress={() => mark.mutate({ all: true })} disabled={mark.isPending}>
            <Text className="font-jk-700 text-[15px] text-primary">Mark all read</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View className="flex-row gap-2">
          {FILTERS.map((f) => (
            <Pressable
              key={f.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === f.key }}
              onPress={() => setFilter(f.key)}
              className={`rounded-full border px-4 py-2.5 ${filter === f.key ? "border-fg bg-fg" : "border-border bg-card"}`}
            >
              <Text className={`font-jk-700 text-[14px] ${filter === f.key ? "text-bg" : "text-fg"}`}>{f.label}</Text>
            </Pressable>
          ))}
        </View>

        {list.isLoading ? (
          <Skeleton className="h-60 rounded-card" />
        ) : list.error ? (
          <Banner tone="bad">{list.error.message}</Banner>
        ) : !groups.length ? (
          <ComingSoon icon={Bell} title="All caught up" body="Rent reminders, repair updates and messages from your owner show here." />
        ) : (
          groups.map((g) => (
            <View key={g.title} className="gap-2.5">
              <Text className="ml-1 font-jk-700 text-[12px] uppercase tracking-widest text-muted">{g.title}</Text>
              <Card flush>
                {g.items.map((n, i) => (
                  <NoticeRow key={n.id} n={n} first={i === 0} onPress={() => open(n)} />
                ))}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function iconFor(type: string): { icon: LucideIcon; bg: string; color: "good" | "info" | "accent" | "warn" | "bad" } {
  if (type === "payment.confirmed" || type === "deposit.refunded") return { icon: CircleCheck, bg: "bg-good-bg", color: "good" };
  if (type === "payment.rejected" || type === "rent.overdue" || type === "kyc.rejected") return { icon: CalendarDays, bg: "bg-bad-bg", color: "bad" };
  if (type.startsWith("rent.") || type.startsWith("invoice.") || type.startsWith("payment.") || type.startsWith("deposit.")) return { icon: CalendarDays, bg: "bg-warn-bg", color: "warn" };
  if (type === "ticket.comment" || type.startsWith("dispute.")) return { icon: MessageCircle, bg: "bg-info-bg", color: "info" };
  if (type.startsWith("ticket.") || type.startsWith("expense.")) return { icon: Wrench, bg: "bg-accent", color: "accent" };
  if (type.startsWith("lease.")) return { icon: FileText, bg: "bg-accent", color: "accent" };
  if (type.startsWith("kyc.")) return { icon: BadgeCheck, bg: "bg-good-bg", color: "good" };
  if (type.startsWith("review.")) return { icon: Star, bg: "bg-warn-bg", color: "warn" };
  if (type.startsWith("score.")) return { icon: TrendingUp, bg: "bg-accent", color: "accent" };
  if (type === "search.match") return { icon: House, bg: "bg-good-bg", color: "good" };
  return { icon: Bell, bg: "bg-soft", color: "accent" };
}

function NoticeRow({ n, first, onPress }: { n: NotificationDTO; first: boolean; onPress: () => void }) {
  const p = usePalette();
  const ui = iconFor(n.type);
  const Icon = ui.icon;
  const color = { good: p.good, info: p.info, accent: p.accentFg, warn: p.warn, bad: p.bad }[ui.color];
  const when = whenLabel(n.createdAt);
  return (
    <Pressable onPress={onPress} className={`flex-row gap-3.5 px-4 py-3.5 active:opacity-80 ${first ? "" : "border-t border-border"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${ui.bg}`}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text className={`flex-1 text-[15px] text-fg ${n.readAt ? "font-jk-600" : "font-jk-800"}`} numberOfLines={1}>
            {n.title}
          </Text>
          <Text className="font-jk-600 text-[12px] text-muted">{when}</Text>
          {!n.readAt ? <View className="h-2 w-2 rounded-full bg-primary" /> : null}
        </View>
        <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={2}>
          {n.body}
        </Text>
      </View>
    </Pressable>
  );
}

function whenLabel(iso: string) {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === new Date(Date.now() - 86_400_000).toDateString()) return "Yesterday";
  return shortDate(iso);
}
