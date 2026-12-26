import type { ReactNode } from "react";
import { Text, View } from "react-native";

export function TabHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between pb-4 pt-2">
      <Text className="font-jk-800 text-[30px] tracking-tight text-fg">{title}</Text>
      {right}
    </View>
  );
}
