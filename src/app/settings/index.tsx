import { router } from "expo-router";
import { Bell, KeyRound, Lock, UserRound } from "lucide-react-native";
import { ScrollView, Text } from "react-native";
import { BackHeader } from "@/components/back-header";
import { MenuRow } from "@/components/menu";
import { Card, Screen } from "@/components/ui";
import { APP_NAME } from "@/lib/config";
import { useEmailChange } from "@/lib/settings";

export default function Settings() {
  const pending = useEmailChange().data?.pending;
  const other = (APP_NAME as string) === "owner" ? "tenant" : "owner";
  return (
    <Screen>
      <BackHeader title="Settings" />
      <ScrollView contentContainerClassName="px-5 pb-8">
        <Card className="px-4 py-1">
          <MenuRow icon={UserRound} label="Profile and email" hint={pending ? "Link sent" : undefined} onPress={() => router.push("/settings/profile")} />
          <MenuRow icon={KeyRound} label="Password" onPress={() => router.push("/settings/password")} />
          <MenuRow icon={Bell} label="Email notifications" onPress={() => router.push("/settings/notifications")} />
          <MenuRow icon={Lock} label="Privacy and your data" last onPress={() => router.push("/settings/privacy")} />
        </Card>
        <Text className="mx-1 mt-4 font-jk-500 text-[12px] leading-[18px] text-muted">
          Your {other} account, if you have one with the same email, is separate: it has its own password, settings and HomeTrust score.
        </Text>
      </ScrollView>
    </Screen>
  );
}
