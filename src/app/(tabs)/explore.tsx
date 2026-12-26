import { Search } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Explore() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Explore" />
        <ComingSoon icon={Search} title="Find your next home" body="Search verified listings and send enquiries from here." />
      </ScrollView>
    </Screen>
  );
}
