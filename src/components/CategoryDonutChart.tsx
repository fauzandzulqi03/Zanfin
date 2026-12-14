import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import {
  Bus,
  CircleEllipsis,
  Coffee,
  Fuel,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  PieChart,
  Receipt,
  ShoppingBag,
  Utensils,
} from "lucide-react-native";
import { Colors, Fonts } from "../theme/tokens";
import { formatRupiah, formatShortRupiah } from "../utils/format";
import { CategoryExpenseItem, StatisticsPeriodDays } from "../utils/statistics";

interface CategoryDonutChartProps {
  categories: CategoryExpenseItem[];
  totalExpense: number;
  periodDays: StatisticsPeriodDays;
  selectedCategoryName?: string | null;
  onSelectCategory?: (categoryName: string | null) => void;
}

const DONUT_SIZE = 192;
const STROKE_WIDTH = 24;
const CENTER = DONUT_SIZE / 2;
const RADIUS = (DONUT_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TOUCH_INNER_RADIUS = Math.max(24, RADIUS - STROKE_WIDTH / 2 - 14);
const TOUCH_OUTER_RADIUS = Math.min(DONUT_SIZE / 2, RADIUS + STROKE_WIDTH / 2 + 14);
const MIN_TOUCH_SPAN_DEG = 20;

function renderCategoryIcon(iconName: string, color: string) {
  const props = { size: 15, color, strokeWidth: 2.1 };
  switch (iconName) {
    case "utensils":
      return <Utensils {...props} />;
    case "coffee":
      return <Coffee {...props} />;
    case "fuel":
      return <Fuel {...props} />;
    case "bus":
      return <Bus {...props} />;
    case "receipt":
      return <Receipt {...props} />;
    case "shopping-bag":
      return <ShoppingBag {...props} />;
    case "heart-pulse":
      return <HeartPulse {...props} />;
    case "gamepad-2":
      return <Gamepad2 {...props} />;
    case "graduation-cap":
      return <GraduationCap {...props} />;
    default:
      return <CircleEllipsis {...props} />;
  }
}

function formatPercent(value: number): string {
  if (value <= 0) return "0%";
  if (value < 0.1) return "<0.1%";
  return `${value.toFixed(1).replace(/\.0$/, "")}%`;
}

function formatDonutCenterAmount(amount: number): string {
  if (Math.abs(amount) >= 10_000_000) {
    return formatShortRupiah(amount);
  }
  return formatRupiah(amount);
}

function getCenterAmountFontSize(formattedAmount: string): number {
  if (formattedAmount.length >= 12) return 13.5;
  if (formattedAmount.length >= 10) return 14.5;
  return 15.5;
}

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function createDonutTouchSectorPath(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startDeg: number,
  endDeg: number
): string {
  const clampedSpan = Math.min(359.5, Math.max(0.5, endDeg - startDeg));
  const resolvedEndDeg = startDeg + clampedSpan;
  const outerStart = polarToCartesian(cx, cy, outerRadius, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerRadius, resolvedEndDeg);
  const innerEnd = polarToCartesian(cx, cy, innerRadius, resolvedEndDeg);
  const innerStart = polarToCartesian(cx, cy, innerRadius, startDeg);
  const largeArcFlag = clampedSpan > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function CategoryDonutChart({
  categories,
  totalExpense,
  periodDays,
  selectedCategoryName: controlledSelected,
  onSelectCategory,
}: CategoryDonutChartProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const isControlled = controlledSelected !== undefined;
  const selectedCategoryName = isControlled
    ? controlledSelected
    : internalSelected;

  function setSelected(next: string | null) {
    if (!isControlled) {
      setInternalSelected(next);
    }
    onSelectCategory?.(next);
  }

  useEffect(() => {
    if (!isControlled) {
      setInternalSelected(null);
    }
  }, [periodDays, isControlled]);

  const slices = useMemo(() => {
    if (totalExpense <= 0 || categories.length === 0) return [];
    const hasMultiple = categories.length > 1;
    let cumulativeArc = 0;
    let cumulativeDeg = 0;

    return categories.map((item) => {
      const ratio = item.amount / totalExpense;
      const arcLength = ratio * CIRCUMFERENCE;
      const sliceGap = hasMultiple ? Math.min(3, arcLength * 0.35) : 0;
      const dashLength = hasMultiple
        ? Math.max(1.5, arcLength - sliceGap)
        : CIRCUMFERENCE;
      const offset = -(cumulativeArc + sliceGap / 2);

      const angleSpan = ratio * 360;
      const midAngle = cumulativeDeg + angleSpan / 2;
      const touchSpan = Math.max(angleSpan, MIN_TOUCH_SPAN_DEG);
      const touchStartDeg = midAngle - touchSpan / 2;
      const touchEndDeg = midAngle + touchSpan / 2;

      cumulativeArc += arcLength;
      cumulativeDeg += angleSpan;

      return {
        ...item,
        dashLength,
        offset,
        isFullCircle: !hasMultiple || angleSpan >= 359.5,
        touchPath: createDonutTouchSectorPath(
          CENTER,
          CENTER,
          TOUCH_INNER_RADIUS,
          TOUCH_OUTER_RADIUS,
          touchStartDeg,
          touchEndDeg
        ),
      };
    });
  }, [categories, totalExpense]);

  const activeCategory = useMemo(
    () =>
      categories.find((item) => item.name === selectedCategoryName) ?? null,
    [categories, selectedCategoryName]
  );

  const centerAmountText = formatDonutCenterAmount(
    activeCategory ? activeCategory.amount : totalExpense
  );
  const centerAmountFontSize = getCenterAmountFontSize(centerAmountText);

  function toggleCategory(name: string) {
    setSelected(selectedCategoryName === name ? null : name);
  }

  function clearSelection() {
    if (selectedCategoryName !== null) {
      setSelected(null);
    }
  }

  if (totalExpense <= 0 || categories.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyIconCircle}>
          <PieChart size={22} color={Colors.textMuted} strokeWidth={1.8} />
        </View>
        <Text style={styles.emptyTitle}>Belum ada pengeluaran</Text>
        <Text style={styles.emptySubtitle}>
          Belum ada catatan pengeluaran dalam {periodDays} hari terakhir.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* SVG Donut + Flanking Tap-to-Deselect Areas */}
      <View style={styles.donutSection}>
        <Pressable style={styles.donutSideTap} onPress={clearSelection} />

        <View style={styles.donutWrap}>
          <Svg width={DONUT_SIZE} height={DONUT_SIZE}>
            {/* Outer background hit area inside SVG box */}
            <Rect
              x={0}
              y={0}
              width={DONUT_SIZE}
              height={DONUT_SIZE}
              fill="#000000"
              fillOpacity={0.001}
              onPress={clearSelection}
            />

            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={Colors.bgMuted}
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />

            {/* Visual Crisp Arcs (uniform strokeWidth, smooth circle) */}
            <G rotation={-90} origin={`${CENTER}, ${CENTER}`}>
              {slices.map((slice) => {
                const isSelected = selectedCategoryName === slice.name;
                const dimmed = selectedCategoryName !== null && !isSelected;
                return (
                  <Circle
                    key={slice.name}
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    stroke={slice.color}
                    strokeWidth={STROKE_WIDTH}
                    strokeOpacity={dimmed ? 0.3 : 1}
                    strokeDasharray={`${slice.dashLength} ${CIRCUMFERENCE}`}
                    strokeDashoffset={slice.offset}
                    strokeLinecap="butt"
                    fill="none"
                  />
                );
              })}
            </G>

            {/* Wide Transparent Touch Targets */}
            {slices.map((slice) =>
              slice.isFullCircle ? (
                <Circle
                  key={`touch-${slice.name}`}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  stroke="#000000"
                  strokeOpacity={0.001}
                  strokeWidth={STROKE_WIDTH + 24}
                  fill="none"
                  onPress={() => toggleCategory(slice.name)}
                />
              ) : (
                <Path
                  key={`touch-${slice.name}`}
                  d={slice.touchPath}
                  fill="#000000"
                  fillOpacity={0.001}
                  onPress={() => toggleCategory(slice.name)}
                />
              )
            )}

            {/* Center Hole Tap-to-Deselect */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={TOUCH_INNER_RADIUS - 1}
              fill="#000000"
              fillOpacity={0.001}
              onPress={clearSelection}
            />
          </Svg>

          {/* Center Summary — Pressable so hole tap deselects (overlay blocks SVG) */}
          <Pressable
            onPress={clearSelection}
            accessibilityRole="button"
            accessibilityLabel="Batalkan pilihan kategori"
            style={styles.donutCenter}
          >
            <Text numberOfLines={1} style={styles.centerLabel}>
              {activeCategory ? activeCategory.name : "Total Keluar"}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.62}
              style={[styles.centerAmount, { fontSize: centerAmountFontSize }]}
            >
              {centerAmountText}
            </Text>
            {activeCategory ? (
              <Text
                numberOfLines={1}
                style={[styles.centerPercent, { color: activeCategory.color }]}
              >
                {formatPercent(activeCategory.percentage)}
              </Text>
            ) : (
              <Text numberOfLines={1} style={styles.centerSub}>
                {categories.length} kategori
              </Text>
            )}
          </Pressable>
        </View>

        <Pressable style={styles.donutSideTap} onPress={clearSelection} />
      </View>

      {/* Category Breakdown List (gap taps deselect) */}
      <Pressable onPress={clearSelection} style={styles.listWrap}>
        {categories.map((item) => {
          const isSelected = selectedCategoryName === item.name;
          return (
            <Pressable
              key={item.name}
              onPress={() => toggleCategory(item.name)}
              style={[
                styles.catRow,
                isSelected && {
                  borderWidth: 1.5,
                  borderColor: item.color,
                  backgroundColor: `${item.color}10`,
                },
              ]}
            >
              <View style={styles.catTopRow}>
                <View style={styles.catLeft}>
                  <View
                    style={[
                      styles.catIconBadge,
                      { backgroundColor: `${item.color}18` },
                    ]}
                  >
                    {renderCategoryIcon(item.iconName, item.color)}
                  </View>
                  <View style={styles.catTextCol}>
                    <Text numberOfLines={1} style={styles.catName}>
                      {item.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.catCount}>
                      {item.transactionCount} transaksi
                    </Text>
                  </View>
                </View>

                <View style={styles.catRight}>
                  <Text numberOfLines={1} style={styles.catAmount}>
                    {formatRupiah(item.amount)}
                  </Text>
                  <Text numberOfLines={1} style={styles.catPercent}>
                    {formatPercent(item.percentage)}
                  </Text>
                </View>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(100, Math.max(2, item.percentage))}%`,
                      backgroundColor: item.color,
                    },
                  ]}
                />
              </View>
            </Pressable>
          );
        })}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
  },
  donutSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  donutSideTap: {
    flex: 1,
    alignSelf: "stretch",
  },
  donutWrap: {
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  donutCenter: {
    position: "absolute",
    width: DONUT_SIZE - STROKE_WIDTH * 2 - 14,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  centerLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  centerAmount: {
    fontFamily: Fonts.bold,
    fontSize: 15.5,
    color: Colors.textPrimary,
    textAlign: "center",
  },
  centerPercent: {
    fontFamily: Fonts.bold,
    fontSize: 11.5,
    color: Colors.accent,
  },
  centerSub: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    color: Colors.textMuted,
  },
  listWrap: {
    gap: 10,
  },
  catRow: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: Colors.bgCanvas,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    gap: 8,
  },
  catTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  catLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  catIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  catTextCol: {
    flex: 1,
    gap: 2,
  },
  catName: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  catCount: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  catRight: {
    alignItems: "flex-end",
    gap: 2,
    flexShrink: 0,
  },
  catAmount: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  catPercent: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderDefault,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  emptyWrap: {
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 8,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.bgMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: "center",
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
});
