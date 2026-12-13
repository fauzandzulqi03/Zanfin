export type PocketType = "cash" | "ewallet" | "bank";

export type LogoKey =
  | "dana"
  | "gopay"
  | "ovo"
  | "shopeepay"
  | "bca"
  | "bri"
  | "mandiri"
  | "bni"
  | "bjb"
  | "bsi"
  | "seabank"
  | "jago"
  | "cash"
  | "bank"
  | "other";

export interface Pocket {
  id: number;
  name: string;
  type: PocketType;
  logo_key: LogoKey;
  color_hex: string;
  balance: number;
  created_at: string;
}

export type TransactionType = "income" | "expense" | "transfer";

export interface Transaction {
  id: number;
  ref_code: string;
  type: TransactionType;
  amount: number;
  pocket_id: number;
  target_pocket_id: number | null;
  category: string;
  note: string | null;
  receipt_uri: string | null;
  transaction_date: string;
  created_at: string;
  pocket_name?: string;
  pocket_logo_key?: LogoKey;
  target_pocket_name?: string | null;
}

export type ReceivableStatus = "unpaid" | "partial" | "paid";

export type DebtKind = "receivable" | "personal_debt";

export interface Receivable {
  id: number;
  borrower_name: string;
  kind?: DebtKind;
  amount: number;
  paid_amount: number;
  source_pocket_id: number;
  due_date: string | null;
  status: ReceivableStatus;
  note: string | null;
  created_at: string;
  settled_at?: string | null;
  origin_transaction_id?: number | null;
  source_pocket_name?: string;
  source_pocket_logo_key?: LogoKey;
}

export interface Category {
  id: number;
  name: string;
  type: "income" | "expense";
  icon_name: string;
}
