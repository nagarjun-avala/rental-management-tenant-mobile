import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, TrendingDown, TrendingUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";
import { SCORE_BANDS, type ScoreHistoryDTO } from "@/contracts";
import { ScoreRing } from "@/components/score-ring";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton } from "@/components/ui";
import { useScoreEvents, useScoreHistory } from "@/lib/account";
import { shortDate } from "@/lib/format";
import { useMyScore } from "@/lib/queries";
import { usePalette } from "@/theme/colors";

export default function HomeTrust() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const score = useMyScore();
  const history = useScoreHistory();
  const events = useScoreEvents();
  const [tips, setTips] = useState(false);
  const s = score.data;
  const next = s ? SCORE_BANDS.find((b) => b.min > s.score) : undefined;
  const updated = s ? (new Date(s.computedAt).toDateString() === new Date().toDateString() ? "updated today" : `updated ${shortDate(s.computedAt)}`) : "";

  return (
    <View className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <LinearGradient colors={p.hero} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ paddingTop: insets.top + 8, paddingBottom: 56 }}>
          <View className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#5eead4]/10" />
          <View className="flex-row items-center gap-3 px-5">
            <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
            <Text className="font-jk-800 text-[24px] text-white">HomeTrust</Text>
          </View>
          {score.isLoading ? (
            <View className="mt-8 items-center">
              <View className="h-52 w-52 rounded-full bg-white/10" />
            </View>
          ) : s ? (
            <View className="mt-4 items-center gap-3">
              <ScoreRing score={s.score} size={210} stroke={16} light />
              <View className="flex-row items-center gap-2">
                <View className="rounded-full bg-[#5eead4] px-3.5 py-1.5">
                  <Text className="font-jk-800 text-[14px] text-[#0d1230]">{s.lowConfidence ? "Building history" : s.band}</Text>
                </View>
                {s.change3m ? (
                  <View className="flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                    {s.change3m > 0 ? <TrendingUp size={15} color="#fff" /> : <TrendingDown size={15} color="#fff" />}
                    <Text className="font-jk-700 text-[14px] text-white">
                      {s.change3m > 0 ? "+" : ""}
                      {s.change3m} in 3 months
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="font-jk-500 text-[14px] text-white/70">
                {next ? `${next.min - s.score} points to ${next.band}` : "Top band"} · {updated}
              </Text>
            </View>
          ) : (
            <View className="mx-5 mt-6">
              <Banner tone="bad">{"Couldn't load your score."}</Banner>
            </View>
          )}
        </LinearGradient>

        <View className="-mt-10 gap-5 px-5">
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="font-jk-800 text-[17px] text-fg">Score over 12 months</Text>
              {history.data ? <Text className="font-jk-600 text-[13px] text-muted">{monthRange(history.data)}</Text> : null}
            </View>
            {history.isLoading ? <Skeleton className="h-28" /> : history.data ? <Chart points={history.data.points} /> : null}
          </Card>

          {s ? (
            <View className="gap-3">
              <View className="flex-row items-center justify-between px-1">
                <Text className="font-jk-800 text-[18px] text-fg">What counts</Text>
                <Pressable hitSlop={8} onPress={() => setTips((v) => !v)}>
                  <Text className="font-jk-700 text-[15px] text-primary">{tips ? "Hide tips" : "How to raise it"}</Text>
                </Pressable>
              </View>
              <Card className="gap-4">
                {s.categories.map((c) => (
                  <View key={c.category} className="gap-2">
                    <View className="flex-row items-center justify-between">
                      <Text className="flex-1 font-jk-700 text-[15px] text-fg">
                        {c.label}
                        <Text className="font-jk-500 text-muted"> · {Math.round(c.weightPct)}%</Text>
                      </Text>
                      <Text className="font-jk-800 text-[15px] text-fg">{c.ready ? Math.round(c.value) : "Soon"}</Text>
                    </View>
                    <View className="h-2 overflow-hidden rounded-full bg-soft">
                      <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: "100%", width: `${Math.max(2, c.value)}%`, borderRadius: 99 }} />
                    </View>
                    {tips && c.tip ? <Text className="font-jk-500 text-[13px] text-muted">{c.tip}</Text> : null}
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {events.data?.items.length ? (
            <View className="gap-3">
              <Text className="px-1 font-jk-800 text-[18px] text-fg">Recent changes</Text>
              <Card flush>
                {events.data.items.slice(0, 10).map((e, i) => (
                  <View key={e.id} className={`flex-row items-center gap-3 px-4 py-3 border-border ${i ? "border-t" : ""}`}>
                    <View className="flex-1">
                      <Text className={`font-jk-600 text-[14px] ${e.voidedAt ? "text-muted line-through" : "text-fg"}`} numberOfLines={2}>
                        {e.reason}
                      </Text>
                      <Text className="font-jk-500 text-[12px] text-muted">
                        {e.categoryLabel} · {shortDate(e.occurredAt)}
                      </Text>
                    </View>
                    <Text className={`font-jk-800 text-[15px] ${e.impact > 0 ? "text-good" : e.impact < 0 ? "text-bad" : "text-muted"}`}>
                      {e.impact > 0 ? "+" : ""}
                      {Math.round(e.impact)}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function monthRange(h: ScoreHistoryDTO) {
  const m = (s: string) => new Date(`${s.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
  const pts = h.points;
  return pts.length ? `${m(pts[0].month)} – ${m(pts[pts.length - 1].month)}` : "";
}

/** Line with a soft fill under it. Months without a score are skipped. */
function Chart({ points }: { points: ScoreHistoryDTO["points"] }) {
  const p = usePalette();
  const [w, setW] = useState(0);
  const h = 110;
  const known = points.map((pt, i) => ({ i, v: pt.score })).filter((x): x is { i: number; v: number } => x.v != null);
  if (known.length < 2)
    return <Text className="py-6 text-center font-jk-500 text-[14px] text-muted">Your trend shows here after a couple of months of history.</Text>;
  const min = Math.min(...known.map((k) => k.v)) - 10;
  const max = Math.max(...known.map((k) => k.v)) + 10;
  const x = (i: number) => (w * i) / Math.max(1, points.length - 1);
  const y = (v: number) => 6 + (h - 12) * (1 - (v - min) / Math.max(1, max - min));
  const line = known.map((k, n) => `${n ? "L" : "M"}${x(k.i).toFixed(1)},${y(k.v).toFixed(1)}`).join(" ");
  const last = known[known.length - 1];
  const area = `${line} L${x(last.i).toFixed(1)},${h} L${x(known[0].i).toFixed(1)},${h} Z`;
  return (
    <View style={{ height: h }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <Svg width={w} height={h}>
          <Defs>
            <SvgGradient id="hometrust-fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={p.primary2} stopOpacity={0.35} />
              <Stop offset="1" stopColor={p.primary2} stopOpacity={0} />
            </SvgGradient>
          </Defs>
          <Path d={area} fill="url(#hometrust-fill)" />
          <Path d={line} stroke={p.primary2} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(last.i)} cy={y(last.v)} r={5} fill={p.primary2} />
        </Svg>
      ) : null}
    </View>
  );
}
