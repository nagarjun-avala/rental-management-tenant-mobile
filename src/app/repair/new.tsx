import { router } from "expo-router";
import { Camera, ChevronLeft, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { TICKET_CATEGORIES, TICKET_SLA, maintenanceLabel, type TicketCategory, type TicketUrgency } from "@/contracts";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, IconButton, Screen, TextField } from "@/components/ui";
import { useHomeLease } from "@/lib/queries";
import { CATEGORY_UI, MAX_PHOTO_BYTES, URGENCY_ORDER, useCreateTicket } from "@/lib/repairs";
import { pickImages, type PickedFile } from "@/lib/upload";
import { usePalette } from "@/theme/colors";

const MAX_PHOTOS = 6;

export default function NewRepair() {
  const p = usePalette();
  const lease = useHomeLease();
  const home = lease.home;
  const [category, setCategory] = useState<TicketCategory | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<TicketUrgency>("NORMAL");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [errors, setErrors] = useState<{ category?: string; title?: string; photos?: string }>({});
  const create = useCreateTicket((t, photoError) => {
    router.replace(`/repair/${t.id}`);
    if (photoError) Alert.alert("Request sent, but a photo didn't upload", `${photoError} Add it again from the request.`);
  });

  async function addPhotos() {
    const picked = await pickImages(MAX_PHOTOS - photos.length);
    const tooBig = picked.filter((f) => f.size > MAX_PHOTO_BYTES);
    setErrors((e) => ({ ...e, photos: tooBig.length ? "Each photo must be under 10 MB" : undefined }));
    setPhotos((cur) => [...cur, ...picked.filter((f) => f.size <= MAX_PHOTO_BYTES)].slice(0, MAX_PHOTOS));
  }

  function submit() {
    const e: typeof errors = {};
    if (!category) e.category = "Pick what needs fixing";
    if (title.trim().length < 3) e.title = "Add a short title, e.g. Bathroom tap leaking";
    setErrors(e);
    if (e.category || e.title || !category || !home) return;
    create.mutate({ input: { leaseId: home.id, category, urgency, title: title.trim(), description: description.trim() }, photos });
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
          <Text className="flex-1 font-jk-800 text-[20px] text-fg">New repair request</Text>
        </View>

        {lease.isLoading ? (
          <View className="px-5">
            <Skeleton className="h-60 rounded-card" />
          </View>
        ) : !home ? (
          <View className="px-5">
            <Banner tone="bad">You can raise repairs once you accept a lease.</Banner>
          </View>
        ) : (
          <ScrollView contentContainerClassName="px-5 pb-6 gap-5" keyboardShouldPersistTaps="handled">
            <View className="gap-3">
              <Text className="font-jk-700 text-[14px] text-fg">What needs fixing?</Text>
              <View className="flex-row flex-wrap justify-between gap-y-2.5">
                {TICKET_CATEGORIES.map((c) => {
                  const ui = CATEGORY_UI[c];
                  const Icon = ui.icon;
                  const on = category === c;
                  return (
                    <Pressable
                      key={c}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={maintenanceLabel(c)}
                      onPress={() => {
                        setCategory(c);
                        setErrors((e) => ({ ...e, category: undefined }));
                      }}
                      className={`w-[23.5%] items-center gap-1.5 rounded-2xl border py-3.5 active:opacity-80 ${on ? "border-primary bg-accent" : "border-border bg-card"}`}
                    >
                      <Icon size={22} color={on ? p.primary : p.fg} />
                      <Text className={`font-jk-700 text-[12px] ${on ? "text-accent-fg" : "text-fg"}`}>{ui.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.category ? <Text className="font-jk-600 text-[13px] text-bad">{errors.category}</Text> : null}
            </View>

            <TextField label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Bathroom tap leaking" maxLength={120} error={errors.title} />

            <View className="gap-2">
              <Text className="font-jk-700 text-[14px] text-fg">Describe the problem</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What's wrong, since when, and where exactly"
                placeholderTextColor={p.muted}
                multiline
                maxLength={2000}
                className="min-h-24 rounded-field border border-input bg-card px-4 py-3 font-jk-500 text-[16px] text-fg"
                style={{ textAlignVertical: "top" }}
              />
            </View>

            <View className="gap-2">
              <Text className="font-jk-700 text-[14px] text-fg">How urgent?</Text>
              <View className="flex-row rounded-2xl bg-soft p-1">
                {URGENCY_ORDER.map((u) => (
                  <Pressable
                    key={u}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: urgency === u }}
                    onPress={() => setUrgency(u)}
                    className={`flex-1 items-center rounded-xl py-2.5 ${urgency === u ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
                  >
                    <Text className={`font-jk-700 text-[14px] ${urgency === u ? (u === "URGENT" ? "text-bad" : "text-fg") : "text-muted"}`}>{maintenanceLabel(u)}</Text>
                  </Pressable>
                ))}
              </View>
              <Text className="mx-1 font-jk-500 text-[12px] text-muted">
                {TICKET_SLA[urgency].examples}. Fix within {fixWithin(TICKET_SLA[urgency].resolveHours)}.
              </Text>
            </View>

            <View className="gap-2">
              <Text className="font-jk-700 text-[14px] text-fg">Photos</Text>
              <View className="flex-row flex-wrap gap-2.5">
                {photos.map((f, i) => (
                  <View key={f.uri}>
                    <Image source={{ uri: f.uri }} className="h-24 w-24 rounded-2xl bg-soft" />
                    <Pressable
                      accessibilityLabel="Remove photo"
                      hitSlop={8}
                      onPress={() => setPhotos((cur) => cur.filter((_, j) => j !== i))}
                      className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full bg-navy/70"
                    >
                      <X size={16} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add photos"
                    onPress={addPhotos}
                    className="h-24 w-24 items-center justify-center gap-1 rounded-2xl border border-dashed border-input active:opacity-80"
                  >
                    <Camera size={22} color={p.muted} />
                    <Text className="font-jk-600 text-[13px] text-muted">Add</Text>
                  </Pressable>
                ) : null}
              </View>
              <Text className="mx-1 font-jk-500 text-[12px] text-muted">{errors.photos ?? "Photos help your owner send the right person (up to 6)."}</Text>
            </View>

            {create.error ? <Banner tone="bad">{create.error.message}</Banner> : null}
            <Button title={`Send to ${home.owner.name.split(" ")[0]}`} loading={create.isPending} onPress={submit} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function fixWithin(hours: number) {
  return hours < 72 ? `${hours} hours` : `${Math.round(hours / 24)} days`;
}
