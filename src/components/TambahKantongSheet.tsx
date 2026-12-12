import React, { useEffect, useState } from "react";
import {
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Banknote,
  Check,
  ChevronDown,
  Landmark,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react-native";
import { ACCENT_COLORS, BANK_PROVIDERS, EWALLET_PROVIDERS } from "../constants/providers";
import { createPocket, deletePocket, updatePocket } from "../db/pockets";
import { Colors, Fonts } from "../theme/tokens";
import { LogoKey, Pocket, PocketType } from "../types/models";
import { formatRupiah, parseNumericInput } from "../utils/format";
import { BankPickerSheet } from "./BankPickerSheet";
import { ConfirmModal, ConfirmModalVariant } from "./ConfirmModal";
import { PocketAvatar } from "./PocketAvatar";

interface TambahKantongSheetProps {
  visible: boolean;
  initialPocket?: Pocket | null;
  onClose: () => void;
  onSaved: () => void;
}

export function TambahKantongSheet({
  visible,
  initialPocket = null,
  onClose,
  onSaved,
}: TambahKantongSheetProps) {
  const insets = useSafeAreaInsets();
  const isEdit = Boolean(initialPocket);
  const [pocketType, setPocketType] = useState<PocketType>("ewallet");
  const [logoKey, setLogoKey] = useState<LogoKey>("dana");
  const [name, setName] = useState("DANA");
  const [balance, setBalance] = useState<number>(0);
  const [colorHex, setColorHex] = useState<string>("#118EEA");
  const [bankSheetVisible, setBankSheetVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: ConfirmModalVariant;
    confirmText: string;
    cancelText?: string;
    onConfirm: () => void;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "primary",
    confirmText: "OK",
    onConfirm: () => {},
  });

  function closeModal() {
    setModalConfig((prev) => ({ ...prev, visible: false }));
  }

  function showInfoModal(
    title: string,
    message: string,
    variant: ConfirmModalVariant = "primary"
  ) {
    setModalConfig({
      visible: true,
      title,
      message,
      variant,
      confirmText: "OK",
      onConfirm: closeModal,
    });
  }

  const selectedBankProvider = BANK_PROVIDERS.find((b) => b.key === logoKey);
  const showAccentColor =
    pocketType === "cash" || logoKey === "other" || logoKey === "bank";

  useEffect(() => {
    if (visible) {
      setNameError(null);
      if (initialPocket) {
        setPocketType(initialPocket.type);
        setLogoKey(initialPocket.logo_key);
        setName(initialPocket.name);
        setBalance(initialPocket.balance);
        setColorHex(initialPocket.color_hex);
      } else {
        setPocketType("ewallet");
        setLogoKey("dana");
        setName("DANA");
        setBalance(0);
        setColorHex("#118EEA");
      }
    }
  }, [visible, initialPocket]);

  function handleSelectType(type: PocketType) {
    setPocketType(type);
    setNameError(null);
    if (!isEdit) {
      if (type === "cash") {
        setLogoKey("cash");
        setName("Tunai");
        setColorHex("#0F172A");
      } else if (type === "bank") {
        setLogoKey("bca");
        setName("BCA");
        setColorHex("#00529C");
      } else {
        setLogoKey("dana");
        setName("DANA");
        setColorHex("#118EEA");
      }
    }
  }

  function handleSelectProvider(key: LogoKey, label: string, color: string) {
    setLogoKey(key);
    if (!isEdit) {
      const nextName = key === "other" || key === "bank" ? "" : label;
      setName(nextName);
      if (nextName.trim()) setNameError(null);
    }
    setColorHex(color);
  }

  async function handleSave() {
    if (!name.trim()) {
      setNameError("Nama kantong wajib diisi");
      return;
    }
    setNameError(null);
    setSaving(true);
    try {
      if (initialPocket) {
        await updatePocket({
          id: initialPocket.id,
          name: name.trim(),
          type: pocketType,
          logo_key: logoKey,
          color_hex: colorHex,
          balance,
        });
      } else {
        await createPocket({
          name: name.trim(),
          type: pocketType,
          logo_key: logoKey,
          color_hex: colorHex,
          balance,
        });
      }
      onSaved();
      onClose();
    } catch {
      showInfoModal("Gagal", "Tidak dapat menyimpan kantong.", "danger");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!initialPocket) return;
    setModalConfig({
      visible: true,
      title: "Hapus Kantong?",
      message: `Kantong "${initialPocket.name}" beserta seluruh riwayat transaksinya akan dihapus.`,
      variant: "danger",
      confirmText: "Hapus",
      cancelText: "Batal",
      onConfirm: async () => {
        closeModal();
        await deletePocket(initialPocket.id);
        onSaved();
        onClose();
      },
    });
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
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: Colors.scrim,
        }}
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
              marginBottom: 14,
            }}
          >
            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 18,
                color: Colors.textPrimary,
              }}
            >
              {isEdit ? "Edit Kantong" : "Tambah Kantong Baru"}
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {isEdit && (
                <Pressable
                  onPress={handleDelete}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: Colors.expenseSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Trash2 size={15} color={Colors.expense} />
                </Pressable>
              )}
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
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
          >
            {/* Tipe Kantong */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Tipe Kantong
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(
                  [
                    { key: "cash", label: "Tunai", Icon: Banknote },
                    { key: "ewallet", label: "E-Wallet", Icon: Smartphone },
                    { key: "bank", label: "Bank", Icon: Landmark },
                  ] as const
                ).map(({ key, label, Icon }) => {
                  const selected = pocketType === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => handleSelectType(key)}
                      style={{
                        flex: 1,
                        paddingVertical: 12,
                        paddingHorizontal: 10,
                        borderRadius: 14,
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        backgroundColor: selected
                          ? Colors.accentSoft
                          : Colors.bgSurface,
                        borderWidth: selected ? 1.5 : 1,
                        borderColor: selected
                          ? Colors.accent
                          : Colors.borderDefault,
                      }}
                    >
                      <Icon
                        size={20}
                        color={selected ? Colors.accent : Colors.textSecondary}
                      />
                      <Text
                        style={{
                          fontFamily: selected ? Fonts.bold : Fonts.semiBold,
                          fontSize: 12,
                          color: selected ? Colors.accent : Colors.textPrimary,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Pilih E-Wallet */}
            {pocketType === "ewallet" && (
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                >
                  Pilih E-Wallet
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {EWALLET_PROVIDERS.map((prov) => {
                    const selected = logoKey === prov.key;
                    return (
                      <Pressable
                        key={prov.key}
                        onPress={() =>
                          handleSelectProvider(prov.key, prov.label, prov.colorHex)
                        }
                        style={{
                          flex: 1,
                          paddingVertical: 10,
                          paddingHorizontal: 4,
                          borderRadius: 14,
                          alignItems: "center",
                          gap: 6,
                          backgroundColor: selected
                            ? Colors.accentSoft
                            : Colors.bgSurface,
                          borderWidth: selected ? 1.5 : 1,
                          borderColor: selected
                            ? prov.colorHex
                            : Colors.borderDefault,
                        }}
                      >
                        <View style={{ position: "relative" }}>
                          <PocketAvatar
                            logoKey={prov.key}
                            size={44}
                            borderRadius={12}
                            colorHex={prov.colorHex}
                          />
                          {selected && (
                            <View
                              style={{
                                position: "absolute",
                                right: -4,
                                top: -4,
                                width: 17,
                                height: 17,
                                borderRadius: 9,
                                backgroundColor: Colors.primary,
                                borderWidth: 1.5,
                                borderColor: "#FFFFFF",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Check size={10} color="#FFFFFF" strokeWidth={3} />
                            </View>
                          )}
                        </View>
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={{
                            fontFamily: selected ? Fonts.bold : Fonts.semiBold,
                            fontSize: 11,
                            color: selected
                              ? Colors.textPrimary
                              : Colors.textSecondary,
                          }}
                        >
                          {prov.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    onPress={() =>
                      handleSelectProvider("other", "", Colors.primary)
                    }
                    style={{
                      width: "23%",
                      paddingVertical: 10,
                      paddingHorizontal: 4,
                      borderRadius: 14,
                      alignItems: "center",
                      gap: 6,
                      backgroundColor:
                        logoKey === "other" ? Colors.accentSoft : Colors.bgCanvas,
                      borderWidth: 1.5,
                      borderStyle: logoKey === "other" ? "solid" : "dashed",
                      borderColor:
                        logoKey === "other"
                          ? Colors.accent
                          : Colors.borderDashed,
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: Colors.bgCanvas,
                        borderWidth: 1.5,
                        borderStyle: "dashed",
                        borderColor: Colors.borderDashed,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Plus size={18} color={Colors.textSecondary} />
                    </View>
                    <Text
                      style={{
                        fontFamily: Fonts.semiBold,
                        fontSize: 11,
                        color: Colors.textSecondary,
                      }}
                    >
                      Lainnya
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Pilih Bank */}
            {pocketType === "bank" && (
              <View style={{ gap: 8 }}>
                <Text style={tkStyles.fieldLabel}>Pilih Bank</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setBankSheetVisible(true)}
                  style={tkStyles.bankTriggerBtn}
                >
                  <View style={tkStyles.bankTriggerLeft}>
                    <PocketAvatar
                      logoKey={logoKey}
                      size={28}
                      borderRadius={8}
                      colorHex={colorHex}
                    />
                    <Text style={tkStyles.bankTriggerText}>
                      {logoKey === "bank"
                        ? "Bank Lainnya"
                        : selectedBankProvider?.label ?? "Pilih Bank"}
                    </Text>
                  </View>
                  <ChevronDown
                    size={18}
                    color={Colors.textSecondary}
                    strokeWidth={2}
                  />
                </TouchableOpacity>

                {logoKey === "bank" && (
                  <View style={{ gap: 6 }}>
                    <TextInput
                      value={name}
                      onChangeText={(txt) => {
                        setName(txt);
                        if (txt.trim()) setNameError(null);
                      }}
                      placeholder="Tulis nama bank"
                      placeholderTextColor={Colors.textMuted}
                      style={[
                        tkStyles.customBankInput,
                        nameError && tkStyles.inputError,
                      ]}
                    />
                    {nameError ? (
                      <Text style={tkStyles.errorText}>{nameError}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            )}

            {/* Nama Kantong */}
            {!(pocketType === "bank" && logoKey === "bank") && (
              <View style={{ gap: 6 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                >
                  Nama Kantong
                </Text>
                <TextInput
                  value={name}
                  onChangeText={(txt) => {
                    setName(txt);
                    if (txt.trim()) setNameError(null);
                  }}
                  placeholder="Contoh: DANA, BCA, Dompet Saku"
                  placeholderTextColor={Colors.textMuted}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                    backgroundColor: nameError ? "#FEF2F2" : Colors.bgSurface,
                    borderWidth: 1,
                    borderColor: nameError ? "#EF4444" : Colors.primary,
                    fontFamily: Fonts.semiBold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                />
                {nameError ? (
                  <Text style={tkStyles.errorText}>{nameError}</Text>
                ) : null}
              </View>
            )}

            {/* Saldo */}
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                {isEdit ? "Saldo Saat Ini (Rp)" : "Saldo Awal (Rp)"}
              </Text>
              <TextInput
                keyboardType="numeric"
                value={balance > 0 ? formatRupiah(balance, false) : ""}
                onChangeText={(txt) => setBalance(parseNumericInput(txt))}
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                style={{
                  height: 44,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  backgroundColor: Colors.bgCanvas,
                  borderWidth: 1,
                  borderColor: Colors.borderDefault,
                  fontFamily: Fonts.bold,
                  fontSize: 14,
                  color: Colors.textPrimary,
                }}
              />
            </View>

            {/* Warna Aksen */}
            {showAccentColor && (
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 13,
                    color: Colors.textPrimary,
                  }}
                >
                  Warna Aksen
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {ACCENT_COLORS.map((c) => {
                    const active = colorHex === c;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => setColorHex(c)}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: c,
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: active ? 2.5 : 0,
                          borderColor: Colors.borderDefault,
                        }}
                      >
                        {active && (
                          <Check size={14} color="#FFFFFF" strokeWidth={3} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>

          {/* CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={saving}
            onPress={handleSave}
            style={[tkStyles.ctaBtn, saving && { opacity: 0.7 }]}
          >
            <Text style={tkStyles.ctaText}>
              {saving
                ? "Menyimpan..."
                : isEdit
                ? "Perbarui Kantong"
                : "Simpan Kantong"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <BankPickerSheet
        visible={bankSheetVisible}
        selectedKey={logoKey}
        onSelect={handleSelectProvider}
        onClose={() => setBankSheetVisible(false)}
      />
    </Modal>
    <ConfirmModal
      visible={modalConfig.visible}
      title={modalConfig.title}
      message={modalConfig.message}
      variant={modalConfig.variant}
      confirmText={modalConfig.confirmText}
      cancelText={modalConfig.cancelText}
      onConfirm={modalConfig.onConfirm}
      onCancel={closeModal}
    />
    </>
  );
}

const tkStyles = StyleSheet.create({
  fieldLabel: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  bankTriggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.bgSurface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bankTriggerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bankTriggerText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  inputError: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#EF4444",
  },
  customBankInput: {
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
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
