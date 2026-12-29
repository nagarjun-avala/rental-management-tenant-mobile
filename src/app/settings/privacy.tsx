import * as WebBrowser from "expo-web-browser";
import { CircleAlert, Download } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { ACCOUNT_CLOSURE_ERASES, ACCOUNT_CLOSURE_KEEPS, CONSENT_LABELS } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, Screen, TextField } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { WEB_URL } from "@/lib/config";
import { useClosureCheck, useCloseAccount, useConsents, useDownloadMyData } from "@/lib/settings";
import { usePalette } from "@/theme/colors";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const web = (path: string) => WebBrowser.openBrowserAsync(`${WEB_URL}${path}`);

/** Settings → Privacy: what you consented to, download your data, withdraw consent and close the account. */
export default function PrivacySettings() {
  const [closing, setClosing] = useState(false);
  return (
    <Screen>
      <BackHeader title="Privacy and your data" fallback="/settings" />
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8">
        <Consents />
        <DownloadData />
        <Card className="gap-3 border-bad/30">
          <Text className="font-jk-800 text-[17px] text-fg">Withdraw consent and close account</Text>
          <Text className="font-jk-500 text-[13px] leading-[19px] text-muted">Withdraw your consent, close this account and erase your personal data. This can&apos;t be undone.</Text>
          <Pressable accessibilityRole="button" onPress={() => setClosing(true)} className="h-12 items-center justify-center rounded-2xl bg-bad-bg active:opacity-80">
            <Text className="font-jk-700 text-[15px] text-bad">Close my account…</Text>
          </Pressable>
        </Card>
      </ScrollView>
      <CloseAccountSheet open={closing} onClose={() => setClosing(false)} />
    </Screen>
  );
}

function Consents() {
  const q = useConsents();
  const d = q.data;
  return (
    <Card className="gap-3">
      <Text className="font-jk-800 text-[17px] text-fg">Your consents</Text>
      <Text className="font-jk-500 text-[13px] leading-[19px] text-muted">
        What you agreed to, which version, and when. Read the{" "}
        <Text className="font-jk-700 text-primary" onPress={() => web("/terms")}>
          Terms of use
        </Text>{" "}
        and the{" "}
        <Text className="font-jk-700 text-primary" onPress={() => web("/privacy")}>
          Privacy notice
        </Text>
        .
      </Text>
      {q.error ? <Banner tone="bad">{q.error.message}</Banner> : null}
      {d ? (
        <View className="rounded-2xl border border-border">
          {d.records.length === 0 ? <Text className="px-4 py-3 font-jk-500 text-[14px] text-muted">No consents recorded yet.</Text> : null}
          {d.records.map((r, i) => (
            <View key={r.id} className={`gap-0.5 border-border px-4 py-3 ${i === d.records.length - 1 ? "border-b-0" : "border-b"}`}>
              <Text className="font-jk-700 text-[14px] text-fg">{CONSENT_LABELS[r.purpose]}</Text>
              <Text className="font-jk-500 text-[12px] text-muted">
                Version {r.version} · given {when(r.givenAt)}
                {r.withdrawnAt ? ` · withdrawn ${when(r.withdrawnAt)}` : r.version !== d.current[r.purpose] ? " · older version" : ""}
              </Text>
            </View>
          ))}
        </View>
      ) : q.isLoading ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : null}
      <Text className="font-jk-500 text-[12px] leading-[18px] text-muted">
        These consents are what HomeLedger needs to run your account, so withdrawing them closes it (below). Sharing your HomeTrust score with an owner is a separate choice per
        enquiry.
      </Text>
    </Card>
  );
}

function DownloadData() {
  const dl = useDownloadMyData();
  return (
    <Card className="gap-3">
      <Text className="font-jk-800 text-[17px] text-fg">Download your data</Text>
      <Text className="font-jk-500 text-[13px] leading-[19px] text-muted">
        A copy of everything HomeLedger holds about this account (profile, consents, leases, invoices, payments, repairs, reviews, HomeTrust events and notifications), as a
        JSON file you can save or send. Photos and documents are listed, not included.
      </Text>
      {dl.error ? <Banner tone="bad">{dl.error.message}</Banner> : null}
      <Button variant="secondary" icon={Download} title={dl.isPending ? "Preparing…" : "Download my data"} loading={dl.isPending} onPress={() => dl.mutate()} />
    </Card>
  );
}

function CloseAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = usePalette();
  const check = useClosureCheck(open);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const close = useCloseAccount();
  const fe = close.error instanceof ApiError ? close.error.fieldErrors : {};
  const formError = close.error && !Object.keys(fe).length ? close.error.message : null;

  function dismiss() {
    setPassword("");
    setConfirm("");
    close.reset();
    onClose();
  }

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={dismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-bg">
        <ScrollView contentContainerClassName="gap-4 px-5 pb-10 pt-6" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-800 text-[24px] tracking-tight text-fg">Close your account?</Text>
          <Text className="font-jk-500 text-[14px] leading-[20px] text-muted">
            Your consents are withdrawn and your personal data erased. Your other HomeLedger account with the same email, if any, is not affected.
          </Text>
          {check.isLoading ? <Skeleton className="h-32 rounded-card" /> : null}
          {check.error ? <Banner tone="bad">{check.error.message}</Banner> : null}
          {check.data && !check.data.canClose ? (
            <View className="gap-2 rounded-2xl bg-warn-bg px-4 py-3">
              <View className="flex-row items-center gap-2">
                <CircleAlert size={18} color={p.warn} />
                <Text className="font-jk-800 text-[15px] text-warn">Settle these first</Text>
              </View>
              <Text className="font-jk-500 text-[13px] leading-[19px] text-warn">The other party depends on them, so the account can be closed once they are finished.</Text>
              {check.data.blockers.map((b, i) => (
                <Text key={i} className="font-jk-700 text-[14px] leading-[20px] text-warn underline" onPress={() => web(b.link)}>
                  • {b.label}
                </Text>
              ))}
            </View>
          ) : null}
          {check.data?.canClose ? (
            <>
              <Card className="gap-2">
                <Text className="font-jk-800 text-[15px] text-fg">Erased now</Text>
                {ACCOUNT_CLOSURE_ERASES.map((x) => (
                  <Text key={x} className="font-jk-500 text-[13px] leading-[19px] text-muted">
                    • {x}
                  </Text>
                ))}
                <Text className="mt-2 font-jk-800 text-[15px] text-fg">Kept, without your name</Text>
                {ACCOUNT_CLOSURE_KEEPS.map((x) => (
                  <Text key={x} className="font-jk-500 text-[13px] leading-[19px] text-muted">
                    • {x}
                  </Text>
                ))}
              </Card>
              <Text className="font-jk-500 text-[13px] leading-[19px] text-muted">
                Want a copy first? Download your data before closing. See{" "}
                <Text className="font-jk-700 text-primary" onPress={() => web("/privacy#retention")}>
                  how long records are kept
                </Text>
                .
              </Text>
              <TextField label="Your password" password value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" error={fe.password?.[0]} />
              <TextField label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} error={fe.confirm?.[0]} />
              {formError ? <Banner tone="bad">{formError}</Banner> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !password || confirm !== "DELETE" || close.isPending }}
                disabled={!password || confirm !== "DELETE" || close.isPending}
                onPress={() => close.mutate({ password, confirm })}
                className={`h-14 items-center justify-center rounded-2xl bg-bad active:opacity-85 ${!password || confirm !== "DELETE" || close.isPending ? "opacity-50" : "opacity-100"}`}
              >
                <Text className="font-jk-700 text-[16px] text-white">{close.isPending ? "Closing…" : "Close account and erase data"}</Text>
              </Pressable>
            </>
          ) : null}
          <Button variant="secondary" title="Keep my account" onPress={dismiss} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
