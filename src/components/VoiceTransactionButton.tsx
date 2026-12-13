import React, { useEffect, useRef, useState } from "react";
import { Animated, DeviceEventEmitter, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Mic } from "lucide-react-native";
import { requireOptionalNativeModule } from "expo-modules-core";
import { createTransaction, deleteTransaction } from "../db/transactions";
import { createReceivable, deleteReceivable, findActiveReceivableByBorrower, InsufficientBalanceError, restoreReceivableState, settleReceivable } from "../db/receivables";
import { getAllPockets } from "../db/pockets";
import { Colors, Fonts } from "../theme/tokens";
import { parseVoiceTransaction } from "../utils/voiceParser";
import { formatRupiah } from "../utils/format";

type SpeechSubscription = { remove(): void };
type SpeechRecognitionModule = {
  start(options: {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    requiresOnDeviceRecognition: boolean;
    addsPunctuation?: boolean;
    contextualStrings?: string[];
  }): void;
  stop(): void;
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  getSupportedLocales?(options: { androidRecognitionServicePackage?: string }): Promise<{ locales: Array<string | { locale?: string }> }>;
  supportsOnDeviceRecognition?(): boolean | Promise<boolean>;
  addListener(eventName: string, listener: (event: any) => void): SpeechSubscription;
};
type SavedVoiceResult = {
  transactionId: number;
  receivableId?: number;
  receivableSnapshot?: {
    receivableId: number;
    previousPaidAmount: number;
    previousStatus: string;
  };
};

export function VoiceTransactionButton() {
  const router = useRouter();
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [message, setMessage] = useState("");
  const [savedId, setSavedId] = useState<number | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptRef = useRef("");
  const savedResultRef = useRef<SavedVoiceResult | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => () => { if (timeout.current) clearTimeout(timeout.current); }, []);
  useEffect(() => {
    if (!recording) { pulse.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1.1, duration: 650, useNativeDriver: true }), Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true })]));
    animation.start();
    return () => animation.stop();
  }, [recording, pulse]);

  function clearCapsule() {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
    setTranscript("");
    setMessage("");
    setSavedId(null);
    savedResultRef.current = null;
  }
  function dismissLater() {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(clearCapsule, 5000);
  }
  function setSavedResult(result: SavedVoiceResult) {
    savedResultRef.current = result;
    setSavedId(result.transactionId);
  }
  async function save(text: string) {
    if (!text.trim() || savedResultRef.current !== null) return;
    const draft = parseVoiceTransaction(text);
    if (draft.amount <= 0 && draft.intent !== "receivable_repayment") { setMessage("Nominal belum terbaca"); dismissLater(); return; }
    const pockets = await getAllPockets();
    if (!pockets[0]) { setMessage("Buat kantong terlebih dahulu sebelum mencatat suara"); dismissLater(); return; }
    const lower = text.toLowerCase();
    const normalizePocketText = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    const mentionedPockets = pockets
      .filter((pocket) => normalizePocketText(lower).includes(normalizePocketText(pocket.name)))
      .sort((a, b) => b.name.length - a.name.length);
    const cashPocket = pockets.find((pocket) => pocket.type === "cash") ?? pockets.find((pocket) => pocket.name.toLowerCase() === "tunai") ?? pockets[0];
    const nonCashPocket = pockets.find((pocket) => pocket.id !== cashPocket.id);
    const sourcePocket = mentionedPockets[0] ?? cashPocket;
    const pocketAfter = (pattern: RegExp) => {
      const fragment = normalizePocketText(lower.match(pattern)?.[1] ?? "");
      return pockets.find((pocket) => fragment.includes(normalizePocketText(pocket.name)));
    };
    const ensureTransferBalance = (fromPocket: typeof cashPocket) => {
      if (fromPocket.balance < draft.amount) { setMessage("Saldo tidak mencukupi untuk transfer ini"); dismissLater(); return false; }
      return true;
    };
    const createTransfer = async (fromPocket: typeof cashPocket, toPocket: typeof cashPocket, category = "Transfer") => {
      if (fromPocket.id === toPocket.id) { setMessage("Kantong asal dan tujuan harus berbeda"); dismissLater(); return false; }
      if (!ensureTransferBalance(fromPocket)) return false;
      const id = await createTransaction({ type: "transfer", amount: draft.amount, pocket_id: fromPocket.id, target_pocket_id: toPocket.id, category, note: text });
      setSavedResult({ transactionId: id });
      setMessage(`Transfer ${formatRupiah(draft.amount)}`);
      return true;
    };

    if (draft.intent === "receivable_repayment") {
      const borrower = draft.borrower;
      const targetPocket = pocketAfter(/\b(?:pakai|pake|lewat|via|ke|masuk)\s+(.+?)(?=\s+(?:rp|\d)|$)/) ?? cashPocket;
      const active = borrower ? await findActiveReceivableByBorrower(borrower) : null;
      if (active) {
        const remaining = Math.max(0, active.amount - active.paid_amount);
        const payAmount = draft.amount > 0 ? draft.amount : remaining;
        const settlement = await settleReceivable({ receivable_id: active.id, pay_amount: payAmount, target_pocket_id: targetPocket.id });
        if (settlement) {
          setSavedResult({
            transactionId: settlement.transactionId,
            receivableSnapshot: {
              receivableId: active.id,
              previousPaidAmount: settlement.previousPaidAmount,
              previousStatus: settlement.previousStatus,
            },
          });
          setMessage(`Pelunasan ${formatRupiah(settlement.actualPay)}`);
        }
      } else {
        setMessage(borrower ? `Piutang aktif ${borrower} tidak ditemukan` : "Nama peminjam belum terbaca");
        dismissLater();
        return;
      }
    } else if (draft.intent === "receivable") {
      const borrower = draft.borrower;
      if (!borrower) { setMessage("Nama peminjam belum terbaca"); dismissLater(); return; }
      if (sourcePocket.balance < draft.amount) { setMessage("Saldo tidak mencukupi untuk memberikan pinjaman ini"); dismissLater(); return; }
      try {
        const created = await createReceivable({ borrower_name: borrower, amount: draft.amount, source_pocket_id: sourcePocket.id, note: null });
        setSavedResult({ transactionId: created.transactionId, receivableId: created.receivableId });
        setMessage(`Piutang ${formatRupiah(draft.amount)}`);
      } catch (error) {
        setMessage(error instanceof InsufficientBalanceError ? error.message : "Tidak dapat menyimpan catatan piutang");
        dismissLater();
        return;
      }
    } else if (draft.intent === "topup") {
      const explicitSource = pocketAfter(/\bdari\s+(.+?)(?=\s+(?:rp|\d)|$)/);
      const targetPocket = pocketAfter(/\b(?:top\s*up|topup|isi\s+saldo|ngisi\s+saldo|isi)\s+(.+?)(?=\s+(?:dari|rp|\d)|$)/) ?? mentionedPockets.find((pocket) => pocket.id !== explicitSource?.id) ?? nonCashPocket;
      const fromPocket = explicitSource ?? cashPocket;
      if (!targetPocket) { setMessage("Buat kantong non-tunai dahulu untuk top up"); dismissLater(); return; }
      await createTransfer(fromPocket, targetPocket, "Top Up");
    } else if (draft.intent === "topup_income") {
      const targetPocket = mentionedPockets[0] ?? nonCashPocket ?? cashPocket;
      const id = await createTransaction({ type: "income", amount: draft.amount, pocket_id: targetPocket.id, category: "Top Up", note: text });
      setSavedResult({ transactionId: id });
      setMessage(`Pemasukan ${formatRupiah(draft.amount)}`);
    } else if (draft.intent === "cash_withdrawal") {
      const fromPocket = mentionedPockets.find((pocket) => pocket.id !== cashPocket.id);
      if (fromPocket) await createTransfer(fromPocket, cashPocket, "Tarik Tunai");
      else {
        const id = await createTransaction({ type: "income", amount: draft.amount, pocket_id: cashPocket.id, category: "Tarik Tunai", note: text });
        setSavedResult({ transactionId: id });
        setMessage(`Pemasukan ${formatRupiah(draft.amount)}`);
      }
    } else if (draft.intent === "cash_deposit") {
      const targetPocket = pocketAfter(/\b(?:ke|nabung\s+ke)\s+(.+?)(?=\s+(?:rp|\d)|$)/) ?? mentionedPockets.find((pocket) => pocket.id !== cashPocket.id);
      if (!targetPocket) { setMessage("Sebutkan kantong tujuan setor tunai"); dismissLater(); return; }
      await createTransfer(cashPocket, targetPocket, "Setor Tunai");
    } else if (draft.type === "transfer") {
      const fromPocket = pocketAfter(/\bdari\s+(.+?)(?=\s+ke\s|\s+(?:rp|\d)|$)/) ?? mentionedPockets[0] ?? cashPocket;
      const toPocket = pocketAfter(/\bke\s+(.+?)(?=\s+(?:rp|\d)|$)/) ?? mentionedPockets.find((pocket) => pocket.id !== fromPocket.id);
      if (!toPocket) { setMessage("Sebutkan kantong asal dan tujuan transfer"); dismissLater(); return; }
      await createTransfer(fromPocket, toPocket);
    } else {
      const id = await createTransaction({ ...draft, pocket_id: sourcePocket.id });
      setSavedResult({ transactionId: id });
      setMessage(`${draft.type === "income" ? "Pemasukan" : "Pengeluaran"} ${formatRupiah(draft.amount)}`);
    }
    dismissLater();
  }
  const nativeSpeechModule = requireOptionalNativeModule("ExpoSpeechRecognition");
  const speechModuleRef = useRef<SpeechRecognitionModule | null>(null);
  const onDeviceRecognitionRef = useRef(false);

  useEffect(() => {
    if (!nativeSpeechModule) return;
    try {
      const { ExpoSpeechRecognitionModule } = require("expo-speech-recognition") as { ExpoSpeechRecognitionModule: SpeechRecognitionModule };
      speechModuleRef.current = ExpoSpeechRecognitionModule;
      void (async () => {
        try {
          const supported = await ExpoSpeechRecognitionModule.supportsOnDeviceRecognition?.();
          onDeviceRecognitionRef.current = supported === true;
        } catch {
          onDeviceRecognitionRef.current = false;
        }
      })();
      const subscriptions = [
        ExpoSpeechRecognitionModule.addListener("result", (event) => {
          const text = event.results[0]?.transcript ?? "";
          transcriptRef.current = text;
          setTranscript(text);
        }),
        ExpoSpeechRecognitionModule.addListener("start", () => setRecording(true)),
        ExpoSpeechRecognitionModule.addListener("end", () => { setRecording(false); save(transcriptRef.current); }),
        ExpoSpeechRecognitionModule.addListener("error", () => { setRecording(false); if (!transcriptRef.current) showUnavailable("Suara tidak dapat dikenali, coba lagi"); }),
      ];
      return () => { subscriptions.forEach((subscription) => subscription.remove()); speechModuleRef.current = null; };
    } catch { speechModuleRef.current = null; }
  }, [nativeSpeechModule]);

  function showUnavailable(nextMessage: string) { setMessage(nextMessage); dismissLater(); }
  async function toggle() {
    if (!nativeSpeechModule || !speechModuleRef.current) { showUnavailable("Fitur suara memerlukan build native (APK/Development Build)."); return; }
    const speechModule = speechModuleRef.current;
    try {
      if (recording) { speechModule.stop(); return; }
      if (timeout.current) clearTimeout(timeout.current);
      transcriptRef.current = ""; setTranscript(""); setMessage(""); setSavedId(null); savedResultRef.current = null;
      const permission = await speechModule.requestPermissionsAsync();
      if (!permission.granted) { showUnavailable("Izin mikrofon atau layanan suara ditolak."); return; }
      speechModule.start({
        lang: "id-ID",
        interimResults: true,
        continuous: false,
        requiresOnDeviceRecognition: onDeviceRecognitionRef.current,
        addsPunctuation: false,
        contextualStrings: [
          "piutang", "hutang", "utang", "minjam", "meminjam", "pinjem", "pinjemin", "pinjamin", "kasih pinjam", "ngasih pinjam", "ngutang", "kasbon", "ngebon", "talangin", "nalangin", "dipinjam", "dipinjem",
          "bayar hutang", "bayarin", "lunasin", "melunasi", "pelunasan", "cicil", "nyicil", "balikin", "balikkin", "ngembaliin", "mengembalikan", "gantiin", "transfer balik",
          "transfer", "tf", "mindahin", "pindahin", "memindahkan", "pindah saldo", "pindah dana", "geser", "geser saldo", "oper ke", "kirim ke",
          "top up", "topup", "isi saldo", "ngisi saldo", "isi dompet", "setor tunai", "tarik tunai", "tarik saldo", "narik", "cairin", "mencairkan",
          "Dana", "GoPay", "OVO", "ShopeePay", "BCA", "BRI", "Mandiri", "Seabank", "Jago", "Tunai", "juta", "ribu", "rupiah",
        ],
      });
    } catch { setRecording(false); showUnavailable("Layanan suara tidak tersedia di perangkat ini."); }
  }
  async function undo() {
    const savedResult = savedResultRef.current;
    if (!savedResult) return;
    clearCapsule();
    await deleteTransaction(savedResult.transactionId);
    if (savedResult.receivableId !== undefined) await deleteReceivable(savedResult.receivableId);
    if (savedResult.receivableSnapshot) {
      await restoreReceivableState({
        receivable_id: savedResult.receivableSnapshot.receivableId,
        previous_paid_amount: savedResult.receivableSnapshot.previousPaidAmount,
        previous_status: savedResult.receivableSnapshot.previousStatus,
      });
    }
  }
  function editSavedTransaction() {
    const savedResult = savedResultRef.current;
    if (!savedResult) return;
    const transactionId = savedResult.transactionId;
    clearCapsule();
    DeviceEventEmitter.emit("OPEN_EDIT_TRANSACTION", transactionId);
    router.push({ pathname: "/(tabs)/mutasi", params: { editTransactionId: String(transactionId) } });
  }

  const status = recording && !transcript ? "Mendengarkan..." : message;
  const capsuleVisible = Boolean(transcript || status);
  return <View pointerEvents="box-none" style={styles.root}>
    {capsuleVisible ? <View style={styles.capsule}>
      {Boolean(transcript) && <Text numberOfLines={2} style={styles.capsuleText}>{transcript}</Text>}
      {Boolean(status) && <Text numberOfLines={2} style={styles.capsuleText}>{status}</Text>}
      {savedId !== null && <View style={styles.actions}><Pressable onPress={undo}><Text style={styles.undo}>Batal</Text></Pressable><Pressable onPress={editSavedTransaction}><Text style={styles.edit}>Edit</Text></Pressable></View>}
    </View> : null}
    <Animated.View style={{ transform: [{ scale: pulse }] }}><Pressable accessibilityRole="button" accessibilityLabel="Catat transaksi suara" onPress={toggle} style={[styles.button, recording && styles.recording]}><Mic size={28} color="#FFFFFF" strokeWidth={2.5} /></Pressable></Animated.View>
  </View>;
}
const styles = StyleSheet.create({ root: { alignSelf: "center", alignItems: "center" }, button: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#2563EB", alignItems: "center", justifyContent: "center", shadowColor: "#2563EB", shadowOpacity: .22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, recording: { backgroundColor: "#DC2626" }, capsule: { position: "absolute", width: 260, bottom: 78, paddingVertical: 12, paddingHorizontal: 18, justifyContent: "center", borderRadius: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", elevation: 10, shadowColor: "#0F172A", shadowOpacity: .12, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }, capsuleText: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textPrimary, textAlign: "center", lineHeight: 17 }, actions: { flexDirection: "row", justifyContent: "center", gap: 14, marginTop: 8 }, undo: { fontFamily: Fonts.bold, color: Colors.expense, fontSize: 12 }, edit: { fontFamily: Fonts.bold, color: Colors.accent, fontSize: 12 } });
