import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Landmark, Search, X } from "lucide-react-native";
import { BANK_PROVIDERS } from "../constants/providers";
import { Colors, Fonts } from "../theme/tokens";
import { LogoKey } from "../types/models";
import { PocketAvatar } from "./PocketAvatar";

interface BankPickerSheetProps {
  visible: boolean;
  selectedKey: LogoKey;
  onSelect: (key: LogoKey, label: string, colorHex: string) => void;
  onClose: () => void;
}

export function BankPickerSheet({
  visible,
  selectedKey,
  onSelect,
  onClose,
}: BankPickerSheetProps) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (visible) {
      setSearchQuery("");
    }
  }, [visible]);

  const filteredBanks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BANK_PROVIDERS;
    return BANK_PROVIDERS.filter((bank) =>
      bank.label.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  function handleSelectBank(key: LogoKey, label: string, colorHex: string) {
    onSelect(key, label, colorHex);
    onClose();
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.overlay}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.backdrop}
          onPress={onClose}
        />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          {/* Drag Handle */}
          <View style={styles.handleWrap}>
            <View style={styles.handleBar} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Pilih Bank</Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={16} color={Colors.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {/* Search Input */}
          <View style={styles.searchBox}>
            <Search size={16} color={Colors.textMuted} strokeWidth={2} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari nama bank..."
              placeholderTextColor={Colors.textMuted}
              style={styles.searchInput}
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSearchQuery("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={14} color={Colors.textMuted} strokeWidth={2.2} />
              </TouchableOpacity>
            )}
          </View>

          {/* Bank List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
          >
            {filteredBanks.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  Bank tidak ditemukan. Pilih "Bank Lainnya" di bawah.
                </Text>
              </View>
            ) : (
              filteredBanks.map((bank) => {
                const selected = selectedKey === bank.key;
                return (
                  <TouchableOpacity
                    key={bank.key}
                    activeOpacity={0.75}
                    onPress={() =>
                      handleSelectBank(bank.key, bank.label, bank.colorHex)
                    }
                    style={[
                      styles.bankRow,
                      selected && styles.bankRowSelected,
                    ]}
                  >
                    <PocketAvatar
                      logoKey={bank.key}
                      size={38}
                      borderRadius={10}
                      colorHex={bank.colorHex}
                    />
                    <Text
                      style={[
                        styles.bankLabel,
                        selected && styles.bankLabelSelected,
                      ]}
                    >
                      {bank.label}
                    </Text>
                    {selected && (
                      <View style={styles.checkBadge}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })
            )}

            {/* Bank Lainnya — selalu tampil di bagian paling bawah */}
            <View style={styles.otherDivider}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handleSelectBank("bank", "", "#1D4ED8")}
                style={[
                  styles.bankRow,
                  selectedKey === "bank" && styles.bankRowSelected,
                ]}
              >
                <View style={styles.otherIconWrap}>
                  <Landmark
                    size={18}
                    color={
                      selectedKey === "bank"
                        ? Colors.accent
                        : Colors.textSecondary
                    }
                    strokeWidth={2}
                  />
                </View>
                <View style={styles.otherTextCol}>
                  <Text
                    style={[
                      styles.bankLabel,
                      selectedKey === "bank" && styles.bankLabelSelected,
                    ]}
                  >
                    Bank Lainnya
                  </Text>
                  <Text style={styles.otherSubtitle}>
                    Ketik nama bank secara manual
                  </Text>
                </View>
                {selectedKey === "bank" && (
                  <View style={styles.checkBadge}>
                    <Check size={12} color="#FFFFFF" strokeWidth={3} />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: Colors.scrim,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    backgroundColor: Colors.bgSurface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    bottom: 0,
    marginBottom: 0,
    paddingTop: 10,
    paddingHorizontal: 20,
    maxHeight: "80%",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 28,
    elevation: 16,
  },
  handleWrap: {
    alignItems: "center",
    marginBottom: 10,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderDashed,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bgMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.bgCanvas,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textPrimary,
    padding: 0,
  },
  listContent: {
    gap: 6,
    paddingBottom: 8,
  },
  emptyWrap: {
    paddingVertical: 20,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  bankRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
  },
  bankRowSelected: {
    backgroundColor: Colors.accentSoft,
    borderColor: Colors.accent,
  },
  bankLabel: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  bankLabelSelected: {
    fontFamily: Fonts.bold,
    color: Colors.accent,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  otherDivider: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderDefault,
  },
  otherIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.bgMuted,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  otherTextCol: {
    flex: 1,
    gap: 2,
  },
  otherSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
