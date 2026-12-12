import React, { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeftRight, Plus } from "lucide-react-native";
import { CatatSheet } from "../../src/components/CatatSheet";
import { PocketAvatar } from "../../src/components/PocketAvatar";
import { TambahKantongSheet } from "../../src/components/TambahKantongSheet";
import { POCKET_TYPE_LABELS } from "../../src/constants/providers";
import { getAllPockets, subscribePocketsChanged } from "../../src/db/pockets";
import { Colors, Fonts } from "../../src/theme/tokens";
import { Pocket } from "../../src/types/models";
import { formatRupiah } from "../../src/utils/format";

export default function KantongScreen() {
  const insets = useSafeAreaInsets();
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingPocket, setEditingPocket] = useState<Pocket | null>(null);
  const [transferVisible, setTransferVisible] = useState(false);

  const loadData = useCallback(async () => {
    const list = await getAllPockets();
    setPockets(list);
    setTotalBalance(list.reduce((total, pocket) => total + pocket.balance, 0));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    const subscription = subscribePocketsChanged(loadData);
    return () => subscription.remove();
  }, [loadData]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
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
              Kantong Saya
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
              Atur sumber dana & tabungan
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setEditingPocket(null);
              setSheetVisible(true);
            }}
            style={kantongStyles.addBtn}
          >
            <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={kantongStyles.addBtnText}>
              Tambah
            </Text>
          </TouchableOpacity>
        </View>

        {/* Summary & Transfer Action */}
        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 18,
            padding: 14,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1, marginRight: 12, gap: 2 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.medium,
                fontSize: 12,
                color: Colors.textSecondary,
              }}
            >
              Total Semua Kantong ({pockets.length})
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{
                fontFamily: Fonts.bold,
                fontSize: 18,
                color: Colors.textPrimary,
              }}
            >
              {formatRupiah(totalBalance)}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setTransferVisible(true)}
            style={kantongStyles.transferBtn}
          >
            <ArrowLeftRight size={14} color={Colors.accent} strokeWidth={2.2} />
            <Text style={kantongStyles.transferBtnText}>
              Transfer
            </Text>
          </TouchableOpacity>
        </View>

        {/* Pockets List */}
        <View style={{ gap: 12 }}>
          {pockets.map((pocket) => (
            <TouchableOpacity
              key={pocket.id}
              activeOpacity={0.8}
              onPress={() => {
                setEditingPocket(pocket);
                setSheetVisible(true);
              }}
              style={kantongStyles.pocketCard}
            >
              <View style={kantongStyles.pocketLeft}>
                <PocketAvatar
                  logoKey={pocket.logo_key}
                  size={40}
                  borderRadius={12}
                  colorHex={pocket.color_hex}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={kantongStyles.pocketName}
                  >
                    {pocket.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={kantongStyles.pocketType}
                  >
                    {POCKET_TYPE_LABELS[pocket.type]}
                  </Text>
                </View>
              </View>

              <Text
                numberOfLines={1}
                style={kantongStyles.pocketBalance}
              >
                {formatRupiah(pocket.balance)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <TambahKantongSheet
        visible={sheetVisible}
        initialPocket={editingPocket}
        onClose={() => setSheetVisible(false)}
        onSaved={loadData}
      />

      <CatatSheet
        visible={transferVisible}
        initialMode="transfer"
        onClose={() => setTransferVisible(false)}
        onSaved={loadData}
      />
    </View>
  );
}

const kantongStyles = StyleSheet.create({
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
  transferBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  transferBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.accent,
  },
  pocketCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pocketLeft: {
    flex: 1,
    marginRight: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pocketName: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  pocketType: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  pocketBalance: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    flexShrink: 0,
  },
});
