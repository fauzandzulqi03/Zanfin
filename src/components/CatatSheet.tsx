import React, { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleEllipsis,
  Trash2,
  X,
} from "lucide-react-native";
import { getCategories } from "../db/categories";
import { getAllPockets } from "../db/pockets";
import { createTransaction } from "../db/transactions";
import { Colors, Fonts } from "../theme/tokens";
import { Category, Pocket, TransactionType } from "../types/models";
import {
  formatDateShort,
  formatRupiah,
  formatShortRupiah,
  parseNumericInput,
} from "../utils/format";
import { ConfirmModal, ConfirmModalVariant } from "./ConfirmModal";
import { getCategoryIcon } from "./TransactionItem";

interface CatatSheetProps {
  visible: boolean;
  initialMode?: TransactionType;
  onClose: () => void;
  onSaved: () => void;
}

const EXPENSE_PRESETS = [
  { label: "10rb", value: 10000 },
  { label: "15rb", value: 15000 },
  { label: "20rb", value: 20000 },
  { label: "50rb", value: 50000 },
];

const INCOME_PRESETS = [
  { label: "50rb", value: 50000 },
  { label: "100rb", value: 100000 },
  { label: "150rb", value: 150000 },
  { label: "200rb", value: 200000 },
];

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

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

interface DatePickerModalProps {
  visible: boolean;
  selectedDate: Date;
  onSelect: (date: Date) => void;
  onClose: () => void;
}

function DatePickerModal({
  visible,
  selectedDate,
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  useEffect(() => {
    if (visible) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [visible, selectedDate]);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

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
              Pilih Tanggal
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
                  const isSelected = isSameDay(cellDate, selectedDate);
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
        </View>
      </View>
    </Modal>
  );
}

export function CatatSheet({
  visible,
  initialMode = "expense",
  onClose,
  onSaved,
}: CatatSheetProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<TransactionType>(initialMode);
  const [amount, setAmount] = useState<number>(0);
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [selectedPocketId, setSelectedPocketId] = useState<number | null>(null);
  const [targetPocketId, setTargetPocketId] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("Makan");
  const [customCategory, setCustomCategory] = useState("");
  const [note, setNote] = useState("");
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "custom">("today");
  const [customDate, setCustomDate] = useState<Date>(() => new Date());
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [alertModal, setAlertModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: ConfirmModalVariant;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "primary",
  });

  function showAlert(
    title: string,
    message: string,
    variant: ConfirmModalVariant = "primary"
  ) {
    setAlertModal({ visible: true, title, message, variant });
  }

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setAmount(0);
      setCustomCategory("");
      setNote("");
      setDateMode("today");
      setCustomDate(new Date());
      setDatePickerVisible(false);
      setReceiptUri(null);
      loadInitialData(initialMode);
    }
  }, [visible, initialMode]);

  useEffect(() => {
    if (visible && mode !== "transfer") {
      loadCategoriesForMode(mode);
    }
  }, [mode, visible]);

  async function loadInitialData(activeMode: TransactionType) {
    const allPockets = await getAllPockets();
    setPockets(allPockets);
    if (allPockets.length > 0) {
      setSelectedPocketId(allPockets[0].id);
      setTargetPocketId(allPockets.length > 1 ? allPockets[1].id : allPockets[0].id);
    }
    if (activeMode !== "transfer") {
      await loadCategoriesForMode(activeMode);
    }
  }

  async function loadCategoriesForMode(txMode: "income" | "expense") {
    const cats = await getCategories(txMode);
    const sortedCats = [...cats].sort((a, b) => {
      const aIsLainnya = a.name.trim().toLowerCase() === "lainnya";
      const bIsLainnya = b.name.trim().toLowerCase() === "lainnya";
      if (aIsLainnya === bIsLainnya) return 0;
      return aIsLainnya ? 1 : -1;
    });
    setCategories(sortedCats);
    setCustomCategory("");
    if (sortedCats.length > 0) {
      setSelectedCategory(sortedCats[0].name);
    }
  }

  async function handlePickReceipt() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert(
        "Izin Diperlukan",
        "Berikan akses galeri untuk melampirkan foto struk."
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      setReceiptUri(result.assets[0].uri);
    }
  }

  async function handleSave() {
    if (amount <= 0) {
      showAlert("Nominal Kosong", "Masukkan nominal transaksi terlebih dahulu.");
      return;
    }
    if (!selectedPocketId) {
      showAlert("Kantong Belum Dipilih", "Buat atau pilih kantong terlebih dahulu.");
      return;
    }
    if (mode === "transfer") {
      if (!targetPocketId || targetPocketId === selectedPocketId) {
        showAlert(
          "Kantong Tujuan Tidak Valid",
          "Pilih kantong tujuan yang berbeda dari kantong asal."
        );
        return;
      }
    }

    setSaving(true);
    try {
      const now = new Date();
      let txDate = new Date();
      if (dateMode === "yesterday") {
        txDate.setDate(txDate.getDate() - 1);
      } else if (dateMode === "custom") {
        txDate = new Date(
          customDate.getFullYear(),
          customDate.getMonth(),
          customDate.getDate(),
          now.getHours(),
          now.getMinutes(),
          now.getSeconds()
        );
      }
      const resolvedCategory =
        mode === "transfer"
          ? "Transfer"
          : selectedCategory.trim().toLowerCase() === "lainnya" &&
              customCategory.trim()
            ? customCategory.trim()
            : selectedCategory;
      await createTransaction({
        type: mode,
        amount,
        pocket_id: selectedPocketId,
        target_pocket_id: mode === "transfer" ? targetPocketId : null,
        category: resolvedCategory,
        note: note.trim() || null,
        receipt_uri: receiptUri,
        transaction_date: txDate.toISOString(),
      });
      onSaved();
      onClose();
    } catch {
      showAlert(
        "Gagal Menyimpan",
        "Terjadi kesalahan saat menyimpan transaksi.",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "flex-end", backgroundColor: Colors.scrim }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />

        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            bottom: 0,
            marginBottom: 0,
            paddingTop: 10,
            paddingHorizontal: 20,
            paddingBottom: Math.max(insets.bottom, 20),
            maxHeight: "90%",
            shadowColor: "#0F172A",
            shadowOffset: { width: 0, height: -8 },
            shadowOpacity: 0.15,
            shadowRadius: 28,
            elevation: 16,
          }}
        >
          {/* Drag Handle */}
          <View style={{ alignItems: "center", marginBottom: 10 }}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: Colors.borderDashed,
              }}
            />
          </View>

          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 18,
                color: Colors.textPrimary,
              }}
            >
              Catat Transaksi
            </Text>
            <Pressable
              onPress={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: Colors.bgMuted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={Colors.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
          >
            {/* 3-Mode Switcher */}
            <View
              style={{
                flexDirection: "row",
                backgroundColor: Colors.bgMuted,
                padding: 4,
                borderRadius: 14,
                gap: 4,
              }}
            >
              {(
                [
                  { key: "expense", label: "Pengeluaran", activeColor: Colors.expense },
                  { key: "income", label: "Pemasukan", activeColor: Colors.income },
                  { key: "transfer", label: "Transfer", activeColor: Colors.transfer },
                ] as const
              ).map((tab) => {
                const isActive = mode === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setMode(tab.key)}
                    style={{
                      flex: 1,
                      height: 38,
                      borderRadius: 10,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isActive ? Colors.bgSurface : "transparent",
                      shadowColor: isActive ? "#0F172A" : "transparent",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isActive ? 0.08 : 0,
                      shadowRadius: 6,
                      elevation: isActive ? 2 : 0,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: isActive ? Fonts.bold : Fonts.semiBold,
                        fontSize: 13,
                        color: isActive ? tab.activeColor : Colors.textSecondary,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Amount Display Section */}
            <View
              style={{
                backgroundColor: Colors.bgCanvas,
                borderWidth: 1,
                borderColor: Colors.borderDefault,
                borderRadius: 18,
                paddingVertical: 12,
                paddingHorizontal: 16,
                alignItems: "center",
                gap: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: 12,
                  color: Colors.textSecondary,
                }}
              >
                {mode === "income"
                  ? "Nominal Pemasukan"
                  : mode === "expense"
                    ? "Nominal Pengeluaran"
                    : "Nominal Transfer"}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  width: "100%",
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 34,
                    letterSpacing: -1,
                    color: Colors.textPrimary,
                  }}
                >
                  Rp
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={amount > 0 ? formatRupiah(amount, false) : ""}
                  onChangeText={(txt) => setAmount(parseNumericInput(txt))}
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  style={{
                    flex: 1,
                    fontFamily: Fonts.bold,
                    fontSize: 34,
                    letterSpacing: -1,
                    color: Colors.textPrimary,
                    textAlign: "left",
                    padding: 0,
                  }}
                />
              </View>

              <View style={{ flexDirection: "row", gap: 8, width: "100%" }}>
                {(mode === "income" ? INCOME_PRESETS : EXPENSE_PRESETS).map((p) => (
                  <Pressable
                    key={p.label}
                    onPress={() => setAmount(p.value)}
                    style={{
                      flex: 1,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: Colors.bgSurface,
                      borderWidth: 1,
                      borderColor:
                        amount === p.value ? Colors.accent : Colors.borderDefault,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: Fonts.semiBold,
                        fontSize: 12,
                        color:
                          amount === p.value ? Colors.accent : Colors.textPrimary,
                      }}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Sumber Kantong */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                {mode === "transfer" ? "Dari Kantong" : "Sumber Kantong"}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {pockets.map((pocket) => {
                  const selected = pocket.id === selectedPocketId;
                  return (
                    <Pressable
                      key={pocket.id}
                      onPress={() => {
                        setSelectedPocketId(pocket.id);
                        if (mode === "transfer" && targetPocketId === pocket.id) {
                          const other = pockets.find((p) => p.id !== pocket.id);
                          if (other) setTargetPocketId(other.id);
                        }
                      }}
                      style={{
                        minWidth: 102,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        backgroundColor: selected
                          ? Colors.accentSoft
                          : Colors.bgSurface,
                        borderWidth: selected ? 1.5 : 1,
                        borderColor: selected
                          ? Colors.accent
                          : Colors.borderDefault,
                        gap: 2,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{
                          fontFamily: Fonts.bold,
                          fontSize: 13,
                          color: selected ? Colors.accent : Colors.textPrimary,
                          maxWidth: 120,
                        }}
                      >
                        {pocket.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: Fonts.regular,
                          fontSize: 11,
                          color: selected ? Colors.accent : Colors.textSecondary,
                        }}
                      >
                        {formatShortRupiah(pocket.balance)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Kantong Tujuan (Transfer only) */}
            {mode === "transfer" && (
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                >
                  Ke Kantong Tujuan
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {pockets.map((pocket) => {
                    const selected = pocket.id === targetPocketId;
                    const disabled = pocket.id === selectedPocketId;
                    return (
                      <Pressable
                        key={pocket.id}
                        disabled={disabled}
                        onPress={() => setTargetPocketId(pocket.id)}
                        style={{
                          minWidth: 102,
                          paddingVertical: 10,
                          paddingHorizontal: 12,
                          borderRadius: 14,
                          opacity: disabled ? 0.45 : 1,
                          backgroundColor: selected
                            ? Colors.accentSoft
                            : Colors.bgSurface,
                          borderWidth: selected ? 1.5 : 1,
                          borderColor: selected
                            ? Colors.accent
                            : Colors.borderDefault,
                          gap: 2,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: Fonts.bold,
                            fontSize: 13,
                            color: selected ? Colors.accent : Colors.textPrimary,
                          }}
                        >
                          {pocket.name}
                        </Text>
                        <Text
                          style={{
                            fontFamily: Fonts.regular,
                            fontSize: 11,
                            color: selected ? Colors.accent : Colors.textSecondary,
                          }}
                        >
                          {formatShortRupiah(pocket.balance)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Kategori (Income & Expense) */}
            {mode !== "transfer" && (
              <View style={{ marginTop: 16, gap: 8 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                >
                  Kategori
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {categories.map((cat) => {
                    const selected = cat.name === selectedCategory;
                    const isLainnya = cat.name.trim().toLowerCase() === "lainnya";
                    const IconComp = isLainnya
                      ? CircleEllipsis
                      : getCategoryIcon(cat.name, mode);
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setSelectedCategory(cat.name)}
                        style={{
                          height: 36,
                          paddingLeft: 12,
                          paddingRight: 14,
                          borderRadius: 18,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          backgroundColor: selected
                            ? Colors.primary
                            : Colors.bgSurface,
                          borderWidth: 1,
                          borderColor: selected
                            ? Colors.primary
                            : Colors.borderDefault,
                        }}
                      >
                        <IconComp
                          size={15}
                          color={selected ? "#FFFFFF" : Colors.textSecondary}
                          strokeWidth={2}
                        />
                        <Text
                          style={{
                            fontFamily: Fonts.semiBold,
                            fontSize: 12,
                            color: selected ? "#FFFFFF" : Colors.textPrimary,
                          }}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {selectedCategory.trim().toLowerCase() === "lainnya" && (
                  <TextInput
                    value={customCategory}
                    onChangeText={setCustomCategory}
                    placeholder="Tulis nama kategori"
                    placeholderTextColor={Colors.textMuted}
                    style={{
                      height: 42,
                      borderRadius: 12,
                      paddingHorizontal: 14,
                      backgroundColor: Colors.bgCanvas,
                      borderWidth: 1,
                      borderColor: Colors.borderDefault,
                      fontFamily: Fonts.regular,
                      fontSize: 13,
                      color: Colors.textPrimary,
                    }}
                  />
                )}
              </View>
            )}

            {/* Tanggal */}
            <View style={{ marginTop: 16, gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Tanggal
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <Pressable
                  onPress={() => setDateMode("today")}
                  style={{
                    height: 34,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor:
                      dateMode === "today" ? Colors.primary : Colors.bgCanvas,
                    borderWidth: 1,
                    borderColor:
                      dateMode === "today" ? Colors.primary : Colors.borderDefault,
                  }}
                >
                  {dateMode === "today" && <Check size={12} color="#FFFFFF" />}
                  <Text
                    style={{
                      fontFamily: Fonts.semiBold,
                      fontSize: 12,
                      color:
                        dateMode === "today" ? "#FFFFFF" : Colors.textSecondary,
                    }}
                  >
                    Hari Ini
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDateMode("yesterday")}
                  style={{
                    height: 34,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor:
                      dateMode === "yesterday" ? Colors.primary : Colors.bgCanvas,
                    borderWidth: 1,
                    borderColor:
                      dateMode === "yesterday"
                        ? Colors.primary
                        : Colors.borderDefault,
                  }}
                >
                  {dateMode === "yesterday" && (
                    <Check size={12} color="#FFFFFF" />
                  )}
                  <Text
                    style={{
                      fontFamily: Fonts.semiBold,
                      fontSize: 12,
                      color:
                        dateMode === "yesterday"
                          ? "#FFFFFF"
                          : Colors.textSecondary,
                    }}
                  >
                    Kemarin
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDatePickerVisible(true)}
                  style={{
                    height: 34,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    backgroundColor:
                      dateMode === "custom" ? Colors.primary : Colors.bgCanvas,
                    borderWidth: 1,
                    borderColor:
                      dateMode === "custom"
                        ? Colors.primary
                        : Colors.borderDefault,
                  }}
                >
                  <Calendar
                    size={13}
                    color={
                      dateMode === "custom" ? "#FFFFFF" : Colors.textSecondary
                    }
                  />
                  <Text
                    style={{
                      fontFamily: Fonts.semiBold,
                      fontSize: 12,
                      color:
                        dateMode === "custom" ? "#FFFFFF" : Colors.textSecondary,
                    }}
                  >
                    {dateMode === "custom"
                      ? formatDateShort(customDate.toISOString())
                      : "Pilih Tanggal"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Foto Struk (Opsional) */}
            <View style={{ marginTop: 16, gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Foto Struk (Opsional)
              </Text>
              {receiptUri ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 10,
                    backgroundColor: "#F8FAFC",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "#E2E8F0",
                  }}
                >
                  <Image
                    source={{ uri: receiptUri }}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                    }}
                  />
                  <Text
                    style={{
                      flex: 1,
                      fontFamily: Fonts.semiBold,
                      fontSize: 13,
                      color: Colors.textPrimary,
                    }}
                  >
                    Struk terlampir
                  </Text>
                  <Pressable
                    onPress={() => setReceiptUri(null)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 9999,
                      backgroundColor: Colors.expenseSoft,
                    }}
                  >
                    <Trash2 size={14} color={Colors.expense} />
                    <Text
                      style={{
                        fontFamily: Fonts.semiBold,
                        fontSize: 12,
                        color: Colors.expense,
                      }}
                    >
                      Hapus Foto
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={handlePickReceipt}
                  style={{
                    height: 42,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    backgroundColor: Colors.bgCanvas,
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: Colors.borderDefault,
                  }}
                >
                  <Camera size={16} color={Colors.textSecondary} />
                  <Text
                    style={{
                      fontFamily: Fonts.semiBold,
                      fontSize: 13,
                      color: Colors.textSecondary,
                    }}
                  >
                    Tambah Foto Struk
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Catatan */}
            <View style={{ marginTop: 16, gap: 6 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Catatan (Opsional)
              </Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Tulis catatan transaksi"
                placeholderTextColor={Colors.textMuted}
                style={{
                  height: 42,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  backgroundColor: Colors.bgCanvas,
                  borderWidth: 1,
                  borderColor: Colors.borderDefault,
                  fontFamily: Fonts.regular,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              />
            </View>
          </ScrollView>

          {/* CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={saving}
            onPress={handleSave}
            style={[catatStyles.ctaBtn, saving && { opacity: 0.7 }]}
          >
            <Text style={catatStyles.ctaText}>
              {saving ? "Menyimpan..." : "Simpan Transaksi"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <DatePickerModal
        visible={datePickerVisible}
        selectedDate={
          dateMode === "yesterday"
            ? (() => {
                const d = new Date();
                d.setDate(d.getDate() - 1);
                return d;
              })()
            : dateMode === "custom"
            ? customDate
            : new Date()
        }
        onSelect={(picked) => {
          const today = new Date();
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          if (isSameDay(picked, today)) {
            setDateMode("today");
          } else if (isSameDay(picked, yesterday)) {
            setDateMode("yesterday");
          } else {
            setCustomDate(picked);
            setDateMode("custom");
          }
        }}
        onClose={() => setDatePickerVisible(false)}
      />
    </Modal>
    <ConfirmModal
      visible={alertModal.visible}
      title={alertModal.title}
      message={alertModal.message}
      variant={alertModal.variant}
      confirmText="OK"
      onConfirm={() => setAlertModal((prev) => ({ ...prev, visible: false }))}
    />
    </>
  );
}

const catatStyles = StyleSheet.create({
  ctaBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  ctaText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#FFFFFF",
  },
});
