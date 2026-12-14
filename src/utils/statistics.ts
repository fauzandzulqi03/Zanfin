import { Category, Transaction } from "../types/models";

export type StatisticsPeriodDays = 7 | 30;

export interface DailyExpensePoint {
  dateKey: string;
  shortDayLabel: string;
  shortDateLabel: string;
  compactDateLabel: string;
  fullDateLabel: string;
  amount: number;
  transactionCount: number;
}

export interface CategoryExpenseItem {
  name: string;
  iconName: string;
  color: string;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface HighestExpenseDay {
  dateKey: string;
  amount: number;
  shortDateLabel: string;
  fullDateLabel: string;
  transactionCount: number;
}

export interface ExpenseStatisticsResult {
  periodDays: StatisticsPeriodDays;
  totalExpense: number;
  averagePerDay: number;
  transactionCount: number;
  highestDay: HighestExpenseDay | null;
  dailySeries: DailyExpensePoint[];
  categoryBreakdown: CategoryExpenseItem[];
}

const EXCLUDED_EXPENSE_CATEGORY_TOKENS = new Set([
  "piutang",
  "transfer",
  "top up",
  "topup",
  "tarik tunai",
  "setor tunai",
]);

const DAYS_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const CATEGORY_PALETTE = [
  "#2563EB",
  "#059669",
  "#D97706",
  "#DC2626",
  "#7C3AED",
  "#0891B2",
  "#DB2777",
  "#475569",
];

const FALLBACK_ICON_MAP: Record<string, string> = {
  makan: "utensils",
  "makan/jajan": "utensils",
  jajan: "coffee",
  bensin: "fuel",
  transportasi: "bus",
  ongkos: "bus",
  tagihan: "receipt",
  belanja: "shopping-bag",
  kesehatan: "heart-pulse",
  hiburan: "gamepad-2",
  pendidikan: "graduation-cap",
  lainnya: "circle-ellipsis",
};

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseTransactionLocalDate(rawDate: string): Date | null {
  if (!rawDate) return null;
  const dateOnlyMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function getLocalPeriodStartIso(
  periodDays: StatisticsPeriodDays,
  now = new Date()
): string {
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - (periodDays - 1),
    0,
    0,
    0,
    0
  );
  return start.toISOString();
}

function parseCategoryList(category: string): string[] {
  return category
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isPureExpenseTransaction(tx: Transaction): boolean {
  if (tx.type !== "expense") return false;
  if (tx.amount <= 0) return false;

  const tokens = parseCategoryList(tx.category).map((item) =>
    item.toLowerCase()
  );
  if (tokens.some((token) => EXCLUDED_EXPENSE_CATEGORY_TOKENS.has(token))) {
    return false;
  }

  return true;
}

function resolveCategoryIcon(
  categoryName: string,
  dbCategories: Category[]
): string {
  const normalized = categoryName.trim().toLowerCase();
  const matched = dbCategories.find(
    (cat) => cat.name.trim().toLowerCase() === normalized
  );
  if (matched?.icon_name) return matched.icon_name;
  return FALLBACK_ICON_MAP[normalized] ?? "circle-ellipsis";
}

export function computeExpenseStatistics(
  transactions: Transaction[],
  dbCategories: Category[],
  periodDays: StatisticsPeriodDays,
  now = new Date()
): ExpenseStatisticsResult {
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dailyMap = new Map<string, DailyExpensePoint>();
  const dailySeries: DailyExpensePoint[] = [];

  for (let offset = periodDays - 1; offset >= 0; offset--) {
    const date = new Date(
      todayLocal.getFullYear(),
      todayLocal.getMonth(),
      todayLocal.getDate() - offset
    );
    const dateKey = toLocalDateKey(date);
    const dayNum = date.getDate();
    const monthNum = date.getMonth() + 1;
    const monthShort = MONTHS_SHORT_ID[date.getMonth()];
    const dayShort = DAYS_SHORT_ID[date.getDay()];

    const point: DailyExpensePoint = {
      dateKey,
      shortDayLabel: dayShort,
      shortDateLabel: `${dayNum} ${monthShort}`,
      compactDateLabel: `${dayNum}/${monthNum}`,
      fullDateLabel: `${dayShort}, ${dayNum} ${monthShort} ${date.getFullYear()}`,
      amount: 0,
      transactionCount: 0,
    };

    dailyMap.set(dateKey, point);
    dailySeries.push(point);
  }

  const categoryTotals = new Map<
    string,
    { amount: number; transactionCount: number }
  >();

  for (const tx of transactions) {
    if (!isPureExpenseTransaction(tx)) continue;

    const localDate = parseTransactionLocalDate(tx.transaction_date);
    if (!localDate) continue;

    const dateKey = toLocalDateKey(localDate);
    const bucket = dailyMap.get(dateKey);
    if (!bucket) continue;

    const amount = Math.round(tx.amount);
    bucket.amount += amount;
    bucket.transactionCount += 1;

    const parsedCats = parseCategoryList(tx.category);
    const primaryCategory = parsedCats[0] || "Lainnya";
    const existing = categoryTotals.get(primaryCategory) ?? {
      amount: 0,
      transactionCount: 0,
    };
    existing.amount += amount;
    existing.transactionCount += 1;
    categoryTotals.set(primaryCategory, existing);
  }

  let totalExpense = 0;
  let transactionCount = 0;
  for (const info of categoryTotals.values()) {
    totalExpense += info.amount;
    transactionCount += info.transactionCount;
  }

  let highestDay: HighestExpenseDay | null = null;
  for (const day of dailySeries) {
    if (day.amount <= 0) continue;
    if (!highestDay || day.amount >= highestDay.amount) {
      highestDay = {
        dateKey: day.dateKey,
        amount: day.amount,
        shortDateLabel: `${day.shortDayLabel}, ${day.shortDateLabel}`,
        fullDateLabel: day.fullDateLabel,
        transactionCount: day.transactionCount,
      };
    }
  }

  const categoryBreakdown: CategoryExpenseItem[] = Array.from(
    categoryTotals.entries()
  )
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([name, info], index) => ({
      name,
      iconName: resolveCategoryIcon(name, dbCategories),
      color: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length],
      amount: info.amount,
      percentage: totalExpense > 0 ? (info.amount / totalExpense) * 100 : 0,
      transactionCount: info.transactionCount,
    }));

  return {
    periodDays,
    totalExpense,
    averagePerDay: Math.round(totalExpense / periodDays),
    transactionCount,
    highestDay,
    dailySeries,
    categoryBreakdown,
  };
}
