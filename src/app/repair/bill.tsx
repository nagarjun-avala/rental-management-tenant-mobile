import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, IndianRupee, Info, Receipt, User, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { EXPENSE_REVIEW_DAYS, formatINR, rupeesToPaise } from "@/contracts";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { istToday } from "@/lib/billing";
import { shortDate } from "@/lib/format";
import { useHomeLease } from "@/lib/queries";
import { MAX_PHOTO_BYTES, useClaimBill, useLeaseCredit, useTicket } from "@/lib/repairs";
import { pickImages, type PickedFile } from "@/lib/upload";
import { usePalette } from "@/theme/colors";

const DAYS_BACK = 30;

/** Claim a repair you paid for yourself: the owner has 7 days to answer, then it's approved and comes off your rent. */
export default function ClaimBill() {
  const p = usePalette();
  const { ticketId } = useLocalSearchParams<{ ticketId?: string }>();
  const lease = useHomeLease();
  const home = lease.home;
  const ticket = useTicket(ticketId);
  const credit = useLeaseCredit(home?.id);
  // null until typed: shows the ticket's title so the owner sees which repair it was.
  const [typed, setDescription] = useState<string | null>(null);
  const description = typed ?? ticket.data?.title ?? "";
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(istToday());
  const [bill, setBill] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; bill?: string }>({});
  const owner = (ticket.data?.owner.name ?? home?.owner.name ?? "your owner").split(" ")[0];
  const claim = useClaimBill((e) => {
    router.back();
    Alert.alert("Bill sent", `${owner} has ${EXPENSE_REVIEW_DAYS} days to review ${formatINR(e.amountPaise)}. If they don't answer, it's approved and comes off your rent.`);
  });

  const days = useMemo(() => {
    const today = new Date(`${istToday()}T00:00:00Z`).getTime();
    return Array.from({ length: DAYS_BACK }, (_, i) => new Date(today - i * 86_400_000).toISOString().slice(0, 10));
  }, []);

  async function pickBill() {
    const [f] = await pickImages(1);
    if (!f) return;
    if (f.size > MAX_PHOTO_BYTES) return setErrors((e) => ({ ...e, bill: "The bill photo must be under 10 MB" }));
    setErrors((e) => ({ ...e, bill: undefined }));
    setBill(f);
  }

  function submit() {
    const rupees = Number(amount.replace(/[,\s₹]/g, ""));
    const e: typeof errors = {};
    if (description.trim().length < 3) e.description = "Say what was repaired, e.g. Replaced bathroom tap";
    if (!Number.isFinite(rupees) || rupees <= 0) e.amount = "Enter what you paid, in rupees";
    if (!bill) e.bill = "Add a photo of the bill";
    setErrors(e);
    if (e.description || e.amount || !bill || !home) return;
    claim.mutate({
      leaseId: home.id,
      ...(ticketId ? { ticketId } : {}),
      description: description.trim(),
      vendorName: vendor.trim(),
      paidOn,
      amountPaise: rupeesToPaise(rupees),
      bill,
    });
  }

  const cap = credit.data;

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
          <Text className="flex-1 font-jk-800 text-[20px] text-fg">Claim a repair bill</Text>
        </View>

        {lease.isLoading || (ticketId && ticket.isLoading) ? (
          <View className="px-5">
            <Skeleton className="h-72 rounded-card" />
          </View>
        ) : !home ? (
          <View className="px-5">
            <Banner tone="bad">You can claim repair bills while you have a running lease.</Banner>
          </View>
        ) : (
          <ScrollView contentContainerClassName="px-5 pb-6 gap-5" keyboardShouldPersistTaps="handled">
            {ticket.data ? (
              <Card className="flex-row items-center gap-3 px-4 py-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
                  <Receipt size={19} color={p.accentFg} />
                </View>
                <View className="flex-1">
                  <Text className="font-jk-700 text-[14px] text-fg" numberOfLines={1}>
                    {ticket.data.title}
                  </Text>
                  <Text className="font-jk-500 text-[12px] text-muted">{ticket.data.number} · linked to this bill</Text>
                </View>
              </Card>
            ) : null}

            <TextField
              label="What was repaired"
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Replaced bathroom tap"
              maxLength={300}
              error={errors.description}
            />
            <TextField label="Who did it (optional)" icon={User} value={vendor} onChangeText={setVendor} placeholder="e.g. Ravi Plumbing" maxLength={120} />
            <TextField
              label="Amount paid"
              icon={IndianRupee}
              value={amount}
              onChangeText={setAmount}
              placeholder="1,200"
              keyboardType="number-pad"
              maxLength={9}
              error={errors.amount}
            />

            <View className="gap-2.5">
              <Text className="font-jk-700 text-[14px] text-fg">Paid on</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                {days.map((d, i) => (
                  <Pressable
                    key={d}
                    onPress={() => setPaidOn(d)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: paidOn === d }}
                    className={`rounded-full border px-3.5 py-2 ${paidOn === d ? "border-primary bg-accent" : "border-border bg-card"}`}
                  >
                    <Text className={`font-jk-700 text-[14px] ${paidOn === d ? "text-accent-fg" : "text-fg"}`}>{i === 0 ? "Today" : i === 1 ? "Yesterday" : shortDate(d)}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View className="gap-2.5">
              <Text className="font-jk-700 text-[14px] text-fg">Photo of the bill</Text>
              {bill ? (
                <View className="h-40 w-32">
                  <Image source={{ uri: bill.uri }} className="h-40 w-32 rounded-2xl bg-soft" />
                  <Pressable
                    accessibilityLabel="Remove bill"
                    onPress={() => setBill(null)}
                    className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full bg-black/60"
                  >
                    <X size={15} color="#fff" />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={pickBill}
                  className="h-28 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-input bg-card active:opacity-80"
                >
                  <Receipt size={24} color={p.muted} />
                  <Text className="font-jk-600 text-[14px] text-muted">Add bill photo</Text>
                  <Text className="font-jk-500 text-[12px] text-muted">JPG, PNG or WebP, under 10 MB</Text>
                </Pressable>
              )}
              {errors.bill ? <Text className="font-jk-600 text-[13px] text-bad">{errors.bill}</Text> : null}
            </View>

            <View className="flex-row gap-2.5 rounded-2xl bg-soft px-4 py-3">
              <Info size={16} color={p.muted} />
              <Text className="flex-1 font-jk-500 text-[13px] leading-[19px] text-muted">
                {`${owner} has ${EXPENSE_REVIEW_DAYS} days to review it. If they don't answer, it's approved.`}
                {cap ? ` Credit comes off your rent, up to ${formatINR(cap.capPaise)} a month.` : ""}
              </Text>
            </View>

            {claim.error ? <Banner tone="bad">{claim.error.message}</Banner> : null}
            <Button title={`Send bill to ${owner}`} loading={claim.isPending} onPress={submit} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
