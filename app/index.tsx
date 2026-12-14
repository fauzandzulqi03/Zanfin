import React, { useEffect, useRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Colors, Fonts } from "../src/theme/tokens";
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

  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/zanfin-logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.brandTitle}>Zanfin</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.walletDarkMid,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 120,
    height: 120,
  },
  brandTitle: {
    marginTop: 6,
    color: Colors.textOnDark,
    fontFamily: Fonts.bold,
    fontSize: 28,
    letterSpacing: 1.2,
    includeFontPadding: false,
  },
});
