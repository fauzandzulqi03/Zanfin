import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { getCategories } from "../db/categories";
import { BackupPayload, restoreDatabaseData } from "../db/client";
import { getAllPockets } from "../db/pockets";
import { getAllReceivables } from "../db/receivables";
import { getAllTransactions } from "../db/transactions";
import { getUserName, setOnboardingDone, setUserName } from "./preferences";

function escapeCsv(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportTransactionsCSV(): Promise<void> {
  const transactions = await getAllTransactions();
  const header = [
    "Tanggal",
    "Tipe",
    "Kategori",
    "Kantong Asal",
    "Kantong Tujuan",
    "Nominal",
    "Catatan",
  ].join(",");

  const rows = transactions.map((tx) =>
    [
      escapeCsv(tx.transaction_date),
      escapeCsv(tx.type),
      escapeCsv(tx.category),
      escapeCsv(tx.pocket_name ?? tx.pocket_id),
      escapeCsv(tx.target_pocket_name ?? ""),
      escapeCsv(tx.amount),
      escapeCsv(tx.note ?? ""),
    ].join(",")
  );

  const csvContent = [header, ...rows].join("\n");
  const fileName = `zanfin-mutasi-${Date.now()}.csv`;
  const file = new File(Paths.cache, fileName);
  file.write(csvContent);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      dialogTitle: "Ekspor Mutasi Zanfin (CSV)",
    });
  }
}

export async function exportBackupJSON(): Promise<void> {
  const [userName, pockets, transactions, receivables, categories] =
    await Promise.all([
      getUserName(),
      getAllPockets(),
      getAllTransactions(),
      getAllReceivables(),
      getCategories(),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Zanfin",
    userName,
    pockets,
    transactions,
    receivables,
    categories,
  };

  const fileName = `zanfin-backup-${Date.now()}.json`;
  const file = new File(Paths.cache, fileName);
  file.write(JSON.stringify(payload, null, 2));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Cadangkan Data Zanfin (JSON)",
    });
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  if (typeof error === "string" && error.trim().length > 0) {
    return error.trim();
  }
  return "";
}

function validateBackupPayload(
  data: unknown
): { valid: true; payload: BackupPayload } | { valid: false; reason: string } {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {
      valid: false,
      reason: "Struktur akar JSON harus berupa objek cadangan yang valid.",
    };
  }

  const obj = data as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== "Zanfin") {
    return {
      valid: false,
      reason: `File berasal dari aplikasi "${String(obj.app)}", bukan Zanfin.`,
    };
  }

  const hasPockets = Array.isArray(obj.pockets);
  const hasTransactions = Array.isArray(obj.transactions);
  if (!hasPockets && !hasTransactions) {
    return {
      valid: false,
      reason: "Properti inti 'pockets' dan 'transactions' tidak ditemukan.",
    };
  }
  if (!hasPockets) {
    return {
      valid: false,
      reason: "Properti inti 'pockets' tidak ditemukan atau bukan array.",
    };
  }
  if (!hasTransactions) {
    return {
      valid: false,
      reason: "Properti inti 'transactions' tidak ditemukan atau bukan array.",
    };
  }

  if (obj.receivables !== undefined && !Array.isArray(obj.receivables)) {
    return {
      valid: false,
      reason: "Properti 'receivables' tidak valid (harus berupa array).",
    };
  }
  if (obj.debts !== undefined && !Array.isArray(obj.debts)) {
    return {
      valid: false,
      reason: "Properti 'debts' tidak valid (harus berupa array).",
    };
  }
  if (obj.categories !== undefined && !Array.isArray(obj.categories)) {
    return {
      valid: false,
      reason: "Properti 'categories' tidak valid (harus berupa array).",
    };
  }

  const normalized: BackupPayload = {
    ...(obj as unknown as BackupPayload),
    receivables: Array.isArray(obj.receivables)
      ? (obj.receivables as BackupPayload["receivables"])
      : Array.isArray(obj.debts)
        ? (obj.debts as BackupPayload["receivables"])
        : undefined,
  };

  return { valid: true, payload: normalized };
}

export type PickBackupResult =
  | { status: "canceled" }
  | { status: "error"; title: string; message: string }
  | { status: "ready"; payload: BackupPayload };

export async function pickBackupJson(): Promise<PickBackupResult> {
  let result: DocumentPicker.DocumentPickerResult;
  try {
    result = await DocumentPicker.getDocumentAsync({
      type: ["application/json", "text/plain", "*/*"],
      copyToCacheDirectory: true,
    });
  } catch (pickerError) {
    const detail = getErrorMessage(pickerError);
    return {
      status: "error",
      title: "Gagal Memilih File",
      message: detail
        ? `Pemilih file gagal dibuka (${detail}).`
        : "Pemilih file gagal dibuka.",
    };
  }

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { status: "canceled" };
  }

  const asset = result.assets[0];
  let rawText: string;

  try {
    rawText = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: "utf8",
    });
  } catch (fsError) {
    try {
      const response = await fetch(asset.uri);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      rawText = await response.text();
    } catch (fetchError) {
      const detail = getErrorMessage(fetchError) || getErrorMessage(fsError);
      return {
        status: "error",
        title: "Gagal Membaca File",
        message: detail
          ? `Tidak dapat membaca isi file dari URI (${detail}).`
          : "Tidak dapat membaca isi file dari penyimpanan perangkat.",
      };
    }
  }

  let parsed: unknown;
  try {
    const content = rawText.replace(/^\uFEFF/, "").trim();
    if (!content) {
      return {
        status: "error",
        title: "File Kosong",
        message: "File cadangan kosong dan tidak berisi data JSON.",
      };
    }
    parsed = JSON.parse(content);
  } catch (parseError) {
    const detail = getErrorMessage(parseError);
    return {
      status: "error",
      title: "Format JSON Tidak Valid",
      message: detail
        ? `Gagal mem-parse JSON (${detail}).`
        : "File bukan format JSON yang valid.",
    };
  }

  const parsedObj =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  const payload =
    parsedObj?.data &&
    typeof parsedObj.data === "object" &&
    !Array.isArray(parsedObj.data)
      ? parsedObj.data
      : parsed;

  const validation = validateBackupPayload(payload);
  if (!validation.valid) {
    return {
      status: "error",
      title: "Struktur Cadangan Tidak Sesuai",
      message: `File JSON ini tidak kompatibel dengan format cadangan Zanfin: ${validation.reason}`,
    };
  }

  if (
    parsedObj &&
    payload !== parsed &&
    typeof parsedObj.userName === "string" &&
    !validation.payload.userName
  ) {
    validation.payload.userName = parsedObj.userName;
  }

  return { status: "ready", payload: validation.payload };
}

export async function applyBackupPayload(payload: BackupPayload): Promise<void> {
  await restoreDatabaseData(payload);
  if (
    typeof payload.userName === "string" &&
    payload.userName.trim().length > 0
  ) {
    await setUserName(payload.userName.trim());
  }
  await setOnboardingDone(true);
}
