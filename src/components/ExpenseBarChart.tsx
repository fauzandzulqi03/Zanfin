import React, { useMemo, useState } from "react";
import { Dimensions, LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Svg, { G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { Colors, Fonts } from "../theme/tokens";
import { formatRupiah } from "../utils/format";
import { DailyExpensePoint, StatisticsPeriodDays } from "../utils/statistics";

interface ExpenseBarChartProps {
  data: DailyExpensePoint[];
  periodDays: StatisticsPeriodDays;
  selectedDateKey: string | null;
  onSelectDay: (day: DailyExpensePoint | null) => void;
}

const DEFAULT_CHART_WIDTH = Math.max(260, Dimensions.get("window").width - 64);
const CHART_HEIGHT = 186;
const Y_AXIS_WIDTH = 44;
const TOP_PAD = 12;
const X_AXIS_HEIGHT = 34;
const PLOT_HEIGHT = CHART_HEIGHT - TOP_PAD - X_AXIS_HEIGHT;

function formatAxisCompact(amount: number): string {
  if (amount <= 0) return "0";
  if (amount >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${val}jt`;
  }
  if (amount >= 1_000) {
    const val = Math.round(amount / 1_000);
    return `${val}rb`;
  }
  return `${Math.round(amount)}`;
}

function getNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 100_000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  let niceFactor = 10;
  if (normalized <= 1.2) niceFactor = 1.2;
  else if (normalized <= 1.5) niceFactor = 1.5;
  else if (normalized <= 2) niceFactor = 2;
  else if (normalized <= 2.5) niceFactor = 2.5;
  else if (normalized <= 3) niceFactor = 3;
  else if (normalized <= 4) niceFactor = 4;
  else if (normalized <= 5) niceFactor = 5;
  else if (normalized <= 6) niceFactor = 6;
  else if (normalized <= 8) niceFactor = 8;
  return Math.ceil(niceFactor * magnitude);
}

function createTopRoundedBarPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): string {
  const r = Math.min(radius, width / 2, height);
  const right = x + width;
  const bottom = y + height;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${right - r} ${y}`,
    `Q ${right} ${y} ${right} ${y + r}`,
    `L ${right} ${bottom}`,
    "Z",
  ].join(" ");
}

export function ExpenseBarChart({
  data,
  periodDays,
  selectedDateKey,
  onSelectDay,
}: ExpenseBarChartProps) {
  const [containerWidth, setContainerWidth] = useState(DEFAULT_CHART_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== containerWidth) {
      setContainerWidth(nextWidth);
    }
  }

  const rawMax = useMemo(
    () => data.reduce((max, item) => Math.max(max, item.amount), 0),
    [data]
  );
  const niceMax = useMemo(() => getNiceMax(rawMax), [rawMax]);

  const selectedDay = useMemo(
    () => data.find((item) => item.dateKey === selectedDateKey) ?? null,
    [data, selectedDateKey]
  );

  const plotLeft = Y_AXIS_WIDTH;
  const plotRight = Math.max(plotLeft + 120, containerWidth - 6);
  const plotWidth = plotRight - plotLeft;
  const count = Math.max(data.length, 1);
  const slotWidth = plotWidth / count;

  const barWidth =
    periodDays === 7
      ? Math.min(28, Math.max(16, slotWidth * 0.54))
      : Math.max(4, Math.min(8, slotWidth * 0.62));
  const barRadius = periodDays === 7 ? 6 : 2.5;

  const gridLevels = [
    { value: niceMax, y: TOP_PAD },
    { value: Math.round(niceMax / 2), y: TOP_PAD + PLOT_HEIGHT / 2 },
    { value: 0, y: TOP_PAD + PLOT_HEIGHT },
  ];

  const hasSelection = selectedDay !== null;

  return (
    <View style={styles.container}>
      {/* Interactive detail banner */}
      <View
        style={[
          styles.detailBox,
          selectedDay ? styles.detailBoxActive : styles.detailBoxIdle,
        ]}
      >
        {selectedDay ? (
          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Text numberOfLines={1} style={styles.detailDate}>
                {selectedDay.fullDateLabel}
              </Text>
              <Text numberOfLines={1} style={styles.detailCount}>
                {selectedDay.transactionCount > 0
                  ? `${selectedDay.transactionCount} transaksi pengeluaran`
                  : "Tidak ada pengeluaran"}
              </Text>
            </View>
            <Text numberOfLines={1} style={styles.detailAmount}>
              {formatRupiah(selectedDay.amount)}
            </Text>
          </View>
        ) : (
          <Text style={styles.detailPlaceholder}>
            Ketuk batang untuk lihat detail
          </Text>
        )}
      </View>

      <View onLayout={handleLayout} style={styles.chartWrap}>
        <Svg width={containerWidth} height={CHART_HEIGHT}>
          {/* Y-Axis Gridlines & Labels */}
          {gridLevels.map((level, idx) => (
            <G key={`grid-${idx}`}>
              <SvgText
                x={Y_AXIS_WIDTH - 8}
                y={level.y + 3.5}
                fontSize={10}
                fontFamily={Fonts.medium}
                fill={Colors.textMuted}
                textAnchor="end"
              >
                {formatAxisCompact(level.value)}
              </SvgText>
              <Line
                x1={plotLeft}
                y1={level.y}
                x2={plotRight}
                y2={level.y}
                stroke={idx === 2 ? "#EEF2F6" : "#F1F5F9"}
                strokeWidth={1}
                strokeDasharray={idx === 2 ? undefined : "4 4"}
              />
            </G>
          ))}

          {/* Bars + Touch Hit Targets */}
          {data.map((day, index) => {
            const slotX = plotLeft + index * slotWidth;
            const centerX = slotX + slotWidth / 2;
            const barX = centerX - barWidth / 2;
            const isSelected = selectedDateKey === day.dateKey;
            const isZero = day.amount <= 0;

            const barHeight = isZero
              ? 3
              : Math.max(5, (day.amount / niceMax) * PLOT_HEIGHT);
            const barY = TOP_PAD + PLOT_HEIGHT - barHeight;

            let barFill: string = isZero ? Colors.borderDashed : Colors.transfer;
            if (hasSelection) {
              if (isSelected) {
                barFill = isZero ? Colors.primary : Colors.accent;
              } else {
                barFill = isZero ? "#E2E8F0" : "#BFDBFE";
              }
            }

            const thirtyDayMiddleIndex = Math.floor((data.length - 1) / 2);
            const isThirtyDayStart = index === 0;
            const isThirtyDayMiddle = index === thirtyDayMiddleIndex;
            const isThirtyDayEnd = index === data.length - 1;
            const showLabel =
              periodDays === 7 ||
              (periodDays === 30 &&
                (isThirtyDayStart || isThirtyDayMiddle || isThirtyDayEnd));
            let textAnchor: "start" | "middle" | "end" = "middle";
            let labelX = centerX;
            if (periodDays === 30) {
              if (isThirtyDayStart) {
                textAnchor = "start";
                labelX = plotLeft;
              } else if (isThirtyDayEnd) {
                textAnchor = "end";
                labelX = plotRight;
              } else if (isThirtyDayMiddle) {
                textAnchor = "middle";
                labelX = plotLeft + plotWidth / 2;
              }
            }

            return (
              <G key={day.dateKey}>
                {isSelected ? (
                  <Rect
                    x={slotX + 1}
                    y={TOP_PAD - 2}
                    width={Math.max(slotWidth - 2, 4)}
                    height={PLOT_HEIGHT + 4}
                    rx={6}
                    fill={Colors.accentSoft}
                  />
                ) : null}

                {isZero ? (
                  <Rect
                    x={barX}
                    y={barY}
                    width={barWidth}
                    height={barHeight}
                    rx={1.5}
                    fill={barFill}
                  />
                ) : (
                  <Path
                    d={createTopRoundedBarPath(
                      barX,
                      barY,
                      barWidth,
                      barHeight,
                      barRadius
                    )}
                    fill={barFill}
                  />
                )}

                {showLabel ? (
                  periodDays === 7 ? (
                    <>
                      <SvgText
                        x={labelX}
                        y={TOP_PAD + PLOT_HEIGHT + 14}
                        fontSize={10.5}
                        fontFamily={isSelected ? Fonts.bold : Fonts.semiBold}
                        fill={isSelected ? Colors.accent : Colors.textSecondary}
                        textAnchor="middle"
                      >
                        {day.shortDayLabel}
                      </SvgText>
                      <SvgText
                        x={labelX}
                        y={TOP_PAD + PLOT_HEIGHT + 27}
                        fontSize={9.5}
                        fontFamily={isSelected ? Fonts.semiBold : Fonts.regular}
                        fill={isSelected ? Colors.accent : Colors.textMuted}
                        textAnchor="middle"
                      >
                        {day.compactDateLabel}
                      </SvgText>
                    </>
                  ) : (
                    <SvgText
                      x={labelX}
                      y={TOP_PAD + PLOT_HEIGHT + 18}
                      fontSize={10}
                      fontFamily={isSelected ? Fonts.bold : Fonts.medium}
                      fill={isSelected ? Colors.accent : Colors.textSecondary}
                      textAnchor={textAnchor}
                    >
                      {day.shortDateLabel}
                    </SvgText>
                  )
                ) : null}

                <Rect
                  x={slotX}
                  y={TOP_PAD - 4}
                  width={slotWidth}
                  height={PLOT_HEIGHT + X_AXIS_HEIGHT}
                  fill="transparent"
                  onPress={() => onSelectDay(isSelected ? null : day)}
                />
              </G>
            );
          })}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  detailBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  detailBoxIdle: {
    backgroundColor: Colors.bgCanvas,
    borderColor: Colors.borderDefault,
  },
  detailBoxActive: {
    backgroundColor: Colors.accentSoft,
    borderColor: "#BFDBFE",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  detailLeft: {
    flex: 1,
    gap: 2,
  },
  detailDate: {
    fontFamily: Fonts.bold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  detailCount: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  detailAmount: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.accent,
    flexShrink: 0,
  },
  detailPlaceholder: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  chartWrap: {
    width: "100%",
    alignItems: "center",
  },
});
