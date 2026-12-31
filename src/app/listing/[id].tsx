import { router, useLocalSearchParams } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Bath, BedDouble, Building2, ChevronLeft, CircleCheck, Images, MapPin, MessageCircle, Ruler, Send, Share2, ShieldCheck, Sofa, Square, SquareCheck } from "lucide-react-native";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatINR, label, type ListingDTO, type VerificationBadge } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { LeafletMap } from "@/components/leaflet-map";
import { Skeleton } from "@/components/skeleton";
import { HeartButton } from "@/components/heart-button";
import { Banner, Button, Card, IconButton, TextField } from "@/components/ui";
import { reachableUrl, WEB_URL } from "@/lib/config";
import { listedAgo, longDate, useListing, useSendEnquiry, useSentEnquiries } from "@/lib/listings";
import { useMyScore } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

export default function ListingScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const listing = useListing(id);
  const l = listing.data;
  const sent = useSentEnquiries();
  const mine = sent.data?.items.find((e) => e.listingId === id);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [enquiring, setEnquiring] = useState(false);

  async function share() {
    if (!l) return;
    await Share.share({ message: `${l.title}, ${formatINR(l.rentPaise ?? 0)}/month in ${l.property.locality}${WEB_URL ? `\n${WEB_URL}/listings/${l.id}` : ""}` });
  }

  if (listing.isLoading || !l)
    return (
      <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
        <View className="px-5 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        </View>
        <View className="gap-3 p-5">
          {listing.isLoading ? (
            <>
              <Skeleton className="h-64 rounded-card" />
              <Skeleton className="h-24 rounded-card" />
            </>
          ) : (
            <Banner tone="bad">{"This home isn't listed any more."}</Banner>
          )}
        </View>
      </View>
    );

  const photos = l.property.photos;
  const open = l.status === "ACTIVE";
  const badges = (l.ownerTrust?.badges ?? []) as VerificationBadge[];
  const idVerified = badges.includes("ID_VERIFIED");
  const facts: { icon: LucideIcon; text: string }[] = [
    { icon: BedDouble, text: `${l.property.bedrooms} ${l.property.bedrooms === 1 ? "Bed" : "Beds"}` },
    { icon: Bath, text: `${l.property.bathrooms} ${l.property.bathrooms === 1 ? "Bath" : "Baths"}` },
    { icon: Ruler, text: l.property.areaSqft ? `${l.property.areaSqft.toLocaleString("en-IN")} ft²` : label(l.property.type) },
    { icon: Sofa, text: label(l.property.furnishing).replace("-furnished", "").replace("Fully furnished", "Furnished") },
  ];
  const rows: [string, string][] = [
    ["Deposit", formatINR(l.depositPaise ?? 0)],
    ["Maintenance", l.maintenancePaise ? `${formatINR(l.maintenancePaise)} / month` : "Included"],
    ["Available from", longDate(l.availableFrom)],
    ["Preferred tenants", label(l.preferredTenants ?? "ANY")],
    ...(l.minLeaseMonths ? ([["Minimum stay", `${l.minLeaseMonths} months`]] as [string, string][]) : []),
    ...(l.petsAllowed != null ? ([["Pets", l.petsAllowed ? "Allowed" : "Not allowed"]] as [string, string][]) : []),
    ["Type", label(l.property.type)],
  ];

  return (
    <View className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ height: 300 }} className="bg-accent">
          {photos.length ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
              onScroll={Platform.OS === "web" ? (e) => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / width)) : undefined}
              scrollEventThrottle={64}
            >
              {photos.map((ph) => (
                <Image key={ph.id} source={{ uri: reachableUrl(ph.url) }} style={{ width, height: 300 }} resizeMode="cover" />
              ))}
            </ScrollView>
          ) : (
            <View className="flex-1 items-center justify-center">
              <Building2 size={64} color={p.primary} />
            </View>
          )}
          <View className="absolute left-5 right-5 flex-row items-center gap-3" style={{ top: insets.top + 8 }}>
            <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
            <View className="flex-1" />
            <IconButton icon={Share2} label="Share" onPress={share} />
            {l.status === "ACTIVE" ? <HeartButton listingId={l.id} variant="header" /> : null}
          </View>
          {photos.length > 1 ? (
            <View className="absolute bottom-8 right-5 flex-row items-center gap-1.5 rounded-full bg-navy/75 px-3 py-1.5">
              <Images size={14} color="#fff" />
              <Text className="font-jk-700 text-[13px] text-white">
                {photoIndex + 1} / {photos.length}
              </Text>
            </View>
          ) : null}
        </View>

        <View className="-mt-5 gap-4 rounded-t-hero bg-bg px-5 pt-5">
          <View className="flex-row items-center justify-between">
            {idVerified ? (
              <View className="flex-row items-center gap-1.5 rounded-full bg-good-bg px-3 py-1">
                <CircleCheck size={14} color={p.good} />
                <Text className="font-jk-700 text-[13px] text-good">Verified owner</Text>
              </View>
            ) : (
              <View />
            )}
            <Text className="font-jk-600 text-[13px] text-muted">{listedAgo(l.publishedAt)}</Text>
          </View>
          <View className="gap-1">
            <Text className="font-jk-800 text-[26px] leading-[32px] tracking-tight text-fg">{l.title}</Text>
            <View className="flex-row items-center gap-1.5">
              <MapPin size={15} color={p.muted} />
              <Text className="flex-1 font-jk-500 text-[15px] text-muted">
                {l.property.locality}, {l.property.city}
              </Text>
            </View>
          </View>

          {!open ? <Banner tone="bad">{l.status === "LET" ? "This home has been let out." : "This home isn't taking enquiries right now."}</Banner> : null}

          <View className="flex-row gap-2.5">
            {facts.map((f) => {
              const Icon = f.icon;
              return (
                <View key={f.text} className="flex-1 items-center gap-1.5 rounded-2xl border border-border bg-card py-3.5">
                  <Icon size={20} color={p.primary} />
                  <Text className="font-jk-700 text-[13px] text-fg" numberOfLines={1}>
                    {f.text}
                  </Text>
                </View>
              );
            })}
          </View>

          <Card className="flex-row items-center gap-3.5">
            <Avatar name={l.owner.name} size={48} />
            <View className="flex-1">
              <Text className="font-jk-800 text-[16px] text-fg">{l.owner.name}</Text>
              <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={2}>
                {l.ownerRating?.count ? `Owner · ★ ${l.ownerRating.average?.toFixed(1)} from ${l.ownerRating.count} tenants` : "Owner"}
                {badges.includes("OWNERSHIP_VERIFIED") ? " · Ownership verified" : ""}
              </Text>
            </View>
            {l.ownerScore ? (
              <View className="items-end">
                <Text className="font-jk-800 text-[22px] text-primary">{l.ownerScore.score}</Text>
                <Text className="font-jk-600 text-[12px] text-muted">HomeTrust</Text>
              </View>
            ) : null}
          </Card>

          <Card className="gap-3.5">
            {rows.map(([k, v]) => (
              <View key={k} className="flex-row justify-between gap-4">
                <Text className="font-jk-500 text-[15px] text-muted">{k}</Text>
                <Text className="flex-1 text-right font-jk-700 text-[15px] text-fg">{v}</Text>
              </View>
            ))}
          </Card>

          <ScoreMatch minScore={l.minScore} />

          {l.description ? (
            <View className="gap-2">
              <Text className="font-jk-800 text-[17px] text-fg">About this home</Text>
              <Text className="font-jk-500 text-[15px] leading-[23px] text-fg">{l.description}</Text>
            </View>
          ) : null}

          {l.property.amenities.length ? (
            <View className="gap-2.5">
              <Text className="font-jk-800 text-[17px] text-fg">Amenities</Text>
              <View className="flex-row flex-wrap gap-2">
                {l.property.amenities.map((a) => (
                  <View key={a} className="rounded-full bg-soft px-3 py-1.5">
                    <Text className="font-jk-600 text-[13px] text-fg">{a}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {l.property.latitude != null && l.property.longitude != null ? (
            <View className="gap-2">
              <Text className="font-jk-800 text-[17px] text-fg">Where it is</Text>
              <Text className="font-jk-500 text-[13px] text-muted">The circle shows the area. The owner shares the exact address once you&apos;re in touch.</Text>
              {/* Not touchable, so the page still scrolls over it. */}
              <View pointerEvents="none" className="h-48 overflow-hidden rounded-card border border-border">
                <LeafletMap mode="area" center={{ latitude: l.property.latitude, longitude: l.property.longitude, zoom: 14 }} />
              </View>
            </View>
          ) : null}

          {l.houseRules.length ? (
            <View className="gap-2">
              <Text className="font-jk-800 text-[17px] text-fg">House rules</Text>
              {l.houseRules.map((r) => (
                <Text key={r} className="font-jk-500 text-[15px] text-fg">
                  • {r}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View className="flex-row items-center gap-4 border-t border-border bg-card px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <View>
          <Text className="font-jk-800 text-[22px] text-fg">{formatINR(l.rentPaise ?? 0)}</Text>
          <Text className="font-jk-600 text-[13px] text-muted">per month</Text>
        </View>
        {mine ? (
          <View className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-good-bg">
            <CircleCheck size={20} color={p.good} />
            <Text className="font-jk-700 text-[16px] text-good">Enquiry sent</Text>
          </View>
        ) : (
          <Button className="flex-1" icon={MessageCircle} title="Send enquiry" disabled={!open} onPress={() => setEnquiring(true)} />
        )}
      </View>

      <EnquirySheet listing={l} visible={enquiring} onClose={() => setEnquiring(false)} />
    </View>
  );
}

/** My HomeTrust score next to the owner's minimum. */
function ScoreMatch({ minScore }: { minScore: number | null }) {
  const p = usePalette();
  const s = useMyScore().data;
  if (!minScore && !s) return null;
  const meets = !!s && (minScore == null || s.score >= minScore);
  return (
    <View className="flex-row gap-3 rounded-2xl bg-accent px-4 py-3.5">
      <ShieldCheck size={18} color={p.accentFg} />
      <View className="flex-1 gap-0.5">
        <Text className="font-jk-700 text-[14px] text-accent-fg">{minScore ? `Owner asks for a HomeTrust score of ${minScore}+` : "No minimum HomeTrust score"}</Text>
        <Text className="font-jk-500 text-[13px] text-muted">
          {!s
            ? "Your score shows here once it's ready."
            : minScore == null
              ? `Your score is ${s.score}. You can share it when you enquire.`
              : meets
                ? `Your score is ${s.score}, which meets it. Share it when you enquire so the owner can see.`
                : `Your score is ${s.score}, ${minScore - s.score} below. You can still enquire and offer a higher deposit or a guarantor.`}
        </Text>
      </View>
    </View>
  );
}

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

function EnquirySheet({ listing: l, visible, onClose }: { listing: ListingDTO; visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const score = useMyScore().data;
  const first = l.owner.name.split(" ")[0];
  const [message, setMessage] = useState("Hi, I'm interested in this home. When can I visit?");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [moveIn, setMoveIn] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const [offer, setOffer] = useState<"" | "HIGHER_DEPOSIT" | "GUARANTOR">("");
  const [offerNote, setOfferNote] = useState("");
  const [errors, setErrors] = useState<{ message?: string; phone?: string }>({});
  const [done, setDone] = useState(false);
  const send = useSendEnquiry(l.id, () => setDone(true));
  const below = l.minScore != null && !!score && score.score < l.minScore;
  const [today] = useState(() => Date.now());

  // Move-in choices: when it's available, then two weeks and a month after (never before today).
  const from = new Date(Math.max(new Date(`${l.availableFrom.slice(0, 10)}T00:00:00Z`).getTime(), today));
  const moveIns = [iso(from), iso(new Date(from.getTime() + 14 * DAY)), iso(new Date(from.getTime() + 30 * DAY))];

  function submit() {
    const e: typeof errors = {};
    const ph = phone.replace(/[\s-]/g, "");
    if (message.trim().length < 5) e.message = "Write a short message (at least 5 characters)";
    if (ph && !/^(\+91)?[6-9]\d{9}$/.test(ph)) e.phone = "Enter a 10-digit Indian mobile number, or leave it empty";
    setErrors(e);
    if (e.message || e.phone) return;
    send.mutate({
      message: message.trim(),
      phone: ph || undefined,
      moveInDate: moveIn ?? undefined,
      shareScore: share,
      offerKind: below && offer ? offer : undefined,
      offerNote: below && offer && offerNote.trim() ? offerNote.trim() : undefined,
    });
  }

  function close() {
    onClose();
    if (done) setDone(false);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={close} accessibilityLabel="Close" />
        <View className="max-h-[88%] rounded-t-hero bg-card" style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="items-center pb-1 pt-3">
            <View className="h-1.5 w-12 rounded-full bg-border" />
          </View>
          {done ? (
            <View className="items-center gap-3 px-6 py-8">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-good-bg">
                <CircleCheck size={32} color={p.good} />
              </View>
              <Text className="font-jk-800 text-[20px] text-fg">Sent to {first}</Text>
              <Text className="text-center font-jk-500 text-[15px] text-muted">{`They have your message${share ? " and your HomeTrust score" : ""}. You'll hear back in the app.`}</Text>
              <Button className="mt-2 self-stretch" title="Done" onPress={close} />
            </View>
          ) : (
            <ScrollView contentContainerClassName="gap-4 px-5 pb-2 pt-2" keyboardShouldPersistTaps="handled">
              <View className="gap-0.5">
                <Text className="font-jk-800 text-[22px] text-fg">Enquire with {first}</Text>
                <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={1}>
                  {l.title} · {formatINR(l.rentPaise ?? 0)}/mo
                </Text>
              </View>

              <View className="gap-2">
                <Text className="font-jk-700 text-[14px] text-fg">Message</Text>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  maxLength={2000}
                  placeholderTextColor={p.muted}
                  className={`min-h-24 rounded-field border bg-card px-4 py-3 font-jk-500 text-[16px] text-fg ${errors.message ? "border-bad" : "border-input"}`}
                  style={{ textAlignVertical: "top" }}
                />
                {errors.message ? <Text className="font-jk-600 text-[13px] text-bad">{errors.message}</Text> : null}
              </View>

              <View className="gap-2">
                <Text className="font-jk-700 text-[14px] text-fg">Move-in (optional)</Text>
                <View className="flex-row flex-wrap gap-2">
                  {moveIns.map((d) => (
                    <Pressable
                      key={d}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: moveIn === d }}
                      onPress={() => setMoveIn(moveIn === d ? null : d)}
                      className={`rounded-full border px-3.5 py-2 ${moveIn === d ? "border-primary bg-accent" : "border-border bg-card"}`}
                    >
                      <Text className={`font-jk-700 text-[14px] ${moveIn === d ? "text-accent-fg" : "text-fg"}`}>{longDate(d)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <TextField label="Mobile (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="98xxxxxxxx" maxLength={14} error={errors.phone} />

              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: share }}
                onPress={() => setShare((v) => !v)}
                className="flex-row gap-3 rounded-2xl bg-accent px-4 py-3.5"
              >
                {share ? <SquareCheck size={22} color={p.primary} /> : <Square size={22} color={p.muted} />}
                <View className="flex-1 gap-1">
                  <Text className="font-jk-700 text-[15px] text-fg">Share my HomeTrust score{score ? ` (${score.score})` : ""}</Text>
                  <Text className="font-jk-500 text-[13px] text-muted">
                    {l.minScore ? "Optional, though this owner asks for a minimum score. " : "Optional. "}
                    {first} sees your score, your score in each category and a summary of your rental history for this enquiry only. Not the events behind it, your documents
                    or your income. They keep today&apos;s score even if you stop sharing.
                  </Text>
                </View>
              </Pressable>

              {below ? (
                <View className="gap-2.5 rounded-2xl border border-border p-3.5">
                  <Text className="font-jk-700 text-[14px] text-fg">Below the minimum? Offer something instead (optional)</Text>
                  <View className="flex-row gap-2">
                    {(
                      [
                        ["", "Nothing"],
                        ["HIGHER_DEPOSIT", "Higher deposit"],
                        ["GUARANTOR", "A guarantor"],
                      ] as const
                    ).map(([v, t]) => (
                      <Pressable
                        key={v}
                        onPress={() => setOffer(v)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: offer === v }}
                        className={`rounded-full border px-3.5 py-2 ${offer === v ? "border-primary bg-accent" : "border-border bg-card"}`}
                      >
                        <Text className={`font-jk-700 text-[13px] ${offer === v ? "text-accent-fg" : "text-fg"}`}>{t}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {offer ? (
                    <TextInput
                      value={offerNote}
                      onChangeText={setOfferNote}
                      maxLength={500}
                      placeholder={offer === "GUARANTOR" ? "Who would stand guarantor (e.g. my father, salaried)" : "e.g. 3 months' rent as deposit instead of 2"}
                      placeholderTextColor={p.muted}
                      className="h-12 rounded-field border border-input px-4 font-jk-500 text-[15px] text-fg"
                    />
                  ) : null}
                </View>
              ) : null}

              {send.error ? <Banner tone="bad">{send.error.message}</Banner> : null}
              <Button icon={Send} title="Send enquiry" loading={send.isPending} onPress={submit} />
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
