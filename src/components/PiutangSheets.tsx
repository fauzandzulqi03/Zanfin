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
import { X } from "lucide-react-native";
import { getAllPockets } from "../db/pockets";
import { createReceivable, InsufficientBalanceError, settleReceivable } from "../db/receivables";
import { Colors, Fonts } from "../theme/tokens";
import { Pocket, Receivable } from "../types/models";
import {
  formatRupiah,
  formatShortRupiah,
  parseNumericInput,
} from "../utils/format";
import { ConfirmModal, ConfirmModalVariant } from "./ConfirmModal";

interface PinjamkanSheetProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const PRESETS = [
  { label: "50rb", value: 50000 },
  { label: "100rb", value: 100000 },
  { label: "150rb", value: 150000 },
  { label: "250rb", value: 250000 },
];

export function PinjamkanSheet({
  visible,
  onClose,
  onSaved,
}: PinjamkanSheetProps) {
  const insets = useSafeAreaInsets();
  const [borrowerName, setBorrowerName] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [sourcePocketId, setSourcePocketId] = useState<number | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [pocketError, setPocketError] = useState<string | null>(null);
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
      setBorrowerName("");
      setAmount(0);
      setDueDate("");
      setNote("");
      setNameError(null);
      setAmountError(null);
      setPocketError(null);
      getAllPockets().then((list) => {
        setPockets(list);
        if (list.length > 0) setSourcePocketId(list[0].id);
      });
    }
  }, [visible]);

  async function handleSave() {
    const nextNameError = !borrowerName.trim()
      ? "Nama peminjam wajib diisi"
      : null;
    const nextAmountError =
      amount <= 0 ? "Nominal harus lebih dari 0" : null;
    const nextPocketError = !sourcePocketId
      ? "Pilih kantong sumber dana"
      : null;

    setNameError(nextNameError);
    setAmountError(nextAmountError);
    setPocketError(nextPocketError);

    if (nextNameError || nextAmountError || nextPocketError || sourcePocketId == null) {
      return;
    }

    const selectedPocket = pockets.find((pocket) => pocket.id === sourcePocketId);
    if (!selectedPocket || selectedPocket.balance < amount) {
      showAlert("Saldo tidak cukup", "Saldo tidak mencukupi untuk memberikan pinjaman ini", "danger");
      return;
    }

    const pocketId = sourcePocketId;
    setSaving(true);
    try {
      await createReceivable({
        borrower_name: borrowerName.trim(),
        amount,
        source_pocket_id: pocketId,
        due_date: dueDate.trim() || null,
        note: note.trim() || null,
      });
      onSaved();
      onClose();
    } catch (error) {
      showAlert(
        "Gagal",
        error instanceof InsufficientBalanceError
          ? "Saldo tidak mencukupi untuk memberikan pinjaman ini"
          : "Tidak dapat menyimpan catatan piutang.",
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
          }}
        >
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
              Catat Pinjaman (Piutang)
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
              <X size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
          >
            {/* Nominal */}
            <View
              style={{
                backgroundColor: amountError ? "#FEF2F2" : Colors.bgCanvas,
                borderWidth: 1,
                borderColor: amountError ? "#EF4444" : Colors.borderDefault,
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
                Nominal Dipinjamkan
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
                    fontSize: 32,
                    color: Colors.textPrimary,
                  }}
                >
                  Rp
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={amount > 0 ? formatRupiah(amount, false) : ""}
                  onChangeText={(txt) => {
                    const next = parseNumericInput(txt);
                    setAmount(next);
                    if (next > 0) setAmountError(null);
                  }}
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  style={{
                    flex: 1,
                    fontFamily: Fonts.bold,
                    fontSize: 32,
                    color: Colors.textPrimary,
                    textAlign: "left",
                    padding: 0,
                  }}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8, width: "100%" }}>
                {PRESETS.map((p) => (
                  <Pressable
                    key={p.label}
                    onPress={() => {
                      setAmount(p.value);
                      if (p.value > 0) setAmountError(null);
                    }}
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
            {amountError ? (
              <Text style={psStyles.errorText}>{amountError}</Text>
            ) : null}

            {/* Nama Peminjam */}
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Nama Peminjam
              </Text>
              <TextInput
                value={borrowerName}
                onChangeText={(txt) => {
                  setBorrowerName(txt);
                  if (txt.trim()) setNameError(null);
                }}
                placeholder="Masukkan nama peminjam"
                placeholderTextColor={Colors.textMuted}
                style={{
                  height: 44,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  backgroundColor: nameError ? "#FEF2F2" : Colors.bgCanvas,
                  borderWidth: 1,
                  borderColor: nameError ? "#EF4444" : Colors.borderDefault,
                  fontFamily: Fonts.semiBold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              />
              {nameError ? (
                <Text style={psStyles.errorText}>{nameError}</Text>
              ) : null}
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
                Sumber Kantong
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {pockets.map((pocket) => {
                  const selected = pocket.id === sourcePocketId;
                  return (
                    <Pressable
                      key={pocket.id}
                      onPress={() => {
                        setSourcePocketId(pocket.id);
                        setPocketError(null);
                      }}
                      style={{
                        minWidth: 102,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        backgroundColor: selected
                          ? Colors.accentSoft
                          : pocketError
                            ? "#FEF2F2"
                            : Colors.bgSurface,
                        borderWidth: selected ? 1.5 : 1,
                        borderColor: selected
                          ? Colors.accent
                          : pocketError
                            ? "#EF4444"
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
              {pocketError ? (
                <Text style={psStyles.errorText}>{pocketError}</Text>
              ) : null}
            </View>

            {/* Estimasi Kembali & Catatan */}
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Estimasi Tanggal Kembali (Opsional)
              </Text>
              <TextInput
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="Tulis perkiraan tanggal kembali"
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

            <View style={{ gap: 6 }}>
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
                placeholder="Tulis keterangan pinjaman"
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

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={saving}
            onPress={handleSave}
            style={[psStyles.ctaBtn, saving && { opacity: 0.7 }]}
          >
            <Text style={psStyles.ctaText}>
              {saving ? "Menyimpan..." : "Simpan Piutang"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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

interface TerimaPelunasanSheetProps {
  visible: boolean;
  receivable: Receivable | null;
  onClose: () => void;
  onSaved: () => void;
}

export function TerimaPelunasanSheet({
  visible,
  receivable,
  onClose,
  onSaved,
}: TerimaPelunasanSheetProps) {
  const insets = useSafeAreaInsets();
  const remaining = receivable
    ? Math.max(0, receivable.amount - receivable.paid_amount)
    : 0;

  const [settleMode, setSettleMode] = useState<"full" | "partial">("full");
  const [payAmount, setPayAmount] = useState<number>(0);
  const [pockets, setPockets] = useState<Pocket[]>([]);
  const [targetPocketId, setTargetPocketId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [pocketError, setPocketError] = useState<string | null>(null);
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
    if (visible && receivable) {
      const rem = Math.max(0, receivable.amount - receivable.paid_amount);
      setSettleMode("full");
      setPayAmount(rem);
      setAmountError(null);
      setPocketError(null);
      getAllPockets().then((list) => {
        setPockets(list);
        const match = list.find((p) => p.id === receivable.source_pocket_id);
        setTargetPocketId(match ? match.id : list[0]?.id ?? null);
      });
    }
  }, [visible, receivable]);

  async function handleConfirm() {
    if (!receivable) return;
    const finalPay = settleMode === "full" ? remaining : payAmount;
    const nextAmountError =
      finalPay <= 0 ? "Nominal harus lebih dari 0" : null;
    const nextPocketError = !targetPocketId
      ? "Pilih kantong tujuan"
      : null;

    setAmountError(nextAmountError);
    setPocketError(nextPocketError);

    if (nextAmountError || nextPocketError || targetPocketId == null) {
      return;
    }

    const pocketId = targetPocketId;
    setSaving(true);
    try {
      await settleReceivable({
        receivable_id: receivable.id,
        pay_amount: finalPay,
        target_pocket_id: pocketId,
      });
      onSaved();
      onClose();
    } catch {
      showAlert("Gagal", "Tidak dapat memproses pelunasan.", "danger");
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
          }}
        >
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

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
            }}
          >
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 18,
                  color: Colors.textPrimary,
                }}
              >
                Terima Pelunasan
              </Text>
              {receivable && (
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={{
                    fontFamily: Fonts.regular,
                    fontSize: 12,
                    color: Colors.textSecondary,
                  }}
                >
                  {receivable.borrower_name} • Sisa {formatRupiah(remaining)}
                </Text>
              )}
            </View>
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
              <X size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: 12 }}
          >
            {/* Mode Lunas / Cicil */}
            <View
              style={{
                flexDirection: "row",
                backgroundColor: Colors.bgMuted,
                padding: 4,
                borderRadius: 14,
                gap: 4,
              }}
            >
              <Pressable
                onPress={() => {
                  setSettleMode("full");
                  setPayAmount(remaining);
                  if (remaining > 0) setAmountError(null);
                }}
                style={{
                  flex: 1,
                  height: 36,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    settleMode === "full" ? Colors.bgSurface : "transparent",
                }}
              >
                <Text
                  style={{
                    fontFamily:
                      settleMode === "full" ? Fonts.bold : Fonts.semiBold,
                    fontSize: 13,
                    color:
                      settleMode === "full"
                        ? Colors.income
                        : Colors.textSecondary,
                  }}
                >
                  Bayar Lunas
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setSettleMode("partial");
                  setPayAmount(0);
                  setAmountError(null);
                }}
                style={{
                  flex: 1,
                  height: 36,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    settleMode === "partial" ? Colors.bgSurface : "transparent",
                }}
              >
                <Text
                  style={{
                    fontFamily:
                      settleMode === "partial" ? Fonts.bold : Fonts.semiBold,
                    fontSize: 13,
                    color:
                      settleMode === "partial"
                        ? Colors.accent
                        : Colors.textSecondary,
                  }}
                >
                  Cicil Sebagian
                </Text>
              </Pressable>
            </View>

            {/* Nominal Pelunasan */}
            <View
              style={{
                backgroundColor: amountError ? "#FEF2F2" : Colors.bgCanvas,
                borderWidth: 1,
                borderColor: amountError ? "#EF4444" : Colors.borderDefault,
                borderRadius: 16,
                paddingVertical: 12,
                paddingHorizontal: 16,
                alignItems: "center",
                gap: 4,
              }}
            >
              <Text
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: 12,
                  color: Colors.textSecondary,
                }}
              >
                Nominal Diterima
              </Text>
              {settleMode === "full" ? (
                <Text
                  style={{
                    fontFamily: Fonts.bold,
                    fontSize: 28,
                    color: Colors.income,
                  }}
                >
                  {formatRupiah(remaining)}
                </Text>
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text
                    style={{
                      fontFamily: Fonts.bold,
                      fontSize: 28,
                      color: Colors.textPrimary,
                    }}
                  >
                    Rp
                  </Text>
                  <TextInput
                    keyboardType="numeric"
                    value={payAmount > 0 ? formatRupiah(payAmount, false) : ""}
                    onChangeText={(txt) => {
                      const next = Math.min(remaining, parseNumericInput(txt));
                      setPayAmount(next);
                      if (next > 0) setAmountError(null);
                    }}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    style={{
                      fontFamily: Fonts.bold,
                      fontSize: 28,
                      color: Colors.textPrimary,
                      minWidth: 80,
                      textAlign: "center",
                      padding: 0,
                    }}
                  />
                </View>
              )}
            </View>
            {amountError ? (
              <Text style={psStyles.errorText}>{amountError}</Text>
            ) : null}

            {/* Kantong Tujuan */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 13,
                  color: Colors.textPrimary,
                }}
              >
                Masuk ke Kantong
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {pockets.map((pocket) => {
                  const selected = pocket.id === targetPocketId;
                  return (
                    <Pressable
                      key={pocket.id}
                      onPress={() => {
                        setTargetPocketId(pocket.id);
                        setPocketError(null);
                      }}
                      style={{
                        minWidth: 102,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        backgroundColor: selected
                          ? Colors.accentSoft
                          : pocketError
                            ? "#FEF2F2"
                            : Colors.bgSurface,
                        borderWidth: selected ? 1.5 : 1,
                        borderColor: selected
                          ? Colors.accent
                          : pocketError
                            ? "#EF4444"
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
              {pocketError ? (
                <Text style={psStyles.errorText}>{pocketError}</Text>
              ) : null}
            </View>
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={saving}
            onPress={handleConfirm}
            style={[psStyles.ctaBtn, saving && { opacity: 0.7 }]}
          >
            <Text style={psStyles.ctaText}>
              {saving ? "Memproses..." : "Konfirmasi Pelunasan"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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

const psStyles = StyleSheet.create({
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#EF4444",
    marginTop: -4,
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
