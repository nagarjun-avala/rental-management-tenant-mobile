import { Text, View } from "react-native";

export type Tone = "good" | "warn" | "bad" | "info" | "accent" | "muted";

const BG: Record<Tone, string> = { good: "bg-good-bg", warn: "bg-warn-bg", bad: "bg-bad-bg", info: "bg-info-bg", accent: "bg-accent", muted: "bg-soft" };
const FG: Record<Tone, string> = { good: "text-good", warn: "text-warn", bad: "text-bad", info: "text-info", accent: "text-accent-fg", muted: "text-muted" };

export function Pill({ tone, children }: { tone: Tone; children: string }) {
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${BG[tone]}`}>
      <Text className={`font-jk-700 text-[12px] ${FG[tone]}`}>{children}</Text>
    </View>
  );
}
