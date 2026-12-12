import { TransactionType } from "../types/models";

export type VoiceIntent = "transaction" | "receivable" | "receivable_repayment" | "personal_loan" | "topup" | "topup_income" | "cash_withdrawal" | "cash_deposit";

export interface VoiceTransactionDraft {
  amount: number;
  type: TransactionType;
  category: string;
  note: string;
  intent: VoiceIntent;
  borrower?: string;
}

const SMALL: Record<string, number> = {
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10,
  sebelas: 11,
  koson: 0, kosong: 0, stau: 1, satuu: 1, doa: 2, duwa: 2, tga: 3, ampat: 4, emat: 4,
  limah: 5, anam: 6, tuju: 7, lapan: 8, delpan: 8, smbilan: 9,
  spuluh: 10, sepuloh: 10, sbelas: 11, seblas: 11,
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

function normalizeOfflineTranscript(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[,;:!?]+/g, " ")
    .replace(/\brp\.?\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b(sejuta|sejutah|se juta|satu juta|1 juta|1jt|1 jt)\b/g, "se juta")
    .replace(/\b(seratus|seratusan|se ratus)\b/g, "se ratus")
    .replace(/\b(seribu|seribuan|se ribu)\b/g, "se ribu")
    .replace(/\b(jt|jtan|jutaan|jutaaan)\b/g, "juta")
    .replace(/\b(rb|ribuuan|ribuan)\b/g, "ribu")
    .replace(/\b(meminjamkan|minjemin|pinjemin|pinjamin|minjamin|dipinjamin|dipinjemin|kasih pinjem|kasi pinjam|kasi pinjem|ngasih pinjam|ngasi pinjam|ngasih pinjem)\b/g, "kasih pinjam")
    .replace(/\b(meminjam|minjem|pinjem|minjam uang|pinjam uang|minjem duit|pinjam duit|pinjam duitnya|minjam duitnya)\b/g, "minjam")
    .replace(/\b(ngutangin|ngutang|ngutangi|hutangin|utangin|utang|hutang|kasbon|kasbonan)\b/g, "hutang")
    .replace(/\b(nalangin|talangin|nanggungin|nanggung)\b/g, "talangin")
    .replace(/\b(membayar|bayarin|bayarkan|dibayar|bayar hutang|bayar utang|bayar pinjaman|bayar kasbon|setor hutang|setor utang)\b/g, "bayar hutang")
    .replace(/\b(melunasi|lunasin|pelunasan|lunasi|dilunasi|sudah lunas|udah lunas)\b/g, "melunasi")
    .replace(/\b(nyicil|dicicil|ngangsur|angsuran|cicilan hutang|cicil hutang|cicil utang)\b/g, "cicil hutang")
    .replace(/\b(balikin duit|balikin uang|kembalikan uang|kembalikan duit|pulangin duit|pulangin uang|kembaliin uang|kembaliin duit)\b/g, "balikin uang");
}

function spokenNumber(text: string): number | null {
  const words = text.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (!words.length) return null;
  let total = 0;
  let current = 0;
  for (const word of words) {
    if (word === "se") current += 1;
    else if (word === "seratus" || word === "se ratus") current += 100;
    else if (word === "seribu" || word === "se ribu") { total += (current || 1) * 1000; current = 0; }
    else if (word === "sepuluh" || word === "sepuloh" || word === "spuluh") current += 10;
    else if (word === "sebelas" || word === "seblas" || word === "sbelas") current += 11;
    else if (word === "belas" || word === "blas") current += 10;
    else if (word === "puluh") current = (current || 1) * 10;
    else if (word === "ratus") current = (current || 1) * 100;
    else if (SMALL[word] !== undefined) current += SMALL[word];
    else return null;
  }
  return total + current;
}

function parseSpokenAmount(text: string): number {
  const normalized = text.replace(/\bsejuta\b/g, "se juta").replace(/\bseratus\b/g, "se ratus").replace(/\bseribu\b/g, "se ribu");
  const words = NUMBER_WORD;
  const composite = normalized.match(new RegExp(`\\b(${words}|se)\\s+(juta|ribu|k)\\s+(setengah|stengah|(?:(?:${words}|se)\\s*){1,4})\\b`));
  if (composite) {
    const base = spokenNumber(composite[1]) ?? 0;
    const multiplier = composite[2] === "juta" ? 1000000 : 1000;
    const tailWord = composite[3] === "stengah" ? "setengah" : composite[3];
    const tail = tailWord === "setengah" ? 0.5 : spokenNumber(tailWord.trim()) ?? 0;
    return Math.round(base * multiplier + (multiplier === 1000000 ? tail * 1000 : tail));
  }
  const match = normalized.match(new RegExp(`\\b((?:(?:${words}|se|setengah|stengah)\\s+){0,8}(?:${words}|se|setengah|stengah))\\s*(ribu|k|juta)?\\b`));
  if (!match) return 0;
  const phrase = match[1].trim();
  const half = /\b(setengah|stengah)\b/.test(phrase);
  const value = spokenNumber(phrase.replace(/\b(setengah|stengah)\b/g, "").trim());
  if (value === null) return 0;
  const multiplier = ["ribu", "k"].includes(match[2]) ? 1000 : match[2] === "juta" ? 1000000 : 1;
  return Math.round((value + (half ? 0.5 : 0)) * multiplier);
}

export function parseIndonesianAmount(transcript: string): number {
  const text = normalizeOfflineTranscript(transcript);
  const thousands = text.match(/\b\d{1,3}(?:[.\s]\d{3})+\b/);
  if (thousands) return Number(thousands[0].replace(/[.\s]/g, ""));
  const numeric = text.replace(/,/g, ".").match(/\b(\d+(?:[.,]\d+)?)\s*(ribu|k|juta)?\b/);
  if (numeric) return Math.round(Number(numeric[1].replace(",", ".")) * (["ribu", "k"].includes(numeric[2]) ? 1000 : numeric[2] === "juta" ? 1000000 : 1));
  return parseSpokenAmount(text);
}

function titleName(value?: string): string | undefined {
  const cleaned = value?.trim().replace(/\s+/g, " ")
    .replace(/\b(?:gue|gw|gua|aku|ku|saya|abdi|ya|dong|deh|nih|sih|kan)\b/gi, " ")
    .replace(/\b(?:uang|duit|pinjaman|pinjeman|hutang|utang|kasbon|piutang)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const name = cleaned?.replace(/\b(?:gue|gw|gua|aku|ku|saya|abdi)\b\s*$/i, "").trim();
  if (!name || /^(gue|gw|gua|aku|ku|saya|abdi|kami|kita)$/i.test(name)) return undefined;
  if (/^(temen|teman|tmen|tman)(?:\s+.+)?$/i.test(name)) return "Teman";
  return name.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const AMOUNT_START = "(?:\\d+(?:[.,]\\d+)?(?:\\s*(?:ribu|rb|k|juta|jt))?|se\\s+(?:juta|ribu|ratus)|sejuta|seribu|seratus|nol|kosong|koson|satu|satuu|stau|dua|duwa|doa|tiga|tga|empat|ampat|emat|lima|limah|enam|anam|tujuh|tuju|delapan|delpan|lapan|sembilan|smbilan|sepuluh|sepuloh|spuluh|sebelas|seblas|sbelas)";
const REPAYMENT_VERB = "(?:bayar\\s+hutang|melunasi|cicil\\s+hutang|balikin\\s+uang|bayar|cicil|lunas)";
const LOAN_VERB = "(?:minjam|hutang|kasih\\s+pinjam|talangin|piutang)";
const SELF = "(?:gue|gw|gua|aku|ku|saya|abdi)";
const FILLER = "(?:tadi|baru|udah|sudah|barusan|baru\\s+aja|lagi|mau|pengen|ingin)";

function subjectBefore(lower: string, verb: string): string | undefined {
  const subject = lower.match(new RegExp(`^\\s*(?:si\\s+)?([a-z][a-z .'-]*?)\\s+(?:${SELF}\\s+)?(?:${FILLER}\\s+)?${verb}\\b`, "i"))?.[1];
  return titleName(subject);
}

function repaymentBorrower(lower: string): string | undefined {
  const afterVerb = lower.match(new RegExp(`\\b(?:${REPAYMENT_VERB})\\s+(?:hutang\\s+|uang\\s+|duit\\s+)?(?:ke\\s+|sama\\s+|buat\\s+|untuk\\s+|dari\\s+)?(?:si\\s+)?([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:pakai|pake|lewat|via|dari|sebesar|sebanyak)\\b|$)`, "i"))?.[1];
  return subjectBefore(lower, REPAYMENT_VERB) ?? titleName(afterVerb);
}

function lenderFrom(lower: string): string | undefined {
  const match = lower.match(new RegExp(`\\b(?:ke|sama|buat|untuk|dari)\\s+(?:si\\s+)?([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:pakai|pake|lewat|via|dari|sebesar|sebanyak)\\b|$)`, "i"))?.[1];
  return titleName(match);
}

function receivableBorrower(lower: string): string | undefined {
  const afterGive = lower.match(new RegExp(`\\b(?:kasih\\s+pinjam|talangin)\\s+(?:ke\\s+|buat\\s+|untuk\\s+|sama\\s+)?(?:si\\s+)?([a-z]+(?:\\s+[a-z]+){0,2}?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:sebesar|sebanyak|uang|duit)\\b|$)`, "i"))?.[1];
  if (afterGive) return titleName(afterGive);
  const afterTo = lenderFrom(lower);
  if (afterTo && !new RegExp(`^\\s*(?:${SELF}\\s+)?(?:${FILLER}\\s+)?(?:minjam|hutang)\\b`).test(lower)) return afterTo;
  return subjectBefore(lower, LOAN_VERB) ?? titleName(afterTo);
}

export function parseVoiceTransaction(transcript: string): VoiceTransactionDraft {
  const clean = transcript.trim().replace(/\s+/g, " ");
  const lower = normalizeOfflineTranscript(clean);
  const amount = parseIndonesianAmount(lower);
  const selfPrefix = new RegExp(`^(?:${SELF}\\s+)?(?:${FILLER}\\s+)?`);
  const selfDebtPayment = new RegExp(`${selfPrefix.source}(?:bayar\\s+hutang|melunasi|cicil\\s+hutang|balikin\\s+uang|bayar\\s+pinjaman\\s+ke|bayar\\s+kasbon)\\b`, "i").test(lower)
    && /\b(?:ke|sama|buat|untuk)\s+[a-z]/i.test(lower)
    && !repaymentBorrower(lower);
  const borrower = repaymentBorrower(lower);
  const thirdPartyPays = Boolean(borrower && new RegExp(`\\b(?:${REPAYMENT_VERB})\\b`, "i").test(lower) && !selfDebtPayment);
  const ownLoan = new RegExp(`${selfPrefix.source}(?:hutang|minjam)\\s+(?:(?:duit|uang)\\s+)?(?:ke|sama|dari)\\s+`, "i").test(lower)
    && !/\b(?:kasih\s+pinjam|talangin)\b/.test(lower);
  const passiveTopup = /\b(ditopupin|di\s+top\s*up|ditransferin|di\s+transfer|dikirimin\s+saldo|diisiin)\b/.test(lower);
  const activeTopup = /\b(top\s*up|topup|isi\s+saldo|ngisi\s+saldo|isi\s+(?:dana|gopay|ovo|shopeepay))\b/.test(lower) && !passiveTopup;
  const loan = /\b(minjam|kasih\s+pinjam|piutang|hutang|talangin|kasbon|pinjamin|minjamin)\b/.test(lower);
  const withdrawal = /\b(narik|tarik(?:\s+tunai)?|ambil\s+(?:duit|uang)|cairin|gesek\s+tunai|naik\s+(?:duit|uang))\b/.test(lower);
  const deposit = /\b(setor(?:\s+tunai)?|nabung\s+ke)\b/.test(lower);
  const category = CATEGORY_RULES.find((rule) => rule.words.some((word) => lower.includes(word)))?.category ?? "Lainnya";

  if (thirdPartyPays && !ownLoan) return { amount, type: "income", category: "Piutang", note: clean, intent: "receivable_repayment", borrower };
  if (selfDebtPayment) {
    const lender = lenderFrom(lower);
    return { amount, type: "expense", category: "Hutang", note: lender ? `Bayar Hutang - ${lender}` : "Bayar Hutang", intent: "transaction" };
  }
  if (ownLoan) {
    const lender = lenderFrom(lower);
    return { amount, type: "income", category: "Hutang", note: lender ? `Pinjaman dari ${lender}` : "Hutang", intent: "personal_loan" };
  }
  if (loan) return { amount, type: "expense", category: "Piutang", note: clean, intent: "receivable", borrower: receivableBorrower(lower) };
  if (passiveTopup) return { amount, type: "income", category: "Top Up", note: clean, intent: "topup_income" };
  if (activeTopup) return { amount, type: "transfer", category: "Transfer", note: clean, intent: "topup" };
  if (withdrawal) return { amount, type: "transfer", category: "Tarik Tunai", note: clean, intent: "cash_withdrawal" };
  if (deposit) return { amount, type: "transfer", category: "Setor Tunai", note: clean, intent: "cash_deposit" };
  const type: TransactionType = /\b(tf|transfer|pindah|pindahin|memindahkan|geser|kirim\s+ke)\b/.test(lower) ? "transfer" : INCOME_WORDS.some((word) => lower.includes(word)) ? "income" : EXPENSE_WORDS.some((word) => lower.includes(word)) ? "expense" : "expense";
  return { amount, type, category: type === "transfer" ? "Transfer" : category, note: clean, intent: "transaction" };
}
