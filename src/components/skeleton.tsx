import { useEffect } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

/** Soft pulsing block that stands in for content while it loads. */
export function Skeleton({ className, style }: { className?: string; style?: object }) {
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
  }, [o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View className={`rounded-lg bg-soft ${className ?? ""}`} style={[style, anim]} />;
}
