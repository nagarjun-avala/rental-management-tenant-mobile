import { router } from "expo-router";
import { KeyRound, Lock } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from "react-native";
import { PASSWORD_MIN_LENGTH } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useChangePassword } from "@/lib/settings";

export default function PasswordSettings() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [done, setDone] = useState(false);
  const change = useChangePassword(() => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setDone(true);
  });
  const fe = change.error instanceof ApiError ? change.error.fieldErrors : {};
  const formError = change.error && !Object.keys(fe).length ? change.error.message : null;

  function submit() {
    setDone(false);
    if (next !== confirm) return setMismatch(true);
    setMismatch(false);
    change.mutate({ currentPassword: current, newPassword: next });
  }

  const typing = (set: (v: string) => void) => (v: string) => {
    set(v);
    setDone(false);
    setMismatch(false);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <BackHeader title="Password" fallback="/settings" />
        <ScrollView contentContainerClassName="gap-4 px-5 pb-8" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">You&apos;ll stay signed in on this phone. Any other phone or browser signed in to your account is signed out.</Text>
          <Card className="gap-4">
            <TextField label="Current password" icon={Lock} password value={current} onChangeText={typing(setCurrent)} autoComplete="current-password" textContentType="password" error={fe.currentPassword?.[0]} />
            <TextField
              label="New password"
              icon={KeyRound}
              password
              value={next}
              onChangeText={typing(setNext)}
              maxLength={128}
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
              error={fe.newPassword?.[0]}
            />
            <TextField
              label="Confirm new password"
              icon={KeyRound}
              password
              value={confirm}
              onChangeText={typing(setConfirm)}
              maxLength={128}
              autoComplete="new-password"
              textContentType="newPassword"
              error={mismatch ? "The new passwords don't match" : undefined}
            />
            {formError ? <Banner tone="bad">{formError}</Banner> : null}
            {done ? <Banner>Password changed. We&apos;ve emailed you a confirmation.</Banner> : null}
            <Button title="Change password" disabled={!current || next.length < PASSWORD_MIN_LENGTH || !confirm} loading={change.isPending} onPress={submit} />
          </Card>
          <Pressable accessibilityRole="link" className="self-center py-2" onPress={() => router.push("/settings/forgot")}>
            <Text className="font-jk-700 text-[14px] text-primary">Forgot your current password?</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
