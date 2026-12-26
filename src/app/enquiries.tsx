import { router } from "expo-router";
import { ChevronLeft, ChevronRight, MessageCircle } from "lucide-react-native";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import type { EnquiryDTO, EnquiryStatus } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Pill, type Tone } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { useShareScore } from "@/lib/account";
import { shortDate } from "@/lib/format";
import { longDate, useSentEnquiries } from "@/lib/listings";
import { usePalette } from "@/theme/colors";

const STATUS: Record<EnquiryStatus, { label: string; tone: Tone }> = {
  NEW: { label: "Sent", tone: "info" },
  RESPONDED: { label: "Replied", tone: "accent" },
  SHORTLISTED: { label: "Shortlisted", tone: "good" },
  REJECTED: { label: "Not this time", tone: "muted" },
  CLOSED: { label: "Closed", tone: "muted" },
};

export default function Enquiries() {
  const sent = useSentEnquiries();
  const items = sent.data?.items ?? [];
  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">My enquiries</Text>
      </View>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8">
        {sent.isLoading ? (
          <Skeleton className="h-40 rounded-card" />
        ) : sent.error ? (
          <Banner tone="bad">{sent.error.message}</Banner>
        ) : items.length ? (
          items.map((e) => <EnquiryCard key={e.id} e={e} />)
        ) : (
          <ComingSoon icon={MessageCircle} title="No enquiries yet" body="Find a home in Explore and send the owner a message." />
        )}
      </ScrollView>
    </Screen>
  );
}

function EnquiryCard({ e }: { e: EnquiryDTO }) {
  const p = usePalette();
  const share = useShareScore();
  const st = STATUS[e.status];
  const live = e.status !== "REJECTED" && e.status !== "CLOSED";
  return (
    <Card className="gap-3">
      <Pressable onPress={() => router.push(`/listing/${e.listingId}`)} className="flex-row items-center gap-3 active:opacity-80">
        <View className="flex-1 gap-0.5">
          <Text className="font-jk-800 text-[16px] text-fg" numberOfLines={1}>
            {e.listing.title}
          </Text>
          <Text className="font-jk-500 text-[13px] text-muted">
            Sent {shortDate(e.createdAt)}
            {e.moveInDate ? ` · move-in ${longDate(e.moveInDate)}` : ""}
          </Text>
        </View>
        <Pill tone={st.tone}>{st.label}</Pill>
        <ChevronRight size={18} color={p.muted} />
      </Pressable>
      <Text className="font-jk-500 text-[14px] text-fg" numberOfLines={3}>
        {e.message}
      </Text>
      {e.listing.kind === "RENT" && live ? (
        <View className="flex-row items-center gap-3 rounded-2xl bg-soft px-3.5 py-2.5">
          <View className="flex-1">
            <Text className="font-jk-700 text-[14px] text-fg">Share my HomeTrust score</Text>
            <Text className="font-jk-500 text-[12px] text-muted">{e.scoreShared ? "The owner can see it for this enquiry." : "Off. The owner can't see your score."}</Text>
          </View>
          <Switch
            value={e.scoreShared}
            disabled={share.isPending}
            onValueChange={(v) => share.mutate({ id: e.id, share: v })}
            trackColor={{ true: p.primary, false: p.border }}
            accessibilityLabel="Share my HomeTrust score"
          />
        </View>
      ) : null}
      {share.error ? <Banner tone="bad">{share.error.message}</Banner> : null}
    </Card>
  );
}
