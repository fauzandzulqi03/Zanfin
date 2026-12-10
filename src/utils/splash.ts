import * as SplashScreen from "expo-splash-screen";

let splashHidden = false;
let hideScheduled = false;
let initialOnboardingDone: boolean | null = null;
let preventAutoHidePromise: Promise<unknown> | null = null;

export function registerPreventAutoHide(promise: Promise<unknown>): void {
  preventAutoHidePromise = promise;
}

export function getPreventAutoHidePromise(): Promise<unknown> {
  if (!preventAutoHidePromise) {
    preventAutoHidePromise = SplashScreen.preventAutoHideAsync().catch(
      () => {}
    );
  }
  return preventAutoHidePromise;
}

export function setInitialOnboardingDone(done: boolean): void {
  initialOnboardingDone = done;
}

export function getInitialOnboardingDone(): boolean | null {
  return initialOnboardingDone;
}

export function hideSplashOnReady(): void {
  if (splashHidden || hideScheduled) return;
  hideScheduled = true;

  const preventPromise = getPreventAutoHidePromise();

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      preventPromise.finally(() => {
        if (splashHidden) return;
        splashHidden = true;
        try {
          // Android always fades native splash unless exit duration is zero.
          SplashScreen.setOptions({ duration: 0, fade: false });
        } catch {
          // setOptions is unavailable in some Expo Go environments.
        }
        SplashScreen.hideAsync().catch(() => {});
      });
    });
  });
}
