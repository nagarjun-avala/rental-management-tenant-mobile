import { router } from "expo-router";
import { Building2, ChevronLeft, Heart, MapPin } from "lucide-react-native";
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, type SavedHomeDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { HeartButton } from "@/components/heart-button";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { shortDate } from "@/lib/format";
import { useSavedHomes } from "@/lib/saved-homes";
import { usePalette } from "@/theme/colors";

export default function SavedHomes() {
  const p = usePalette();
  const saved = useSavedHomes();
  const items = saved.data?.items ?? [];
  const live = items.filter((i) => i.available);
  const gone = items.filter((i) => !i.available);

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Saved homes</Text>
      </View>
      <ScrollView
        contentContainerClassName="gap-3 px-5 pb-8"
        refreshControl={<RefreshControl refreshing={saved.isRefetching} onRefresh={() => void saved.refetch()} tintColor={p.primary} />}
      >
        {saved.isLoading ? (
          <>
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
          </>
        ) : saved.error ? (
          <Banner tone="bad">{saved.error.message}</Banner>
        ) : !items.length ? (
          <>
            <ComingSoon icon={Heart} title="No saved homes yet" body="Tap the heart on a home to keep it here and come back to it later." />
            <Button title="Find a home" onPress={() => router.navigate("/explore")} />
          </>
        ) : (
          <>
            <Text className="px-1 font-jk-600 text-[13px] text-muted">
              {live.length} {live.length === 1 ? "home" : "homes"} still available
            </Text>
            {live.map((i) => (
              <Row key={i.listing.id} item={i} />
            ))}
            {gone.length ? (
              <>
                <Text className="mt-3 px-1 font-jk-800 text-[16px] text-fg">No longer available</Text>
                {gone.map((i) => (
                  <Row key={i.listing.id} item={i} />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Row({ item }: { item: SavedHomeDTO }) {
  const p = usePalette();
  const l = item.listing;
  const photo = l.property.photos[0];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={l.title} onPress={() => router.push(`/listing/${l.id}`)} className="active:opacity-90">
      <Card className="flex-row gap-3.5 p-3">
        <View className="h-24 w-24 overflow-hidden rounded-2xl bg-soft">
          {photo ? (
            <Image source={{ uri: reachableUrl(photo.url) }} className="h-full w-full" resizeMode="cover" style={{ opacity: item.available ? 1 : 0.45 }} />
          ) : (
            <View className="h-full items-center justify-center bg-accent">
              <Building2 size={30} color={p.primary} />
            </View>
          )}
        </View>
        <View className="flex-1 justify-center gap-0.5">
          <Text className="font-jk-800 text-[17px] text-fg">
            {formatINR(l.rentPaise ?? 0)}
            <Text className="font-jk-500 text-[13px] text-muted"> /month</Text>
          </Text>
          <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
            {l.title}
          </Text>
          <View className="flex-row items-center gap-1">
            <MapPin size={13} color={p.muted} />
            <Text className="flex-1 font-jk-500 text-[13px] text-muted" numberOfLines={1}>
              {l.property.locality}, {l.property.city}
            </Text>
          </View>
          <Text className={`font-jk-600 text-[12px] ${item.available ? "text-muted" : "text-warn"}`}>
            {item.available ? `Saved ${shortDate(item.savedAt)}` : l.status === "LET" ? "Let out" : "No longer listed"}
          </Text>
        </View>
        <HeartButton listingId={l.id} variant="header" />
      </Card>
    </Pressable>
  );
}
