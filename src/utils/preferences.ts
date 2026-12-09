import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  ONBOARDING_DONE: "@zanfin/onboarding_done",
  USER_NAME: "@zanfin/user_name",
  HIDE_BALANCE: "@zanfin/hide_balance",
  DAILY_LIMIT_OVERRIDE: "@zanfin/daily_limit_override",
} as const;

export async function isOnboardingDone(): Promise<boolean> {
  const val = await AsyncStorage.getItem(KEYS.ONBOARDING_DONE);
  return val === "true";
}

export async function setOnboardingDone(done: boolean): Promise<void> {
  await AsyncStorage.setItem(KEYS.ONBOARDING_DONE, done ? "true" : "false");
}

export async function getUserName(): Promise<string> {
  const val = await AsyncStorage.getItem(KEYS.USER_NAME);
  return val?.trim() || "Fauzan";
}

export async function setUserName(name: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.USER_NAME, name.trim() || "Fauzan");
}

export async function getHideBalance(): Promise<boolean> {
  const val = await AsyncStorage.getItem(KEYS.HIDE_BALANCE);
  return val === "true";
}

export async function setHideBalance(hide: boolean): Promise<void> {
  await AsyncStorage.setItem(KEYS.HIDE_BALANCE, hide ? "true" : "false");
}

export async function getDailyLimitOverride(): Promise<number | null> {
  const val = await AsyncStorage.getItem(KEYS.DAILY_LIMIT_OVERRIDE);
  if (!val) return null;
  const num = parseInt(val, 10);
  return Number.isNaN(num) || num <= 0 ? null : num;
}

export async function setDailyLimitOverride(
  limit: number | null
): Promise<void> {
  if (limit === null || limit <= 0) {
    await AsyncStorage.removeItem(KEYS.DAILY_LIMIT_OVERRIDE);
  } else {
    await AsyncStorage.setItem(KEYS.DAILY_LIMIT_OVERRIDE, String(Math.round(limit)));
  }
}

export async function clearAllPreferences(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(KEYS));
}
