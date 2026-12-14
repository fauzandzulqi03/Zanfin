import "../global.css";
import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { getDatabase } from "../src/db/client";
import { Colors } from "../src/theme/tokens";
import { isOnboardingDone } from "../src/utils/preferences";
import {
  registerPreventAutoHide,
  setInitialOnboardingDone,
} from "../src/utils/splash";

// Android always uses its native exit animation; duration 0 makes splash removal solid.
SplashScreen.setOptions({ duration: 0, fade: false });

const preventAutoHidePromise = SplashScreen.preventAutoHideAsync().catch(
  () => {}
);
registerPreventAutoHide(preventAutoHidePromise);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [, , done] = await Promise.all([
          preventAutoHidePromise,
          getDatabase(),
          isOnboardingDone(),
        ]);
        if (!cancelled) {
          setInitialOnboardingDone(done);
        }
      } catch {
        await preventAutoHidePromise;
        // Proceed to routing even if initialization throws; IndexGate handles fallback.
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready || (!fontsLoaded && !fontError)) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: Colors.bgCanvas }}
    >
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.bgCanvas },
        }}
      >
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "none" }} />
        <Stack.Screen name="onboarding" options={{ animation: "none" }} />
        <Stack.Screen
          name="mutasi"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="settings"
          options={{ animation: "slide_from_right" }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
