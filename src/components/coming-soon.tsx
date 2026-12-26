import type { LucideIcon } from "lucide-react-native";
import { Text, View } from "react-native";
import { usePalette } from "@/theme/colors";
import { Card } from "./ui";

/** Placeholder for a tab whose screens are being built next. */
export function ComingSoon({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  const p = usePalette();
  return (
    <Card className="items-center gap-3 px-6 py-10">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-accent">
        <Icon size={26} color={p.accentFg} />
      </View>
      <Text className="text-center font-jk-800 text-[17px] text-fg">{title}</Text>
      <Text className="text-center font-jk-500 text-[14px] leading-[20px] text-muted">{body}</Text>
    </Card>
  );
}
