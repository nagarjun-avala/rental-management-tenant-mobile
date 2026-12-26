import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Check, ChevronLeft, Lock, Mail, Phone, User } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { LEGAL_TEXTS_ARE_DRAFT, registerSchema, type AuthResponse } from "@/contracts";
import { Banner, Button, H1, IconButton, Muted, Screen, TextField } from "@/components/ui";
import { ApiError, api, applySession } from "@/lib/api";
import { WEB_URL } from "@/lib/config";

type Details = { name: string; email: string; phone: string; password: string };
type Consent = "acceptTerms" | "acceptPrivacy" | "acceptHomeTrust";

const CONSENTS: { key: Consent; title: string; body: string }[] = [
  { key: "acceptTerms", title: "Terms of use", body: "I agree to the HomeLedger Terms of use." },
  { key: "acceptPrivacy", title: "Privacy notice", body: "I've read how HomeLedger collects and uses my data, and I consent to it." },
  { key: "acceptHomeTrust", title: "HomeTrust scoring", body: "Use my rent, lease and repair history to work out my HomeTrust score." },
];

/** Two steps like the design: your details, then the three required consents (never pre-ticked). */
export default function SignUp() {
  const [step, setStep] = useState<1 | 2>(1);
  const [d, setD] = useState<Details>({ name: "", email: "", phone: "", password: "" });
  const [ticks, setTicks] = useState<Record<Consent, boolean>>({ acceptTerms: false, acceptPrivacy: false, acceptHomeTrust: false });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const detailsSchema = registerSchema.pick({ name: true, email: true, phone: true, password: true });
  const body = () => ({ ...d, phone: d.phone.trim() || undefined, role: "TENANT" as const });

  function next() {
    const r = detailsSchema.safeParse(body());
    if (!r.success) {
      const f = r.error.flatten().fieldErrors;
      setErrors({
        name: f.name ? "Enter your full name" : undefined,
        email: f.email ? "Enter a valid email address" : undefined,
        phone: f.phone?.[0],
        password: f.password?.[0],
      });
      return;
    }
    setErrors({});
    setStep(2);
  }

  async function submit() {
    const r = registerSchema.safeParse({ ...body(), ...ticks });
    if (!r.success) {
      setErrors({ form: "Tick all three to create your account." });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const res = await api<AuthResponse>("/auth/register", { method: "POST", json: r.data });
      await applySession(res);
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
        const f = e.fieldErrors;
        setErrors({ name: f.name?.[0], email: f.email?.[0], phone: f.phone?.[0], password: f.password?.[0] });
        setStep(1);
      } else {
        setErrors({ form: e instanceof ApiError ? e.message : "Couldn't reach HomeLedger. Check your connection and try again." });
      }
    } finally {
      setBusy(false);
    }
  }

  const back = () => (step === 2 ? setStep(1) : router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="flex-grow px-6 pb-6" keyboardShouldPersistTaps="handled">
          <View className="mt-2 flex-row items-center justify-between">
            <IconButton icon={ChevronLeft} label="Back" onPress={back} />
            <Text className="font-jk-600 text-[14px] text-muted">Step {step} of 2</Text>
          </View>
          <View className="mt-5 flex-row gap-2">
            <View className="h-1.5 flex-1 rounded-full bg-primary" />
            <View className={`h-1.5 flex-1 rounded-full ${step === 2 ? "bg-primary" : "bg-border"}`} />
          </View>

          {step === 1 ? (
            <>
              <H1 className="mt-7">Create your account</H1>
              <Muted className="mt-2">A tenant account. Owners sign up in the Owner app.</Muted>
              <View className="mt-7 gap-4">
                {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
                <TextField label="Full name" icon={User} value={d.name} onChangeText={(name) => setD({ ...d, name })} error={errors.name} autoComplete="name" textContentType="name" placeholder="Your name" />
                <TextField
                  label="Email"
                  icon={Mail}
                  value={d.email}
                  onChangeText={(email) => setD({ ...d, email })}
                  error={errors.email}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="you@example.com"
                />
                <TextField
                  label="Mobile number (optional)"
                  icon={Phone}
                  value={d.phone}
                  onChangeText={(phone) => setD({ ...d, phone })}
                  error={errors.phone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  placeholder="10-digit mobile"
                />
                <TextField
                  label="Password"
                  icon={Lock}
                  password
                  value={d.password}
                  onChangeText={(password) => setD({ ...d, password })}
                  error={errors.password}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  placeholder="At least 8 characters"
                />
                <Button title="Continue" onPress={next} className="mt-2" />
              </View>
            </>
          ) : (
            <>
              <H1 className="mt-7">Your consents</H1>
              <Muted className="mt-2">Read and tick each one. All three are needed to use HomeLedger.</Muted>
              <View className="mt-6 gap-3">
                {LEGAL_TEXTS_ARE_DRAFT ? <Banner>These texts are drafts awaiting legal review.</Banner> : null}
                {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
                {CONSENTS.map((c) => (
                  <ConsentRow key={c.key} title={c.title} body={c.body} checked={ticks[c.key]} onToggle={() => setTicks({ ...ticks, [c.key]: !ticks[c.key] })} />
                ))}
              </View>
              <Text className="mt-5 text-center font-jk-500 text-[14px] text-muted">
                Read the{" "}
                <Text className="font-jk-700 text-primary" onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}/terms`)}>
                  Terms
                </Text>{" "}
                and{" "}
                <Text className="font-jk-700 text-primary" onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}/privacy`)}>
                  Privacy notice
                </Text>
              </Text>
              <View className="flex-1 justify-end pt-8">
                <Button title="Create account" loading={busy} onPress={submit} />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ConsentRow({ title, body, checked, onToggle }: { title: string; body: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      className="flex-row gap-3.5 rounded-card border border-border bg-card p-4 active:opacity-90"
    >
      <View className={`mt-0.5 h-6 w-6 items-center justify-center rounded-md border ${checked ? "border-primary bg-primary" : "border-input bg-card"}`}>
        {checked ? <Check size={16} color="#fff" strokeWidth={3} /> : null}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 font-jk-700 text-[16px] text-fg">{title}</Text>
          <View className="rounded-full bg-accent px-2.5 py-0.5">
            <Text className="font-jk-700 text-[12px] text-accent-fg">Required</Text>
          </View>
        </View>
        <Text className="mt-1 font-jk-500 text-[14px] leading-[20px] text-muted">{body}</Text>
      </View>
    </Pressable>
  );
}
