import { router } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Check, ChevronLeft, IdCard, ImagePlus, IndianRupee, Lock, Plus, Users, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { KYC_DOC_INFO, PAN_RE, formatINR, type KycDocType, type KycDocumentDTO, type KycStepDTO, type ReferenceDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Pill, type Tone } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { useAddReference, useKyc, useRemoveReference, useUploadKyc, useWithdrawKyc } from "@/lib/account";
import { shortDate } from "@/lib/format";
import { pickImages, type PickedFile } from "@/lib/upload";
import { usePalette } from "@/theme/colors";

const STEP_UI: Record<KycStepDTO["key"], { icon: LucideIcon; hint: string; types: KycDocType[] }> = {
  ID: { icon: IdCard, hint: "Aadhaar, PAN or passport", types: ["ID_PAN", "ID_AADHAAR", "ID_PASSPORT"] },
  INCOME: { icon: IndianRupee, hint: "Salary slip, ITR or offer letter · boosts affordability", types: ["INCOME_PROOF", "EMPLOYER_LETTER"] },
  REFERENCES: { icon: Users, hint: "A past owner or employer vouches for you", types: [] },
  PAN: { icon: IdCard, hint: "", types: ["ID_PAN"] },
  OWNERSHIP: { icon: IdCard, hint: "", types: [] },
};

const STATUS: Record<KycStepDTO["status"], { label: string; tone: Tone }> = {
  DONE: { label: "Done", tone: "good" },
  PENDING: { label: "In review", tone: "warn" },
  REJECTED: { label: "Try again", tone: "bad" },
  TODO: { label: "Add", tone: "accent" },
};

export default function Verification() {
  const p = usePalette();
  const kyc = useKyc();
  const k = kyc.data;
  const [upload, setUpload] = useState<KycStepDTO["key"] | null>(null);
  const [addingRef, setAddingRef] = useState(false);
  const withdraw = useWithdrawKyc();
  const removeRef = useRemoveReference();

  const steps = k?.steps ?? [];
  const done = steps.filter((s) => s.status === "DONE").length;
  const docsFor = (key: KycStepDTO["key"]) => (k?.documents ?? []).filter((d) => STEP_UI[key].types.includes(d.type));

  function openStep(s: KycStepDTO) {
    if (s.key === "REFERENCES") return setAddingRef(true);
    if (s.status === "TODO" || s.status === "REJECTED") setUpload(s.key);
  }

  function confirmWithdraw(d: KycDocumentDTO) {
    Alert.alert(`Withdraw your ${d.label}?`, "You can send another one after.", [
      { text: "Keep it", style: "cancel" },
      { text: "Withdraw", style: "destructive", onPress: () => withdraw.mutate(d.id) },
    ]);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Verification</Text>
      </View>
      <ScrollView contentContainerClassName="gap-5 px-5 pb-8">
        {kyc.isLoading ? (
          <>
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </>
        ) : !k ? (
          <Banner tone="bad">{"Couldn't load your verification."}</Banner>
        ) : (
          <>
            <View className="gap-3 rounded-card bg-accent p-5">
              <Text className="font-jk-800 text-[18px] text-fg">
                {done} of {steps.length} done
              </Text>
              <View className="h-2.5 overflow-hidden rounded-full bg-card">
                <View className="h-full rounded-full bg-primary" style={{ width: `${steps.length ? (done / steps.length) * 100 : 0}%` }} />
              </View>
              <Text className="font-jk-600 text-[13px] text-muted">Verified tenants stand out to owners, and each step adds to your HomeTrust score.</Text>
            </View>

            <Card flush>
              {steps.map((s, i) => {
                const ui = STEP_UI[s.key];
                const Icon = ui.icon;
                const st = STATUS[s.status];
                const docs = docsFor(s.key);
                const approved = docs.find((d) => d.status === "APPROVED");
                const pending = docs.find((d) => d.status === "PENDING");
                const sub =
                  s.status === "DONE" && approved
                    ? `${approved.label}${approved.last4 ? ` ···· ${approved.last4}` : ""}${approved.reviewedAt ? ` · approved ${shortDate(approved.reviewedAt)}` : ""}`
                    : s.status === "PENDING" && pending
                      ? `Sent ${shortDate(pending.createdAt)} · we review within a day`
                      : s.status === "REJECTED"
                        ? (s.note ?? "Not accepted. Upload a clearer one.")
                        : (s.note ?? ui.hint);
                return (
                  <Pressable key={s.key} onPress={() => openStep(s)} className={`flex-row items-center gap-3.5 px-4 py-4 active:opacity-80 border-border ${i ? "border-t" : ""}`}>
                    <View className={`h-12 w-12 items-center justify-center rounded-2xl ${s.status === "DONE" ? "bg-good-bg" : s.status === "PENDING" ? "bg-warn-bg" : "bg-accent"}`}>
                      <Icon size={22} color={s.status === "DONE" ? p.good : s.status === "PENDING" ? p.warn : p.accentFg} />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="font-jk-700 text-[16px] text-fg">{s.label}</Text>
                      <Text className={`font-jk-500 text-[13px] ${s.status === "REJECTED" ? "text-bad" : "text-muted"}`}>{sub}</Text>
                      {pending ? (
                        <Pressable hitSlop={6} onPress={() => confirmWithdraw(pending)}>
                          <Text className="mt-0.5 font-jk-700 text-[13px] text-primary">Withdraw</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <View className="flex-row items-center gap-1 rounded-full">
                      {s.status === "DONE" ? <Check size={14} color={p.good} /> : null}
                      <Pill tone={st.tone}>{s.key === "REFERENCES" && s.status !== "DONE" && s.status !== "PENDING" ? "Add" : st.label}</Pill>
                    </View>
                  </Pressable>
                );
              })}
            </Card>

            {k.role === "TENANT" ? (
              <View className="gap-3">
                <View className="flex-row items-center justify-between px-1">
                  <Text className="font-jk-800 text-[18px] text-fg">References</Text>
                  {k.references.filter((r) => r.status !== "DECLINED").length < 2 ? (
                    <Pressable hitSlop={8} onPress={() => setAddingRef(true)}>
                      <Text className="font-jk-700 text-[15px] text-primary">Add</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Card flush>
                  {k.references.map((r, i) => (
                    <View key={r.id} className={`flex-row items-center gap-3.5 px-4 py-3.5 border-border ${i ? "border-t" : ""}`}>
                      <Avatar name={r.name} size={44} />
                      <View className="flex-1">
                        <Text className="font-jk-700 text-[16px] text-fg">{r.name}</Text>
                        <Text className="font-jk-500 text-[13px] text-muted">{r.relation}</Text>
                        {r.status === "WAITING" ? (
                          <Pressable hitSlop={6} onPress={() => removeRef.mutate(r.id)}>
                            <Text className="mt-0.5 font-jk-700 text-[13px] text-primary">Remove</Text>
                          </Pressable>
                        ) : null}
                      </View>
                      <Pill tone={r.status === "CONFIRMED" ? "good" : r.status === "DECLINED" ? "bad" : "warn"}>
                        {r.status === "CONFIRMED" ? "Vouched" : r.status === "DECLINED" ? "Declined" : "Waiting"}
                      </Pill>
                    </View>
                  ))}
                  {k.references.filter((r) => r.status !== "DECLINED").length < 2 ? (
                    <Pressable onPress={() => setAddingRef(true)} className={`flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-80 border-border ${k.references.length ? "border-t" : ""}`}>
                      <View className="h-11 w-11 items-center justify-center rounded-2xl border border-dashed border-input">
                        <Plus size={20} color={p.muted} />
                      </View>
                      <View className="flex-1">
                        <Text className="font-jk-700 text-[16px] text-fg">{k.references.length ? "Add a second reference" : "Add a reference"}</Text>
                        <Text className="font-jk-500 text-[13px] text-muted">You send them a short link to vouch for you</Text>
                      </View>
                    </Pressable>
                  ) : null}
                </Card>
              </View>
            ) : null}

            <View className="flex-row gap-2 px-1">
              <Lock size={14} color={p.muted} />
              <Text className="flex-1 font-jk-500 text-[12px] text-muted">We keep only the last 4 characters of your PAN and Aadhaar. Documents are seen by HomeLedger reviewers only.</Text>
            </View>
          </>
        )}
      </ScrollView>

      <UploadSheet step={upload} onClose={() => setUpload(null)} />
      <ReferenceSheet visible={addingRef} onClose={() => setAddingRef(false)} />
    </Screen>
  );
}

function UploadSheet({ step, onClose }: { step: KycStepDTO["key"] | null; onClose: () => void }) {
  const p = usePalette();
  const types = step ? STEP_UI[step].types : [];
  const [type, setType] = useState<KycDocType | null>(null);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [number, setNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const t = type ?? types[0];
  const send = useUploadKyc(() => {
    onClose();
    Alert.alert("Sent for review", "We usually check documents within a day. You'll get a notification.");
  });

  function reset() {
    setType(null);
    setFile(null);
    setNumber("");
    setError(null);
    send.reset();
  }

  async function pick() {
    const [f] = await pickImages(1);
    if (f) setFile(f);
  }

  function submit() {
    if (!t) return;
    const v = number.trim().toUpperCase();
    if (!file) return setError("Add a photo of the document");
    if (t === "ID_PAN" && !PAN_RE.test(v)) return setError("Enter your PAN, e.g. ABCDE1234F");
    if ((t === "ID_AADHAAR" || t === "ID_PASSPORT") && !/^[0-9A-Z]{4}$/.test(v)) return setError("Enter the last 4 characters");
    const rupees = Number(number.replace(/[^\d]/g, ""));
    if ((t === "INCOME_PROOF" || t === "EMPLOYER_LETTER") && !(rupees > 0)) return setError("Enter your monthly income in rupees");
    setError(null);
    send.mutate({
      type: t,
      file,
      ...(t === "ID_PAN" ? { pan: v } : {}),
      ...(t === "ID_AADHAAR" || t === "ID_PASSPORT" ? { last4: v } : {}),
      ...(t === "INCOME_PROOF" || t === "EMPLOYER_LETTER" ? { monthlyIncomePaise: rupees * 100 } : {}),
    });
  }

  const field =
    t === "ID_PAN"
      ? { label: "PAN", placeholder: "ABCDE1234F", max: 10, keyboard: "default" as const }
      : t === "ID_AADHAAR" || t === "ID_PASSPORT"
        ? { label: "Last 4 characters", placeholder: t === "ID_AADHAAR" ? "e.g. 4821" : "e.g. 567K", max: 4, keyboard: "default" as const }
        : { label: "Monthly income (₹)", placeholder: "e.g. 85000", max: 10, keyboard: "number-pad" as const };
  const rupees = Number(number.replace(/[^\d]/g, ""));

  return (
    <Modal visible={!!step} transparent animationType="slide" onRequestClose={onClose} onShow={reset}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <ScrollView className="max-h-[85%] rounded-t-hero bg-card" contentContainerClassName="gap-4 px-5 pb-10 pt-5" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-800 text-[20px] text-fg">{step === "INCOME" ? "Add income proof" : "Add a government ID"}</Text>
          <View className="flex-row flex-wrap gap-2">
            {types.map((x) => (
              <Pressable
                key={x}
                onPress={() => {
                  setType(x);
                  setNumber("");
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: t === x }}
                className={`rounded-full border px-3.5 py-2 ${t === x ? "border-primary bg-accent" : "border-border bg-card"}`}
              >
                <Text className={`font-jk-700 text-[14px] ${t === x ? "text-accent-fg" : "text-fg"}`}>{KYC_DOC_INFO[x].label}</Text>
              </Pressable>
            ))}
          </View>
          {t ? <Text className="font-jk-500 text-[13px] text-muted">{KYC_DOC_INFO[t].hint}</Text> : null}

          {file ? (
            <View className="flex-row items-center gap-3">
              <Image source={{ uri: file.uri }} className="h-20 w-28 rounded-xl bg-soft" />
              <Text className="flex-1 font-jk-600 text-[14px] text-fg" numberOfLines={1}>
                {file.name}
              </Text>
              <Pressable hitSlop={10} accessibilityLabel="Remove photo" onPress={() => setFile(null)}>
                <X size={20} color={p.muted} />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={pick} className="items-center gap-2 rounded-2xl border border-dashed border-input py-6 active:opacity-80">
              <ImagePlus size={26} color={p.primary} />
              <Text className="font-jk-700 text-[15px] text-fg">Choose a photo of the document</Text>
              <Text className="font-jk-500 text-[12px] text-muted">JPG or PNG, up to 10 MB. PDFs on the website.</Text>
            </Pressable>
          )}

          <TextField
            label={field.label}
            value={number}
            onChangeText={setNumber}
            placeholder={field.placeholder}
            maxLength={field.max}
            autoCapitalize="characters"
            keyboardType={field.keyboard}
          />
          {(t === "INCOME_PROOF" || t === "EMPLOYER_LETTER") && rupees > 0 ? <Text className="-mt-2 font-jk-500 text-[13px] text-muted">{formatINR(rupees * 100)} a month</Text> : null}

          {error || send.error ? <Banner tone="bad">{error ?? send.error?.message}</Banner> : null}
          <Button title="Send for review" loading={send.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ReferenceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [contact, setContact] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = useAddReference(async (r: ReferenceDTO) => {
    onClose();
    if (r.confirmUrl)
      await Share.share({ message: `Hi ${r.name.split(" ")[0]}, could you vouch for me as a tenant on HomeLedger? It takes a minute: ${r.confirmUrl}` }).catch(() => undefined);
  });

  function reset() {
    setName("");
    setRelation("");
    setContact("");
    setError(null);
    add.reset();
  }

  function submit() {
    const c = contact.trim();
    const isEmail = c.includes("@");
    if (name.trim().length < 2) return setError("Enter their name");
    if (relation.trim().length < 2) return setError("Say how they know you, e.g. Previous owner");
    if (!c) return setError("Add their phone number or email");
    if (!isEmail && !/^[+0-9 -]{8,16}$/.test(c)) return setError("Enter a valid phone number or email");
    setError(null);
    add.mutate({ name: name.trim(), relation: relation.trim(), ...(isEmail ? { email: c } : { phone: c }) });
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={reset}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-hero bg-card px-5 pb-10 pt-5">
          <Text className="font-jk-800 text-[20px] text-fg">Add a reference</Text>
          <Text className="-mt-2 font-jk-500 text-[13px] text-muted">A past owner, employer or someone who can vouch for you. After you add them, send them the link.</Text>
          <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Anil Mehta" maxLength={80} />
          <TextField label="How they know you" value={relation} onChangeText={setRelation} placeholder="e.g. Previous owner, Indiranagar" maxLength={60} />
          <TextField label="Phone or email" value={contact} onChangeText={setContact} placeholder="98xxxxxxxx or name@example.com" autoCapitalize="none" maxLength={160} />
          {error || add.error ? <Banner tone="bad">{error ?? add.error?.message}</Banner> : null}
          <Button title="Add and share link" loading={add.isPending} onPress={submit} />
          <Text className="text-center font-jk-500 text-[12px]" style={{ color: p.muted }}>
            They confirm or decline from the link. Nothing is sent without you.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
