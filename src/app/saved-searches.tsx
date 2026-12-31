import { BellRing, Search, Trash2 } from "lucide-react-native";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import type { SavedSearchDTO } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, Screen } from "@/components/ui";
import { describeFilters, useDeleteSavedSearch, useSavedSearches, useSetSearchAlerts } from "@/lib/saved-searches";
import { usePalette } from "@/theme/colors";

/** Saved searches with a new-home alert switch each. Searches saved on the web show here too. */
export default function SavedSearches() {
  const p = usePalette();
  const saved = useSavedSearches();
  const items = saved.data?.items ?? [];
  return (
    <Screen edges={["top", "bottom"]}>
      <BackHeader title="Saved searches" />
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8">
        <View className="flex-row items-start gap-3 rounded-card bg-accent p-4">
          <BellRing size={20} color={p.accentFg} />
          <Text className="flex-1 font-jk-500 text-[14px] leading-[20px] text-accent-fg">
            With alerts on, we notify you when a new home matches. You can turn off alert emails in Settings, Notifications.
          </Text>
        </View>
        {saved.isLoading ? (
          <Skeleton className="h-28 rounded-card" />
        ) : saved.error ? (
          <Banner tone="bad">{saved.error.message}</Banner>
        ) : items.length ? (
          items.map((s) => <SavedRow key={s.id} s={s} />)
        ) : (
          <ComingSoon icon={Search} title="No saved searches" body="In Explore, search or pick filters, then tap Save search to get alerts for new homes." />
        )}
      </ScrollView>
    </Screen>
  );
}

function SavedRow({ s }: { s: SavedSearchDTO }) {
  const p = usePalette();
  const setAlerts = useSetSearchAlerts();
  const del = useDeleteSavedSearch();
  function confirmDelete() {
    Alert.alert("Delete this saved search?", s.name, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(s.id) },
    ]);
  }
  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-jk-800 text-[16px] text-fg" numberOfLines={1}>
            {s.name}
          </Text>
          <Text className="font-jk-500 text-[13px] leading-[18px] text-muted">{describeFilters(s.filters)}</Text>
        </View>
        <Pressable hitSlop={10} accessibilityLabel={`Delete ${s.name}`} disabled={del.isPending} onPress={confirmDelete} className="p-1 active:opacity-60">
          <Trash2 size={18} color={p.muted} />
        </Pressable>
      </View>
      <View className="flex-row items-center gap-3 border-t border-border pt-3">
        <View className="flex-1">
          <Text className="font-jk-700 text-[14px] text-fg">New home alerts</Text>
          <Text className="font-jk-500 text-[12px] text-muted">{s.alerts ? "On. We tell you when a new home matches." : "Off."}</Text>
        </View>
        <Switch
          value={s.alerts}
          disabled={setAlerts.isPending}
          onValueChange={(v) => setAlerts.mutate({ id: s.id, alerts: v })}
          trackColor={{ true: p.primary, false: p.border }}
          accessibilityLabel={`New home alerts for ${s.name}`}
        />
      </View>
      {setAlerts.error || del.error ? <Banner tone="bad">{(setAlerts.error ?? del.error)!.message}</Banner> : null}
    </Card>
  );
}
