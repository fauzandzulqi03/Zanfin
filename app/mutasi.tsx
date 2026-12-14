import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  DeviceEventEmitter,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import { CatatSheet } from "../src/components/CatatSheet";
import { ConfirmModal } from "../src/components/ConfirmModal";
import { DatePickerModal, isSameDay } from "../src/components/DatePickerModal";
import { DigitalWalletCard } from "../src/components/DigitalWalletCard";
import {
  parseCategories,
  TransactionItem,
} from "../src/components/TransactionItem";
import { getAllPockets, getTotalBalance } from "../src/db/pockets";
import {
  deleteTransaction,
  getAllTransactions,
  getMonthlyCashflow,
  subscribeTransactionsChanged,
} from "../src/db/transactions";
import { Colors, Fonts } from "../src/theme/tokens";
import { Pocket, Transaction } from "../src/types/models";
import {
  formatDateShort,
  formatFilterDateLabel,
  formatRupiah,
  formatTime,
  getDateGroupLabel,
} from "../src/utils/format";

type FilterType = "all" | "income" | "expense" | "piutang" | "transfer";

const TYPE_OPTIONS: { key: FilterType; label: string }[] = [
  { key: "all", label: "Semua Jenis" },
  { key: "income", label: "Pemasukan" },
  { key: "expense", label: "Pengeluaran" },
  { key: "piutang", label: "Piutang" },
  { key: "transfer", label: "Transfer" },
];

export default function MutasiScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { editTransactionId } = useLocalSearchParams<{ editTransactionId?: string }>();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [monthlyExpense, setMonthlyExpense] = useState(0);
  const [nowDate, setNowDate] = useState(() => new Date());
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [txToDelete, setTxToDelete] = useState<Transaction | null>(null);

  const [filterType, setFilterType] = useState<FilterType>("all");
  const [filterPocketId, setFilterPocketId] = useState<number | null>(null);
  const [filterDate, setFilterDate] = useState<Date | null>(null);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"type" | "pocket" | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [txToEdit, setTxToEdit] = useState<Transaction | null>(null);
  const [editSession, setEditSession] = useState(0);
  const openedVoiceEditId = useRef<number | null>(null);
  const loadVersion = useRef(0);

  const loadData = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const [txList, pocketList, balance, cashflow] = await Promise.all([
        getAllTransactions(),
        getAllPockets(),
        getTotalBalance(),
        getMonthlyCashflow(),
      ]);
      if (version !== loadVersion.current) return;
      setTransactions(txList);
      setPockets(pocketList);
      setTotalBalance(balance);
      setMonthlyIncome(cashflow.income);
      setMonthlyExpense(cashflow.expense);
      setNowDate(new Date());
    } finally {
      if (version === loadVersion.current) setHasLoaded(true);
    }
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

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        loadData();
      }
    });
    return () => subscription.remove();
  }, [loadData]);

  const openVoiceEdit = useCallback(
    (transactionId: number) => {
      const transaction = transactions.find((item) => item.id === transactionId);
      if (!transaction) return;
      openedVoiceEditId.current = transactionId;
      setSelectedTx(null);
      setTxToEdit(transaction);
      setEditSession((value) => value + 1);
    },
    [transactions]
  );

  React.useEffect(() => {
    if (!editTransactionId) return;
    const id = Number(editTransactionId);
    if (!Number.isFinite(id) || openedVoiceEditId.current === id) return;
    openVoiceEdit(id);
  }, [editTransactionId, openVoiceEdit]);

  React.useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "OPEN_EDIT_TRANSACTION",
      (transactionId: number) => {
        openVoiceEdit(Number(transactionId));
      }
    );
    return () => subscription.remove();
  }, [openVoiceEdit]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (filterType === "income" && tx.type !== "income") return false;
      if (filterType === "expense" && tx.type !== "expense") return false;
      if (filterType === "transfer" && tx.type !== "transfer") return false;
      if (
        filterType === "piutang" &&
        !parseCategories(tx.category).includes("Piutang")
      ) {
        return false;
      }

      if (
        filterPocketId !== null &&
        tx.pocket_id !== filterPocketId &&
        tx.target_pocket_id !== filterPocketId
      ) {
        return false;
      }

      if (filterDate !== null) {
        const txDate = new Date(tx.transaction_date);
        if (Number.isNaN(txDate.getTime()) || !isSameDay(txDate, filterDate)) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchNote = tx.note?.toLowerCase().includes(q) ?? false;
        const matchCat = tx.category.toLowerCase().includes(q);
        if (!matchNote && !matchCat) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterPocketId, filterDate, searchQuery]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filteredTransactions) {
      const label = getDateGroupLabel(tx.transaction_date);
      const list = map.get(label) ?? [];
      list.push(tx);
      map.set(label, list);
    }
    return Array.from(map.entries());
  }, [filteredTransactions]);

  function handleDeleteTx(tx: Transaction) {
    setTxToDelete(tx);
  }

  function handleEditTx(tx: Transaction) {
    setSelectedTx(null);
    setTxToEdit(tx);
    setEditSession((value) => value + 1);
  }

  async function confirmDeleteTx() {
    if (!txToDelete) return;
    const id = txToDelete.id;
    setTxToDelete(null);
    await deleteTransaction(id);
    setSelectedTx(null);
    loadData();
  }

  const sisaBatas = Math.max(0, Math.round(totalBalance * 0.8));
  const daysInMonth = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth() + 1,
    0
  ).getDate();
  const daysRemainingInMonth = Math.max(daysInMonth - nowDate.getDate() + 1, 1);
  const dailyAllowance = Math.round(sisaBatas / Math.max(daysRemainingInMonth, 1));
  const totalSafeCapacity = sisaBatas + monthlyExpense;
  const usagePercent =
    totalSafeCapacity > 0
      ? (monthlyExpense / totalSafeCapacity) * 100
      : monthlyExpense > 0
      ? 100
      : 0;
  const progressWidthPercent = Math.min(100, Math.max(0, usagePercent));
  let progressColor: string = Colors.incomeOnDark;
  if (usagePercent >= 100) {
    progressColor = Colors.expenseOnDark;
  } else if (usagePercent >= 75) {
    progressColor = "#FBBF24";
  }

  const isTypeActive = filterType !== "all";
  const isPocketActive = filterPocketId !== null;
  const isDateActive = filterDate !== null;
  const hasActiveFilter =
    isTypeActive || isPocketActive || isDateActive || searchQuery.trim().length > 0;
  const activeTypeLabel =
    TYPE_OPTIONS.find((opt) => opt.key === filterType)?.label ?? "Semua Jenis";
  const activePocketLabel =
    filterPocketId === null
      ? "Semua Kantong"
      : pockets.find((p) => p.id === filterPocketId)?.name ?? "Semua Kantong";
  const activeDateLabel = formatFilterDateLabel(filterDate);

  function resetAllFilters() {
    setFilterType("all");
    setFilterPocketId(null);
    setFilterDate(null);
    setSearchQuery("");
  }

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
          paddingBottom: Math.max(insets.bottom + 24, 40),
          gap: 14,
        }}
      >
        {/* Header with Back Arrow */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              flex: 1,
              marginRight: 12,
            }}
          >
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/(tabs)");
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              style={mutasiStyles.backBtn}
            >
              <ArrowLeft size={18} color={Colors.textPrimary} strokeWidth={2} />
            </Pressable>

            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                flex: 1,
                fontFamily: Fonts.bold,
                fontSize: 22,
                letterSpacing: -0.4,
                color: Colors.textPrimary,
              }}
            >
              Riwayat Transaksi
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setSearchOpen((prev) => !prev)}
            style={[
              mutasiStyles.searchBtn,
              searchOpen && mutasiStyles.searchBtnActive,
            ]}
          >
            <Search
              size={17}
              color={searchOpen ? "#FFFFFF" : Colors.textPrimary}
              strokeWidth={2}
            />
          </TouchableOpacity>
        </View>

        {searchOpen && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: Colors.bgSurface,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              borderRadius: 14,
              paddingHorizontal: 12,
              height: 42,
              gap: 8,
            }}
          >
            <Search size={15} color={Colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari transaksi atau kategori"
              placeholderTextColor={Colors.textMuted}
              style={{
                flex: 1,
                fontFamily: Fonts.regular,
                fontSize: 13,
                color: Colors.textPrimary,
                padding: 0,
              }}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <X size={15} color={Colors.textSecondary} />
              </Pressable>
            )}
          </View>
        )}

        {/* Mutasi Wallet Card */}
        <DigitalWalletCard
          height={178}
          contentStyle={{
            paddingTop: 16,
            paddingBottom: 14,
            justifyContent: "flex-start",
          }}
          claspContent={
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.bold,
                fontSize: 11,
                color: "#E2E8F0",
              }}
            >
              {formatRupiah(dailyAllowance)}/hari
            </Text>
          }
        >
          {/* Bagian Utama: Hero Sisa Batas Aman */}
          <View style={{ gap: 2, paddingRight: 118 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.medium,
                fontSize: 12.5,
                color: Colors.textOnDarkMuted,
              }}
            >
              Sisa Batas Aman
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={{
                fontFamily: Fonts.bold,
                fontSize: 28,
                letterSpacing: -0.6,
                color: "#FFFFFF",
              }}
            >
              {formatRupiah(sisaBatas)}
            </Text>
          </View>

          {/* Progress Bar Tipis */}
          <View
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: "rgba(255,255,255,0.12)",
              overflow: "hidden",
              marginTop: 8,
            }}
          >
            <View
              style={{
                height: "100%",
                borderRadius: 2,
                width: `${progressWidthPercent}%`,
                backgroundColor: progressColor,
              }}
            />
          </View>

          {/* Footer Bar Kapsul 2 Kolom Simetris */}
          <View
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.06)",
              borderRadius: 12,
              paddingVertical: 8,
              paddingHorizontal: 12,
              marginTop: 8,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            {/* Kolom Kiri: Pemasukan */}
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <ArrowDownLeft size={15} color="#34D399" />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: Fonts.regular,
                    fontSize: 11,
                    color: "#94A3B8",
                  }}
                >
                  Pemasukan
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13.5,
                    color: "#34D399",
                  }}
                >
                  {formatRupiah(monthlyIncome)}
                </Text>
              </View>
            </View>

            {/* Garis Vertikal Tengah */}
            <View
              style={{
                width: 1,
                height: 26,
                backgroundColor: "rgba(255, 255, 255, 0.1)",
                marginHorizontal: 12,
              }}
            />

            {/* Kolom Kanan: Pengeluaran */}
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <ArrowUpRight size={15} color="#F87171" />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: Fonts.regular,
                    fontSize: 11,
                    color: "#94A3B8",
                  }}
                >
                  Pengeluaran
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13.5,
                    color: "#F87171",
                  }}
                >
                  {formatRupiah(monthlyExpense)}
                </Text>
              </View>
            </View>
          </View>
        </DigitalWalletCard>

        {/* Filter Dropdowns */}
        <View
          style={{
            flexDirection: "row",
            gap: 8,
          }}
        >
          {/* Dropdown Kiri: Jenis Transaksi */}
          <Pressable
            onPress={() => setOpenDropdown("type")}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 12,
              paddingHorizontal: 8,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: isTypeActive ? "#0F172A" : "#E2E8F0",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={{
                flexShrink: 1,
                textAlign: "center",
                includeFontPadding: false,
                fontFamily: isTypeActive ? Fonts.semiBold : Fonts.medium,
                fontSize: 12,
                color: isTypeActive ? "#0F172A" : Colors.textSecondary,
              }}
            >
              {activeTypeLabel}
            </Text>
            <ChevronDown
              size={14}
              strokeWidth={2}
              color={isTypeActive ? "#0F172A" : Colors.textSecondary}
              style={{ marginTop: 1 }}
            />
          </Pressable>

          {/* Dropdown Tengah: Kantong */}
          <Pressable
            onPress={() => setOpenDropdown("pocket")}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 12,
              paddingHorizontal: 8,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: isPocketActive ? "#0F172A" : "#E2E8F0",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={{
                flexShrink: 1,
                textAlign: "center",
                includeFontPadding: false,
                fontFamily: isPocketActive ? Fonts.semiBold : Fonts.medium,
                fontSize: 12,
                color: isPocketActive ? "#0F172A" : Colors.textSecondary,
              }}
            >
              {activePocketLabel}
            </Text>
            <ChevronDown
              size={14}
              strokeWidth={2}
              color={isPocketActive ? "#0F172A" : Colors.textSecondary}
              style={{ marginTop: 1 }}
            />
          </Pressable>

          {/* Dropdown Kanan: Tanggal */}
          <Pressable
            onPress={() => setDatePickerVisible(true)}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 12,
              paddingHorizontal: 8,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: isDateActive ? "#0F172A" : "#E2E8F0",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={{
                flexShrink: 1,
                textAlign: "center",
                includeFontPadding: false,
                fontFamily: isDateActive ? Fonts.semiBold : Fonts.medium,
                fontSize: 12,
                color: isDateActive ? "#0F172A" : Colors.textSecondary,
              }}
            >
              {activeDateLabel}
            </Text>
            <ChevronDown
              size={14}
              strokeWidth={2}
              color={isDateActive ? "#0F172A" : Colors.textSecondary}
              style={{ marginTop: 1 }}
            />
          </Pressable>
        </View>

        {/* Grouped Transaction List */}
        {!hasLoaded ? null : groupedSections.length === 0 ? (
          <View
            style={{
              backgroundColor: Colors.bgSurface,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              borderRadius: 16,
              padding: 24,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.semiBold,
                fontSize: 14,
                color: Colors.textPrimary,
                textAlign: "center",
              }}
            >
              {hasActiveFilter
                ? "Tidak ada transaksi yang sesuai filter"
                : "Belum ada riwayat transaksi"}
            </Text>
            <Text
              style={{
                fontFamily: Fonts.regular,
                fontSize: 12.5,
                color: Colors.textSecondary,
                textAlign: "center",
              }}
            >
              {hasActiveFilter
                ? filterDate !== null
                  ? `Tidak ada transaksi pada ${activeDateLabel} dengan filter saat ini.`
                  : "Coba ubah jenis, kantong, tanggal, atau kata kunci pencarian."
                : "Transaksi masuk, keluar, dan transfer akan muncul di sini."}
            </Text>
            {hasActiveFilter && (
              <Pressable
                onPress={resetAllFilters}
                style={{
                  marginTop: 2,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: Colors.accentSoft,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 12.5,
                    color: Colors.accent,
                  }}
                >
                  Reset Filter
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          groupedSections.map(([dateLabel, items]) => (
            <View key={dateLabel} style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 12,
                  color: Colors.textSecondary,
                }}
              >
                {dateLabel}
              </Text>
              <View
                style={{
                  backgroundColor: Colors.bgSurface,
                  borderWidth: 1,
                  borderColor: Colors.borderDefault,
                  borderRadius: 16,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                  gap: 6,
                }}
              >
                {items.map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    transaction={tx}
                    variant="mutasi"
                    onPress={setSelectedTx}
                  />
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Filter Dropdown Modal */}
      <Modal
        visible={openDropdown !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setOpenDropdown(null)}
      >
        <Pressable
          onPress={() => setOpenDropdown(null)}
          style={{
            flex: 1,
            backgroundColor: Colors.scrim,
            justifyContent: "center",
            padding: 24,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 20,
              padding: 16,
              maxHeight: "70%",
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 15,
                color: "#0F172A",
                marginBottom: 8,
                paddingHorizontal: 4,
              }}
            >
              {openDropdown === "type" ? "Pilih Jenis Transaksi" : "Pilih Kantong"}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {openDropdown === "type"
                ? TYPE_OPTIONS.map((opt) => {
                    const selected = filterType === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setFilterType(opt.key);
                          setOpenDropdown(null);
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          paddingVertical: 12,
                          paddingHorizontal: 12,
                          borderRadius: 12,
                          backgroundColor: selected ? "#F8FAFC" : "transparent",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: selected ? Fonts.semiBold : Fonts.medium,
                            fontSize: 14,
                            color: selected ? "#0F172A" : Colors.textSecondary,
                          }}
                        >
                          {opt.label}
                        </Text>
                        {selected && <Check size={16} color="#0F172A" />}
                      </Pressable>
                    );
                  })
                : [
                    { id: null as number | null, name: "Semua Kantong" },
                    ...pockets.map((p) => ({
                      id: p.id as number | null,
                      name: p.name,
                    })),
                  ].map((opt) => {
                    const selected = filterPocketId === opt.id;
                    return (
                      <Pressable
                        key={opt.id === null ? "all-pockets" : String(opt.id)}
                        onPress={() => {
                          setFilterPocketId(opt.id);
                          setOpenDropdown(null);
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          paddingVertical: 12,
                          paddingHorizontal: 12,
                          borderRadius: 12,
                          backgroundColor: selected ? "#F8FAFC" : "transparent",
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            flex: 1,
                            marginRight: 8,
                            fontFamily: selected ? Fonts.semiBold : Fonts.medium,
                            fontSize: 14,
                            color: selected ? "#0F172A" : Colors.textSecondary,
                          }}
                        >
                          {opt.name}
                        </Text>
                        {selected && <Check size={16} color="#0F172A" />}
                      </Pressable>
                    );
                  })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Transaction Detail Modal */}
      <Modal
        visible={Boolean(selectedTx)}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setSelectedTx(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.scrim,
            justifyContent: "center",
            padding: 20,
          }}
        >
          {selectedTx && (
            <View
              style={{
                backgroundColor: Colors.bgSurface,
                borderRadius: 24,
                padding: 20,
                gap: 14,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={{
                    flex: 1,
                    marginRight: 12,
                    fontFamily: Fonts.bold,
                    fontSize: 16,
                    color: Colors.textPrimary,
                  }}
                >
                  Detail Transaksi
                </Text>
                <Pressable onPress={() => setSelectedTx(null)}>
                  <X size={18} color={Colors.textSecondary} />
                </Pressable>
              </View>

              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 26,
                  color:
                    selectedTx.type === "income"
                      ? Colors.income
                      : selectedTx.type === "transfer"
                      ? Colors.transfer
                      : Colors.expense,
                }}
              >
                {selectedTx.type === "income"
                  ? "+ "
                  : selectedTx.type === "expense"
                  ? "- "
                  : ""}
                {formatRupiah(selectedTx.amount)}
              </Text>

              <View style={{ gap: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 6,
                    flexWrap: "wrap",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: Fonts.regular,
                      fontSize: 13,
                      color: Colors.textSecondary,
                      lineHeight: 24,
                    }}
                  >
                    Kategori:
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: 6,
                      flex: 1,
                    }}
                  >
                    {parseCategories(selectedTx.category).map((cat, idx) => (
                      <View
                        key={`${cat}-${idx}`}
                        style={{
                          backgroundColor: Colors.bgMuted,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: Fonts.semiBold,
                            fontSize: 12,
                            color: Colors.textPrimary,
                          }}
                        >
                          {cat}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
                <Text
                  style={{
                    fontFamily: Fonts.regular,
                    fontSize: 13,
                    color: Colors.textSecondary,
                  }}
                >
                  Kantong:{" "}
                  <Text
                    style={{ fontFamily: Fonts.semiBold, color: Colors.textPrimary }}
                  >
                    {selectedTx.type === "transfer"
                      ? `${selectedTx.pocket_name} → ${selectedTx.target_pocket_name}`
                      : selectedTx.pocket_name}
                  </Text>
                </Text>
                <Text
                  style={{
                    fontFamily: Fonts.regular,
                    fontSize: 13,
                    color: Colors.textSecondary,
                  }}
                >
                  Waktu:{" "}
                  <Text
                    style={{ fontFamily: Fonts.semiBold, color: Colors.textPrimary }}
                  >
                    {formatDateShort(selectedTx.transaction_date)},{" "}
                    {formatTime(selectedTx.transaction_date)}
                  </Text>
                </Text>
                {selectedTx.note?.trim() ? (
                  <Text
                    style={{
                      fontFamily: Fonts.regular,
                      fontSize: 13,
                      color: Colors.textSecondary,
                    }}
                  >
                    Catatan:{" "}
                    <Text
                      style={{
                        fontFamily: Fonts.semiBold,
                        color: Colors.textPrimary,
                      }}
                    >
                      {selectedTx.note.trim()}
                    </Text>
                  </Text>
                ) : null}
              </View>

              {selectedTx.receipt_uri?.trim() ? (
                <Image
                  source={{ uri: selectedTx.receipt_uri }}
                  style={{
                    width: "100%",
                    height: 180,
                    borderRadius: 14,
                    backgroundColor: Colors.bgMuted,
                  }}
                  resizeMode="cover"
                />
              ) : null}

              <Pressable
                onPress={() => handleEditTx(selectedTx)}
                style={{
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: Colors.accentSoft,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Pencil size={16} color={Colors.accent} />
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.accent,
                  }}
                >
                  Edit Transaksi
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleDeleteTx(selectedTx)}
                style={{
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: Colors.expenseSoft,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Trash2 size={16} color={Colors.expense} />
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.expense,
                  }}
                >
                  Hapus & Kembalikan Saldo
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      <CatatSheet
        visible={txToEdit !== null}
        initialTransaction={txToEdit ?? undefined}
        sessionKey={editSession}
        onClose={() => setTxToEdit(null)}
        onSaved={async () => {
          await loadData();
          setTxToEdit(null);
        }}
      />

      <DatePickerModal
        visible={datePickerVisible}
        selectedDate={filterDate}
        onSelect={(date) => setFilterDate(date)}
        onReset={() => setFilterDate(null)}
        onClose={() => setDatePickerVisible(false)}
        title="Filter Tanggal"
      />

      <ConfirmModal
        visible={txToDelete !== null}
        title="Hapus Transaksi?"
        message="Transaksi ini akan dihapus dan saldo kantong terkait akan dikembalikan otomatis."
        variant="danger"
        confirmText="Hapus"
        cancelText="Batal"
        onConfirm={confirmDeleteTx}
        onCancel={() => setTxToDelete(null)}
      />
    </View>
  );
}

const mutasiStyles = StyleSheet.create({
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
});
