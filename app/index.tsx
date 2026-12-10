import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Colors } from "../src/theme/tokens";
import { isOnboardingDone } from "../src/utils/preferences";
import { getInitialOnboardingDone } from "../src/utils/splash";

export default function IndexGate() {
  const router = useRouter();
  const hasNavigatedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    function navigateOnce(done: boolean) {
      if (cancelled || hasNavigatedRef.current) return;
      hasNavigatedRef.current = true;
      router.replace(done ? "/(tabs)" : "/onboarding");
    }

    const cached = getInitialOnboardingDone();
    if (cached !== null) {
      navigateOnce(cached);
      return () => {
        cancelled = true;
      };
    }

    isOnboardingDone()
      .then((done) => navigateOnce(done))
      .catch(() => navigateOnce(false));

    return () => {
      cancelled = true;
    };
  }, [router]);

  return <View style={{ flex: 1, backgroundColor: Colors.bgCanvas }} />;
}
