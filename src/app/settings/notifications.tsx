import { Lock } from "lucide-react-native";
import { RefreshControl, ScrollView, Switch, Text, View } from "react-native";
import { BackHeader } from "@/components/back-header";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, Screen } from "@/components/ui";
import { useNotificationPrefs, useSetNotificationPref } from "@/lib/settings";
import { usePalette } from "@/theme/colors";

export default function EmailNotificationSettings() {
  const p = usePalette();
  const q = useNotificationPrefs();
  const save = useSetNotificationPref();
  const d = q.data;
  return (
    <Screen>
      <BackHeader title="Email notifications" fallback="/settings" />
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
          Choose which emails HomeLedger sends you{d ? ` at ${d.emailAddress}` : ""}. Everything still shows in Notifications in the app.
        </Text>
        {q.error ? <Banner tone="bad">{q.error.message}</Banner> : null}
        {save.error ? <Banner tone="bad">{save.error.message}</Banner> : null}
        {d && !d.emailDelivery ? <Banner>HomeLedger isn&apos;t sending emails yet. Your choices are saved and apply once email is switched on.</Banner> : null}
        {d ? (
          <Card className="px-4 py-1">
            {d.categories.map((c, i) => (
              <View key={c.category} className={`flex-row items-center gap-3 border-border py-3.5 ${i === d.categories.length - 1 ? "border-b-0" : "border-b"}`}>
                <View className="flex-1 gap-0.5">
                  <Text className="font-jk-700 text-[15px] text-fg">{c.label}</Text>
                  <Text className="font-jk-500 text-[13px] leading-[18px] text-muted">{c.description}</Text>
                  {c.essential ? (
                    <View className="mt-1 flex-row items-center gap-1.5">
                      <Lock size={12} color={p.muted} />
                      <Text className="font-jk-600 text-[12px] text-muted">Always on: about your money, lease or account</Text>
                    </View>
                  ) : null}
                </View>
                <Switch
                  accessibilityLabel={`Email me: ${c.label}`}
                  value={c.email}
                  disabled={c.essential}
                  onValueChange={(email) => save.mutate({ category: c.category, email })}
                  trackColor={{ true: p.primary, false: p.input }}
                  thumbColor="#fff"
                />
              </View>
            ))}
          </Card>
        ) : q.isLoading ? (
          <Skeleton className="h-80 rounded-card" />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
