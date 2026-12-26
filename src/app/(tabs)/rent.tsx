import { Wallet } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Rent() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Rent" />
        <ComingSoon icon={Wallet} title="Pay rent by UPI" body="See what's due, pay your owner by UPI and upload the proof." />
      </ScrollView>
    </Screen>
  );
}
