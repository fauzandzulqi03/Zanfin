import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Coins,
  Eye,
  EyeOff,
  HandCoins,
  Plus,
  Settings,
} from "lucide-react-native";
import { CatatSheet } from "../../src/components/CatatSheet";
import { DigitalWalletCard } from "../../src/components/DigitalWalletCard";
import { PinjamkanSheet } from "../../src/components/PiutangSheets";
import { PocketAvatar } from "../../src/components/PocketAvatar";
import { TambahKantongSheet } from "../../src/components/TambahKantongSheet";
import { TransactionItem } from "../../src/components/TransactionItem";
import { POCKET_TYPE_LABELS } from "../../src/constants/providers";
import { getCategories } from "../../src/db/categories";
import { getAllPockets, subscribePocketsChanged } from "../../src/db/pockets";
import { getActiveReceivablesSummary } from "../../src/db/receivables";
import { getRecentTransactions, subscribeTransactionsChanged } from "../../src/db/transactions";
import { Colors, Fonts } from "../../src/theme/tokens";
import { Pocket, Transaction, TransactionType } from "../../src/types/models";
import { formatRupiah } from "../../src/utils/format";
import {
  getHideBalance,
  getUserName,
  setHideBalance,
} from "../../src/utils/preferences";
import { hideSplashOnReady } from "../../src/utils/splash";

const SCREEN_WIDTH = Dimensions.get("window").width;
const POCKET_CARD_GAP = 8;
const POCKET_CARD_WIDTH = (SCREEN_WIDTH - 32 - POCKET_CARD_GAP * 2) / 3;

export default function BerandaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [userName, setUserNameState] = useState("Fauzan");
  const [hideBalance, setHideBalanceState] = useState(false);
  const [totalBalance, setTotalBalance] = useState(0);
  const [totalPiutang, setTotalPiutang] = useState(0);
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [recentTx, setRecentTx] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [catatVisible, setCatatVisible] = useState(false);
  const [catatMode, setCatatMode] = useState<TransactionType>("expense");
  const [catatSession, setCatatSession] = useState(0);
  const [tambahKantongVisible, setTambahKantongVisible] = useState(false);
  const [pinjamkanVisible, setPinjamkanVisible] = useState(false);

  const [hasLaidOut, setHasLaidOut] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const loadVersion = useRef(0);

  useEffect(() => {
    if (hasLaidOut && hasLoadedOnce) {
      hideSplashOnReady();
    }
  }, [hasLaidOut, hasLoadedOnce]);

  const loadData = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const [name, hidden, recSummary, pocketList, txList] =
        await Promise.all([
          getUserName(),
          getHideBalance(),
          getActiveReceivablesSummary(),
          getAllPockets(),
          getRecentTransactions(5),
          getCategories(),
        ]);
      if (version !== loadVersion.current) return;
      setUserNameState(name);
      setHideBalanceState(hidden);
      setTotalBalance(pocketList.reduce((total, pocket) => total + pocket.balance, 0));
      setTotalPiutang(recSummary.totalOutstanding);
      setPockets(pocketList);
      setRecentTx(txList);
    } finally {
      if (version === loadVersion.current) setHasLoadedOnce(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    const pocketSubscription = subscribePocketsChanged(loadData);
    const transactionSubscription = subscribeTransactionsChanged(loadData);
    return () => {
      pocketSubscription.remove();
      transactionSubscription.remove();
    };
  }, [loadData]);

  function handleRootLayout() {
    if (!hasLaidOut) {
      setHasLaidOut(true);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  async function toggleHideBalance() {
    const next = !hideBalance;
    setHideBalanceState(next);
    await setHideBalance(next);
  }

  function openCatat(mode: TransactionType) {
    setCatatMode(mode);
    setCatatSession((prev) => prev + 1);
    setCatatVisible(true);
  }

  return (
    <View
      onLayout={handleRootLayout}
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
        {/* Header Row */}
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
              Halo, {userName}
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
              Dompet Zanfin kamu siap dipakai
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push("/settings")}
            style={berandaStyles.settingsBtn}
          >
            <Settings size={18} color={Colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* Digital Wallet Card */}
        <DigitalWalletCard
          height={158}
          onClaspPress={toggleHideBalance}
          claspContent={
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: "rgba(15, 23, 42, 0.6)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {hideBalance ? (
                <EyeOff size={14} color="#E2E8F0" />
              ) : (
                <Eye size={14} color="#E2E8F0" />
              )}
            </View>
          }
        >
          <View style={{ gap: 4, paddingRight: 56 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.medium,
                fontSize: 12,
                color: Colors.textOnDarkMuted,
              }}
            >
              Total Saldo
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
              {hideBalance ? "Rp •••••••" : formatRupiah(totalBalance)}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push("/(tabs)/piutang")}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: Colors.walletDarkStart,
              borderWidth: 1,
              borderColor: Colors.walletBorder,
              borderRadius: 14,
              paddingVertical: 9,
              paddingHorizontal: 14,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
              <Coins size={14} color={Colors.textMuted} />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: 11,
                  color: Colors.textOnDarkMuted,
                }}
              >
                Piutang Aktif
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.bold,
                fontSize: 12,
                color: Colors.textOnDark,
                flexShrink: 0,
              }}
            >
              {hideBalance ? "Rp •••••" : formatRupiah(totalPiutang)}
            </Text>
          </Pressable>
        </DigitalWalletCard>

        {/* Quick Actions Row */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 18,
            paddingVertical: 12,
            paddingHorizontal: 8,
            gap: 4,
          }}
        >
          {[
            {
              label: "Pemasukan",
              Icon: ArrowDownLeft,
              onPress: () => openCatat("income"),
            },
            {
              label: "Pengeluaran",
              Icon: ArrowUpRight,
              onPress: () => openCatat("expense"),
            },
            {
              label: "Pinjamkan",
              Icon: HandCoins,
              onPress: () => setPinjamkanVisible(true),
            },
            {
              label: "Transfer",
              Icon: ArrowLeftRight,
              onPress: () => openCatat("transfer"),
            },
          ].map((action) => (
            <TouchableOpacity
              key={action.label}
              activeOpacity={0.7}
              onPress={action.onPress}
              style={berandaStyles.quickActionItem}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: Colors.bgMuted,
                  borderWidth: 1,
                  borderColor: Colors.borderDefault,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <action.Icon size={20} color={Colors.primary} strokeWidth={2} />
              </View>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  fontFamily: Fonts.semiBold,
                  fontSize: 11,
                  color: Colors.textPrimary,
                }}
              >
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Kantong Saya Section */}
        <View style={{ gap: 8 }}>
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
                fontSize: 16,
                color: Colors.textPrimary,
              }}
            >
              Kantong Saya
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/kantong")}>
              <Text
                style={{
                  fontFamily: Fonts.semiBold,
                  fontSize: 12,
                  color: Colors.textPrimary,
                }}
              >
                Atur Kantong
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: POCKET_CARD_GAP, alignItems: "stretch" }}
          >
            {pockets.map((pocket) => (
              <TouchableOpacity
                key={pocket.id}
                activeOpacity={0.8}
                onPress={() => router.push("/(tabs)/kantong")}
                style={berandaStyles.pocketCard}
              >
                <View style={berandaStyles.pocketTop}>
                  <PocketAvatar
                    logoKey={pocket.logo_key}
                    size={24}
                    borderRadius={7}
                    colorHex={pocket.color_hex}
                  />
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={berandaStyles.pocketName}
                  >
                    {pocket.name}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={berandaStyles.pocketBalance}
                >
                  {hideBalance ? "Rp •••••" : formatRupiah(pocket.balance)}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setTambahKantongVisible(true)}
              style={berandaStyles.addPocketCard}
            >
              <View style={berandaStyles.addPocketIconWrap}>
                <Plus size={14} color={Colors.textSubtle} strokeWidth={2.4} />
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={berandaStyles.addPocketText}
              >
                Tambah Kantong
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Riwayat Terakhir Card */}
        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 20,
            paddingTop: 12,
            paddingBottom: 10,
            paddingHorizontal: 14,
            gap: 6,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 2,
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 16,
                color: Colors.textPrimary,
              }}
            >
              Riwayat Terakhir
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/mutasi")}>
              <Text
                style={{
                  fontFamily: Fonts.semiBold,
                  fontSize: 12,
                  color: Colors.textPrimary,
                }}
              >
                Lihat Semua
              </Text>
            </Pressable>
          </View>

          {recentTx.length === 0 ? (
            <View style={{ paddingVertical: 20, alignItems: "center" }}>
              <Text
                style={{
                  fontFamily: Fonts.regular,
                  fontSize: 13,
                  color: Colors.textSecondary,
                }}
              >
                Belum ada transaksi. Catat transaksi pertamamu!
              </Text>
            </View>
          ) : (
            recentTx.map((tx) => (
              <TransactionItem
                key={tx.id}
                transaction={tx}
                variant="beranda"
                onPress={() => router.push("/(tabs)/mutasi")}
              />
            ))
          )}
        </View>
      </ScrollView>

      <CatatSheet
        visible={catatVisible}
        initialMode={catatMode}
        sessionKey={catatSession}
        onClose={() => setCatatVisible(false)}
        onSaved={loadData}
      />

      <TambahKantongSheet
        visible={tambahKantongVisible}
        onClose={() => setTambahKantongVisible(false)}
        onSaved={loadData}
      />

      <PinjamkanSheet
        visible={pinjamkanVisible}
        onClose={() => setPinjamkanVisible(false)}
        onSaved={loadData}
      />
    </View>
  );
}

const berandaStyles = StyleSheet.create({
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  pocketCard: {
    width: POCKET_CARD_WIDTH,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  pocketTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pocketName: {
    fontFamily: Fonts.semiBold,
    fontSize: 11.5,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  pocketBalance: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  addPocketCard: {
    width: POCKET_CARD_WIDTH,
    backgroundColor: Colors.bgCanvas,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: Colors.borderDashed,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  addPocketIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  addPocketText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textSubtle,
    textAlign: "center",
  },
});
