import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, ReceiptText, X } from "lucide-react-native";
import { ConfirmModal } from "../../src/components/ConfirmModal";
import { DigitalWalletCard } from "../../src/components/DigitalWalletCard";
import {
  PinjamkanSheet,
  TerimaPelunasanSheet,
} from "../../src/components/PiutangSheets";
import {
  deleteReceivable,
  getActiveReceivablesSummary,
  getAllReceivables,
} from "../../src/db/receivables";
import { subscribeTransactionsChanged } from "../../src/db/transactions";
import { Colors, Fonts } from "../../src/theme/tokens";
import { Receivable } from "../../src/types/models";
import { formatDateShort, formatRupiah } from "../../src/utils/format";

export default function PiutangScreen() {
  const insets = useSafeAreaInsets();
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [borrowerCount, setBorrowerCount] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<"unpaid" | "paid">("unpaid");
  const [refreshing, setRefreshing] = useState(false);

  const [pinjamkanVisible, setPinjamkanVisible] = useState(false);
  const [settleTarget, setSettleTarget] = useState<Receivable | null>(null);
  const [detailTarget, setDetailTarget] = useState<Receivable | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] =
    useState<Receivable | null>(null);
  const loadVersion = useRef(0);

  const loadData = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const [list, summary] = await Promise.all([
        getAllReceivables(),
        getActiveReceivablesSummary(),
      ]);
      if (version !== loadVersion.current) return;
      setReceivables(list);
      setTotalOutstanding(summary.totalOutstanding);
      setBorrowerCount(summary.borrowerCount);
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

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  const currentItems = receivables.filter((item) => (item.kind ?? "receivable") === "receivable");
  const filteredList = currentItems.filter((item) =>
    activeTab === "unpaid" ? item.status !== "paid" : item.status === "paid"
  );

  function showDetailModal(item: Receivable) {
    setDetailTarget(item);
  }

  function handleRequestDelete() {
    if (!detailTarget) return;
    const target = detailTarget;
    setDetailTarget(null);
    setDeleteConfirmTarget(target);
  }

  async function handleConfirmDeleteDetail() {
    if (!deleteConfirmTarget) return;
    const id = deleteConfirmTarget.id;
    setDeleteConfirmTarget(null);
    await deleteReceivable(id);
    loadData();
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
          paddingBottom: 120,
          gap: 14,
        }}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1, marginRight: 12, gap: 2 }}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                fontFamily: Fonts.bold,
                fontSize: 22,
                letterSpacing: -0.4,
                color: Colors.textPrimary,
              }}
            >
              Piutang
            </Text>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                fontFamily: Fonts.regular,
                fontSize: 13,
                color: Colors.textSecondary,
              }}
            >
              Pantau uang yang sedang dipinjam
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setPinjamkanVisible(true)}
            style={piutangStyles.addBtn}
          >
            <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={piutangStyles.addBtnText}>
              Pinjamkan
            </Text>
          </TouchableOpacity>
        </View>

        {/* Piutang Wallet Card */}
        <DigitalWalletCard
          height={120}
          claspContent={
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 11,
                color: "#E2E8F0",
              }}
            >
              {borrowerCount} Orang
            </Text>
          }
        >
          <View style={{ gap: 4, paddingRight: 88 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.medium,
                fontSize: 12,
                color: Colors.textOnDarkMuted,
              }}
            >
              Total Piutang
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={{
                fontFamily: Fonts.bold,
                fontSize: 28,
                letterSpacing: -0.6,
                color: Colors.textOnDark,
              }}
            >
              {formatRupiah(totalOutstanding)}
            </Text>
          </View>
        </DigitalWalletCard>

        {/* Segmented Tabs */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: Colors.borderDefault,
            padding: 4,
            borderRadius: 14,
            gap: 4,
          }}
        >
          <Pressable
            onPress={() => setActiveTab("unpaid")}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor:
                activeTab === "unpaid" ? Colors.bgSurface : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily:
                  activeTab === "unpaid" ? Fonts.bold : Fonts.semiBold,
                fontSize: 13,
                color:
                  activeTab === "unpaid"
                    ? Colors.textPrimary
                    : Colors.textSecondary,
              }}
            >
              Belum Lunas
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab("paid")}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor:
                activeTab === "paid" ? Colors.bgSurface : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily: activeTab === "paid" ? Fonts.bold : Fonts.semiBold,
                fontSize: 13,
                color:
                  activeTab === "paid"
                    ? Colors.textPrimary
                    : Colors.textSecondary,
              }}
            >
              Riwayat Lunas
            </Text>
          </Pressable>
        </View>

        {/* Borrower Cards */}
        {!hasLoaded ? null : filteredList.length === 0 ? (
          <View
            style={{
              backgroundColor: Colors.bgSurface,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              borderRadius: 18,
              padding: 24,
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.regular,
                fontSize: 13,
                color: Colors.textSecondary,
              }}
            >
              {activeTab === "unpaid"
                ? "Tidak ada piutang aktif saat ini."
                : "Belum ada riwayat piutang yang lunas."}
            </Text>
          </View>
        ) : (
          filteredList.map((item) => {
            const remaining = Math.max(0, item.amount - item.paid_amount);
            return (
              <View
                key={item.id}
                style={{
                  backgroundColor: Colors.bgSurface,
                  borderWidth: 1,
                  borderColor: Colors.borderDefault,
                  borderRadius: 18,
                  padding: 16,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      marginRight: 12,
                      gap: 6,
                      alignItems: "flex-start",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={{
                        fontFamily: Fonts.bold,
                        fontSize: 15,
                        color: Colors.textPrimary,
                        maxWidth: "100%",
                      }}
                    >
                      {item.borrower_name}
                    </Text>
                    <View
                      style={{
                        alignSelf: "flex-start",
                        marginLeft: 0,
                        backgroundColor: "#F1F5F9",
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{
                          fontFamily: Fonts.semiBold,
                          fontSize: 11,
                          color: "#475569",
                        }}
                      >
                        {item.source_pocket_name ?? "Kantong"}
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: "flex-end", flexShrink: 0, gap: 2 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: Fonts.bold,
                        fontSize: 15,
                        color:
                          item.status === "paid"
                            ? Colors.income
                            : Colors.receivable,
                      }}
                    >
                      {formatRupiah(
                        item.status === "paid" ? item.amount : remaining
                      )}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: Fonts.regular,
                        fontSize: 12,
                        color: "#64748B",
                      }}
                    >
                      {formatDateShort(item.created_at)}
                    </Text>
                    {item.status === "partial" && (
                      <Text
                        style={{
                          fontFamily: Fonts.regular,
                          fontSize: 10,
                          color: Colors.textSecondary,
                        }}
                      >
                        dari {formatRupiah(item.amount)}
                      </Text>
                    )}
                  </View>
                </View>

                {item.note ? (
                  <Text
                    style={{
                      fontFamily: Fonts.regular,
                      fontSize: 12,
                      color: Colors.textSecondary,
                    }}
                  >
                    {item.note}
                  </Text>
                ) : null}

                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  {item.status !== "paid" ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => setSettleTarget(item)}
                      style={piutangStyles.settleBtn}
                    >
                      <Text style={piutangStyles.settleBtnText}>
                        Terima Pelunasan
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View
                      style={{
                        flex: 1,
                        height: 38,
                        borderRadius: 12,
                        backgroundColor: Colors.incomeSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: Fonts.bold,
                          fontSize: 13,
                          color: Colors.income,
                        }}
                      >
                        Sudah Lunas
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => showDetailModal(item)}
                    style={piutangStyles.detailBtn}
                  >
                    <ReceiptText size={18} color={Colors.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <PinjamkanSheet
        visible={pinjamkanVisible}
        onClose={() => setPinjamkanVisible(false)}
        onSaved={loadData}
      />

      <TerimaPelunasanSheet
        visible={Boolean(settleTarget)}
        receivable={settleTarget}
        onClose={() => setSettleTarget(null)}
        onSaved={loadData}
      />

      <Modal
        visible={detailTarget !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDetailTarget(null)}
      >
        <View style={piutangStyles.detailBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setDetailTarget(null)}
          />
          {detailTarget && (
            <View style={piutangStyles.detailCard}>
              <View style={piutangStyles.detailHeader}>
                <Text style={piutangStyles.detailTitle}>Detail Piutang</Text>
                <Pressable
                  onPress={() => setDetailTarget(null)}
                  style={piutangStyles.detailCloseIcon}
                >
                  <X size={16} color={Colors.textSecondary} />
                </Pressable>
              </View>

              <View style={piutangStyles.detailRows}>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Peminjam</Text>
                  <Text style={piutangStyles.detailValue}>
                    {detailTarget.borrower_name}
                  </Text>
                </View>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Total Pinjaman</Text>
                  <Text style={piutangStyles.detailValue}>
                    {formatRupiah(detailTarget.amount)}
                  </Text>
                </View>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Sudah Dibayar</Text>
                  <Text style={piutangStyles.detailValue}>
                    {formatRupiah(detailTarget.paid_amount)}
                  </Text>
                </View>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Sisa</Text>
                  <Text style={piutangStyles.detailValue}>
                    {formatRupiah(
                      Math.max(
                        0,
                        detailTarget.amount - detailTarget.paid_amount
                      )
                    )}
                  </Text>
                </View>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Sumber Kantong</Text>
                  <Text style={piutangStyles.detailValue}>
                    {detailTarget.source_pocket_name ?? "-"}
                  </Text>
                </View>
                <View style={piutangStyles.detailRow}>
                  <Text style={piutangStyles.detailLabel}>Tanggal</Text>
                  <Text style={piutangStyles.detailValue}>
                    {formatDateShort(detailTarget.created_at)}
                  </Text>
                </View>
                {detailTarget.due_date ? (
                  <View style={piutangStyles.detailRow}>
                    <Text style={piutangStyles.detailLabel}>
                      Estimasi Kembali
                    </Text>
                    <Text style={piutangStyles.detailValue}>
                      {detailTarget.due_date}
                    </Text>
                  </View>
                ) : null}
                {detailTarget.note ? (
                  <View style={piutangStyles.detailRow}>
                    <Text style={piutangStyles.detailLabel}>Catatan</Text>
                    <Text style={piutangStyles.detailValue}>
                      {detailTarget.note}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={piutangStyles.detailActions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setDetailTarget(null)}
                  style={piutangStyles.detailCloseBtn}
                >
                  <Text style={piutangStyles.detailCloseBtnText}>Tutup</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleRequestDelete}
                  style={piutangStyles.detailDeleteBtn}
                >
                  <Text style={piutangStyles.detailDeleteBtnText}>
                    Hapus Catatan
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>

      <ConfirmModal
        visible={deleteConfirmTarget !== null}
        title="Hapus Catatan Piutang?"
        message={`Catatan piutang untuk ${deleteConfirmTarget?.borrower_name ?? ""} akan dihapus permanen.`}
        variant="danger"
        confirmText="Hapus Catatan"
        cancelText="Batal"
        onConfirm={handleConfirmDeleteDetail}
        onCancel={() => setDeleteConfirmTarget(null)}
      />
    </View>
  );
}

const piutangStyles = StyleSheet.create({
  addBtn: {
    height: 36,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 9999,
    backgroundColor: "#0F172A",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  addBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    color: "#FFFFFF",
  },
  settleBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  settleBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: "#FFFFFF",
  },
  detailBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.bgMuted,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  detailBackdrop: {
    flex: 1,
    backgroundColor: Colors.scrim,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  detailCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: Colors.bgSurface,
    borderRadius: 24,
    padding: 20,
    gap: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 12,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  detailTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.textPrimary,
  },
  detailCloseIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.bgMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  detailRows: {
    backgroundColor: Colors.bgCanvas,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  detailLabel: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#64748B",
  },
  detailValue: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    textAlign: "right",
  },
  detailActions: {
    flexDirection: "row",
    gap: 10,
  },
  detailCloseBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  detailCloseBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13.5,
    color: "#334155",
  },
  detailDeleteBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  detailDeleteBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13.5,
    color: "#FFFFFF",
  },
});
