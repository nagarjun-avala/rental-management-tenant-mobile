import { router, type Href } from "expo-router";
import { BadgeCheck, Bell, ChevronRight, CircleCheck, FileText, Heart, Lock, LogOut, MessageCircle, MessagesSquare, Search, Settings, ShieldCheck, Star, UserRound, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { BADGE_LABELS } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { TabHeader } from "@/components/tab-header";
import { Card, IconButton, Screen } from "@/components/ui";
import { useKyc, useNotifications } from "@/lib/account";
import { logout } from "@/lib/api";
import { unregisterPush } from "@/lib/push";
import { useSentEnquiries } from "@/lib/listings";
import { useSavedHomes } from "@/lib/saved-homes";
import { useSavedSearches } from "@/lib/saved-searches";
import { useUnreadMessages } from "@/lib/messages";
import { useMyReviews } from "@/lib/lease";
import { useHomeLease, useMyScore } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

export default function Me() {
  const p = usePalette();
  const user = useSession((s) => s.user);
  const score = useMyScore().data;
  const kyc = useKyc().data;
  const enquiries = useSentEnquiries().data?.items ?? [];
  const unread = useNotifications().data?.unread ?? 0;
  const unreadMessages = useUnreadMessages().data?.count ?? 0;
  const leases = useHomeLease();
  const lease = leases.offers[0] ?? leases.home;
  const toWrite = useMyReviews().data?.pending.length ?? 0;
  const savedHomes = useSavedHomes().data?.items.filter((i) => i.available).length ?? 0;
  const alertsOn = (useSavedSearches().data?.items ?? []).filter((s) => s.alerts).length;
  const [signingOut, setSigningOut] = useState(false);

  const steps = kyc?.steps ?? [];
  const done = steps.filter((s) => s.status === "DONE").length;
  const badge = kyc?.badges.includes("ID_VERIFIED") ? "ID_VERIFIED" : kyc?.badges[0];
  const openEnquiries = enquiries.filter((e) => e.status !== "REJECTED" && e.status !== "CLOSED").length;

  const rental: { icon: LucideIcon; label: string; hint?: string; href: Href }[] = [
    { icon: MessagesSquare, label: "Messages", hint: unreadMessages ? `${unreadMessages} new` : undefined, href: "/messages" },
    { icon: ShieldCheck, label: "HomeTrust score", hint: score ? String(score.score) : undefined, href: "/hometrust" },
    ...(lease
      ? [{ icon: FileText, label: "My lease", hint: leases.offers[0] ? "To review" : lease.property.title, href: `/lease/${lease.id}` as Href }]
      : []),
    { icon: Star, label: "Reviews", hint: toWrite ? `${toWrite} to write` : undefined, href: "/reviews" },
    { icon: BadgeCheck, label: "Verification", hint: steps.length ? `${done} of ${steps.length}` : undefined, href: "/verification" },
    { icon: MessageCircle, label: "My enquiries", hint: enquiries.length ? (openEnquiries ? `${openEnquiries} open` : String(enquiries.length)) : undefined, href: "/enquiries" },
    { icon: Heart, label: "Saved homes", hint: savedHomes ? String(savedHomes) : undefined, href: "/saved-homes" },
    { icon: Search, label: "Saved searches", hint: alertsOn ? `${alertsOn} with alerts` : undefined, href: "/saved-searches" },
  ];

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll need your email and password to sign in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          await unregisterPush();
          await logout();
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Me" right={<IconButton icon={Settings} label="Settings" onPress={() => router.push("/settings")} />} />
        <Card className="flex-row items-center gap-4 p-5">
          <Avatar name={user?.name ?? ""} size={60} />
          <View className="flex-1 gap-1">
            <Text className="font-jk-800 text-[18px] text-fg" numberOfLines={1}>
              {user?.name}
            </Text>
            <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={1}>
              {user?.email}
            </Text>
            <View className="mt-1 flex-row flex-wrap gap-2">
              {badge ? (
                <View className="flex-row items-center gap-1 rounded-full bg-good-bg px-2.5 py-1">
                  <CircleCheck size={13} color={p.good} />
                  <Text className="font-jk-700 text-[12px] text-good">{BADGE_LABELS[badge]}</Text>
                </View>
              ) : null}
              {score ? (
                <View className="rounded-full bg-accent px-2.5 py-1">
                  <Text className="font-jk-700 text-[12px] text-accent-fg">
                    {score.score} · {score.band}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Card>

        <Section title="Rental" />
        <Card className="px-4 py-1">
          {rental.map((r, i) => (
            <Row key={r.label} icon={r.icon} label={r.label} hint={r.hint} last={i === rental.length - 1} onPress={() => router.push(r.href)} />
          ))}
        </Card>

        <Section title="Account" />
        <Card className="px-4 py-1">
          <Row icon={Bell} label="Notifications" hint={unread ? `${unread} new` : undefined} onPress={() => router.push("/notifications")} />
          <Row icon={UserRound} label="Profile and password" onPress={() => router.push("/settings")} />
          <Row icon={Lock} label="Privacy and your data" onPress={() => router.push("/settings/privacy")} />
          <Pressable accessibilityRole="button" disabled={signingOut} onPress={confirmSignOut} className="flex-row items-center gap-4 py-3.5 active:opacity-80">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-bad-bg">
              <LogOut size={20} color={p.bad} />
            </View>
            <Text className="flex-1 font-jk-600 text-[16px] text-bad">{signingOut ? "Signing out…" : "Sign out"}</Text>
          </Pressable>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function Section({ title }: { title: string }) {
  return <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">{title}</Text>;
}

function Row({ icon: Icon, label, hint, last, onPress }: { icon: LucideIcon; label: string; hint?: string; last?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className={`flex-row items-center gap-4 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}>
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
        <Icon size={20} color={p.accentFg} />
      </View>
      <Text className="flex-1 font-jk-600 text-[16px] text-fg">{label}</Text>
      {hint ? (
        <Text className="max-w-[45%] font-jk-600 text-[14px] text-muted" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
      <ChevronRight size={20} color={p.muted} />
    </Pressable>
  );
}
