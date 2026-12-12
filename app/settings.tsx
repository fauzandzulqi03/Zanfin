import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react-native";
import {
  createCategory,
  deleteCategory,
  getCategories,
} from "../src/db/categories";
import { resetAllDatabaseData } from "../src/db/client";
import {
  ConfirmModal,
  ConfirmModalVariant,
} from "../src/components/ConfirmModal";
import { Colors, Fonts } from "../src/theme/tokens";
import { Category } from "../src/types/models";
import {
  applyBackupPayload,
  exportBackupJSON,
  exportTransactionsCSV,
  pickBackupJson,
} from "../src/utils/exportData";
import {
  clearAllPreferences,
  getUserName,
  setUserName,
} from "../src/utils/preferences";

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [nameInput, setNameInput] = useState("Fauzan");
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"expense" | "income">("expense");
  const [nameError, setNameError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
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

  const loadData = useCallback(async () => {
    const [name, cats] = await Promise.all([
      getUserName(),
      getCategories(),
    ]);
    setNameInput(name);
    setCategories(cats);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  async function handleSaveProfile() {
    if (!nameInput.trim()) {
      setNameError("Nama kamu wajib diisi");
      return;
    }
    setNameError(null);
    await setUserName(nameInput);
    showInfoModal(
      "Tersimpan",
      "Pengaturan profil berhasil disimpan.",
      "success"
    );
  }

  async function handleAddCategory() {
    if (!newCatName.trim()) {
      setCategoryError("Nama kategori wajib diisi");
      return;
    }
    setCategoryError(null);
    await createCategory(newCatName.trim(), newCatType);
    setNewCatName("");
    loadData();
  }

  function handleDeleteCategory(cat: Category) {
    setModalConfig({
      visible: true,
      title: "Hapus Kategori?",
      message: `Apakah kamu yakin ingin menghapus kategori "${cat.name}"?`,
      variant: "danger",
      confirmText: "Hapus",
      cancelText: "Batal",
      onConfirm: async () => {
        closeModal();
        await deleteCategory(cat.id);
        loadData();
      },
    });
  }

  function handleResetAll() {
    setModalConfig({
      visible: true,
      title: "Reset Semua Data?",
      message:
        "Seluruh kantong, transaksi, dan catatan piutang akan dihapus permanen.",
      variant: "danger",
      confirmText: "Lanjutkan",
      cancelText: "Batal",
      onConfirm: () => {
        setModalConfig({
          visible: true,
          title: "Konfirmasi Terakhir",
          message:
            "Apakah kamu yakin 100% ingin menghapus semua data lokal Zanfin?",
          variant: "danger",
          confirmText: "Hapus Semua",
          cancelText: "Batal",
          onConfirm: async () => {
            closeModal();
            await resetAllDatabaseData();
            await clearAllPreferences();
            router.replace("/onboarding");
          },
        });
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
        `Tidak dapat memulihkan file cadangan JSON${detail}.`,
        "danger"
      );
    }
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: Colors.bgCanvas }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 28),
            gap: 16,
          }}
        >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable
            onPress={() => router.back()}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: Colors.bgSurface,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={18} color={Colors.textPrimary} />
          </Pressable>
          <Text
            style={{
              fontFamily: Fonts.bold,
              fontSize: 20,
              color: Colors.textPrimary,
            }}
          >
            Pengaturan
          </Text>
        </View>

        {/* Profil */}
        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 18,
            padding: 16,
            gap: 12,
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.bold,
              fontSize: 15,
              color: Colors.textPrimary,
            }}
          >
            Profil
          </Text>

          <View style={{ gap: 6 }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.textSecondary }}>
              Nama Panggilan
            </Text>
            <TextInput
              value={nameInput}
              onChangeText={(txt) => {
                setNameInput(txt);
                if (txt.trim()) setNameError(null);
              }}
              style={{
                height: 42,
                borderRadius: 12,
                paddingHorizontal: 12,
                backgroundColor: nameError ? "#FEF2F2" : Colors.bgCanvas,
                borderWidth: 1,
                borderColor: nameError ? "#EF4444" : Colors.borderDefault,
                fontFamily: Fonts.semiBold,
                fontSize: 13,
                color: Colors.textPrimary,
              }}
            />
            {nameError ? (
              <Text
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: 12,
                  color: "#EF4444",
                }}
              >
                {nameError}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={handleSaveProfile}
            style={{
              height: 42,
              borderRadius: 12,
              backgroundColor: Colors.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: "#FFFFFF" }}>
              Simpan Pengaturan
            </Text>
          </Pressable>
        </View>

        {/* Kelola Kategori */}
        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 18,
            padding: 16,
            gap: 12,
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.bold,
              fontSize: 15,
              color: Colors.textPrimary,
            }}
          >
            Kelola Kategori
          </Text>

          <View style={{ flexDirection: "row", gap: 6 }}>
            {(["expense", "income"] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() => setNewCatType(t)}
                style={{
                  flex: 1,
                  height: 34,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    newCatType === t ? Colors.primary : Colors.bgMuted,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 12,
                    color:
                      newCatType === t ? "#FFFFFF" : Colors.textSecondary,
                  }}
                >
                  {t === "expense" ? "Pengeluaran" : "Pemasukan"}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              value={newCatName}
              onChangeText={(txt) => {
                setNewCatName(txt);
                if (txt.trim()) setCategoryError(null);
              }}
              placeholder="Nama kategori baru..."
              placeholderTextColor={Colors.textMuted}
              style={{
                flex: 1,
                height: 40,
                borderRadius: 12,
                paddingHorizontal: 12,
                backgroundColor: categoryError ? "#FEF2F2" : Colors.bgCanvas,
                borderWidth: 1,
                borderColor: categoryError ? "#EF4444" : Colors.borderDefault,
                fontFamily: Fonts.regular,
                fontSize: 13,
                color: Colors.textPrimary,
              }}
            />
            <Pressable
              onPress={handleAddCategory}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: Colors.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={18} color="#FFFFFF" />
            </Pressable>
          </View>
          {categoryError ? (
            <Text
              style={{
                fontFamily: Fonts.medium,
                fontSize: 12,
                color: "#EF4444",
              }}
            >
              {categoryError}
            </Text>
          ) : null}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {categories
              .filter(
                (c) =>
                  c.type === newCatType &&
                  c.name.trim().toLowerCase() !== "lainnya"
              )
              .map((cat) => (
                <View
                  key={cat.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingVertical: 6,
                    paddingHorizontal: 10,
                    borderRadius: 10,
                    backgroundColor: Colors.bgMuted,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: Fonts.semiBold,
                      fontSize: 12,
                      color: Colors.textPrimary,
                    }}
                  >
                    {cat.name}
                  </Text>
                  {cat.name.trim().toLowerCase() !== "lainnya" && (
                    <Pressable onPress={() => handleDeleteCategory(cat)}>
                      <Trash2 size={13} color={Colors.expense} />
                    </Pressable>
                  )}
                </View>
              ))}
          </View>
        </View>

        {/* Ekspor & Reset Data */}
        <View
          style={{
            backgroundColor: Colors.bgSurface,
            borderWidth: 1,
            borderColor: Colors.borderDefault,
            borderRadius: 18,
            padding: 16,
            gap: 10,
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.bold,
              fontSize: 15,
              color: Colors.textPrimary,
            }}
          >
            Data & Cadangan
          </Text>

          <Pressable
            onPress={async () => {
              try {
                await exportTransactionsCSV();
                showInfoModal(
                  "Ekspor Berhasil",
                  "File riwayat transaksi CSV berhasil dibuat dan siap dibagikan.",
                  "success"
                );
              } catch {
                showInfoModal(
                  "Gagal Ekspor",
                  "Tidak dapat mengekspor data riwayat ke CSV.",
                  "danger"
                );
              }
            }}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: Colors.bgCanvas,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <FileSpreadsheet size={16} color={Colors.income} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.textPrimary }}>
              Ekspor Riwayat ke CSV
            </Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              try {
                await exportBackupJSON();
                showInfoModal(
                  "Cadangan Berhasil",
                  "File cadangan data Zanfin (JSON) berhasil dibuat.",
                  "success"
                );
              } catch {
                showInfoModal(
                  "Gagal Cadangkan",
                  "Tidak dapat membuat file cadangan JSON.",
                  "danger"
                );
              }
            }}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: Colors.bgCanvas,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Download size={16} color={Colors.accent} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.textPrimary }}>
              Cadangkan Seluruh Data (JSON)
            </Text>
          </Pressable>

          <Pressable
            onPress={handleRestoreBackup}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: Colors.bgCanvas,
              borderWidth: 1,
              borderColor: Colors.borderDefault,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Upload size={16} color={Colors.accent} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.textPrimary }}>
              Pulihkan Data (JSON)
            </Text>
          </Pressable>

          <Pressable
            onPress={handleResetAll}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: Colors.expenseSoft,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginTop: 4,
            }}
          >
            <RotateCcw size={16} color={Colors.expense} />
            <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.expense }}>
              Reset Semua Data Lokal
            </Text>
          </Pressable>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>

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
    </SafeAreaView>
  );
}
