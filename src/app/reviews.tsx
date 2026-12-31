import { router } from "expo-router";
import { ChevronLeft, Flag, Lock, Star } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { PendingReviewDTO, ReviewDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { useMyReviews, useReportReview, useSubmitReview } from "@/lib/lease";
import { usePalette } from "@/theme/colors";

type Tab = "write" | "about" | "written";
const AMBER = "#f59e0b";

export default function Reviews() {
  const reviews = useMyReviews();
  const r = reviews.data;
  const [tab, setTab] = useState<Tab>("write");
  const [reporting, setReporting] = useState<ReviewDTO | null>(null);
  const tabs: [Tab, string][] = [
    ["write", r?.pending.length ? `To write · ${r.pending.length}` : "To write"],
    ["about", "About me"],
    ["written", "Written"],
  ];

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Reviews</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" keyboardShouldPersistTaps="handled">
        <View className="flex-row rounded-2xl bg-soft p-1">
          {tabs.map(([key, text]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              onPress={() => setTab(key)}
              className={`flex-1 items-center rounded-xl py-2.5 ${tab === key ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
            >
              <Text className={`font-jk-700 text-[14px] ${tab === key ? "text-fg" : "text-muted"}`}>{text}</Text>
            </Pressable>
          ))}
        </View>

        {reviews.isLoading ? (
          <Skeleton className="h-72 rounded-card" />
        ) : !r ? (
          <Banner tone="bad">{reviews.error?.message ?? "Couldn't load your reviews."}</Banner>
        ) : tab === "write" ? (
          r.pending.length ? (
            r.pending.map((pr) => <WriteCard key={`${pr.kind}-${pr.ticketId ?? pr.leaseId}`} pr={pr} />)
          ) : (
            <ComingSoon icon={Star} title="Nothing to rate" body="After a repair is confirmed or a tenancy ends, you can rate your owner here." />
          )
        ) : tab === "about" ? (
          <>
            <View className="flex-row items-center justify-between px-1">
              <Text className="font-jk-800 text-[18px] text-fg">What owners said about you</Text>
              {r.summary.average ? (
                <View className="flex-row items-center gap-1">
                  <Text className="font-jk-800 text-[16px] text-primary">{r.summary.average.toFixed(1)}</Text>
                  <Star size={16} color={AMBER} fill={AMBER} />
                </View>
              ) : null}
            </View>
            {r.received.length ? (
              r.received.map((rv) => <ReviewCard key={rv.id} r={rv} about onReport={() => setReporting(rv)} />)
            ) : (
              <ComingSoon icon={Star} title="No reviews yet" body="Owners can rate you after a tenancy or a repair. You see it once you've both rated, or the window closes." />
            )}
          </>
        ) : r.given.length ? (
          r.given.map((rv) => <ReviewCard key={rv.id} r={rv} />)
        ) : (
          <ComingSoon icon={Star} title="Nothing written yet" body="Reviews you write show here." />
        )}
      </ScrollView>
      <ReportSheet review={reporting} onClose={() => setReporting(null)} />
    </Screen>
  );
}

function Stars({ value, onChange, size = 26 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const p = usePalette();
  return (
    <View className="flex-row gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} hitSlop={4} onPress={() => onChange?.(n)} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`}>
          <Star size={size} color={n <= value ? AMBER : p.input} fill={n <= value ? AMBER : "transparent"} />
        </Pressable>
      ))}
    </View>
  );
}

function WriteCard({ pr }: { pr: PendingReviewDTO }) {
  const p = usePalette();
  const [rating, setRating] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [homeRating, setHomeRating] = useState(0);
  const [homeAnswers, setHomeAnswers] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const submit = useSubmitReview(() => setDone(true));
  const first = pr.ratee.name.split(" ")[0];
  const home = pr.kind === "TENANCY" && !!pr.homeQuestions?.length;

  if (done)
    return (
      <Card className="items-center gap-2 py-6">
        <Text className="font-jk-800 text-[17px] text-fg">Thanks, review sent</Text>
        <Text className="text-center font-jk-500 text-[14px] text-muted">
          {pr.otherSideDone ? "You've both rated, so both reviews are visible now." : `It stays sealed until ${first} rates you too, or ${shortDate(pr.closesAt)}.`}
        </Text>
      </Card>
    );

  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-3">
        <Avatar name={pr.ratee.name} size={48} />
        <View className="flex-1">
          <Text className="font-jk-800 text-[17px] text-fg">Rate {pr.ratee.name}</Text>
          <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={2}>
            {pr.subject} · by {shortDate(pr.closesAt)}
          </Text>
        </View>
      </View>
      <Row label="Overall" value={rating} onChange={setRating} />
      {pr.questions.map((q) => (
        <Row key={q.key} label={q.label} value={answers[q.key] ?? 0} onChange={(v) => setAnswers((a) => ({ ...a, [q.key]: v }))} />
      ))}
      {home ? (
        <View className="gap-4 border-t border-border pt-4">
          <Text className="font-jk-800 text-[15px] text-fg">The home{pr.property ? `: ${pr.property.title}` : ""}</Text>
          <Row label="Overall" value={homeRating} onChange={setHomeRating} />
          {pr.homeQuestions!.map((q) => (
            <Row key={q.key} label={q.label} value={homeAnswers[q.key] ?? 0} onChange={(v) => setHomeAnswers((a) => ({ ...a, [q.key]: v }))} />
          ))}
        </View>
      ) : null}
      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder="Anything to add? (optional)"
        placeholderTextColor={p.muted}
        multiline
        maxLength={1000}
        className="min-h-20 rounded-field border border-input px-4 py-3 font-jk-500 text-[15px] text-fg"
        style={{ textAlignVertical: "top" }}
      />
      <View className="flex-row gap-2">
        <Lock size={14} color={p.muted} />
        <Text className="flex-1 font-jk-500 text-[12px] text-muted">
          {pr.otherSideDone ? `${first} already rated you. ` : ""}Reviews stay sealed until you both rate, or the window closes.
        </Text>
      </View>
      {submit.error ? <Banner tone="bad">{submit.error.message}</Banner> : null}
      <Button
        title="Submit review"
        disabled={!rating || (home && Object.keys(homeAnswers).length > 0 && !homeRating)}
        loading={submit.isPending}
        onPress={() =>
          submit.mutate({
            kind: pr.kind,
            leaseId: pr.leaseId,
            ...(pr.ticketId ? { ticketId: pr.ticketId } : {}),
            rating,
            answers,
            comment: comment.trim() || undefined,
            ...(home && homeRating ? { homeRating, homeAnswers } : {}),
          })
        }
      />
    </Card>
  );
}

function Row({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="flex-1 font-jk-700 text-[14px] text-fg">{label}</Text>
      <Stars value={value} onChange={onChange} />
    </View>
  );
}

function ReviewCard({ r, about, onReport }: { r: ReviewDTO; about?: boolean; onReport?: () => void }) {
  const p = usePalette();
  const sealed = !r.visibleAt;
  return (
    <Card className="gap-2.5">
      <View className="flex-row items-center justify-between">
        <Stars value={r.rating} size={18} />
        <Text className="font-jk-600 text-[13px] text-muted">
          {r.kind === "TENANCY" ? "Tenancy" : "Repair"} · {shortDate(r.visibleAt ?? r.submittedAt)}
        </Text>
      </View>
      {r.comment ? <Text className="font-jk-500 text-[15px] leading-[22px] text-fg">{`"${r.comment}"`}</Text> : r.hidden ? <Text className="font-jk-500 text-[14px] text-muted">Comment hidden by HomeLedger.</Text> : null}
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 font-jk-600 text-[13px] text-muted" numberOfLines={1}>
          {about ? `${r.rater.name} · ${r.property.title}` : `To ${r.ratee.name} · ${r.subject}`}
        </Text>
        {about && onReport ? (
          r.reported ? (
            <Pill tone="muted">Reported</Pill>
          ) : (
            <Pressable hitSlop={8} onPress={onReport} className="flex-row items-center gap-1">
              <Flag size={14} color={p.muted} />
              <Text className="font-jk-700 text-[13px] text-muted">Report</Text>
            </Pressable>
          )
        ) : sealed ? (
          <Pill tone="warn">Sealed</Pill>
        ) : null}
      </View>
      {sealed && !about ? <Text className="font-jk-500 text-[12px] text-muted">{`Shown once they rate you too, or on ${shortDate(r.windowClosesAt)}.`}</Text> : null}
    </Card>
  );
}

function ReportSheet({ review, onClose }: { review: ReviewDTO | null; onClose: () => void }) {
  const p = usePalette();
  const [reason, setReason] = useState("");
  const report = useReportReview(onClose);
  return (
    <Modal visible={!!review} transparent animationType="slide" onRequestClose={onClose} onShow={() => (setReason(""), report.reset())}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-hero bg-card px-5 pb-10 pt-5">
          <Text className="font-jk-800 text-[20px] text-fg">Report this review</Text>
          <Text className="-mt-2 font-jk-500 text-[14px] text-muted">HomeLedger checks it. Reviews that are abusive, false or about someone else are hidden.</Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="What's wrong with it? (at least 10 characters)"
            placeholderTextColor={p.muted}
            multiline
            autoFocus
            maxLength={1000}
            className="min-h-24 rounded-field border border-input px-4 py-3 font-jk-500 text-[15px] text-fg"
            style={{ textAlignVertical: "top" }}
          />
          {report.error ? <Banner tone="bad">{report.error.message}</Banner> : null}
          <Button title="Send report" disabled={reason.trim().length < 10} loading={report.isPending} onPress={() => review && report.mutate({ id: review.id, reason: reason.trim() })} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
