import "@/global.css";

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LaunchScreen } from "@/components/launch/launch-screen";
import { SkylineArt } from "@/components/launch/skyline";
import { refreshSession, restartSessionRestore } from "@/lib/api";
import { usePushNotifications } from "@/lib/push";
import { useSession } from "@/lib/session";
import { palette } from "@/theme/colors";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const p = scheme === "dark" ? palette.dark : palette.light;
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  const status = useSession((s) => s.status);
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // Restore the session from the stored refresh token before showing anything.
  useEffect(() => {
    refreshSession();
  }, []);

  // The native splash hands over to the animated launch screen as soon as the fonts are in; the app mounts under it
  // once the session is known, and the launch screen fades out on top.
  const [launching, setLaunching] = useState(true);
  const endLaunch = useCallback(() => setLaunching(false), []);
  const ready = fontsLoaded && status !== "loading";
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);
  if (!fontsLoaded) return null;

  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: p.bg, card: p.card, text: p.fg, border: p.border, primary: p.primary } };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={navTheme}>
            <StatusBar style="auto" />
            {ready ? <PushNotifications /> : null}
            {ready ? (
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg } }}>
                <Stack.Protected guard={status === "signedIn"}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="pay/[id]" />
                  <Stack.Screen name="repair/new" />
                  <Stack.Screen name="repair/[id]" />
                  <Stack.Screen name="listing/[id]" />
                  <Stack.Screen name="hometrust" />
                  <Stack.Screen name="verification" />
                  <Stack.Screen name="notifications" />
                  <Stack.Screen name="messages/index" />
                  <Stack.Screen name="messages/[id]" />
                  <Stack.Screen name="enquiries" />
                  <Stack.Screen name="saved-searches" />
                  <Stack.Screen name="lease/[id]" />
                  <Stack.Screen name="reviews" />
                  <Stack.Screen name="settings" />
                </Stack.Protected>
                <Stack.Protected guard={status !== "signedIn"}>
                  <Stack.Screen name="(auth)" />
                </Stack.Protected>
              </Stack>
            ) : null}
            {launching ? (
              <LaunchScreen
                ready={ready}
                onDone={endLaunch}
                onRetry={restartSessionRestore}
                name="HomeLedger"
                tagline="Rent smarter. Build your HomeTrust."
                brand={["#8b7dff", "#4338ca"]}
                nameAt={1800}
                Art={SkylineArt}
              />
            ) : null}
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Lives inside the query provider so a push can refresh the bell. */
function PushNotifications() {
  usePushNotifications();
  return null;
}
