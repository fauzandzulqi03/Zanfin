import { TransactionType } from "../types/models";

export type VoiceIntent = "transaction" | "receivable" | "receivable_repayment" | "topup" | "topup_income" | "cash_withdrawal" | "cash_deposit";

export interface VoiceTransactionDraft {
  amount: number;
  type: TransactionType;
  category: string;
  note: string;
  intent: VoiceIntent;
  borrower?: string;
}

const SMALL: Record<string, number> = {
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11,
  koson: 0, kosong: 0, stau: 1, satuu: 1, doa: 2, duwa: 2, tga: 3, ampat: 4, emat: 4, limah: 5, anam: 6, tuju: 7, lapan: 8, delpan: 8, smbilan: 9, spuluh: 10, sepuloh: 10, sbelas: 11, seblas: 11,
};

const INCOME_WORDS = ["dapat", "dapet", "terima", "gaji", "gajian", "bonus", "thr", "dikasih", "uang saku", "bekal", "cuan", "untung", "profit", "jual", "laku", "dibayar", "refund", "cashback", "masuk"];
const EXPENSE_WORDS = ["beli", "jajan", "checkout", "co", "pesen", "order", "langganan", "parkir", "bensin", "ongkir", "grab", "gojek", "maxim", "makan", "ngopi", "minum", "traktir", "sedekah", "infaq", "patungan", "cicilan", "tagihan", "listrik", "kuota", "pulsa", "habis", "keluar"];
const CATEGORY_RULES: Array<{ category: string; words: string[] }> = [
  { category: "Makan/Jajan", words: ["makan", "kopi", "ngopi", "jajan", "ayam", "nasi", "bakso", "minum", "restoran"] },
  { category: "Transportasi", words: ["bensin", "parkir", "grab", "gojek", "maxim", "ojek", "tol", "transport"] },
  { category: "Tagihan", words: ["pulsa", "kuota", "listrik", "air", "internet", "tagihan", "wifi", "langganan"] },
  { category: "Belanja", words: ["belanja", "beli", "checkout", "order", "baju", "sepatu", "market", "tokopedia", "shopee"] },
  { category: "Kesehatan", words: ["obat", "dokter", "rumah sakit", "vitamin", "kesehatan"] },
  { category: "Hiburan", words: ["film", "game", "netflix", "hiburan"] },
  { category: "Pendidikan", words: ["buku", "kuliah", "sekolah", "kursus"] },
];

const NUMBER_WORD = "nol|kosong|koson|satu|satuu|stau|dua|duwa|doa|tiga|tga|empat|ampat|emat|lima|limah|enam|anam|tujuh|tuju|delapan|delpan|lapan|sembilan|smbilan|sepuluh|sepuloh|spuluh|sebelas|seblas|sbelas|belas|blas|puluh|ratus";
const AMOUNT_START = "(?:\\d+(?:[.,]\\d+)?(?:\\s*(?:ribu|rb|k|juta|jt))?|se\\s+(?:juta|ribu|ratus)|sejuta|seribu|seratus|nol|kosong|koson|satu|satuu|stau|dua|duwa|doa|tiga|tga|empat|ampat|emat|lima|limah|enam|anam|tujuh|tuju|delapan|delpan|lapan|sembilan|smbilan|sepuluh|sepuloh|spuluh|sebelas|seblas|sbelas)";
const SELF = "(?:gue|gw|gua|aku|ku|saya|abdi)";
const FILLER = "(?:tadi|baru|udah|sudah|barusan|baru\\s+aja|lagi|mau|pengen|ingin|dulu)";
const LOAN_VERB = "(?:minjam|hutang|kasih\\s+pinjam|talangin)";
const REPAYMENT_VERB = "(?:bayar(?:\\s+hutang)?|melunasi|lunas|cicil(?:\\s+hutang)?|balikin\\s+uang|ganti(?:in)?\\s+(?:uang|duit)|transfer\\s+balik)";

function normalizeOfflineTranscript(transcript: string): string {
  return transcript.toLowerCase().replace(/[’']/g, "").replace(/[,;:!?]+/g, " ").replace(/\brp\.?\s*/g, " ").replace(/\s+/g, " ").trim()
    .replace(/\b(sejuta|sejutah|se juta|satu juta|1 juta|1jt|1 jt)\b/g, "se juta")
    .replace(/\b(seratus|seratusan|se ratus)\b/g, "se ratus").replace(/\b(seribu|seribuan|se ribu)\b/g, "se ribu")
    .replace(/\b(jt|jtan|jutaan|jutaaan)\b/g, "juta").replace(/\b(rb|ribuuan|ribuan)\b/g, "ribu")
    .replace(/\b(meminjamkan|minjemin|pinjemin|pinjamin|minjamin|dipinjamin|dipinjemin|kasih pinjem|kasi pinjam|kasi pinjem|ngasih pinjam|ngasi pinjam|ngasih pinjem)\b/g, "kasih pinjam")
    .replace(/\b(meminjam|minjem|pinjem|dipinjam|dipinjem|pinjam uang|pinjem uang|minjam uang|minjem duit|pinjam duit|pinjem duit|bawa duit dulu)\b/g, "minjam")
    .replace(/\b(ngutangin|ngutang|ngutangi|berhutang|hutangin|utangin|utang|hutang|kasbon|kasbonan|ngebon)\b/g, "hutang")
    .replace(/\b(nalangin|d(i)?talangin|talangin|nanggungin|nanggung)\b/g, "talangin")
    .replace(/\b(membayar|bayarin|bayarkan|dibayar|bayar hutang|bayar utang|bayar pinjaman|bayar kasbon|setor hutang|setor utang)\b/g, "bayar hutang")
    .replace(/\b(melunasi|lunasin|pelunasan|lunasi|dilunasi|sudah lunas|udah lunas)\b/g, "melunasi")
    .replace(/\b(nyicil|dicicil|ngangsur|angsuran|cicilan hutang|cicil hutang|cicil utang)\b/g, "cicil hutang")
    .replace(/\b(balikin|balikkin|ngembaliin|mengembalikan|kembalikan|kembaliin|pulangin)\s*(?:duit|uang)?\b/g, "balikin uang")
    .replace(/\b(ngeganti|gantiin)\s*(?:duit|uang)?\b/g, "ganti uang");
}

function spokenNumber(text: string): number | null {
  const words = text.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (!words.length) return null;
  let total = 0; let current = 0;
  for (const word of words) {
    if (word === "se") current += 1;
    else if (word === "seratus" || word === "se ratus") current += 100;
    else if (word === "seribu" || word === "se ribu") { total += (current || 1) * 1000; current = 0; }
    else if (["sepuluh", "sepuloh", "spuluh"].includes(word)) current += 10;
    else if (["sebelas", "seblas", "sbelas"].includes(word)) current += 11;
    else if (["belas", "blas"].includes(word)) current += 10;
    else if (word === "puluh") current = (current || 1) * 10;
    else if (word === "ratus") current = (current || 1) * 100;
    else if (SMALL[word] !== undefined) current += SMALL[word]; else return null;
  }
  return total + current;
}

function parseSpokenAmount(text: string): number {
  const normalized = text.replace(/\bsejuta\b/g, "se juta").replace(/\bseratus\b/g, "se ratus").replace(/\bseribu\b/g, "se ribu");
  const composite = normalized.match(new RegExp(`\\b(${NUMBER_WORD}|se)\\s+(juta|ribu|k)\\s+(setengah|stengah|(?:(?:${NUMBER_WORD}|se)\\s*){1,4})\\b`));
  if (composite) { const base = spokenNumber(composite[1]) ?? 0; const multiplier = composite[2] === "juta" ? 1000000 : 1000; const tail = ["setengah", "stengah"].includes(composite[3]) ? .5 : spokenNumber(composite[3].trim()) ?? 0; return Math.round(base * multiplier + (multiplier === 1000000 ? tail * 1000 : tail)); }
  const match = normalized.match(new RegExp(`\\b((?:(?:${NUMBER_WORD}|se|setengah|stengah)\\s+){0,8}(?:${NUMBER_WORD}|se|setengah|stengah))\\s*(ribu|k|juta)?\\b`));
  if (!match) return 0;
  const phrase = match[1].trim(); const half = /\b(setengah|stengah)\b/.test(phrase); const value = spokenNumber(phrase.replace(/\b(setengah|stengah)\b/g, "").trim());
  if (value === null) return 0;
  return Math.round((value + (half ? .5 : 0)) * (["ribu", "k"].includes(match[2]) ? 1000 : match[2] === "juta" ? 1000000 : 1));
}

export function parseIndonesianAmount(transcript: string): number {
  const text = normalizeOfflineTranscript(transcript);
  const thousands = text.match(/\b\d{1,3}(?:[.\s]\d{3})+\b/); if (thousands) return Number(thousands[0].replace(/[.\s]/g, ""));
  const numeric = text.replace(/,/g, ".").match(/\b(\d+(?:[.,]\d+)?)\s*(ribu|k|juta)?\b/);
  return numeric ? Math.round(Number(numeric[1].replace(",", ".")) * (["ribu", "k"].includes(numeric[2]) ? 1000 : numeric[2] === "juta" ? 1000000 : 1)) : parseSpokenAmount(text);
}

function titleName(value?: string): string | undefined {
  const cleaned = value?.trim().replace(/\b(?:si|gue|gw|gua|aku|ku|saya|abdi|ya|dong|deh|nih|sih|kan|dulu|semua|utangnya|hutangnya)\b/gi, " ").replace(/\b(?:uang|duit|pinjaman|pinjeman|hutang|utang|kasbon|piutang)\b/gi, " ").replace(/\s+/g, " ").trim();
  if (!cleaned || /^(gue|gw|gua|aku|ku|saya|abdi|kami|kita)$/i.test(cleaned)) return undefined;
  if (/^(temen|teman|tmen|tman)(?:\s+.+)?$/i.test(cleaned)) return "Teman";
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function subjectBefore(lower: string, verb: string): string | undefined {
  return titleName(lower.match(new RegExp(`^\\s*(?:si\\s+)?([a-z][a-z .'-]*?)\\s+(?:${FILLER}\\s+)?${verb}\\b`, "i"))?.[1]);
}

function borrowerAfterVerb(lower: string, verb: string): string | undefined {
  return titleName(lower.match(new RegExp(`\\b(?:${verb})\\s+(?:hutang\\s+|uang\\s+|duit\\s+)?(?:ke\\s+|sama\\s+|buat\\s+|untuk\\s+|dari\\s+)?(?:si\\s+)?([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:pakai|pake|lewat|via|dari|sebesar|sebanyak|semua)\\b|$)`, "i"))?.[1]);
}

function receivableBorrower(lower: string): string | undefined {
  const given = borrowerAfterVerb(lower, "(?:kasih\\s+pinjam|talangin)");
  if (given) return given;
  const passive = titleName(lower.match(new RegExp(`\\b(?:duit|uang)\\s+minjam\\s+(?:si\\s+)?([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|$)`, "i"))?.[1]);
  if (passive) return passive;
  const to = titleName(lower.match(new RegExp(`\\b(?:ke|sama|buat|untuk)\\s+(?:si\\s+)?([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:sebesar|sebanyak|uang|duit)\\b|$)`, "i"))?.[1]);
  if (to && !new RegExp(`^\\s*(?:${SELF}\\s+)?(?:${FILLER}\\s+)?(?:minjam|hutang)\\b`).test(lower)) return to;
  return subjectBefore(lower, LOAN_VERB) ?? to;
}

export function parseVoiceTransaction(transcript: string): VoiceTransactionDraft {
  const clean = transcript.trim().replace(/\s+/g, " "); const lower = normalizeOfflineTranscript(clean); const amount = parseIndonesianAmount(lower);
  const selfDebt = new RegExp(`^\\s*(?:${SELF})?\\s*(?:${FILLER}\\s+)?(?:minjam|hutang)\\s+(?:(?:duit|uang)\\s+)?(?:ke|sama|dari)\\s+`, "i").test(lower)
    || /\\b(?:minjam|hutang|kasbon)\\s+(?:duit|uang)\\s+[a-z]+\\s+/.test(lower);
  const repaymentBorrower = subjectBefore(lower, REPAYMENT_VERB) ?? borrowerAfterVerb(lower, REPAYMENT_VERB);
  const repayment = Boolean(repaymentBorrower && new RegExp(`\\b${REPAYMENT_VERB}\\b`, "i").test(lower));
  const selfDebtPayment = new RegExp(`^\\s*(?:${SELF})?\\s*(?:${FILLER}\\s+)?(?:bayar|melunasi|cicil|balikin\\s+uang)\\b`, "i").test(lower) && /\b(?:ke|sama|buat|untuk)\s+[a-z]/i.test(lower);
  const loan = /\b(?:minjam|hutang|kasih\s+pinjam|talangin)\b/.test(lower);
  const passiveTopup = /\b(?:ditopupin|di\s+top\s*up|ditransferin|di\s+transfer|dikirimin\s+saldo|diisiin)\b/.test(lower);
  const activeTopup = /\b(?:top\s*up|topup|isi\s+saldo|ngisi\s+saldo|isi\s+dompet|setor\s+tunai|masukin\s+ke|nabung\s+ke)\b/.test(lower) && !passiveTopup;
  const withdrawal = /\b(?:narik|tarik(?:\s+tunai|\s+saldo|\s+dari)?|ambil\s+(?:duit|uang)(?:\s+dari|\s+di)?|cairin|mencairkan)\b/.test(lower);
  const deposit = /\b(?:setor(?:\s+tunai)?|nabung\s+ke)\b/.test(lower);
  const transfer = /\b(?:tf|transfer|mindahin|pindahin|memindahkan|pindah\s*(?:saldo|dana)?|geser(?:\s+saldo)?|kirim\s+ke|oper\s+ke|masukin\s+dari)\b/.test(lower);
  const category = CATEGORY_RULES.find((rule) => rule.words.some((word) => lower.includes(word)))?.category ?? "Lainnya";

  if (selfDebt || selfDebtPayment) return { amount, type: selfDebtPayment ? "expense" : "income", category: "Lainnya", note: clean, intent: "transaction" };
  if (repayment) return { amount, type: "income", category: "Piutang", note: clean, intent: "receivable_repayment", borrower: repaymentBorrower };
  if (loan) return { amount, type: "expense", category: "Piutang", note: clean, intent: "receivable", borrower: receivableBorrower(lower) };
  if (passiveTopup) return { amount, type: "income", category: "Top Up", note: clean, intent: "topup_income" };
  if (withdrawal) return { amount, type: "transfer", category: "Tarik Tunai", note: clean, intent: "cash_withdrawal" };
  if (deposit) return { amount, type: "transfer", category: "Setor Tunai", note: clean, intent: "cash_deposit" };
  if (activeTopup) return { amount, type: "transfer", category: "Top Up", note: clean, intent: "topup" };
  const type: TransactionType = transfer ? "transfer" : INCOME_WORDS.some((word) => lower.includes(word)) ? "income" : EXPENSE_WORDS.some((word) => lower.includes(word)) ? "expense" : "expense";
  return { amount, type, category: type === "transfer" ? "Transfer" : category, note: clean, intent: "transaction" };
}
