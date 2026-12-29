import { router, type Href } from "expo-router";
import { ChevronLeft, Mail, MailCheck } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { PASSWORD_RESET_TTL_MINUTES } from "@/contracts";
import { Banner, Button, H1, IconButton, Muted, Screen, TextField } from "@/components/ui";
import { ApiError, offlineMessage } from "@/lib/api";
import { useForgotPassword } from "@/lib/settings";
import { usePalette } from "@/theme/colors";

/**
 * Asks for the email and sends a reset link. The server answers the same way whether or not the email has an
 * account. The emailed link opens the HomeLedger website, where the new password is set.
 */
export function ForgotPassword({ email: initial = "", fallback }: { email?: string; fallback: Href }) {
  const p = usePalette();
  const [email, setEmail] = useState(initial);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const send = useForgotPassword(setSentTo);
  const fieldError = send.error instanceof ApiError ? send.error.fieldErrors.email?.[0] : undefined;
  const formError = send.error ? (send.error instanceof ApiError ? (fieldError ? null : send.error.message) : offlineMessage()) : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace(fallback));

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="flex-grow px-6 pb-6" keyboardShouldPersistTaps="handled">
          <View className="mt-2">
            <IconButton icon={ChevronLeft} label="Back" onPress={back} />
          </View>
          {sentTo ? (
            <View className="mt-8 gap-4">
              <View className="h-12 w-12 items-center justify-center rounded-2xl bg-accent">
                <MailCheck size={24} color={p.accentFg} />
              </View>
              <H1>Check your email</H1>
              <Muted>If {sentTo} has a HomeLedger account, we&apos;ve sent it a link to reset the password. Open the link on this phone or any computer.</Muted>
              <Banner>The link works once, for {PASSWORD_RESET_TTL_MINUTES} minutes. Nothing there? Check spam, or wait a minute and ask again.</Banner>
              <Button variant="secondary" title="Use a different email" onPress={() => setSentTo(null)} />
              <Button title="Done" onPress={back} />
            </View>
          ) : (
            <View className="mt-8 gap-4">
              <H1>Forgot your password?</H1>
              <Muted>Enter the email you sign in with and we&apos;ll send you a link to set a new one.</Muted>
              {formError ? <Banner tone="bad">{formError}</Banner> : null}
              <TextField
                label="Email"
                icon={Mail}
                value={email}
                onChangeText={setEmail}
                error={fieldError}
                placeholder="you@example.com"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="send"
                onSubmitEditing={() => email.trim() && send.mutate(email.trim())}
              />
              <Button title="Send reset link" disabled={!email.trim()} loading={send.isPending} onPress={() => send.mutate(email.trim())} className="mt-2" />
              <Text className="text-center font-jk-500 text-[13px] text-muted">Setting the new password signs you out everywhere, this phone included.</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
