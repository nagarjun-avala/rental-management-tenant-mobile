import { useId } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { usePalette } from "@/theme/colors";

const MIN = 300;
const MAX = 900;
/** The ring covers 3/4 of a circle, open at the bottom left, like the designs. */
const SWEEP = 0.75;

export function ScoreRing({ score, size = 120, stroke = 10, light = false }: { score: number; size?: number; stroke?: number; light?: boolean }) {
  const p = usePalette();
  // One gradient id per ring: on web a duplicate id inside a hidden screen leaves the arc unpainted.
  const gid = `ring-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, Math.max(0, (score - MIN) / (MAX - MIN)));
  const track = light ? "rgba(255,255,255,0.18)" : p.soft;
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "135deg" }] }}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor="#5eead4" />
            <Stop offset="1" stopColor="#8b83ff" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" strokeDasharray={`${c * SWEEP} ${c}`} strokeLinecap="round" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c * SWEEP * frac} ${c}`}
          strokeLinecap="round"
        />
      </Svg>
      <Text style={{ fontSize: size * 0.27 }} className={`font-jk-800 ${light ? "text-white" : "text-fg"}`}>
        {score}
      </Text>
      <Text style={{ fontSize: Math.max(11, size * 0.08) }} className={`font-jk-600 ${light ? "text-white/70" : "text-muted"}`}>
        of {MAX}
      </Text>
    </View>
  );
}
