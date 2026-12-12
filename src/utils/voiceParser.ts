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

function spokenNumber(text: string): number | null {
  const words = text.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (!words.length) return null;
  let total = 0;
  let current = 0;
  for (const word of words) {
    if (word === "se") current += 1;
    else if (word === "seratus") current += 100;
    else if (word === "seribu") { total += (current || 1) * 1000; current = 0; }
    else if (word === "sepuluh") current += 10;
    else if (word === "sebelas") current += 11;
    else if (word === "belas") current += 10;
    else if (word === "puluh") current *= 10;
    else if (word === "ratus") current *= 100;
    else if (SMALL[word] !== undefined) current += SMALL[word];
    else return null;
  }
  return total + current;
}

function parseSpokenAmount(text: string): number {
  const normalized = text.replace(/\bsejuta\b/g, "se juta").replace(/\bseratus\b/g, "se ratus").replace(/\bseribu\b/g, "se ribu");
  const words = "se|nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|belas|puluh|ratus";
  const composite = normalized.match(new RegExp(`\\b(${words})\\s+(juta|jt|ribu|rb|k)\\s+(setengah|(?:(?:${words})\\s*){1,4})\\b`));
  if (composite) {
    const base = spokenNumber(composite[1]) ?? 0;
    const multiplier = ["juta", "jt"].includes(composite[2]) ? 1000000 : 1000;
    const tail = composite[3] === "setengah" ? 0.5 : spokenNumber(composite[3].trim()) ?? 0;
    return Math.round(base * multiplier + (multiplier === 1000000 ? tail * 1000 : tail));
  }
  const match = normalized.match(new RegExp(`\\b((?:(?:${words}|setengah)\\s+){0,8}(?:${words}|setengah))\\s*(ribu|rb|k|juta|jt)?\\b`));
  if (!match) return 0;
  const phrase = match[1].trim();
  const half = /\bsetengah\b/.test(phrase);
  const value = spokenNumber(phrase.replace(/\bsetengah\b/g, "").trim());
  if (value === null) return 0;
  const multiplier = ["ribu", "rb", "k"].includes(match[2]) ? 1000 : ["juta", "jt"].includes(match[2]) ? 1000000 : 1;
  return Math.round((value + (half ? 0.5 : 0)) * multiplier);
}

export function parseIndonesianAmount(transcript: string): number {
  const text = transcript.toLowerCase().replace(/\brp\s*/g, " ").replace(/\s+/g, " ");
  const thousands = text.match(/\b\d{1,3}(?:\.\d{3})+\b/);
  if (thousands) return Number(thousands[0].replace(/\./g, ""));
  const numeric = text.replace(/,/g, ".").match(/\b(\d+(?:\.\d+)?)\s*(ribu|rb|k|juta|jt)?\b/);
  if (numeric) return Math.round(Number(numeric[1]) * (["ribu", "rb", "k"].includes(numeric[2]) ? 1000 : ["juta", "jt"].includes(numeric[2]) ? 1000000 : 1));
  return parseSpokenAmount(text);
}

function titleName(value?: string): string | undefined {
  const name = value?.trim().replace(/\s+/g, " ")
    .replace(/\b(?:gue|gw|gua|aku|ku|saya|abdi)\b\s*$/i, "").trim();
  if (!name || /^(gue|gw|gua|aku|ku|saya|abdi|kami|kita)$/i.test(name)) return undefined;
  if (/^(temen|teman)(?:\s+.+)?$/i.test(name)) return "Teman";
  return name.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const AMOUNT_START = "(?:rp|\\d|nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sejuta|seribu)";
const REPAYMENT_VERB = "(?:membayar|baru\\s+bayar|bayar|cicil|nyicil|dicicil|angsur|ngangsur|lunas|lunasin|melunasi|pelunasan|balikin)";
const LOAN_VERB = "(?:minjam|minjem|pinjam|ngutang|hutang|utang)";

function subjectBefore(lower: string, verb: string): string | undefined {
  const subject = lower.match(new RegExp(`^\\s*([a-z][a-z .'-]*?)\\s+(?:(?:gue|gw|gua|aku|ku|saya|abdi)\\s+)?(?:(?:baru|udah|sudah|tadi|barusan|baru aja)\\s+)?${verb}\\b`, "i"))?.[1];
  return titleName(subject);
}

function repaymentBorrower(lower: string): string | undefined {
  return subjectBefore(lower, REPAYMENT_VERB);
}

function lenderFrom(lower: string): string | undefined {
  const match = lower.match(new RegExp(`\\b(?:ke|sama|buat|untuk)\\s+([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|\\s+(?:pakai|pake|lewat|via|dari)\\b|$)`, "i"))?.[1];
  return titleName(match);
}

function receivableBorrower(lower: string): string | undefined {
  const afterTo = lenderFrom(lower);
  if (afterTo) return afterTo;
  const afterKasihPinjam = lower.match(new RegExp(`\\b(?:kasih\\s+pinjam|meminjamkan)\\s+([a-z][a-z .'-]*?)(?=\\s+${AMOUNT_START}\\b|$)`, "i"))?.[1];
  return titleName(afterKasihPinjam) ?? subjectBefore(lower, LOAN_VERB);
}

export function parseVoiceTransaction(transcript: string): VoiceTransactionDraft {
  const clean = transcript.trim().replace(/\s+/g, " ");
  const lower = clean.toLowerCase();
  const amount = parseIndonesianAmount(clean);
  const selfPrefix = /^(?:(?:gue|gw|gua|aku|saya|abdi)\s+)?/;
  const selfDebtPayment = new RegExp(`^${selfPrefix.source}(?:(?:tadi|baru)\\s+)?(?:bayar(?:in)?\\s+(?:utang|hutang)|lunasin\\s+(?:utang|hutang)|melunasi\\s+(?:utang|hutang)|cicil\\s+(?:utang|hutang)|nyicil\\s+(?:utang|hutang)|angsur\\s+(?:utang|hutang)|balikin\\s+(?:duit|uang)|kembalikan\\s+uang|pulangin\\s+(?:duit|uang)|setor\\s+utang|bayar\\s+pinjaman\\s+ke|bayar\\s+kasbon)\\b`, "i").test(lower) && /\b(?:ke|sama|buat|untuk)\s+[a-z]/i.test(lower);
  const borrower = repaymentBorrower(lower);
  const thirdPartyPays = Boolean(borrower && new RegExp(`^\\s*[a-z].*?\\b${REPAYMENT_VERB}\\b`, "i").test(lower));
  const ownLoan = new RegExp(`^${selfPrefix.source}(?:baru\\s+)?(?:ngutang|minjam|pinjam)\\s+(?:(?:duit|uang)\\s+)?(?:ke|sama|dari)\\s+`, "i").test(lower);
  const passiveTopup = /\b(ditopupin|di\s+top\s*up|ditransferin|di\s+transfer|dikirimin\s+saldo|diisiin)\b/.test(lower);
  const activeTopup = /\b(top\s*up|topup|isi\s+saldo|ngisi\s+saldo|isi\s+(?:dana|gopay|ovo|shopeepay))\b/.test(lower) && !passiveTopup;
  const loan = /\b(pinjam|minjam|minjem|minjemin|pinjemin|meminjamkan|dipinjam|dipinjem|kasih\s+pinjam|piutang|utang|ngutang|hutang|talangin|nalangin|kasbon)\b/.test(lower);
  const withdrawal = /\b(narik|tarik(?:\s+tunai)?|ambil\s+(?:duit|uang)|cairin|gesek\s+tunai|naik\s+(?:duit|uang))\b/.test(lower);
  const deposit = /\b(setor(?:\s+tunai)?|nabung\s+ke)\b/.test(lower);
  const category = CATEGORY_RULES.find((rule) => rule.words.some((word) => lower.includes(word)))?.category ?? "Lainnya";

  if (selfDebtPayment) {
    const lender = lenderFrom(lower);
    return { amount, type: "expense", category: "Hutang", note: lender ? `Bayar Hutang - ${lender}` : "Bayar Hutang", intent: "transaction" };
  }
  if (thirdPartyPays) return { amount, type: "income", category: "Piutang", note: clean, intent: "receivable_repayment", borrower };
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
