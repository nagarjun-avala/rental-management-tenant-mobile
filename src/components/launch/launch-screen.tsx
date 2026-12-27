import { useEffect, useState, type ComponentType } from "react";
import { Pressable, StyleSheet, Text, useColorScheme, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { usePalette } from "@/theme/colors";
import { easeOut, lerp, seg } from "./motion";

export interface LaunchArtProps {
  /** Milliseconds since the animation started, on the UI thread. */
  t: SharedValue<number>;
  /** Screen centre, where the native splash tile sits. */
  cx: number;
  cy: number;
  dark: boolean;
}

interface Props {
  /** True once the saved session has been restored (or there is none). */
  ready: boolean;
  /** Called after the fade out, to unmount the launch screen. */
  onDone: () => void;
  /** "Try again" after a long wait: start the session restore again. */
  onRetry: () => void;
  name: string;
  tagline: string;
  /** Brand gradient, start and end colour. */
  brand: [string, string];
  /** When the mark has settled and the name rises in, in ms. */
  nameAt: number;
  Art: ComponentType<LaunchArtProps>;
}

const WAKE_AFTER = 4_000;
const RETRY_AFTER = 90_000;

/**
 * Animated launch screen shown over the app on a cold start. Its first frame matches the native splash, the app's own
 * animation runs, then the name and tagline rise in and three dots breathe until the session is known.
 */
export function LaunchScreen({ ready, onDone, onRetry, name, tagline, brand, nameAt, Art }: Props) {
  const p = usePalette();
  const dark = useColorScheme() === "dark";
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const end = nameAt + 600;
  const t = useSharedValue(reduce ? end : 0);
  const loop = useSharedValue(0);
  const fade = useSharedValue(1);
  const [minDone, setMinDone] = useState(false);
  const [slow, setSlow] = useState<"wake" | "retry" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reduce) t.value = withTiming(end, { duration: end, easing: Easing.linear });
    loop.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
    // Never cut the animation short: leave before the name is up only when Reduce Motion is on.
    const m = setTimeout(() => setMinDone(true), reduce ? 0 : nameAt + 450);
    return () => clearTimeout(m);
  }, [end, loop, nameAt, reduce, t]);

  useEffect(() => {
    if (ready) return;
    const a = setTimeout(() => setSlow("wake"), WAKE_AFTER);
    const b = setTimeout(() => setSlow("retry"), RETRY_AFTER);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [ready, attempt]);

  useEffect(() => {
    if (!ready || !minDone) return;
    const d = reduce ? 300 : 400;
    fade.value = withTiming(0, { duration: d, easing: Easing.inOut(Easing.cubic) });
    const x = setTimeout(onDone, d + 20);
    return () => clearTimeout(x);
  }, [fade, minDone, onDone, ready, reduce]);

  const cx = width / 2;
  const cy = height / 2;
  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const nameStyle = useAnimatedStyle(() => {
    const u = easeOut(seg(t.value, nameAt, nameAt + 400));
    return { opacity: u, transform: [{ translateY: lerp(16, 0, u) }] };
  });
  const tagStyle = useAnimatedStyle(() => {
    const u = easeOut(seg(t.value, nameAt + 150, nameAt + 550));
    return { opacity: u, transform: [{ translateY: lerp(12, 0, u) }] };
  });
  const dotsStyle = useAnimatedStyle(() => ({ opacity: seg(t.value, nameAt + 500, nameAt + 700) }));
  const dot = dark ? brand[0] : brand[1];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }, root]} pointerEvents={ready ? "none" : "auto"}>
      <Art t={t} cx={cx} cy={cy} dark={dark} />
      <Animated.View style={[styles.row, { top: cy + 18 }, nameStyle]}>
        <Text style={[styles.name, { color: p.fg }]}>{name}</Text>
      </Animated.View>
      <Animated.View style={[styles.row, { top: cy + 60 }, tagStyle]}>
        <Text style={[styles.tag, { color: p.muted }]}>{tagline}</Text>
      </Animated.View>
      <Animated.View style={[styles.row, styles.dots, { top: cy + 118 }, dotsStyle]}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} i={i} loop={loop} color={dot} />
        ))}
      </Animated.View>
      {slow && !ready ? (
        <View style={[styles.row, { top: cy + 160, paddingHorizontal: 40 }]}>
          <Text style={[styles.slowTitle, { color: p.fg }]}>Waking up the server…</Text>
          <Text style={[styles.slowText, { color: p.muted }]}>
            {slow === "retry" ? "This is taking longer than usual." : "First open of the day can take up to a minute."}
          </Text>
          {slow === "retry" ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSlow(null);
                setAttempt((n) => n + 1);
                onRetry();
              }}
              style={[styles.retry, { backgroundColor: brand[1] }]}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

function Dot({ i, loop, color }: { i: number; loop: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => {
    const k = (Math.sin(loop.value * 2 * Math.PI - i * 0.9) + 1) / 2;
    return { opacity: 0.25 + 0.75 * k, transform: [{ translateY: -3 * k }] };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  row: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  name: { fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 28, letterSpacing: -0.8 },
  tag: { fontFamily: "PlusJakartaSans_500Medium", fontSize: 15 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  slowTitle: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 15, textAlign: "center" },
  slowText: { fontFamily: "PlusJakartaSans_500Medium", fontSize: 13, marginTop: 4, textAlign: "center" },
  retry: { marginTop: 14, paddingHorizontal: 34, paddingVertical: 13, borderRadius: 14 },
  retryText: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 15, color: "#ffffff" },
});
