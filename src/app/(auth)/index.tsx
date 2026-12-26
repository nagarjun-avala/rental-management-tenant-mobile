import { LinearGradient } from "expo-linear-gradient";
import { Link, router } from "expo-router";
import { BadgeCheck, CircleCheck, House } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScoreRing } from "@/components/score-ring";

/** Welcome: brand, a sample HomeTrust ring, and the two ways in. Always dark, like the design. */
export default function Welcome() {
  return (
    <LinearGradient colors={["#5046e5", "#1d1b5e", "#0a0e27", "#070a1e"]} locations={[0, 0.35, 0.7, 1]} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* SafeAreaView sets its own padding, so the side padding lives on an inner view. */}
        <View className="flex-1 px-6">
        <View className="mt-4 flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <House size={22} color="#fff" />
          </View>
          <Text className="font-jk-800 text-[20px] text-white">HomeLedger</Text>
        </View>

        <View className="mt-10 items-center justify-center">
          <View className="h-64 w-64 items-center justify-center rounded-full border border-dashed border-white/25">
            <ScoreRing score={742} size={180} stroke={14} light />
          </View>
          <View className="absolute left-0 top-6 flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <CircleCheck size={15} color="#fff" />
            <Text className="font-jk-700 text-[12px] text-white">Rent paid on time</Text>
          </View>
          <View className="absolute bottom-4 right-0 flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <BadgeCheck size={15} color="#fff" />
            <Text className="font-jk-700 text-[12px] text-white">ID verified</Text>
          </View>
        </View>

        <View className="flex-1 justify-end pb-4">
          <Text className="font-jk-800 text-[32px] leading-[38px] tracking-tight text-white">Rent smarter.{"\n"}Build your HomeTrust.</Text>
          <Text className="mt-3 font-jk-500 text-[15px] leading-[22px] text-white/70">
            Find verified homes, pay rent to your owner by UPI, raise repairs and grow a rental score owners trust.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/sign-up")}
            className="mt-8 h-14 items-center justify-center rounded-2xl bg-white active:opacity-90"
          >
            <Text className="font-jk-700 text-[16px] text-[#2e2a9e]">Create an account</Text>
          </Pressable>
          <Link href="/sign-in" asChild>
            <Pressable accessibilityRole="link" className="mt-4 items-center py-2">
              <Text className="font-jk-500 text-[15px] text-white/80">
                I already have an account · <Text className="font-jk-800 text-white">Sign in</Text>
              </Text>
            </Pressable>
          </Link>
        </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
