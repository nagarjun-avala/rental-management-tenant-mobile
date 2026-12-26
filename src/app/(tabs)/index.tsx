import { Bell, House } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { IconButton, Screen } from "@/components/ui";
import { useSession } from "@/lib/session";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,";
}

export default function Home() {
  const user = useSession((s) => s.user);
  const firstName = user?.name.split(" ")[0] ?? "";
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <View className="flex-row items-center justify-between pb-5 pt-3">
          <View>
            <Text className="font-jk-500 text-[15px] text-muted">{greeting()}</Text>
            <Text className="font-jk-800 text-[28px] tracking-tight text-fg">{firstName}</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <IconButton icon={Bell} label="Notifications" />
            <Avatar name={user?.name ?? ""} />
          </View>
        </View>
        <ComingSoon icon={House} title="Your home at a glance" body="Rent due, HomeTrust and open repairs will show here in the next update." />
      </ScrollView>
    </Screen>
  );
}
