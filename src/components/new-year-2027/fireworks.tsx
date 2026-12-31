import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

/**
 * Fireworks drawn with plain Views and Reanimated: no images, no new libraries.
 * Each burst is one animated container (grow, fall, fade) holding static sparks, so the UI thread animates only a
 * handful of styles. Time `t` is in seconds.
 */

export type Shell = {
  t0: number;
  x: number;
  y: number;
  color: string;
  color2: string;
  sparks: number;
  spread: number;
  seed: number;
};

const PALETTE = [
  "#8b83ff",
  "#5eead4",
  "#fbbf24",
  "#fb7185",
  "#afa9ff",
  "#ffffff",
];
const RISE = 0.7; // seconds from launch to burst
const LIFE = 1.6; // seconds a burst stays visible

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A show of `count` shells launched across the first 80% of `duration` seconds. */
export function planShow(count: number, duration: number, seed = 11): Shell[] {
  const r = rng(seed);
  return Array.from({ length: count }, () => ({
    t0: r() * duration * 0.8,
    x: 0.15 + r() * 0.7,
    y: 0.18 + r() * 0.35,
    color: PALETTE[Math.floor(r() * PALETTE.length)],
    color2: PALETTE[Math.floor(r() * PALETTE.length)],
    sparks: 22 + Math.floor(r() * 12),
    spread: 0.55 + r() * 0.5,
    seed: Math.floor(r() * 1e6),
  }));
}

/** Three small bursts for the greeting card, one after another. */
export function cardShells(light: boolean): Shell[] {
  return [
    {
      t0: 0,
      x: 0.3,
      y: 0.5,
      color: "#7c6bff",
      color2: "#fbbf24",
      sparks: 22,
      spread: 0.85,
      seed: 5,
    },
    {
      t0: 0.55,
      x: 0.58,
      y: 0.62,
      color: "#fb7185",
      color2: "#5eead4",
      sparks: 20,
      spread: 0.7,
      seed: 9,
    },
    {
      t0: 1.1,
      x: 0.82,
      y: 0.42,
      color: light ? "#0e8a5f" : "#5eead4",
      color2: "#8b83ff",
      sparks: 18,
      spread: 0.6,
      seed: 13,
    },
  ];
}
/** Length of one card loop, and the moment used for the still (reduced motion) card. */
export const CARD_LOOP = 3.2;
export const CARD_STILL_AT = 2.0;

function Burst({
  shell,
  t,
  w,
  h,
  radius,
  rocket,
}: {
  shell: Shell;
  t: SharedValue<number>;
  w: number;
  h: number;
  radius: number;
  rocket: boolean;
}) {
  const R = Math.min(w, h) * radius * shell.spread;
  const bx = shell.x * w;
  const by = shell.y * h;
  const sparks = useMemo(() => {
    const r = rng(shell.seed);
    return Array.from({ length: shell.sparks }, (_, i) => {
      const ang = (i / shell.sparks) * Math.PI * 2 + r() * 0.2;
      return {
        ang,
        rr: R * (0.85 + r() * 0.3),
        color: i % 3 ? shell.color : shell.color2,
      };
    });
  }, [shell, R]);

  const burst = useAnimatedStyle(() => {
    const bt = t.value - shell.t0 - RISE;
    if (bt < 0 || bt > LIFE) return { opacity: 0 };
    return {
      opacity: 1 - bt / LIFE,
      transform: [
        { translateY: bt * bt * 22 },
        { scale: Math.max(0.01, 1 - Math.exp(-bt * 3)) },
      ],
    };
  });
  const flash = useAnimatedStyle(() => {
    const bt = t.value - shell.t0 - RISE;
    return { opacity: bt >= 0 && bt < 0.12 ? 0.25 * (1 - bt / 0.12) : 0 };
  });
  const trail = useAnimatedStyle(() => {
    const lt = t.value - shell.t0;
    if (!rocket || lt < 0 || lt >= RISE) return { opacity: 0 };
    const e = 1 - Math.pow(1 - lt / RISE, 2);
    return { opacity: 0.8, transform: [{ translateY: h - (h - by) * e }] };
  });

  return (
    <>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: bx - 1,
            top: 0,
            width: 2,
            height: 18,
            borderRadius: 1,
            backgroundColor: "#ffe6b4",
          },
          trail,
        ]}
      />
      <Animated.View
        style={[
          {
            position: "absolute",
            left: bx - R * 0.5,
            top: by - R * 0.5,
            width: R,
            height: R,
            borderRadius: R,
            backgroundColor: "#fff0dc",
          },
          flash,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: bx - R * 1.2,
            top: by - R * 1.2,
            width: R * 2.4,
            height: R * 2.4,
          },
          burst,
        ]}
      >
        {sparks.map((s, i) => {
          const cx = R * 1.2;
          const len = s.rr * 0.3;
          const mid = s.rr * 0.85;
          return (
            <View key={i}>
              <View
                style={{
                  position: "absolute",
                  left: cx + Math.cos(s.ang) * mid - len / 2,
                  top: cx + Math.sin(s.ang) * mid - 0.75,
                  width: len,
                  height: 1.5,
                  borderRadius: 1,
                  opacity: 0.35,
                  backgroundColor: s.color,
                  transform: [{ rotate: `${s.ang}rad` }],
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: cx + Math.cos(s.ang) * s.rr - 2,
                  top: cx + Math.sin(s.ang) * s.rr - 2,
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: s.color,
                }}
              />
            </View>
          );
        })}
      </Animated.View>
    </>
  );
}

/** All shells over a `w` x `h` area. `radius` is burst size as a share of the shorter side. */
export function Fireworks({
  shells,
  t,
  w,
  h,
  radius = 0.22,
  rockets = true,
}: {
  shells: Shell[];
  t: SharedValue<number>;
  w: number;
  h: number;
  radius?: number;
  rockets?: boolean;
}) {
  if (!w || !h) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {shells.map((s, i) => (
        <Burst
          key={i}
          shell={s}
          t={t}
          w={w}
          h={h}
          radius={radius}
          rocket={rockets}
        />
      ))}
    </View>
  );
}

/** Evening sky with stars and a skyline, behind the full-screen show. */
export function EveningSky({ w, h }: { w: number; h: number }) {
  const { stars, buildings } = useMemo(() => {
    const sr = rng(7);
    const stars = Array.from({ length: 70 }, () => ({
      x: sr() * w,
      y: sr() * h * 0.6,
      o: 0.2 + sr() * 0.4,
    }));
    const br = rng(3);
    const buildings: {
      x: number;
      bw: number;
      bh: number;
      windows: { x: number; y: number }[];
    }[] = [];
    let x = 0;
    while (x < w) {
      const bw = 20 + br() * 50;
      const bh = h * (0.06 + br() * 0.14);
      const windows: { x: number; y: number }[] = [];
      for (let wy = 8; wy < bh - 6; wy += 12)
        for (let wx = 5; wx < bw - 6; wx += 10)
          if (br() > 0.72) windows.push({ x: wx, y: wy });
      buildings.push({ x, bw, bh, windows });
      x += bw + 2;
    }
    return { stars, buildings };
  }, [w, h]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["#070a1e", "#1b1f5e", "#4b3a8f", "#c2607a"]}
        locations={[0, 0.55, 0.85, 1]}
        style={StyleSheet.absoluteFill}
      />
      {stars.map((s, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: s.x,
            top: s.y,
            width: 1.5,
            height: 1.5,
            backgroundColor: "#fff",
            opacity: s.o,
          }}
        />
      ))}
      {buildings.map((b, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: b.x,
            bottom: 0,
            width: b.bw,
            height: b.bh,
            backgroundColor: "#070a1e",
          }}
        >
          {b.windows.map((wd, j) => (
            <View
              key={j}
              style={{
                position: "absolute",
                left: wd.x,
                top: wd.y,
                width: 3,
                height: 4,
                backgroundColor: "rgba(251,191,36,0.55)",
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
