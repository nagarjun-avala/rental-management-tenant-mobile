/**
 * New Year 2027 greeting (1 to 3 January 2027, device time zone).
 * Full-screen fireworks once per device (a tap skips), then a card at the top of Home with a close button.
 * Closing it is remembered on the device (SecureStore; localStorage on web); nothing goes to the server.
 * Reduced motion: no full-screen show, still card.
 * Preview any day: set EXPO_PUBLIC_NY2027_PREVIEW=1 (or add ?ny2027=preview on the web preview); it replays on every launch.
 * To remove: delete this folder and the <NewYear2027 /> line on Home.
 */
import * as SecureStore from "expo-secure-store";
import { LinearGradient } from "expo-linear-gradient";
import { X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StatusBar,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { usePalette } from "@/theme/colors";
import {
  CARD_LOOP,
  CARD_STILL_AT,
  cardShells,
  EveningSky,
  Fireworks,
  planShow,
} from "./fireworks";
import { greetingStage, STORAGE_KEYS, type GreetingStage } from "./schedule";

const INTRO_SECONDS = 5;
const INTRO_FADE = 0.5;
const CARD_LOOPS = 3; // the card's bursts stop after this many loops and rest on a still frame

function isPreview() {
  if (process.env.EXPO_PUBLIC_NY2027_PREVIEW === "1") return true;
  return (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("ny2027") === "preview"
  );
}

// Preview replays on every launch, so its flags live in memory only.
const memory: Record<string, boolean> = {};
async function readFlag(key: string): Promise<boolean> {
  if (isPreview()) return !!memory[key];
  try {
    if (Platform.OS === "web") return window.localStorage.getItem(key) === "1";
    return (await SecureStore.getItemAsync(key)) === "1";
  } catch {
    return !!memory[key];
  }
}
async function writeFlag(key: string) {
  memory[key] = true;
  if (isPreview()) return;
  try {
    if (Platform.OS === "web") window.localStorage.setItem(key, "1");
    else await SecureStore.setItemAsync(key, "1");
  } catch {
    // Storage unavailable: it stays hidden until the app restarts.
  }
}

/** Current stage, re-checked every minute so the greeting hides itself when 4 January starts. */
function useGreetingStage() {
  const reducedMotion = useReducedMotion();
  const [flags, setFlags] = useState<{
    introSeen: boolean;
    dismissed: boolean;
  } | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let live = true;
    Promise.all([
      readFlag(STORAGE_KEYS.introSeen),
      readFlag(STORAGE_KEYS.dismissed),
    ]).then(
      ([introSeen, dismissed]) => live && setFlags({ introSeen, dismissed }),
    );
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  const stage: GreetingStage = flags
    ? greetingStage({ now, preview: isPreview(), reducedMotion, ...flags })
    : "off";
  const mark = useCallback((key: keyof typeof STORAGE_KEYS) => {
    setFlags((f) => (f ? { ...f, [key]: true } : f));
    void writeFlag(STORAGE_KEYS[key]);
  }, []);
  return { stage, reducedMotion, mark };
}

function Intro({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(0);
  const [shells] = useState(() => planShow(11, INTRO_SECONDS - 0.6));
  useEffect(() => {
    t.value = withTiming(INTRO_SECONDS + INTRO_FADE, {
      duration: (INTRO_SECONDS + INTRO_FADE) * 1000,
      easing: Easing.linear,
    });
    const timer = setTimeout(onDone, (INTRO_SECONDS + INTRO_FADE) * 1000);
    return () => {
      clearTimeout(timer);
      cancelAnimation(t);
    };
  }, [t, onDone]);
  const fade = useAnimatedStyle(() => ({
    opacity:
      t.value > INTRO_SECONDS
        ? Math.max(0, 1 - (t.value - INTRO_SECONDS) / INTRO_FADE)
        : 1,
  }));
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDone}
    >
      <StatusBar barStyle="light-content" />
      <Animated.View style={[{ flex: 1 }, fade]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Happy New Year fireworks. Tap to skip."
          onPress={onDone}
          style={{ flex: 1, backgroundColor: "#070a1e" }}
        >
          <EveningSky w={width} h={height} />
          <Fireworks shells={shells} t={t} w={width} h={height} />
          <Text
            style={{
              position: "absolute",
              bottom: 40,
              left: 0,
              right: 0,
              textAlign: "center",
              color: "rgba(255,255,255,0.75)",
              fontSize: 12,
            }}
            className="font-jk-600"
          >
            Tap to skip
          </Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

function Card({
  message,
  still,
  onClose,
}: {
  message: string;
  still: boolean;
  onClose: () => void;
}) {
  const p = usePalette();
  const light = useColorScheme() !== "dark";
  const [box, setBox] = useState({ w: 0, h: 0 });
  const t = useSharedValue(CARD_STILL_AT);
  useEffect(() => {
    if (still) {
      t.value = CARD_STILL_AT;
      return;
    }
    t.value = 0;
    t.value = withSequence(
      withRepeat(
        withTiming(CARD_LOOP, {
          duration: CARD_LOOP * 1000,
          easing: Easing.linear,
        }),
        CARD_LOOPS - 1,
        false,
      ),
      withTiming(0, { duration: 0 }),
      withTiming(CARD_STILL_AT, {
        duration: CARD_STILL_AT * 1000,
        easing: Easing.linear,
      }),
    );
    return () => cancelAnimation(t);
  }, [still, t]);
  return (
    <Animated.View
      entering={still ? undefined : FadeInUp.duration(450)}
      style={{ marginBottom: 16 }}
    >
      <View
        className="overflow-hidden rounded-hero border border-border bg-card"
        accessibilityRole="summary"
        accessibilityLabel={`Happy New Year. Welcome to 2027. ${message}`}
      >
        <LinearGradient
          colors={
            light
              ? ["#eeeeff", "#ffffff", "#fdf0f4"]
              : ["#141a46", "#121735", "#2a1a3f"]
          }
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: "42%",
            }}
            onLayout={(e) =>
              setBox({
                w: e.nativeEvent.layout.width,
                h: e.nativeEvent.layout.height,
              })
            }
          >
            <Fireworks
              shells={cardShells(light)}
              t={t}
              w={box.w}
              h={box.h}
              radius={0.42}
              rockets={false}
            />
          </View>
          <View className="max-w-[68%] px-4 py-4">
            <Text
              style={{ color: p.primary }}
              className="font-jk-700 text-[11px] uppercase tracking-[1px]"
            >
              Happy New Year
            </Text>
            <Text className="mt-0.5 font-jk-800 text-[20px] tracking-tight text-fg">
              Welcome to 2027
            </Text>
            <Text className="mt-1 font-jk-500 text-[13px] leading-[18px] text-muted">
              {message}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close New Year greeting"
            hitSlop={8}
            onPress={onClose}
            style={{
              position: "absolute",
              top: 10,
              right: 10,
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: p.soft,
            }}
          >
            <X size={16} color={p.muted} />
          </Pressable>
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

export function NewYear2027({ message }: { message: string }) {
  const { stage, reducedMotion, mark } = useGreetingStage();
  const introDone = useCallback(() => mark("introSeen"), [mark]);
  if (stage === "off") return null;
  if (stage === "intro") return <Intro onDone={introDone} />;
  return (
    <Card
      message={message}
      still={reducedMotion}
      onClose={() => mark("dismissed")}
    />
  );
}
