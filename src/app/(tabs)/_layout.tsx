import { Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { House, Search, User, Wallet, Wrench, type LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "@/theme/colors";

const TABS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "index", title: "Home", icon: House },
  { name: "explore", title: "Explore", icon: Search },
  { name: "rent", title: "Rent", icon: Wallet },
  { name: "repairs", title: "Repairs", icon: Wrench },
  { name: "me", title: "Me", icon: User },
];

/** Bottom tabs from the designs: icon in a pill that fills with the accent colour when active. */
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-row justify-around border-t border-border bg-card px-2 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
      {state.routes.map((route, i) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const focused = state.index === i;
        const color = focused ? p.tabActive : p.muted;
        const Icon = tab.icon;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.title}
            onPress={() => navigateToTab(route.key)}
            className="w-16 items-center gap-1"
          >
            <View className={`h-8 w-14 items-center justify-center rounded-full ${focused ? "bg-accent" : "bg-card"}`}>
              <Icon size={22} color={color} />
            </View>
            <Text style={{ color }} className="font-jk-600 text-[11px]">
              {tab.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
    </Tabs>
  );
}
