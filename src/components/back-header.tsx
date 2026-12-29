import { router, type Href } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { IconButton } from "@/components/ui";

/** Back button and title for pushed screens. Without history (opened from a link) back goes to `fallback`. */
export function BackHeader({ title, fallback = "/me", right }: { title: string; fallback?: Href; right?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
      <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))} />
      <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg" numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}
