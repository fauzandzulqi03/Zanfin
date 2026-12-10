import { Transaction } from "../types/models";

export function formatRupiah(amount: number, withPrefix = true): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return withPrefix ? `Rp ${formatted}` : formatted;
}

export function formatShortRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `Rp ${val}jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `Rp ${val}rb`;
  }
  return `Rp ${abs}`;
}

export function parseNumericInput(text: string): number {
  const digits = text.replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

const MONTHS_SHORT = [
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

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getDate();
  const month = MONTHS_SHORT[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function getDateGroupLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Lainnya";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "Hari Ini";
  if (diffDays === 1) return "Kemarin";
  return formatDateShort(iso);
}

export function formatRelativeTime(iso: string): string {
  const group = getDateGroupLabel(iso);
  const time = formatTime(iso);
  return time ? `${group}, ${time}` : group;
}

export function formatFilterDateLabel(date: Date | null): string {
  if (!date) return "Semua Tanggal";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (target.getTime() === today.getTime()) return "Hari Ini";
  if (target.getTime() === yesterday.getTime()) return "Kemarin";

  const day = String(target.getDate()).padStart(2, "0");
  const month = MONTHS_SHORT[target.getMonth()];
  const year = target.getFullYear();
  return `${day} ${month} ${year}`;
}

export function getRemainingDaysInMonth(): number {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remaining = lastDay - now.getDate() + 1;
  return Math.max(1, remaining);
}

export function calculateDailySafeLimit(
  totalBalance: number,
  manualOverride: number | null
): number {
  if (manualOverride !== null && manualOverride > 0) {
    return manualOverride;
  }
  const days = getRemainingDaysInMonth();
  return Math.max(0, Math.floor(totalBalance / days));
}

export interface MonthlySafeLimitResult {
  idealMonthlyLimit: number;
  statusLabel: string;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function calculateMonthlySafeLimit(
  transactions: Transaction[],
  totalSaldo: number
): MonthlySafeLimitResult {
  const nowTime = Date.now();
  const thirtyDaysAgoTime = nowTime - 30 * MS_PER_DAY;

  let totalExpense30Days = 0;
  let earliestTxTime: number | null = null;

  for (const tx of transactions) {
    const txTime = new Date(tx.transaction_date).getTime();
    if (Number.isNaN(txTime)) continue;

    if (earliestTxTime === null || txTime < earliestTxTime) {
      earliestTxTime = txTime;
    }

    if (
      tx.type === "expense" &&
      txTime >= thirtyDaysAgoTime &&
      txTime <= nowTime
    ) {
      totalExpense30Days += tx.amount;
    }
  }

  const activeDays =
    earliestTxTime !== null
      ? Math.min(30, Math.max(1, Math.floor((nowTime - earliestTxTime) / MS_PER_DAY) + 1))
      : 1;

  if (activeDays < 7) {
    return {
      idealMonthlyLimit: Math.max(0, Math.round(totalSaldo * 0.8)),
      statusLabel: "Estimasi awal (80% dari total saldomu)",
    };
  }

  const dailyAvg = totalExpense30Days / Math.max(activeDays, 1);
  const projectedMonthly = Math.round(dailyAvg * 30);

  if (totalSaldo >= projectedMonthly) {
    return {
      idealMonthlyLimit: projectedMonthly,
      statusLabel: "Ideal sesuai pola pengeluaran 30 hari terakhirmu",
    };
  }

  return {
    idealMonthlyLimit: Math.max(0, Math.round(totalSaldo * 0.85)),
    statusLabel: "Disesuaikan dengan sisa saldomu saat ini",
  };
}
