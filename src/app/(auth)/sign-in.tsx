import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, Info, Lock, Mail } from "lucide-react-native";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type TextInputInstance } from "react-native";
import { loginSchema } from "@/contracts";
import { Banner, Button, H1, IconButton, Muted, Screen, TextField } from "@/components/ui";
import { ApiError, login } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { usePalette } from "@/theme/colors";

export default function SignIn() {
  const p = usePalette();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ email: f.email ? "Enter a valid email address" : undefined, password: f.password ? "Enter your password" : undefined });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      // The root layout's guard swaps to the tabs once the session is set.
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : "Couldn't reach HomeLedger. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="flex-grow px-6 pb-6" keyboardShouldPersistTaps="handled">
          <View className="mt-2">
            <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          </View>
          <H1 className="mt-8">Welcome back</H1>
          <Muted className="mt-2">Sign in to your tenant account.</Muted>

          <View className="mt-8 gap-4">
            {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
            <TextField
              label="Email"
              icon={Mail}
              value={email}
              onChangeText={setEmail}
              error={errors.email}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              icon={Lock}
              password
              value={password}
              onChangeText={setPassword}
              error={errors.password}
              placeholder="Your password"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <Pressable className="self-end py-1" onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}/forgot-password`)}>
              <Text className="font-jk-700 text-[14px] text-primary">Forgot password?</Text>
            </Pressable>
            <Button title="Sign in" loading={busy} onPress={submit} className="mt-2" />
          </View>

          <View className="mt-8 flex-row gap-3 rounded-card border border-border bg-card p-4">
            <View className="h-9 w-9 items-center justify-center rounded-lg bg-info-bg">
              <Info size={18} color={p.info} />
            </View>
            <Text className="flex-1 font-jk-500 text-[13px] leading-[19px] text-muted">
              <Text className="font-jk-700 text-fg">Own a home too? </Text>
              Owners use the HomeLedger Owner app with a separate account on the same email.
            </Text>
          </View>

          <View className="flex-1 justify-end pt-8">
            <Pressable className="items-center py-2" onPress={() => router.replace("/sign-up")}>
              <Text className="font-jk-500 text-[15px] text-muted">
                New here? <Text className="font-jk-800 text-primary">Create an account</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
