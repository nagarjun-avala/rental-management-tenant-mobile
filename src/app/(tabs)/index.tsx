import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { Bell, CalendarDays, ChevronRight, Clock, FileText, MessageCircle, Search, Smartphone, Star, TrendingDown, TrendingUp, Upload, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, SCORE_BANDS, type InvoiceDTO, type LeaseDTO, type TicketDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ScoreRing } from "@/components/score-ring";
import { Skeleton } from "@/components/skeleton";
import { useUnreadMessages } from "@/lib/messages";
import { Card, IconButton, Screen } from "@/components/ui";
import { invoiceTitle, shortDate } from "@/lib/format";
import { useNotifications } from "@/lib/account";
import { useHomeLease, useMyScore, useOpenInvoices, useTickets } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { NewYear2027 } from "@/components/new-year-2027";
import { usePalette } from "@/theme/colors";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,";
}

export default function Home() {
  const qc = useQueryClient();
  const user = useSession((s) => s.user);
  const p = usePalette();
  const lease = useHomeLease();
  const invoices = useOpenInvoices(lease.home?.id);
  const tickets = useTickets({ open: false });
  const unread = useNotifications().data?.unread ?? 0;
  const unreadMessages = useUnreadMessages().data?.count ?? 0;
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const allTickets = tickets.data?.items ?? [];
  const attention = attentionItems(lease.offers, invoices.data ?? [], allTickets);

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View className="flex-row items-center justify-between pb-5 pt-3">
          <View>
            <Text className="font-jk-500 text-[15px] text-muted">{greeting()}</Text>
            <Text className="font-jk-800 text-[28px] tracking-tight text-fg">{user?.name.split(" ")[0]}</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <IconButton icon={MessageCircle} label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"} dot={unreadMessages > 0} onPress={() => router.push("/messages")} />
            <IconButton icon={Bell} label="Notifications" dot={unread > 0} onPress={() => router.push("/notifications")} />
            <Avatar name={user?.name ?? ""} />
          </View>
        </View>

        <NewYear2027 message="Wishing you a happy home and a great year ahead." />

        {lease.isLoading ? (
          <Skeleton className="h-56 rounded-hero" />
        ) : lease.home ? (
          <RentHero lease={lease.home} invoices={invoices.data} loading={invoices.isLoading} />
        ) : (
          <NoLeaseHero />
        )}

        <View className="mt-4 flex-row gap-3">
          <HomeTrustCard />
          <RepairsCard tickets={allTickets} loading={tickets.isLoading} hasLease={!!lease.home} />
        </View>

        {attention.length ? (
          <>
            <Text className="mb-3 ml-1 mt-7 font-jk-800 text-[17px] text-fg">Needs your attention</Text>
            <Card className="px-4 py-1">
              {attention.map((a, i) => (
                <AttentionRow {...a} key={a.key} last={i === attention.length - 1} />
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function HeroShell({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <View className="overflow-hidden rounded-hero shadow-lg shadow-[#2b238c]/40">
      <LinearGradient colors={p.hero} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ padding: 18 }}>
        {/* Teal glow in the bottom right corner, like the designs. */}
        <View className="absolute -bottom-28 -right-16 h-56 w-56 rounded-full bg-[#5eead4]/10" />
        {children}
      </LinearGradient>
    </View>
  );
}

function RentHero({ lease, invoices, loading }: { lease: LeaseDTO; invoices?: InvoiceDTO[]; loading: boolean }) {
  const next = invoices?.[0];
  const owed = (invoices ?? []).reduce((s, i) => s + i.outstandingPaise, 0);
  const place = `${lease.property.title} · ${lease.property.locality}`;
  return (
    <HeroShell>
      <View className="flex-row items-center justify-between gap-3">
        {next ? (
          <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${next.displayStatus === "OVERDUE" ? "bg-[#fb7185]/30" : "bg-white/15"}`}>
            <CalendarDays size={15} color="#fff" />
            <Text className="font-jk-700 text-[13px] text-white">
              {next.displayStatus === "OVERDUE" ? `Overdue ${next.daysLate} ${next.daysLate === 1 ? "day" : "days"}` : `Due ${shortDate(next.dueDate)}`}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <Text className="flex-1 text-right font-jk-500 text-[13px] text-white/70" numberOfLines={1}>
          {place}
        </Text>
      </View>

      {loading ? (
        <View className="mt-5 gap-3">
          <View className="h-4 w-28 rounded bg-white/15" />
          <View className="h-12 w-48 rounded-lg bg-white/15" />
          <View className="h-4 w-56 rounded bg-white/15" />
        </View>
      ) : next ? (
        <>
          <Text className="mt-4 font-jk-500 text-[15px] text-white/80">{invoiceTitle(next)}</Text>
          <Text className="mt-1 font-jk-800 text-[44px] tracking-tight text-white">{formatINR(owed)}</Text>
          <Text className="font-jk-500 text-[13px] text-white/70">
            {breakdown(next)}
            {invoices && invoices.length > 1 ? ` · ${invoices.length - 1} more unpaid` : ""}
          </Text>
          {next.pendingPaise > 0 ? (
            <Text className="mt-2 font-jk-600 text-[13px] text-[#5eead4]">{formatINR(next.pendingPaise)} waiting for your owner to confirm</Text>
          ) : null}
          <View className="mt-5 flex-row gap-3">
            <HeroButton primary icon={Smartphone} title="Pay by UPI" onPress={() => router.navigate("/rent")} />
            <HeroButton icon={Upload} title="Upload proof" onPress={() => router.navigate("/rent")} />
          </View>
        </>
      ) : (
        <>
          <Text className="mt-4 font-jk-500 text-[15px] text-white/80">Rent</Text>
          <Text className="mt-1 font-jk-800 text-[44px] tracking-tight text-white">All paid</Text>
          <Text className="font-jk-500 text-[13px] text-white/70">
            {formatINR(lease.rentPaise + lease.maintenancePaise)} a month, due on day {lease.rentDueDay}. The next invoice arrives a week before.
          </Text>
        </>
      )}
    </HeroShell>
  );
}

function NoLeaseHero() {
  return (
    <HeroShell>
      <Text className="font-jk-500 text-[15px] text-white/80">No home yet</Text>
      <Text className="mt-1 font-jk-800 text-[26px] leading-[32px] tracking-tight text-white">Find a verified home and pay rent here.</Text>
      <View className="mt-5 flex-row">
        <HeroButton primary icon={Search} title="Explore homes" onPress={() => router.navigate("/explore")} />
      </View>
    </HeroShell>
  );
}

function breakdown(i: InvoiceDTO) {
  if (i.kind === "DEPOSIT") return `Deposit ${formatINR(i.depositPaise)}`;
  const parts = [`Rent ${formatINR(i.rentPaise)}`];
  if (i.maintenancePaise) parts.push(`maintenance ${formatINR(i.maintenancePaise)}`);
  if (i.utilitiesPaise) parts.push(`bills ${formatINR(i.utilitiesPaise)}`);
  if (i.lateFeePaise) parts.push(`late fee ${formatINR(i.lateFeePaise)}`);
  if (i.creditPaise) parts.push(`credit −${formatINR(i.creditPaise)}`);
  return parts.join(" + ").replace("+ credit", "· credit");
}

function HeroButton({ title, icon: Icon, primary, onPress }: { title: string; icon: LucideIcon; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`h-12 flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-85 ${primary ? "bg-white" : "bg-white/15"}`}
    >
      <Icon size={18} color={primary ? "#2e2a9e" : "#fff"} />
      <Text className={`font-jk-700 text-[15px] ${primary ? "text-[#2e2a9e]" : "text-white"}`}>{title}</Text>
    </Pressable>
  );
}

function HomeTrustCard() {
  const p = usePalette();
  const score = useMyScore();
  const s = score.data;
  const nextBand = s ? SCORE_BANDS.find((b) => b.min > s.score) : undefined;
  return (
    <Pressable className="flex-1" onPress={() => router.push("/hometrust")} accessibilityRole="button" accessibilityLabel="HomeTrust score">
    <Card className="flex-1 p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-jk-700 text-[14px] text-muted">HomeTrust</Text>
        {s?.change3m ? (
          <View className={`flex-row items-center gap-1 rounded-full px-2 py-0.5 ${s.change3m > 0 ? "bg-good-bg" : "bg-bad-bg"}`}>
            {s.change3m > 0 ? <TrendingUp size={13} color={p.good} /> : <TrendingDown size={13} color={p.bad} />}
            <Text className={`font-jk-700 text-[12px] ${s.change3m > 0 ? "text-good" : "text-bad"}`}>
              {s.change3m > 0 ? "+" : ""}
              {s.change3m}
            </Text>
          </View>
        ) : null}
      </View>
      {score.isLoading ? (
        <Skeleton className="mt-3 h-20" />
      ) : s ? (
        <View className="mt-2 flex-row items-center gap-2">
          <ScoreRing score={s.score} size={70} stroke={7} />
          <View className="flex-1">
            <Text className="font-jk-800 text-[17px] text-fg">{s.lowConfidence ? "Building" : s.band}</Text>
            <Text className="font-jk-500 text-[12px] leading-[16px] text-muted">
              {s.lowConfidence ? "More history needed" : nextBand ? `${nextBand.min - s.score} pts to ${nextBand.band}` : "Top band"}
            </Text>
          </View>
        </View>
      ) : (
        <Text className="mt-3 font-jk-500 text-[13px] text-muted">Your score appears once you have some history.</Text>
      )}
    </Card>
    </Pressable>
  );
}

const OPEN = new Set(["OPEN", "ACKNOWLEDGED", "SCHEDULED", "REOPENED"]);

function RepairsCard({ tickets, loading, hasLease }: { tickets: TicketDTO[]; loading: boolean; hasLease: boolean }) {
  const p = usePalette();
  const open = tickets.filter((t) => OPEN.has(t.status)).sort((a, b) => a.resolveDueAt.localeCompare(b.resolveDueAt));
  const first = open[0];
  return (
    <Pressable className="flex-1" onPress={() => router.navigate("/repairs")} accessibilityRole="button" accessibilityLabel="Repairs">
      <Card className="flex-1 p-4">
        <Text className="font-jk-700 text-[14px] text-muted">Repairs</Text>
        {loading ? (
          <Skeleton className="mt-3 h-20" />
        ) : (
          <>
            <View className="mt-1 flex-row items-baseline gap-1.5">
              <Text className="font-jk-800 text-[34px] text-fg">{open.length}</Text>
              <Text className="font-jk-600 text-[15px] text-muted">open</Text>
            </View>
            {first ? (
              <>
                <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                  {first.title}
                </Text>
                <View className={`mt-2 flex-row items-center gap-1 self-start rounded-full px-2 py-0.5 ${first.resolveBreached ? "bg-bad-bg" : "bg-warn-bg"}`}>
                  <Clock size={12} color={first.resolveBreached ? p.bad : p.warn} />
                  <Text className={`font-jk-700 text-[12px] ${first.resolveBreached ? "text-bad" : "text-warn"}`}>
                    {first.resolveBreached ? "Past fix date" : `Fix by ${shortDate(first.resolveDueAt)}`}
                  </Text>
                </View>
              </>
            ) : (
              <Text className="font-jk-500 text-[13px] text-muted">{hasLease ? "Nothing to fix" : "Raise repairs once you move in"}</Text>
            )}
          </>
        )}
      </Card>
    </Pressable>
  );
}

type Attention = { key: string; icon: LucideIcon; tone: "accent" | "info" | "warn" | "bad"; title: string; sub: string; href: Href };

function attentionItems(offers: LeaseDTO[], invoices: InvoiceDTO[], tickets: TicketDTO[]): Attention[] {
  const out: Attention[] = [];
  for (const l of offers)
    out.push({ key: `lease-${l.id}`, icon: FileText, tone: "accent", title: l.renewedFromId ? "Lease renewal ready to review" : "Lease ready to review", sub: `${l.property.title} · ${l.owner.name}`, href: `/lease/${l.id}` });
  for (const i of invoices.filter((x) => x.displayStatus === "OVERDUE"))
    out.push({ key: `inv-${i.id}`, icon: CalendarDays, tone: "bad", title: `${invoiceTitle(i)} is overdue`, sub: `${formatINR(i.outstandingPaise)} · due ${shortDate(i.dueDate)}`, href: "/rent" });
  for (const t of tickets.filter((x) => x.status === "FIXED"))
    out.push({
      key: `fixed-${t.id}`,
      icon: Star,
      tone: "warn",
      title: "Confirm your repair",
      sub: `${t.title}${t.reopenUntil ? ` · reopen by ${shortDate(t.reopenUntil)}` : ""}`,
      href: `/repair/${t.id}`,
    });
  return out;
}

function AttentionRow({ icon: Icon, tone, title, sub, href, last }: Attention & { last: boolean }) {
  const p = usePalette();
  const color = { accent: p.accentFg, info: p.info, warn: p.warn, bad: p.bad }[tone];
  const bg = { accent: "bg-accent", info: "bg-info-bg", warn: "bg-warn-bg", bad: "bg-bad-bg" }[tone];
  return (
    <Pressable onPress={() => router.navigate(href)} className={`flex-row items-center gap-4 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-xl ${bg}`}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {title}
        </Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <ChevronRight size={20} color={p.muted} />
    </Pressable>
  );
}
