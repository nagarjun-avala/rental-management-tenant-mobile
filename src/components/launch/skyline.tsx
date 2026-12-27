import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { usePalette } from "@/theme/colors";
import type { LaunchArtProps } from "./launch-screen";
import { backOut, easeInOut, lerp, seg, settle, TILE } from "./motion";

const icon = require("../../../assets/images/splash-icon.png");
const A = "#8b7dff";
const B = "#4338ca";
/** Neighbouring buildings: offset from centre, width, height (pt). */
const SIDES: [number, number, number][] = [
  [-118, 46, 92],
  [-70, 40, 128],
  [70, 40, 112],
  [118, 46, 80],
];
const MIDDLE_H = 150;

/**
 * Tenant launch art, "Skyline": the splash tile drops onto a street, a row of buildings rises with lit windows, the
 * neighbours slide away and the middle building becomes the app tile.
 */
export function SkylineArt({ t, cx, cy, dark }: LaunchArtProps) {
  const p = usePalette();
  const ground = cy + 48;

  const tile = useAnimatedStyle(() => {
    const drop = easeInOut(seg(t.value, 200, 450));
    return { opacity: 1 - drop, transform: [{ translateY: lerp(0, 18, drop) }, { scale: lerp(1, 0.625, drop) }] };
  });
  const street = useAnimatedStyle(() => ({
    opacity: 1 - easeInOut(seg(t.value, 1250, 1600)),
    transform: [{ scaleX: seg(t.value, 250, 600) }],
  }));
  const middle = useAnimatedStyle(() => {
    const rise = backOut(seg(t.value, 380, 900));
    const morph = easeInOut(seg(t.value, 1150, 1550));
    const { dy, size } = settle(t.value, 1600);
    const w = lerp(60, size, morph);
    const h = lerp(MIDDLE_H * rise, size, morph);
    return {
      opacity: t.value >= 380 ? 1 : 0,
      left: cx - w / 2,
      top: lerp(ground - MIDDLE_H * rise, cy + dy - size / 2, morph),
      width: w,
      height: h,
      borderRadius: lerp(8, size * 0.27, morph),
    };
  });
  const middleWindows = useAnimatedStyle(() => ({ opacity: 0.55 * seg(t.value, 800, 1050) * (1 - easeInOut(seg(t.value, 1150, 1550))) }));
  const finalIcon = useAnimatedStyle(() => ({ opacity: seg(t.value, 1400, 1550) }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.street, { left: cx - 160, top: ground - 1, backgroundColor: p.border }, street]} />
      {SIDES.map(([dx, w, h]) => (
        <Side key={dx} t={t} left={cx + dx - w / 2} ground={ground} dx={dx} w={w} h={h} dark={dark} />
      ))}
      <Animated.View style={[styles.middle, middle]}>
        <LinearGradient colors={[A, B]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.windows, middleWindows]}>
          {Array.from({ length: 7 }, (_, r) => (
            <View key={r} style={styles.windowRow}>
              <View style={[styles.window, styles.windowBig]} />
              <View style={[styles.window, styles.windowBig]} />
            </View>
          ))}
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, finalIcon]}>
          <Image source={icon} style={styles.fill} resizeMode="contain" />
        </Animated.View>
      </Animated.View>
      <Animated.Image source={icon} style={[styles.tile, { left: cx - TILE / 2, top: cy - TILE / 2 }, tile]} />
    </View>
  );
}

function Side({ t, left, ground, dx, w, h, dark }: { t: SharedValue<number>; left: number; ground: number; dx: number; w: number; h: number; dark: boolean }) {
  // Room above for the overshoot; the box clips the building so it rises out of the street.
  const box = h * 1.2;
  const from = 380 + Math.abs(dx) * 3;
  const outer = useAnimatedStyle(() => {
    const leave = easeInOut(seg(t.value, 1250, 1600));
    return { opacity: 1 - leave, transform: [{ translateX: dx * 0.8 * leave }] };
  });
  const inner = useAnimatedStyle(() => ({ transform: [{ translateY: h * (1 - backOut(seg(t.value, from, from + 440))) }] }));
  const lights = useAnimatedStyle(() => ({ opacity: 0.45 * seg(t.value, 800, 1100) }));
  const rows = Math.max(0, Math.floor((h - 26) / 16));
  return (
    <Animated.View style={[{ position: "absolute", left, top: ground - box, width: w, height: box, overflow: "hidden" }, outer]}>
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: box - h, height: h }, inner]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: 6, backgroundColor: A, opacity: dark ? 0.32 : 0.22 }]} />
        <Animated.View style={[styles.sideWindows, lights]}>
          {Array.from({ length: rows }, (_, r) => (
            <View key={r} style={[styles.windowRow, { paddingHorizontal: 10 }]}>
              <View style={[styles.window, { backgroundColor: B }]} />
              <View style={[styles.window, { backgroundColor: B }]} />
            </View>
          ))}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  street: { position: "absolute", width: 320, height: 2, borderRadius: 1 },
  middle: { position: "absolute", overflow: "hidden" },
  windows: { position: "absolute", left: 0, right: 0, top: 14, gap: 8, alignItems: "center" },
  sideWindows: { position: "absolute", left: 0, right: 0, top: 12, gap: 8 },
  windowRow: { flexDirection: "row", justifyContent: "space-between", width: "100%" },
  window: { width: 8, height: 8, borderRadius: 2 },
  windowBig: { width: 10, height: 10, backgroundColor: "#ffffff", marginHorizontal: 9 },
  center: { alignItems: "center", justifyContent: "center" },
  fill: { width: "100%", height: "100%" },
  tile: { position: "absolute", width: TILE, height: TILE },
});
