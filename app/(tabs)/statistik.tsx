import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarDays, Flame, TrendingDown } from "lucide-react-native";
import { CategoryDonutChart } from "../../src/components/CategoryDonutChart";
import { DigitalWalletCard } from "../../src/components/DigitalWalletCard";
import { ExpenseBarChart } from "../../src/components/ExpenseBarChart";
import { getCategories } from "../../src/db/categories";
import {
  getPureExpenseTransactionsSince,
  subscribeTransactionsChanged,
} from "../../src/db/transactions";
import { Colors, Fonts } from "../../src/theme/tokens";
import { Category, Transaction } from "../../src/types/models";
import { formatRupiah } from "../../src/utils/format";
import {
  computeExpenseStatistics,
  DailyExpensePoint,
  getLocalPeriodStartIso,
  StatisticsPeriodDays,
} from "../../src/utils/statistics";

const PERIOD_OPTIONS: Array<{ days: StatisticsPeriodDays; label: string }> = [
  { days: 7, label: "7 Hari" },
  { days: 30, label: "30 Hari" },
];

export default function StatistikScreen() {
  const insets = useSafeAreaInsets();
  const [periodDays, setPeriodDays] = useState<StatisticsPeriodDays>(7);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedCategoryName, setSelectedCategoryName] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadVersion = useRef(0);

  const loadData = useCallback(async () => {
    const version = ++loadVersion.current;
    const startIso = getLocalPeriodStartIso(30);
    const [txRows, catRows] = await Promise.all([
      getPureExpenseTransactionsSince(startIso),
      getCategories("expense"),
    ]);
    if (version !== loadVersion.current) return;
    setTransactions(txRows);
    setCategories(catRows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    const subscription = subscribeTransactionsChanged(loadData);
    return () => subscription.remove();
  }, [loadData]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  function handleChangePeriod(nextDays: StatisticsPeriodDays) {
    if (nextDays === periodDays) return;
    setPeriodDays(nextDays);
    setSelectedDateKey(null);
    setSelectedCategoryName(null);
  }

  function handleSelectDay(day: DailyExpensePoint | null) {
    setSelectedDateKey(day ? day.dateKey : null);
  }

  const stats = React.useMemo(
    () => computeExpenseStatistics(transactions, categories, periodDays),
    [transactions, categories, periodDays]
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: Colors.bgCanvas,
        paddingTop: insets.top,
      }}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 120,
          gap: 14,
        }}
      >
        {/* Header + Compact Period Switcher */}
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <Text numberOfLines={1} style={styles.headerTitle}>
              Statistik
            </Text>
            <Text numberOfLines={1} style={styles.headerSubtitle}>
              Ringkasan pengeluaranmu
            </Text>
          </View>

          <View style={styles.periodTabs}>
            {PERIOD_OPTIONS.map((option) => {
              const active = periodDays === option.days;
              return (
                <Pressable
                  key={option.days}
                  onPress={() => handleChangePeriod(option.days)}
                  style={[styles.periodPill, active && styles.periodPillActive]}
                >
                  <Text
                    style={[
                      styles.periodPillText,
                      active && styles.periodPillTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Dark Summary Card */}
        <DigitalWalletCard
          height={186}
          contentStyle={{
            paddingTop: 16,
            paddingBottom: 14,
            justifyContent: "space-between",
          }}
          claspContent={
            <View style={styles.claspRow}>
              <CalendarDays
                size={12}
                color="#CBD5E1"
                strokeWidth={2}
                style={styles.claspIcon}
              />
              <Text numberOfLines={1} style={styles.claspText}>
                {periodDays} Hari
              </Text>
            </View>
          }
        >
          <View style={{ gap: 2, paddingRight: 104 }}>
            <Text numberOfLines={1} style={styles.cardLabel}>
              Total Pengeluaran
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={styles.cardHeroAmount}
            >
              {formatRupiah(stats.totalExpense)}
            </Text>
          </View>

          <View style={styles.summaryCapsule}>
            {/* Rata-rata / Hari */}
            <View style={styles.summaryCol}>
              <View style={styles.summaryColHeader}>
                <TrendingDown size={13} color="#60A5FA" />
                <Text numberOfLines={1} style={styles.summaryColLabel}>
                  Rata-rata / Hari
                </Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.74}
                style={styles.summaryColValue}
              >
                {formatRupiah(stats.averagePerDay)}
              </Text>
              <Text numberOfLines={1} style={styles.summaryColDate}>
                {stats.transactionCount} transaksi
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            {/* Pengeluaran Tertinggi */}
            <View style={styles.summaryCol}>
              <View style={styles.summaryColHeader}>
                <Flame size={13} color="#F87171" />
                <Text numberOfLines={1} style={styles.summaryColLabel}>
                  Pengeluaran Tertinggi
                </Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.74}
                style={[styles.summaryColValue, { color: "#FCA5A5" }]}
              >
                {stats.highestDay
                  ? formatRupiah(stats.highestDay.amount)
                  : "Rp 0"}
              </Text>
              <Text numberOfLines={1} style={styles.summaryColDate}>
                {stats.highestDay
                  ? stats.highestDay.shortDateLabel
                  : "Belum ada"}
              </Text>
            </View>
          </View>
        </DigitalWalletCard>

        {/* Daily Bar Chart Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.sectionTitle}>Pengeluaran Harian</Text>
              <Text style={styles.sectionSubtitle}>
                {periodDays === 7 ? "7 hari terakhir" : "30 hari terakhir"}
              </Text>
            </View>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>{periodDays}H</Text>
            </View>
          </View>

          <ExpenseBarChart
            data={stats.dailySeries}
            periodDays={periodDays}
            selectedDateKey={selectedDateKey}
            onSelectDay={handleSelectDay}
          />
        </View>

        {/* Category Donut Chart Card */}
        <View style={styles.sectionCard}>
          <Pressable
            onPress={() => setSelectedCategoryName(null)}
            style={styles.sectionHeader}
          >
            <Text style={styles.sectionTitle}>Rincian Kategori</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>{periodDays} Hari</Text>
            </View>
          </Pressable>

          <CategoryDonutChart
            categories={stats.categoryBreakdown}
            totalExpense={stats.totalExpense}
            periodDays={periodDays}
            selectedCategoryName={selectedCategoryName}
            onSelectCategory={setSelectedCategoryName}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  periodTabs: {
    flexDirection: "row",
    backgroundColor: Colors.bgMuted,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    padding: 3,
    borderRadius: 12,
    gap: 2,
    flexShrink: 0,
  },
  periodPill: {
    paddingHorizontal: 11,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  periodPillActive: {
    backgroundColor: Colors.bgSurface,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  periodPillText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    includeFontPadding: false,
    color: Colors.textSecondary,
  },
  periodPillTextActive: {
    fontFamily: Fonts.bold,
    color: Colors.textPrimary,
  },
  claspRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  claspIcon: {
    transform: [{ translateY: -0.5 }],
  },
  claspText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    lineHeight: 13,
    includeFontPadding: false,
    color: "#E2E8F0",
  },
  cardLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textOnDarkMuted,
  },
  cardHeroAmount: {
    fontFamily: Fonts.bold,
    fontSize: 28,
    letterSpacing: -0.6,
    includeFontPadding: false,
    color: Colors.textOnDark,
  },
  summaryCapsule: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryColHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  summaryColLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: "#94A3B8",
  },
  summaryColValue: {
    fontFamily: Fonts.bold,
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  summaryColDate: {
    fontFamily: Fonts.medium,
    fontSize: 10.5,
    color: "#94A3B8",
  },
  summaryDivider: {
    width: 1,
    height: 36,
    alignSelf: "center",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    marginHorizontal: 12,
  },
  sectionCard: {
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: Colors.bgMuted,
  },
  badgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textSubtle,
  },
});
