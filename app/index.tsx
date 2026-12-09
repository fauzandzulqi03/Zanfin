import React, { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { isOnboardingDone } from "../src/utils/preferences";

export default function IndexGate() {
  const [target, setTarget] = useState<"/(tabs)" | "/onboarding" | null>(null);

  useEffect(() => {
    let cancelled = false;
    isOnboardingDone()
      .then((done) => {
        if (!cancelled) {
          setTarget(done ? "/(tabs)" : "/onboarding");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTarget("/onboarding");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!target) {
    return null;
  }

  return <Redirect href={target} />;
}
