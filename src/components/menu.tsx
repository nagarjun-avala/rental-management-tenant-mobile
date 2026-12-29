import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { usePalette } from "@/theme/colors";

/** Small caps heading above a group of cards. */
export function Section({ title }: { title: string }) {
  return <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">{title}</Text>;
}

/** A tappable row inside a Card: tinted icon, label, optional hint on the right, chevron. */
export function MenuRow({ icon: Icon, label, hint, last, onPress }: { icon: LucideIcon; label: string; hint?: string; last?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className={`flex-row items-center gap-4 border-border py-3.5 active:opacity-80 ${last ? "border-b-0" : "border-b"}`}>
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
        <Icon size={20} color={p.accentFg} />
      </View>
      <Text className="flex-1 font-jk-600 text-[15px] text-fg" numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text className="max-w-[45%] font-jk-600 text-[13px] text-muted" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
      <ChevronRight size={20} color={p.muted} />
    </Pressable>
  );
}
