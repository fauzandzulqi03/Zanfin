import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { Colors, Fonts } from "../theme/tokens";

const MONTHS_FULL = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export interface DatePickerModalProps {
  visible: boolean;
  selectedDate: Date | null;
  onSelect: (date: Date) => void;
  onClose: () => void;
  onReset?: () => void;
  title?: string;
}

export function DatePickerModal({
  visible,
  selectedDate,
  onSelect,
  onClose,
  onReset,
  title = "Pilih Tanggal",
}: DatePickerModalProps) {
  const initialRef = selectedDate ?? new Date();
  const [viewYear, setViewYear] = useState(initialRef.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialRef.getMonth());

  useEffect(() => {
    if (visible) {
      const target = selectedDate ?? new Date();
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
    }
  }, [visible, selectedDate]);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isCurrentMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth >= today.getMonth());

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (isCurrentMonth) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const isTodaySelected = selectedDate !== null && isSameDay(selectedDate, today);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.scrim,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 20,
        }}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={{
            width: "100%",
            maxWidth: 360,
            backgroundColor: Colors.bgSurface,
            borderRadius: 24,
            padding: 20,
            gap: 14,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 16,
                color: Colors.textPrimary,
              }}
            >
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: Colors.bgMuted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Pressable
              onPress={handlePrevMonth}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: Colors.bgCanvas,
                borderWidth: 1,
                borderColor: Colors.borderDefault,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ChevronLeft size={18} color={Colors.textPrimary} />
            </Pressable>

            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 14,
                color: Colors.textPrimary,
              }}
            >
              {MONTHS_FULL[viewMonth]} {viewYear}
            </Text>

            <Pressable
              onPress={handleNextMonth}
              disabled={isCurrentMonth}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: Colors.bgCanvas,
                borderWidth: 1,
                borderColor: Colors.borderDefault,
                alignItems: "center",
                justifyContent: "center",
                opacity: isCurrentMonth ? 0.35 : 1,
              }}
            >
              <ChevronRight size={18} color={Colors.textPrimary} />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row" }}>
            {DAYS_SHORT.map((dayName) => (
              <View
                key={dayName}
                style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 11,
                    color: Colors.textMuted,
                  }}
                >
                  {dayName}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 4 }}>
            {weeks.map((week, wIdx) => (
              <View key={wIdx} style={{ flexDirection: "row" }}>
                {week.map((day, dIdx) => {
                  if (day === null) {
                    return <View key={dIdx} style={{ flex: 1, height: 38 }} />;
                  }
                  const cellDate = new Date(viewYear, viewMonth, day);
                  const isFuture = cellDate.getTime() > today.getTime();
                  const isSelected =
                    selectedDate !== null && isSameDay(cellDate, selectedDate);
                  const isToday = isSameDay(cellDate, today);

                  return (
                    <Pressable
                      key={dIdx}
                      disabled={isFuture}
                      onPress={() => {
                        onSelect(cellDate);
                        onClose();
                      }}
                      style={{
                        flex: 1,
                        height: 38,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isSelected
                          ? Colors.primary
                          : isToday
                          ? Colors.accentSoft
                          : "transparent",
                        opacity: isFuture ? 0.3 : 1,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily:
                            isSelected || isToday ? Fonts.bold : Fonts.medium,
                          fontSize: 13,
                          color: isSelected
                            ? "#FFFFFF"
                            : isToday
                            ? Colors.accent
                            : Colors.textPrimary,
                        }}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {onReset && (
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                paddingTop: 4,
              }}
            >
              <Pressable
                onPress={() => {
                  onSelect(today);
                  onClose();
                }}
                style={{
                  flex: 1,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: isTodaySelected
                    ? Colors.primary
                    : Colors.accentSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 13,
                    color: isTodaySelected ? "#FFFFFF" : Colors.accent,
                  }}
                >
                  Hari Ini
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onReset();
                  onClose();
                }}
                style={{
                  flex: 1,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor:
                    selectedDate === null ? Colors.primary : Colors.bgCanvas,
                  borderWidth: 1,
                  borderColor:
                    selectedDate === null
                      ? Colors.primary
                      : Colors.borderDefault,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 13,
                    color:
                      selectedDate === null
                        ? "#FFFFFF"
                        : Colors.textSecondary,
                  }}
                >
                  Semua Tanggal
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
