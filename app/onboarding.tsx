import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  User,
  Users,
  Wallet,
} from "lucide-react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { BankPickerSheet } from "../src/components/BankPickerSheet";
import {
  ConfirmModal,
  ConfirmModalVariant,
} from "../src/components/ConfirmModal";
import { PocketAvatar } from "../src/components/PocketAvatar";
import { BANK_PROVIDERS } from "../src/constants/providers";
import { createPocket } from "../src/db/pockets";
import { Colors, Fonts } from "../src/theme/tokens";
import { LogoKey, PocketType } from "../src/types/models";
import { formatRupiah, parseNumericInput } from "../src/utils/format";
import {
  applyBackupPayload,
  pickBackupJson,
} from "../src/utils/exportData";
import { setOnboardingDone, setUserName } from "../src/utils/preferences";
import { hideSplashOnReady } from "../src/utils/splash";

interface PresetPocket {
  key: LogoKey;
  name: string;
  subtitle: string;
  type: PocketType;
  colorHex: string;
  selected: boolean;
  balance: number;
}

const INITIAL_PRESETS: PresetPocket[] = [
  {
    key: "cash",
    name: "Tunai",
    subtitle: "Uang tunai",
    type: "cash",
    colorHex: "#0F172A",
    selected: false,
    balance: 0,
  },
  {
    key: "dana",
    name: "DANA",
    subtitle: "E-Wallet",
    type: "ewallet",
    colorHex: "#118EEA",
    selected: false,
    balance: 0,
  },
  {
    key: "gopay",
    name: "GoPay",
    subtitle: "E-Wallet",
    type: "ewallet",
    colorHex: "#00AED6",
    selected: false,
    balance: 0,
  },
  {
    key: "ovo",
    name: "OVO",
    subtitle: "E-Wallet",
    type: "ewallet",
    colorHex: "#4C3494",
    selected: false,
    balance: 0,
  },
  {
    key: "shopeepay",
    name: "ShopeePay",
    subtitle: "E-Wallet",
    type: "ewallet",
    colorHex: "#EE4D2D",
    selected: false,
    balance: 0,
  },
  {
    key: "bank",
    name: "Tabungan Bank",
    subtitle: "Rekening bank",
    type: "bank",
    colorHex: "#1D4ED8",
    selected: false,
    balance: 0,
  },
];

function ZanfinLogoBadge() {
  return (
    <View style={styles.logoOuter}>
      <Svg width={58} height={54} viewBox="0 0 58 54">
        <Defs>
          <LinearGradient id="zBackGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#334155" />
            <Stop offset="1" stopColor="#1E293B" />
          </LinearGradient>
          <LinearGradient id="zFrontGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1E293B" />
            <Stop offset="0.6" stopColor="#0F172A" />
            <Stop offset="1" stopColor="#090D16" />
          </LinearGradient>
        </Defs>
        {/* Back wallet flap */}
        <Rect
          x={6}
          y={2}
          width={44}
          height={18}
          rx={9}
          fill="url(#zBackGrad)"
          stroke="#475569"
          strokeWidth={1}
        />
        {/* Front wallet body */}
        <Rect
          x={2}
          y={9}
          width={52}
          height={42}
          rx={14}
          fill="url(#zFrontGrad)"
          stroke="#334155"
          strokeWidth={1}
        />
        {/* Clasp tab on right */}
        <Path
          d="M41 23 H55 A2 2 0 0 1 57 25 V35 A2 2 0 0 1 55 37 H41 A7 7 0 0 1 34 30 A7 7 0 0 1 41 23 Z"
          fill="#1E293B"
          stroke="#475569"
          strokeWidth={1}
        />
        {/* Cyan clasp dot */}
        <Rect x={39} y={28} width={4.5} height={4.5} rx={2.25} fill="#38BDF8" />
        {/* Stylized Z */}
        <Path
          d="M15 23 H27 L15 37 H27"
          stroke="#E0F2FE"
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 16);

  const [step, setStep] = useState<1 | 2>(1);
  const [hasLaidOut, setHasLaidOut] = useState(false);

  useEffect(() => {
    if (hasLaidOut) {
      hideSplashOnReady();
    }
  }, [hasLaidOut]);
  const [userNameInput, setUserNameInput] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [presets, setPresets] = useState<PresetPocket[]>(INITIAL_PRESETS);
  const [selectedBankKey, setSelectedBankKey] = useState<LogoKey>("bca");
  const [customBankName, setCustomBankName] = useState("");
  const [bankSheetVisible, setBankSheetVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [pocketsError, setPocketsError] = useState<string | null>(null);
  const [customBankError, setCustomBankError] = useState<string | null>(null);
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
    variant: ConfirmModalVariant = "primary",
    confirmText = "OK",
    onConfirmExtra?: () => void
  ) {
    setModalConfig({
      visible: true,
      title,
      message,
      variant,
      confirmText,
      onConfirm: () => {
        closeModal();
        onConfirmExtra?.();
      },
    });
  }

  async function handleRestoreBackup() {
    try {
      const picked = await pickBackupJson();
      if (picked.status === "canceled") return;
      if (picked.status === "error") {
        showInfoModal(picked.title, picked.message, "danger");
        return;
      }

      const payload = picked.payload;
      setModalConfig({
        visible: true,
        title: "Pulihkan Data Cadangan?",
        message: `Seluruh data lokal saat ini akan ditimpa dengan ${payload.pockets.length} kantong dan ${payload.transactions.length} transaksi dari file cadangan.`,
        variant: "danger",
        confirmText: "Ya, Pulihkan",
        cancelText: "Batal",
        onConfirm: async () => {
          closeModal();
          try {
            await applyBackupPayload(payload);
            showInfoModal(
              "Berhasil Dipulihkan",
              "Seluruh data cadangan Zanfin telah berhasil dikembalikan.",
              "success",
              "Ke Beranda",
              () => router.replace("/(tabs)")
            );
          } catch {
            showInfoModal(
              "Gagal Memulihkan",
              "Terjadi kesalahan saat menulis ulang data cadangan ke penyimpanan lokal.",
              "danger"
            );
          }
        },
      });
    } catch (error) {
      const detail =
        error instanceof Error && error.message ? ` (${error.message})` : "";
      showInfoModal(
        "Gagal Pulihkan",
        `Tidak dapat membuka file cadangan JSON${detail}.`,
        "danger"
      );
    }
  }

  const confirmModalElement = (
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
  );

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const nameInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const customBankInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const nameSectionY = useRef(0);
  const pocketsSectionY = useRef(0);
  const bankCardY = useRef(0);

  const selectedBankProvider = BANK_PROVIDERS.find(
    (b) => b.key === selectedBankKey
  );

  const selectedCount = presets.filter((p) => p.selected).length;

  function togglePreset(idx: number) {
    setPresets((prev) => {
      const next = prev.map((item, i) =>
        i === idx ? { ...item, selected: !item.selected } : item
      );
      if (next.some((p) => p.selected)) {
        setPocketsError(null);
      }
      return next;
    });
  }

  function updateBalance(idx: number, val: number) {
    setPresets((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, balance: val } : item))
    );
  }

  async function handleFinish() {
    const trimmedName = userNameInput.trim();
    const chosen = presets.filter((p) => p.selected);
    const bankChosen = chosen.some((p) => p.key === "bank");
    const isCustomBankEmpty =
      bankChosen && selectedBankKey === "bank" && !customBankName.trim();

    setNameError(!trimmedName ? "Nama wajib diisi" : null);
    setPocketsError(chosen.length === 0 ? "Pilih minimal 1 kantong awal" : null);
    setCustomBankError(isCustomBankEmpty ? "Nama bank wajib diisi" : null);

    if (!trimmedName) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, nameSectionY.current - 12),
        animated: true,
      });
      setTimeout(() => nameInputRef.current?.focus(), 150);
      return;
    }

    if (chosen.length === 0) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, pocketsSectionY.current - 12),
        animated: true,
      });
      return;
    }

    if (isCustomBankEmpty) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, pocketsSectionY.current + bankCardY.current - 12),
        animated: true,
      });
      setTimeout(() => customBankInputRef.current?.focus(), 150);
      return;
    }

    setSaving(true);
    try {
      await setUserName(trimmedName);
      for (const item of chosen) {
        if (item.key === "bank") {
          if (selectedBankKey === "bank") {
            await createPocket({
              name: customBankName.trim(),
              type: item.type,
              logo_key: "bank",
              color_hex: item.colorHex,
              balance: item.balance,
            });
          } else {
            const bankProv = BANK_PROVIDERS.find((b) => b.key === selectedBankKey);
            await createPocket({
              name: bankProv ? bankProv.label : item.name,
              type: item.type,
              logo_key: bankProv ? bankProv.key : "bank",
              color_hex: bankProv ? bankProv.colorHex : item.colorHex,
              balance: item.balance,
            });
          }
        } else {
          await createPocket({
            name: item.name,
            type: item.type,
            logo_key: item.key,
            color_hex: item.colorHex,
            balance: item.balance,
          });
        }
      }
      await setOnboardingDone(true);
      router.replace("/(tabs)");
    } catch {
      showInfoModal(
        "Gagal",
        "Terjadi kesalahan saat menyiapkan dompet awal.",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  }

  if (step === 1) {
    return (
      <View
        onLayout={() => {
          if (!hasLaidOut) setHasLaidOut(true);
        }}
        style={[styles.screen, { paddingTop: insets.top }]}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.introScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroCenter}>
            <ZanfinLogoBadge />
            <Text style={styles.brandTitle}>Zanfin</Text>
            <Text style={styles.brandSubtitle}>
              Atur keuangan pribadi & multi-kantong kamu secara offline, cepat, dan rapi.
            </Text>
          </View>

          <View style={styles.featuresList}>
            <View style={styles.featureCard}>
              <View style={[styles.featureIconWrap, { backgroundColor: Colors.accentSoft }]}>
                <Wallet size={20} color={Colors.accent} strokeWidth={2} />
              </View>
              <View style={styles.featureTextCol}>
                <Text style={styles.featureTitle}>Multi-Kantong & E-Wallet</Text>
                <Text style={styles.featureDesc}>
                  Pisahkan saldo Tunai, Bank, hingga DANA dan GoPay dalam satu tempat.
                </Text>
              </View>
            </View>

            <View style={styles.featureCard}>
              <View style={[styles.featureIconWrap, { backgroundColor: Colors.receivableSoft }]}>
                <Users size={20} color={Colors.receivable} strokeWidth={2} />
              </View>
              <View style={styles.featureTextCol}>
                <Text style={styles.featureTitle}>Pantau Piutang Teman</Text>
                <Text style={styles.featureDesc}>
                  Catat siapa yang meminjam uang dan lacak status pelunasannya.
                </Text>
              </View>
            </View>

            <View style={styles.featureCard}>
              <View style={[styles.featureIconWrap, { backgroundColor: Colors.incomeSoft }]}>
                <Lock size={20} color={Colors.income} strokeWidth={2} />
              </View>
              <View style={styles.featureTextCol}>
                <Text style={styles.featureTitle}>100% Offline & Privat</Text>
                <Text style={styles.featureDesc}>
                  Semua catatan tersimpan aman di perangkatmu tanpa perlu akun.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={[styles.introFooter, { paddingBottom: bottomPad }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setStep(2)}
            style={styles.pillCta}
          >
            <Text style={styles.pillCtaText}>Mulai Atur Dompet</Text>
            <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleRestoreBackup}
            style={styles.restoreLinkBtn}
          >
            <Text style={styles.restoreLinkText}>
              Sudah punya cadangan? Pulihkan data
            </Text>
          </TouchableOpacity>
          <View style={styles.footerCaptionRow}>
            <Text style={styles.footerCaption}>Tanpa registrasi</Text>
            <View style={styles.footerCaptionDivider} />
            <Text style={styles.footerCaption}>Data tersimpan lokal di HP</Text>
          </View>
        </View>
        {confirmModalElement}
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.setupScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setStep(1)}
              style={styles.backBtn}
            >
              <ArrowLeft size={18} color={Colors.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {/* Header Title */}
          <View style={styles.setupHeader}>
            <Text style={styles.setupTitle}>Siapkan Dompet Kamu</Text>
            <Text style={styles.setupSubtitle}>
              Isi nama kamu dan pilih kantong aktif beserta saldonya.
            </Text>
          </View>

          {/* Nama */}
          <View
            style={styles.fieldGroup}
            onLayout={(e) => {
              nameSectionY.current = e.nativeEvent.layout.y;
            }}
          >
            <Text style={styles.sectionLabel}>Nama</Text>
            <View
              style={[
                styles.nameInputBox,
                nameFocused && styles.nameInputBoxFocused,
                nameError && styles.inputBoxError,
              ]}
            >
              <User size={18} color={Colors.textSecondary} strokeWidth={2} />
              <TextInput
                ref={nameInputRef}
                value={userNameInput}
                onChangeText={(txt) => {
                  setUserNameInput(txt);
                  if (nameError && txt.trim()) setNameError(null);
                }}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setNameFocused(false)}
                placeholder="Masukkan nama kamu"
                placeholderTextColor={Colors.textMuted}
                style={styles.nameInput}
              />
            </View>
            {nameError && <Text style={styles.errorText}>{nameError}</Text>}
          </View>

          {/* Pilih Kantong Awal & Saldo */}
          <View
            style={styles.pocketsSection}
            onLayout={(e) => {
              pocketsSectionY.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.pocketsHeaderRow}>
              <Text style={styles.sectionLabel}>Pilih Kantong Awal & Saldo</Text>
              <Text style={styles.selectedCountText}>{selectedCount} dipilih</Text>
            </View>
            {pocketsError && <Text style={styles.errorText}>{pocketsError}</Text>}

            {presets.map((item, idx) => {
              const isBankCard = item.key === "bank";
              const activeBankProv =
                isBankCard && item.selected
                  ? BANK_PROVIDERS.find((b) => b.key === selectedBankKey)
                  : undefined;
              const displayLogoKey: LogoKey =
                isBankCard && item.selected ? selectedBankKey : item.key;
              const displayName =
                isBankCard && item.selected
                  ? selectedBankKey === "bank"
                    ? customBankName.trim() || item.name
                    : activeBankProv?.label ?? item.name
                  : item.name;

              return (
              <View
                key={item.key}
                onLayout={
                  isBankCard
                    ? (e) => {
                        bankCardY.current = e.nativeEvent.layout.y;
                      }
                    : undefined
                }
                style={[
                  styles.pocketCard,
                  item.selected ? styles.pocketCardSelected : styles.pocketCardDefault,
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => togglePreset(idx)}
                  style={styles.pocketTopRow}
                >
                  <View style={styles.pocketLeft}>
                    <PocketAvatar
                      logoKey={displayLogoKey}
                      size={42}
                      borderRadius={12}
                      colorHex={
                        isBankCard && item.selected
                          ? activeBankProv?.colorHex ?? item.colorHex
                          : item.colorHex
                      }
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={styles.pocketName}
                      >
                        {displayName}
                      </Text>
                      <Text numberOfLines={1} style={styles.pocketSub}>
                        {item.subtitle}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      item.selected ? styles.radioSelected : styles.radioUnselected,
                    ]}
                  >
                    {item.selected && (
                      <Check size={13} color="#FFFFFF" strokeWidth={3} />
                    )}
                  </View>
                </TouchableOpacity>

                {item.selected && isBankCard && (
                  <View style={styles.bankPickerSection}>
                    <Text style={styles.balanceLabel}>Pilih Bank</Text>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => setBankSheetVisible(true)}
                      style={styles.bankTriggerBtn}
                    >
                      <View style={styles.bankTriggerLeft}>
                        <PocketAvatar
                          logoKey={selectedBankKey}
                          size={28}
                          borderRadius={8}
                          colorHex={selectedBankProvider?.colorHex ?? "#1D4ED8"}
                        />
                        <Text style={styles.bankTriggerText}>
                          {selectedBankKey === "bank"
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

                    {selectedBankKey === "bank" && (
                      <View style={{ gap: 6 }}>
                        <View
                          style={[
                            styles.customBankInputBox,
                            customBankError && styles.inputBoxError,
                          ]}
                        >
                          <TextInput
                            ref={customBankInputRef}
                            value={customBankName}
                            onChangeText={(txt) => {
                              setCustomBankName(txt);
                              if (customBankError && txt.trim()) {
                                setCustomBankError(null);
                              }
                            }}
                            placeholder="Tulis nama bank"
                            placeholderTextColor={Colors.textMuted}
                            style={styles.customBankInput}
                          />
                        </View>
                        {customBankError && (
                          <Text style={styles.errorText}>{customBankError}</Text>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {item.selected && (
                  <View style={styles.balanceInputBox}>
                    <Text style={styles.balanceLabel}>Saldo Awal</Text>
                    <View style={styles.balanceValueRow}>
                      <Text style={styles.balancePrefix}>Rp</Text>
                      <TextInput
                        keyboardType="numeric"
                        value={
                          item.balance > 0 ? formatRupiah(item.balance, false) : ""
                        }
                        onChangeText={(txt) =>
                          updateBalance(idx, parseNumericInput(txt))
                        }
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        style={styles.balanceInput}
                      />
                    </View>
                  </View>
                )}
              </View>
              );
            })}
          </View>
        </ScrollView>

        <View style={[styles.stickyFooter, { paddingBottom: bottomPad }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={saving}
            onPress={handleFinish}
            style={[
              styles.pillCta,
              saving && styles.pillCtaDisabled,
            ]}
          >
            <Text style={styles.pillCtaText}>
              {saving ? "Menyiapkan Dompet..." : "Simpan & Masuk ke Beranda"}
            </Text>
            {!saving && <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <BankPickerSheet
        visible={bankSheetVisible}
        selectedKey={selectedBankKey}
        onSelect={(key) => {
          setSelectedBankKey(key);
          if (key !== "bank") setCustomBankError(null);
        }}
        onClose={() => setBankSheetVisible(false)}
      />
      {confirmModalElement}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bgCanvas,
  },
  // Step 1: Intro
  introScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 24,
    justifyContent: "center",
    gap: 28,
  },
  heroCenter: {
    alignItems: "center",
    gap: 10,
  },
  logoOuter: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  brandTitle: {
    fontFamily: Fonts.extraBold,
    fontSize: 32,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  brandSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  featuresList: {
    gap: 12,
  },
  featureCard: {
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureTextCol: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  featureDesc: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  introFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    backgroundColor: Colors.bgCanvas,
  },
  footerCaptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  footerCaptionDivider: {
    width: 1,
    height: 11,
    backgroundColor: "#CBD5E1",
  },
  footerCaption: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "center",
  },
  restoreLinkBtn: {
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  restoreLinkText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.accent,
    textAlign: "center",
  },

  // Step 2: Setup Awal
  setupScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 16,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
  },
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
  setupHeader: {
    gap: 4,
  },
  setupTitle: {
    fontFamily: Fonts.bold,
    fontSize: 24,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  setupSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  fieldGroup: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  nameInputBox: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: Colors.bgSurface,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  nameInputBoxFocused: {
    borderColor: Colors.primary,
  },
  inputBoxError: {
    borderColor: "#EF4444",
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#EF4444",
  },
  nameInput: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    padding: 0,
  },
  pocketsSection: {
    gap: 10,
  },
  pocketsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectedCountText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.accent,
  },
  pocketCard: {
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  pocketCardSelected: {
    backgroundColor: "#F5F9FF",
    borderWidth: 1.5,
    borderColor: Colors.accent,
  },
  pocketCardDefault: {
    backgroundColor: Colors.bgSurface,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
  },
  pocketTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  pocketSub: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    backgroundColor: Colors.primary,
  },
  radioUnselected: {
    backgroundColor: Colors.bgSurface,
    borderWidth: 1.5,
    borderColor: Colors.borderDashed,
  },
  balanceInputBox: {
    backgroundColor: Colors.bgSurface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  balanceLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  balanceValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  balancePrefix: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  balanceInput: {
    flex: 1,
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    textAlign: "left",
    padding: 0,
  },
  bankPickerSection: {
    gap: 8,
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
  customBankInputBox: {
    height: 48,
    backgroundColor: Colors.bgSurface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderDefault,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  customBankInput: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    padding: 0,
  },
  stickyFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Colors.bgCanvas,
    borderTopWidth: 1,
    borderTopColor: Colors.borderDefault,
  },
  pillCta: {
    height: 52,
    borderRadius: 9999,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pillCtaDisabled: {
    opacity: 0.45,
  },
  pillCtaText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#FFFFFF",
  },
});
