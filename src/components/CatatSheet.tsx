import React, { useEffect, useRef, useState } from "react";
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
  CircleEllipsis,
  Trash2,
  X,
} from "lucide-react-native";
import { getCachedCategories, getCategories } from "../db/categories";
import { getAllPockets, getCachedPockets } from "../db/pockets";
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
import { DatePickerModal, isSameDay } from "./DatePickerModal";
import { getCategoryIcon } from "./TransactionItem";

interface CatatSheetProps {
  visible: boolean;
  initialMode?: TransactionType;
  sessionKey?: number;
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

function sortCategories(cats: Category[]): Category[] {
  return [...cats].sort((a, b) => {
    const aIsLainnya = a.name.trim().toLowerCase() === "lainnya";
    const bIsLainnya = b.name.trim().toLowerCase() === "lainnya";
    if (aIsLainnya === bIsLainnya) return 0;
    return aIsLainnya ? 1 : -1;
  });
}

function getInitialCategoriesByType(): Record<"income" | "expense", Category[]> {
  return {
    expense: sortCategories(getCachedCategories("expense")),
    income: sortCategories(getCachedCategories("income")),
  };
}

export function CatatSheet({
  visible,
  initialMode = "expense",
  sessionKey,
  onClose,
  onSaved,
}: CatatSheetProps) {
  const [prevVisible, setPrevVisible] = useState(false);
  const [internalSession, setInternalSession] = useState(0);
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

  if (visible && !prevVisible) {
    setPrevVisible(true);
    setInternalSession((prev) => prev + 1);
  } else if (!visible && prevVisible) {
    setPrevVisible(false);
  }

  useEffect(() => {
    getAllPockets();
    getCategories();
  }, []);

  function showAlert(
    title: string,
    message: string,
    variant: ConfirmModalVariant = "primary"
  ) {
    setAlertModal({ visible: true, title, message, variant });
  }

  const effectiveSession = sessionKey ?? internalSession;
  const shouldRenderForm = visible || internalSession > 0 || (sessionKey ?? 0) > 0;

  return (
    <>
      <Modal
        visible={visible}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={onClose}
      >
        {shouldRenderForm ? (
          <CatatSheetForm
            key={`${initialMode}-${effectiveSession}`}
            initialMode={initialMode}
            onClose={onClose}
            onSaved={onSaved}
            showAlert={showAlert}
          />
        ) : null}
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

interface CatatSheetFormProps {
  initialMode: TransactionType;
  onClose: () => void;
  onSaved: () => void;
  showAlert: (
    title: string,
    message: string,
    variant?: ConfirmModalVariant
  ) => void;
}

function CatatSheetForm({
  initialMode,
  onClose,
  onSaved,
  showAlert,
}: CatatSheetFormProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<TransactionType>(initialMode);
  const [amount, setAmount] = useState<number>(0);
  const [pockets, setPockets] = useState<Pocket[]>(() => getCachedPockets());
  const [selectedPocketId, setSelectedPocketId] = useState<number | null>(() => {
    const cached = getCachedPockets();
    return cached.length > 0 ? cached[0].id : null;
  });
  const [targetPocketId, setTargetPocketId] = useState<number | null>(() => {
    const cached = getCachedPockets();
    return cached.length > 1
      ? cached[1].id
      : cached.length > 0
        ? cached[0].id
        : null;
  });
  const [categoriesByType, setCategoriesByType] = useState<
    Record<"income" | "expense", Category[]>
  >(getInitialCategoriesByType);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() => {
    if (initialMode === "transfer") return [];
    const list = sortCategories(getCachedCategories(initialMode));
    return list.length > 0 ? [list[0].name] : [];
  });
  const [customCategory, setCustomCategory] = useState("");
  const [note, setNote] = useState("");
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "custom">("today");
  const [customDate, setCustomDate] = useState<Date>(() => new Date());
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const modeRef = useRef<TransactionType>(initialMode);
  const hasUserInteractedCategoryRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function refreshData() {
      const [allPockets, expenseCats, incomeCats] = await Promise.all([
        getAllPockets(),
        getCategories("expense"),
        getCategories("income"),
      ]);
      if (!active) return;

      setPockets(allPockets);
      if (allPockets.length > 0) {
        setSelectedPocketId((prev) =>
          prev && allPockets.some((p) => p.id === prev)
            ? prev
            : allPockets[0].id
        );
        setTargetPocketId((prev) => {
          if (prev && allPockets.some((p) => p.id === prev)) return prev;
          return allPockets.length > 1 ? allPockets[1].id : allPockets[0].id;
        });
      }

      const nextByType = {
        expense: sortCategories(expenseCats),
        income: sortCategories(incomeCats),
      };
      setCategoriesByType(nextByType);

      const currentMode = modeRef.current;
      if (currentMode !== "transfer") {
        const activeList = nextByType[currentMode];
        const validNames = new Set(activeList.map((c) => c.name));
        setSelectedCategories((prev) => {
          const filtered = prev.filter((name) => validNames.has(name));
          if (
            !hasUserInteractedCategoryRef.current &&
            filtered.length === 0 &&
            activeList.length > 0
          ) {
            return [activeList[0].name];
          }
          if (
            filtered.length === prev.length &&
            filtered.every((name, idx) => name === prev[idx])
          ) {
            return prev;
          }
          return filtered;
        });
      }
    }
    refreshData();
    return () => {
      active = false;
    };
  }, []);

  function handleModeChange(nextMode: TransactionType) {
    if (nextMode === mode) return;
    modeRef.current = nextMode;
    hasUserInteractedCategoryRef.current = false;
    setMode(nextMode);
    setCustomCategory("");
    if (nextMode === "transfer") {
      setSelectedCategories([]);
    } else {
      const nextCats = categoriesByType[nextMode];
      setSelectedCategories(nextCats.length > 0 ? [nextCats[0].name] : []);
    }
  }

  function toggleCategory(categoryName: string) {
    hasUserInteractedCategoryRef.current = true;
    setSelectedCategories((prev) =>
      prev.includes(categoryName)
        ? prev.filter((item) => item !== categoryName)
        : [...prev, categoryName]
    );
  }

  const categories = mode === "transfer" ? [] : categoriesByType[mode];

  const hasLainnyaSelected = selectedCategories.some(
    (c) => c.trim().toLowerCase() === "lainnya"
  );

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
    } else if (selectedCategories.length === 0) {
      showAlert(
        "Kategori Belum Dipilih",
        "Pilih minimal 1 kategori transaksi terlebih dahulu."
      );
      return;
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
      let resolvedCategory = "Transfer";
      if (mode !== "transfer") {
        const customTrimmed = customCategory.trim();
        const resolvedList = selectedCategories
          .map((cat) =>
            cat.trim().toLowerCase() === "lainnya" && customTrimmed
              ? customTrimmed
              : cat.trim()
          )
          .filter(Boolean);
        resolvedCategory = Array.from(new Set(resolvedList)).join(", ");
      }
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
                    onPress={() => handleModeChange(tab.key)}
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
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: Fonts.bold,
                      fontSize: 13,
                      color: Colors.textPrimary,
                    }}
                  >
                    Kategori
                  </Text>
                  <Text
                    style={{
                      fontFamily: Fonts.medium,
                      fontSize: 12,
                      color:
                        selectedCategories.length > 0
                          ? Colors.accent
                          : Colors.expense,
                    }}
                  >
                    {selectedCategories.length > 0
                      ? `${selectedCategories.length} dipilih`
                      : "Pilih minimal 1"}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {categories.map((cat) => {
                    const selected = selectedCategories.includes(cat.name);
                    const isLainnya = cat.name.trim().toLowerCase() === "lainnya";
                    const IconComp = isLainnya
                      ? CircleEllipsis
                      : getCategoryIcon(cat.name, mode);
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => toggleCategory(cat.name)}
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
                {hasLainnyaSelected && (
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
