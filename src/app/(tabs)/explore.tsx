import { router } from "expo-router";
import * as Location from "expo-location";
import { ArrowDownUp, BellPlus, BellRing, Building2, CircleCheck, Crosshair, Heart, List, Map as MapIcon, MapPin, Search, Star, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, Image, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { formatINR, label, MAP_PIN_LIMIT, type ListingSearchQuery, type MapPinDTO, type SEARCH_SORTS } from "@/contracts";
import { LeafletMap, type LeafletMapHandle, type MapBounds, type MapPin as LeafletPin } from "@/components/leaflet-map";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { HeartButton } from "@/components/heart-button";
import { TabHeader } from "@/components/tab-header";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { useListingMap, useListingSearch, useSentEnquiries, type ListingCard } from "@/lib/listings";
import { useMyScore } from "@/lib/queries";
import { useSaveSearch } from "@/lib/saved-searches";
import { usePalette } from "@/theme/colors";

type Sort = (typeof SEARCH_SORTS)[number];
const SORTS: { key: Sort; label: string }[] = [
  { key: "newest", label: "Newest" },
  { key: "price_asc", label: "Price: low to high" },
  { key: "price_desc", label: "Price: high to low" },
  { key: "available_soonest", label: "Available soonest" },
  { key: "rating", label: "Top rated" },
];

type ChipKey = "bhk2" | "under30" | "furnished" | "pets" | "qualify";
const CHIPS: { key: ChipKey; label: string; apply: (f: ListingSearchQuery) => ListingSearchQuery }[] = [
  { key: "bhk2", label: "2+ BHK", apply: (f) => ({ ...f, minBedrooms: 2 }) },
  { key: "under30", label: "Under ₹30k", apply: (f) => ({ ...f, maxPrice: 3_000_000 }) },
  { key: "furnished", label: "Furnished", apply: (f) => ({ ...f, furnishing: ["SEMI_FURNISHED", "FULLY_FURNISHED"] }) },
  { key: "pets", label: "Pets allowed", apply: (f) => ({ ...f, petsAllowed: true }) },
  { key: "qualify", label: "I qualify", apply: (f) => ({ ...f, qualifies: true }) },
];

export default function Explore() {
  const p = usePalette();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [chips, setChips] = useState<Set<ChipKey>>(new Set());
  const [sort, setSort] = useState<Sort>("newest");
  const [refreshing, setRefreshing] = useState(false);
  const score = useMyScore();
  const [view, setView] = useState<"list" | "map">("list");
  // Map search: the box from "Search this area" (also narrows the list), and where the map is now.
  const [area, setArea] = useState<MapBounds | null>(null);
  const [moved, setMoved] = useState<MapBounds | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const mapRef = useRef<LeafletMapHandle>(null);

  // Search as they type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(t);
  }, [text]);

  const filters = useMemo(
    () => CHIPS.filter((c) => chips.has(c.key)).reduce<ListingSearchQuery>((f, c) => c.apply(f), { q: q || undefined, sort, ...(area ?? {}) }),
    [chips, q, sort, area],
  );
  const search = useListingSearch(filters);
  const map = useListingMap(filters, view === "map");
  const pins = useMemo<LeafletPin[]>(() => (map.data?.pins ?? []).map((m) => ({ id: m.id, latitude: m.latitude, longitude: m.longitude, label: shortPrice(m.pricePaise) })), [map.data]);
  // Keep the map's view when pins change; only the markers are swapped.
  useEffect(() => {
    mapRef.current?.setPins(pins);
  }, [pins]);
  const pickedPin = map.data?.pins.find((m) => m.id === picked) ?? null;
  const sent = useSentEnquiries();
  const enquired = useMemo(() => new Set((sent.data?.items ?? []).map((e) => e.listingId)), [sent.data]);
  const save = useSaveSearch();
  const filtersKey = JSON.stringify(filters);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const hasFilters = !!q || chips.size > 0 || !!area;
  const items = search.data?.pages.flatMap((pg) => pg.items) ?? [];
  const total = search.data?.pages[0]?.total ?? 0;

  function toggle(k: ChipKey) {
    setChips((cur) => {
      const n = new Set(cur);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  }

  function pickSort() {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions({ title: "Sort by", options: [...SORTS.map((s) => s.label), "Close"], cancelButtonIndex: SORTS.length }, (i) => {
        if (SORTS[i]) setSort(SORTS[i].key);
      });
    } else {
      Alert.alert("Sort by", undefined, [...SORTS.map((s) => ({ text: s.label, onPress: () => setSort(s.key) })), { text: "Close", style: "cancel" as const }]);
    }
  }

  function saveSearch() {
    const { sort: _sort, ...rest } = filters;
    const name = [q && `"${q}"`, area && "Map area", ...CHIPS.filter((c) => chips.has(c.key)).map((c) => c.label)].filter(Boolean).join(" · ") || "My search";
    save.mutate(
      { name: name.slice(0, 80), filters: { ...rest, kind: "RENT" }, alerts: true },
      {
        onSuccess: () => setSavedKey(filtersKey),
        onError: (e) => Alert.alert("Couldn't save this search", e.message),
      },
    );
  }

  async function nearMe() {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") return Alert.alert("Location is off", "Allow location for HomeLedger in Settings to see homes near you.");
    try {
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      mapRef.current?.flyTo(pos.coords.latitude, pos.coords.longitude, 13);
    } catch {
      Alert.alert("Couldn't find you", "Try again, or move the map yourself.");
    }
  }

  async function refresh() {
    setRefreshing(true);
    await search.refetch();
    setRefreshing(false);
  }

  const header = (
    <View>
      <TabHeader title="Find a home" right={<IconButton icon={Heart} label="Saved homes" onPress={() => router.push("/saved-homes")} />} />
      <View className="h-14 flex-row items-center gap-3 rounded-field border border-input bg-card px-4">
        <Search size={20} color={p.muted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Locality, city or keyword"
          placeholderTextColor={p.muted}
          returnKeyType="search"
          onSubmitEditing={() => setQ(text.trim())}
          className="h-full flex-1 font-jk-500 text-[16px] text-fg"
          accessibilityLabel="Search homes"
        />
        {text ? (
          <Pressable hitSlop={10} accessibilityLabel="Clear search" onPress={() => setText("")}>
            <X size={18} color={p.muted} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mt-3" contentContainerClassName="gap-2 px-5">
        {CHIPS.map((c) => {
          const on = chips.has(c.key);
          return (
            <Pressable
              key={c.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(c.key)}
              className={`rounded-full border px-4 py-2.5 ${on ? "border-fg bg-fg" : "border-border bg-card"}`}
            >
              <Text className={`font-jk-700 text-[14px] ${on ? "text-bg" : "text-fg"}`}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {chips.has("qualify") && score.data ? <Text className="mx-1 mt-2 font-jk-500 text-[12px] text-muted">Homes whose minimum HomeTrust score is {score.data.score} or less, or that have none.</Text> : null}
      {hasFilters ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={savedKey === filtersKey ? "Search saved with alerts" : "Save search and get alerts"}
          disabled={save.isPending || savedKey === filtersKey}
          onPress={saveSearch}
          className="mt-3 flex-row items-center gap-2 self-start rounded-full border border-border bg-card px-4 py-2.5 active:opacity-80"
        >
          {savedKey === filtersKey ? <BellRing size={16} color={p.good} /> : <BellPlus size={16} color={p.primary} />}
          <Text className="font-jk-700 text-[14px] text-fg">{savedKey === filtersKey ? "Saved. We'll alert you to new homes" : "Save search and get alerts"}</Text>
        </Pressable>
      ) : null}
      <View className="mb-3 mt-4 flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-jk-800 text-[15px] text-fg" numberOfLines={1}>
          {search.isLoading ? " " : `${total} ${total === 1 ? "home" : "homes"}${area ? " in this area" : ""}`}
        </Text>
        <View className="flex-row rounded-full border border-border bg-card p-1" accessibilityRole="tablist">
          {(["list", "map"] as const).map((v) => {
            const on = view === v;
            const Icon = v === "list" ? List : MapIcon;
            return (
              <Pressable
                key={v}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={v === "list" ? "Show as list" : "Show on map"}
                onPress={() => setView(v)}
                className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${on ? "bg-fg" : "bg-card"}`}
              >
                <Icon size={14} color={on ? p.bg : p.muted} />
                <Text className={`font-jk-700 text-[13px] ${on ? "text-bg" : "text-muted"}`}>{v === "list" ? "List" : "Map"}</Text>
              </Pressable>
            );
          })}
        </View>
        {view === "list" ? (
          <Pressable onPress={pickSort} hitSlop={8} className="flex-row items-center gap-1.5" accessibilityLabel={`Sort: ${SORTS.find((s) => s.key === sort)?.label}`}>
            <ArrowDownUp size={15} color={p.muted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  if (view === "map") {
    return (
      <Screen>
        <View className="px-5">{header}</View>
        <View className="mx-5 mb-4 flex-1 overflow-hidden rounded-card border border-border">
          <LeafletMap
            ref={mapRef}
            mode="pins"
            pins={pins}
            bounds={area}
            onEvent={(e) => {
              if (e.type === "moved") setMoved(e.bounds);
              if (e.type === "pin") setPicked(e.id);
            }}
          />
          <View pointerEvents="box-none" className="absolute inset-x-0 top-3 flex-row justify-center gap-2">
            {moved && JSON.stringify(moved) !== JSON.stringify(area) ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setArea(moved);
                  setPicked(null);
                }}
                className="flex-row items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 active:opacity-80"
              >
                <Search size={15} color="#fff" />
                <Text className="font-jk-700 text-[14px] text-white">Search this area</Text>
              </Pressable>
            ) : area ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setArea(null);
                  setMoved(null);
                }}
                className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 active:opacity-80"
              >
                <X size={15} color={p.fg} />
                <Text className="font-jk-700 text-[14px] text-fg">Clear map area</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show homes near me"
            onPress={nearMe}
            className="absolute right-3 flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 active:opacity-80"
            style={{ bottom: pickedPin ? 132 : 24 }}
          >
            <Crosshair size={15} color={p.fg} />
            <Text className="font-jk-700 text-[13px] text-fg">Near me</Text>
          </Pressable>
          {map.data && (map.data.total > MAP_PIN_LIMIT || map.data.unpinned > 0) && !pickedPin ? (
            <View pointerEvents="none" className="absolute bottom-6 left-3 max-w-[60%] rounded-full bg-card px-3 py-1.5">
              <Text className="font-jk-600 text-[12px] text-muted" numberOfLines={2}>
                {map.data.total > MAP_PIN_LIMIT ? `Showing ${map.data.pins.length} of ${map.data.total}. Zoom in for more.` : `${map.data.unpinned} not on the map yet`}
              </Text>
            </View>
          ) : null}
          {map.error ? (
            <View className="absolute inset-x-3 bottom-3">
              <Banner tone="bad">{map.error.message}</Banner>
            </View>
          ) : null}
          {pickedPin ? <PinCard pin={pickedPin} onClose={() => setPicked(null)} /> : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(l) => l.id}
        ListHeaderComponent={header}
        contentContainerClassName="px-5 pb-8 gap-4"
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <ListingCardView l={item} enquired={enquired.has(item.id)} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (search.hasNextPage && !search.isFetchingNextPage) search.fetchNextPage();
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}
        ListEmptyComponent={
          search.isLoading ? (
            <View className="gap-4">
              <Skeleton className="h-72 rounded-card" />
              <Skeleton className="h-72 rounded-card" />
            </View>
          ) : search.error ? (
            <Banner tone="bad">{search.error.message}</Banner>
          ) : (
            <ComingSoon icon={Building2} title="No homes match" body={chips.size || q ? "Try fewer filters or another locality." : "No homes are listed yet. Check back soon."} />
          )
        }
        ListFooterComponent={search.isFetchingNextPage ? <ActivityIndicator color={p.primary} className="py-4" /> : undefined}
      />
    </Screen>
  );
}

/** "₹35k", "₹1.2L" on map pins. */
function shortPrice(paise: number) {
  const r = paise / 100;
  const fmt = (v: number) => (v >= 10 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString());
  if (r >= 1_00_00_000) return `₹${fmt(r / 1_00_00_000)}Cr`;
  if (r >= 1_00_000) return `₹${fmt(r / 1_00_000)}L`;
  if (r >= 1_000) return `₹${fmt(r / 1_000)}k`;
  return `₹${Math.round(r)}`;
}

/** The home under a tapped pin, over the bottom of the map. */
function PinCard({ pin, onClose }: { pin: MapPinDTO; onClose: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pin.title}, open home`}
      onPress={() => router.push(`/listing/${pin.id}`)}
      className="absolute inset-x-3 bottom-3 flex-row overflow-hidden rounded-card border border-border bg-card active:opacity-90"
    >
      <View className="h-[104px] w-[104px] bg-soft">
        {pin.photoUrl ? (
          <Image source={{ uri: reachableUrl(pin.photoUrl) }} className="h-full w-full" resizeMode="cover" />
        ) : (
          <View className="h-full items-center justify-center bg-accent">
            <Building2 size={30} color={p.primary} />
          </View>
        )}
      </View>
      <View className="flex-1 justify-center gap-0.5 p-3 pr-9">
        <Text className="font-jk-800 text-[18px] text-fg">
          {formatINR(pin.pricePaise)}
          <Text className="font-jk-500 text-[13px] text-muted"> /month</Text>
        </Text>
        <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {pin.title}
        </Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {pin.bedrooms} BHK · {pin.locality}, {pin.city}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose} className="absolute right-3 top-3">
        <X size={18} color={p.muted} />
      </Pressable>
    </Pressable>
  );
}

function ListingCardView({ l, enquired }: { l: ListingCard; enquired: boolean }) {
  const p = usePalette();
  const photo = l.property.photos[0];
  const rating = l.homeRating?.count ? l.homeRating.average : null;
  const facts = [`${l.property.bedrooms} bed`, `${l.property.bathrooms} bath`, l.property.areaSqft ? `${l.property.areaSqft.toLocaleString("en-IN")} sq ft` : null].filter(Boolean).join(" · ");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={l.title} onPress={() => router.push(`/listing/${l.id}`)} className="active:opacity-90">
      <Card flush className="overflow-hidden">
        <View className="h-48 bg-soft">
          {photo ? (
            <Image source={{ uri: reachableUrl(photo.url) }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <View className="h-full items-center justify-center bg-accent">
              <Building2 size={44} color={p.primary} />
            </View>
          )}
          {enquired ? (
            <View className="absolute left-3 top-3 flex-row items-center gap-1.5 rounded-full bg-card px-3 py-1.5">
              <CircleCheck size={14} color={p.good} />
              <Text className="font-jk-700 text-[13px] text-good">Enquiry sent</Text>
            </View>
          ) : null}
          <View className="absolute right-3 top-3">
            <HeartButton listingId={l.id} />
          </View>
          {l.property.photos.length > 1 ? (
            <View className="absolute bottom-3 left-3 rounded-full bg-navy/70 px-2.5 py-1">
              <Text className="font-jk-700 text-[12px] text-white">1 / {l.property.photos.length}</Text>
            </View>
          ) : null}
        </View>
        <View className="gap-1 p-4">
          <View className="flex-row items-baseline justify-between">
            <Text className="font-jk-800 text-[22px] text-fg">
              {formatINR(l.rentPaise ?? 0)}
              <Text className="font-jk-500 text-[14px] text-muted"> /month</Text>
            </Text>
            {rating ? (
              <View className="flex-row items-center gap-1">
                <Star size={15} color={p.fg} />
                <Text className="font-jk-700 text-[14px] text-fg">{rating.toFixed(1)}</Text>
              </View>
            ) : null}
          </View>
          <Text className="font-jk-800 text-[17px] text-fg" numberOfLines={1}>
            {l.title}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <MapPin size={14} color={p.muted} />
            <Text className="flex-1 font-jk-500 text-[14px] text-muted" numberOfLines={1}>
              {l.property.locality}, {l.property.city}
            </Text>
          </View>
          <View className="mt-2 flex-row items-center justify-between">
            <Text className="font-jk-600 text-[13px] text-muted">{facts}</Text>
            <Text className="font-jk-700 text-[13px] text-accent-fg">{label(l.property.furnishing)}</Text>
          </View>
          {l.minScore ? <Text className="mt-1 font-jk-600 text-[12px] text-muted">Asks for HomeTrust {l.minScore}+</Text> : null}
        </View>
      </Card>
    </Pressable>
  );
}
