import * as SplashScreen from "expo-splash-screen";

let splashHidden = false;

export function hideSplashOnReady(): void {
  if (splashHidden) return;
  splashHidden = true;
  requestAnimationFrame(() => {
    SplashScreen.hideAsync().catch(() => {});
  });
}
