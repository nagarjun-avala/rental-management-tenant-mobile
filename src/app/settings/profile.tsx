import { Mail, Phone, UserRound } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { EMAIL_CHANGE_TTL_MINUTES, type UserDTO } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useCancelEmailChange, useEmailChange, useRequestEmailChange, useSaveProfile } from "@/lib/settings";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const first = (e: unknown, field: string) => (e instanceof ApiError ? e.fieldErrors[field]?.[0] : undefined);
const formError = (e: unknown) => (e && !(e instanceof ApiError && Object.keys(e.fieldErrors).length) ? (e as Error).message : null);

export default function ProfileSettings() {
  const user = useSession((s) => s.user);
  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <BackHeader title="Profile and email" fallback="/settings" />
        <ScrollView contentContainerClassName="gap-4 px-5 pb-8" keyboardShouldPersistTaps="handled">
          {user ? <ProfileForm user={user} /> : null}
          {user ? <EmailCard email={user.email} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ProfileForm({ user }: { user: UserDTO }) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [saved, setSaved] = useState(false);
  const save = useSaveProfile();
  const cleanPhone = phone.replace(/[\s-]/g, "");
  const changed = name.trim() !== user.name || cleanPhone !== (user.phone ?? "");

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setSaved(false);
    save.reset();
  };

  return (
    <Card className="gap-4">
      <View className="gap-1">
        <Text className="font-jk-800 text-[17px] text-fg">Profile</Text>
        <Text className="font-jk-500 text-[13px] text-muted">Shown to the owners and tenants you deal with on HomeLedger.</Text>
      </View>
      <TextField label="Full name" icon={UserRound} value={name} onChangeText={edit(setName)} maxLength={80} autoComplete="name" textContentType="name" error={first(save.error, "name")} />
      <TextField
        label="Mobile number"
        icon={Phone}
        value={phone}
        onChangeText={edit(setPhone)}
        keyboardType="phone-pad"
        maxLength={16}
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="98765 43210"
        error={first(save.error, "phone")}
      />
      <Text className="-mt-2 font-jk-500 text-[12px] text-muted">10-digit Indian mobile number. Leave it empty to remove it.</Text>
      {formError(save.error) ? <Banner tone="bad">{formError(save.error)}</Banner> : null}
      {saved ? <Banner>Profile saved.</Banner> : null}
      <Button
        title="Save changes"
        disabled={!changed || name.trim().length < 2}
        loading={save.isPending}
        onPress={() => save.mutate({ name: name.trim(), phone: cleanPhone || null }, { onSuccess: () => setSaved(true) })}
      />
    </Card>
  );
}

function EmailCard({ email }: { email: string }) {
  const p = usePalette();
  const status = useEmailChange();
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const request = useRequestEmailChange(() => {
    setEditing(false);
    setPassword("");
  });
  const cancel = useCancelEmailChange();
  const pending = status.data?.pending;
  const off = status.data && !status.data.emailEnabled;

  function startEditing() {
    setNewEmail(pending?.newEmail ?? "");
    setPassword("");
    request.reset();
    setEditing(true);
  }

  return (
    <Card className="gap-4">
      <View className="gap-1">
        <Text className="font-jk-800 text-[17px] text-fg">Email</Text>
        <Text className="font-jk-500 text-[13px] text-muted">You sign in with this email, and we send your receipts and notices to it.</Text>
      </View>
      <View className="flex-row items-center gap-2.5">
        <Mail size={18} color={p.muted} />
        <Text className="flex-1 font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {email}
        </Text>
      </View>

      {pending && !editing ? (
        <View className="gap-2.5 rounded-2xl bg-info-bg px-4 py-3">
          <Text className="font-jk-600 text-[14px] leading-[20px] text-info">
            We sent a confirmation link to {pending.newEmail}. Open it by {timeOf(pending.expiresAt)} to switch. Until then, keep signing in with {email}.
          </Text>
          <View className="flex-row gap-5">
            <Pressable accessibilityRole="button" onPress={startEditing}>
              <Text className="font-jk-700 text-[14px] text-primary">Send a new link</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={cancel.isPending} onPress={() => cancel.mutate()}>
              <Text className="font-jk-700 text-[14px] text-primary">{cancel.isPending ? "Cancelling…" : "Cancel change"}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {cancel.error ? <Banner tone="bad">{cancel.error.message}</Banner> : null}
      {status.error ? <Banner tone="bad">{status.error.message}</Banner> : null}
      {off ? <Banner>Changing your email needs email sending, which isn&apos;t set up on HomeLedger yet. Contact support if you need it changed.</Banner> : null}

      {editing ? (
        <View className="gap-4">
          <TextField
            label="New email"
            icon={Mail}
            value={newEmail}
            onChangeText={setNewEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            maxLength={254}
            error={first(request.error, "newEmail")}
          />
          <Text className="-mt-2 font-jk-500 text-[12px] text-muted">We&apos;ll email a link to this address. It works for {EMAIL_CHANGE_TTL_MINUTES} minutes.</Text>
          <TextField label="Current password" password value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" error={first(request.error, "currentPassword")} />
          {formError(request.error) ? <Banner tone="bad">{formError(request.error)}</Banner> : null}
          <Button title="Send confirmation link" disabled={!newEmail.trim() || !password} loading={request.isPending} onPress={() => request.mutate({ newEmail: newEmail.trim(), currentPassword: password })} />
          <Button variant="secondary" title="Cancel" onPress={() => setEditing(false)} />
        </View>
      ) : !off ? (
        <Button variant="secondary" title="Change email" disabled={status.isPending} onPress={startEditing} />
      ) : null}
    </Card>
  );
}
