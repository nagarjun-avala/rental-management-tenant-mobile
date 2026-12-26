import { ChevronRight, FileText, LogOut, MessageCircle, ShieldCheck, Star, BadgeCheck, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { TabHeader } from "@/components/tab-header";
import { Card, Screen } from "@/components/ui";
import { logout } from "@/lib/api";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

const RENTAL: { icon: LucideIcon; label: string }[] = [
  { icon: ShieldCheck, label: "HomeTrust score" },
  { icon: FileText, label: "My lease" },
  { icon: Star, label: "Reviews" },
  { icon: BadgeCheck, label: "Verification" },
  { icon: MessageCircle, label: "My enquiries" },
];

export default function Me() {
  const p = usePalette();
  const user = useSession((s) => s.user);
  const [signingOut, setSigningOut] = useState(false);

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll need your email and password to sign in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          await logout();
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Me" />
        <Card className="flex-row items-center gap-4 p-5">
          <Avatar name={user?.name ?? ""} size={60} />
          <View className="flex-1">
            <Text className="font-jk-800 text-[18px] text-fg" numberOfLines={1}>
              {user?.name}
            </Text>
            <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
        </Card>

        <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">Rental</Text>
        <Card className="px-4 py-1">
          {RENTAL.map((r, i) => (
            <Row key={r.label} icon={r.icon} label={r.label} last={i === RENTAL.length - 1} hint="Soon" />
          ))}
        </Card>

        <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">Account</Text>
        <Card className="px-4 py-1">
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

function Row({ icon: Icon, label, hint, last }: { icon: LucideIcon; label: string; hint?: string; last?: boolean }) {
  const p = usePalette();
  return (
    <View className={`flex-row items-center gap-4 py-3.5 ${last ? "" : "border-b border-border"}`}>
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
        <Icon size={20} color={p.accentFg} />
      </View>
      <Text className="flex-1 font-jk-600 text-[16px] text-fg">{label}</Text>
      {hint ? <Text className="font-jk-500 text-[14px] text-muted">{hint}</Text> : null}
      <ChevronRight size={20} color={p.muted} />
    </View>
  );
}
