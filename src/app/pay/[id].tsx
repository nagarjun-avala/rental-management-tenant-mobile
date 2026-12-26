import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { CircleCheck, ChevronLeft, ChevronRight, Copy, ImagePlus, Info, QrCode, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { formatINR, UTR_RE } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { MAX_PROOF_BYTES, UPI_APPS, upiQuery, useReportUpiPayment, type PickedFile } from "@/lib/billing";
import { invoiceTitle } from "@/lib/format";
import { useInvoice } from "@/lib/queries";
import { usePalette } from "@/theme/colors";

/** Pay by UPI straight to the owner, then send the receipt and UTR for them to confirm (no payment gateway). */
export default function PayByUpi() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const invoice = useInvoice(id);
  const i = invoice.data;
  const [proof, setProof] = useState<PickedFile | null>(null);
  const [utr, setUtr] = useState("");
  const [errors, setErrors] = useState<{ utr?: string; proof?: string; form?: string }>({});
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const report = useReportUpiPayment(i, () => {
    Alert.alert("Sent to your owner", "It counts once they confirm they received it.");
    router.back();
  });

  const amount = i ? i.outstandingPaise - i.pendingPaise : 0;
  const query = i?.upi ? upiQuery(i.upi.payeeId, i.upi.payeeName, amount, `Rent ${i.number}`) : "";

  async function openApp(scheme: string, name: string) {
    try {
      await Linking.openURL(`${scheme}${query}`);
    } catch {
      Alert.alert(`Couldn't open ${name}`, "It may not be installed. Try another app, or show the QR code and scan it from another phone.");
    }
  }

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const type = a.mimeType ?? "image/jpeg";
    const size = a.fileSize ?? 0;
    if (size > MAX_PROOF_BYTES) return setErrors({ proof: "The screenshot must be under 5 MB" });
    setErrors({});
    setProof({ uri: a.uri, name: a.fileName ?? "receipt.jpg", type, size });
  }

  function submit() {
    const ref = utr.replace(/\s/g, "");
    const e: typeof errors = {};
    if (!UTR_RE.test(ref)) e.utr = "Enter the 12-digit UPI reference (UTR) from your UPI app's payment details";
    if (!proof) e.proof = "Attach a screenshot of the payment";
    setErrors(e);
    if (e.utr || e.proof || !proof) return;
    report.mutate({ amountPaise: amount, reference: ref, proof });
  }

  const formError = errors.form ?? (report.error ? (report.error instanceof ApiError || report.error instanceof Error ? report.error.message : "Something went wrong") : undefined);

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
          <Text className="flex-1 font-jk-800 text-[20px] text-fg" numberOfLines={1}>
            {i ? (i.kind === "DEPOSIT" ? "Pay security deposit" : `Pay ${invoiceTitle(i)}`) : "Pay rent"}
          </Text>
        </View>
        <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled">
          {invoice.isLoading ? (
            <Skeleton className="h-40 rounded-card" />
          ) : !i || !i.upi || amount <= 0 ? (
            <Banner tone="bad">{!i ? "Couldn't load this invoice." : amount <= 0 ? "Nothing left to pay on this invoice." : "Your owner hasn't added a UPI ID yet."}</Banner>
          ) : (
            <>
              <Card className="items-center py-6">
                <Text className="font-jk-600 text-[14px] text-muted">Amount</Text>
                <Text className="mt-1 font-jk-800 text-[40px] tracking-tight text-fg">{formatINR(amount)}</Text>
                <View className="mt-3 flex-row items-center gap-2">
                  <Avatar name={i.upi.payeeName} size={32} />
                  <Text className="font-jk-700 text-[15px] text-fg">{i.upi.payeeName}</Text>
                  <Pressable
                    accessibilityLabel="Copy UPI ID"
                    hitSlop={8}
                    onPress={async () => {
                      await Clipboard.setStringAsync(i.upi!.payeeId);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="flex-row items-center gap-1.5"
                  >
                    <Text className="font-jk-500 text-[14px] text-muted">· {copied ? "Copied" : i.upi.payeeId}</Text>
                    <Copy size={16} color={p.primary} />
                  </Pressable>
                </View>
              </Card>

              <Text className="mb-3 ml-1 mt-6 font-jk-800 text-[15px] text-fg">Step 1 · Pay in your UPI app</Text>
              <Card className="p-4">
                <View className="flex-row justify-between">
                  {UPI_APPS.map((a) => (
                    <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Pay with ${a.name}`} onPress={() => openApp(a.scheme, a.name)} className="w-[72px] items-center gap-2 active:opacity-80">
                      <View className={`h-14 w-14 items-center justify-center rounded-2xl ${a.bg}`}>
                        <Text style={{ color: a.color }} className="font-jk-800 text-[20px]">
                          {a.letter}
                        </Text>
                      </View>
                      <Text className="font-jk-600 text-[13px] text-fg">{a.name}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable onPress={() => setQrOpen(true)} className="mt-4 flex-row items-center gap-3 border-t border-border pt-4 active:opacity-80">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
                    <QrCode size={20} color={p.accentFg} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-jk-700 text-[15px] text-fg">Show QR code</Text>
                    <Text className="font-jk-500 text-[13px] text-muted">Scan from another phone. The amount is filled in.</Text>
                  </View>
                  <ChevronRight size={20} color={p.muted} />
                </Pressable>
              </Card>
              <Text className="mx-1 mt-2 font-jk-500 text-[12px] text-muted">Check that your UPI app shows {i.upi.payeeName} before you pay.</Text>

              <Text className="mb-3 ml-1 mt-6 font-jk-800 text-[15px] text-fg">Step 2 · Upload your payment proof</Text>
              <Card className="gap-4 p-4">
                {proof ? (
                  <View className="flex-row items-center gap-3">
                    <Image source={{ uri: proof.uri }} className="h-20 w-16 rounded-xl bg-soft" />
                    <View className="flex-1 gap-1">
                      <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
                        {proof.name}
                      </Text>
                      <Text className="font-jk-500 text-[13px] text-muted">{proof.size ? `${Math.round(proof.size / 1024)} KB` : "Screenshot"}</Text>
                      <Pill tone="good">Ready</Pill>
                    </View>
                    <Pressable accessibilityLabel="Remove screenshot" hitSlop={10} onPress={() => setProof(null)}>
                      <X size={20} color={p.muted} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={pick} className={`items-center gap-2 rounded-2xl border border-dashed py-6 active:opacity-80 ${errors.proof ? "border-bad" : "border-input"}`}>
                    <ImagePlus size={26} color={p.primary} />
                    <Text className="font-jk-700 text-[15px] text-fg">Choose payment screenshot</Text>
                    <Text className="font-jk-500 text-[12px] text-muted">JPG or PNG, up to 5 MB</Text>
                  </Pressable>
                )}
                {errors.proof ? <Text className="-mt-2 font-jk-600 text-[13px] text-bad">{errors.proof}</Text> : null}
                <TextField label="UPI reference (UTR)" value={utr} onChangeText={setUtr} error={errors.utr} keyboardType="number-pad" maxLength={14} placeholder="12 digits, e.g. 433912345678" />
              </Card>

              <View className="mx-1 mt-3 flex-row items-center gap-2">
                <Info size={15} color={p.muted} />
                <Text className="flex-1 font-jk-500 text-[13px] text-muted">Counts once {i.upi.payeeName} confirms they received it.</Text>
              </View>
              {formError ? (
                <View className="mt-3">
                  <Banner tone="bad">{formError}</Banner>
                </View>
              ) : null}
              <Button className="mt-5" title="Send proof to owner" loading={report.isPending} onPress={submit} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={qrOpen} transparent animationType="fade" onRequestClose={() => setQrOpen(false)}>
        <Pressable className="flex-1 items-center justify-center bg-black/60 px-8" onPress={() => setQrOpen(false)}>
          <View className="w-full items-center gap-4 rounded-hero bg-card p-6">
            <Text className="font-jk-800 text-[18px] text-fg">Scan to pay {formatINR(amount)}</Text>
            <View className="rounded-2xl bg-white p-3">{query ? <QRCode value={`upi://pay?${query}`} size={220} /> : null}</View>
            <View className="flex-row items-center gap-2">
              <CircleCheck size={16} color={p.good} />
              <Text className="font-jk-600 text-[13px] text-muted">Pays {i?.upi?.payeeName} directly</Text>
            </View>
            <Button variant="secondary" title="Close" onPress={() => setQrOpen(false)} className="w-full" />
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}
