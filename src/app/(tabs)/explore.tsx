import { router } from "expo-router";
import { ArrowDownUp, BellPlus, BellRing, Building2, CircleCheck, MapPin, Search, Star, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, Image, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { formatINR, label, type ListingSearchQuery, type SEARCH_SORTS } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { TabHeader } from "@/components/tab-header";
import { Banner, Card, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { useListingSearch, useSentEnquiries, type ListingCard } from "@/lib/listings";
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

  // Search as they type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(t);
  }, [text]);

  const filters = useMemo(() => CHIPS.filter((c) => chips.has(c.key)).reduce<ListingSearchQuery>((f, c) => c.apply(f), { q: q || undefined, sort }), [chips, q, sort]);
  const search = useListingSearch(filters);
  const sent = useSentEnquiries();
  const enquired = useMemo(() => new Set((sent.data?.items ?? []).map((e) => e.listingId)), [sent.data]);
  const save = useSaveSearch();
  const filtersKey = JSON.stringify(filters);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const hasFilters = !!q || chips.size > 0;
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
    const name = [q && `"${q}"`, ...CHIPS.filter((c) => chips.has(c.key)).map((c) => c.label)].filter(Boolean).join(" · ") || "My search";
    save.mutate(
      { name: name.slice(0, 80), filters: { ...rest, kind: "RENT" }, alerts: true },
      {
        onSuccess: () => setSavedKey(filtersKey),
        onError: (e) => Alert.alert("Couldn't save this search", e.message),
      },
    );
  }

  async function refresh() {
    setRefreshing(true);
    await search.refetch();
    setRefreshing(false);
  }

  const header = (
    <View>
      <TabHeader title="Find a home" />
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
      <View className="mb-3 mt-4 flex-row items-center justify-between">
        <Text className="font-jk-800 text-[15px] text-fg">{search.isLoading ? " " : `${total} ${total === 1 ? "home" : "homes"}`}</Text>
        <Pressable onPress={pickSort} hitSlop={8} className="flex-row items-center gap-1.5" accessibilityLabel="Sort">
          <ArrowDownUp size={15} color={p.muted} />
          <Text className="font-jk-700 text-[14px] text-muted">{SORTS.find((s) => s.key === sort)?.label}</Text>
        </Pressable>
      </View>
    </View>
  );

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
