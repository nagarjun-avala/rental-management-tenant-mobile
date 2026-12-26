import { Wrench } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Repairs() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Repairs" />
        <ComingSoon icon={Wrench} title="Raise and track repairs" body="Report a problem with photos and chat with your owner until it's fixed." />
      </ScrollView>
    </Screen>
  );
}
