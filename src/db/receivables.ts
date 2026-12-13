import { Receivable } from "../types/models";
import { getDatabase } from "./client";
import { notifyTransactionsChanged } from "./transactions";

export class InsufficientBalanceError extends Error {
  constructor(message = "Saldo tidak mencukupi untuk memberikan pinjaman ini") {
    super(message);
    this.name = "InsufficientBalanceError";
  }
}

export async function getAllReceivables(): Promise<Receivable[]> {
  const db = await getDatabase();
  return db.getAllAsync<Receivable>(
    `SELECT 
      r.*,
      p.name AS source_pocket_name,
      p.logo_key AS source_pocket_logo_key
     FROM receivables r
     LEFT JOIN pockets p ON r.source_pocket_id = p.id
     ORDER BY
       CASE WHEN r.status = 'paid' THEN 0 ELSE 1 END,
       CASE WHEN r.status = 'paid' THEN COALESCE(r.settled_at, r.created_at) END DESC,
       r.created_at DESC,
       r.id DESC`
  );
}

export async function getActiveReceivablesSummary(): Promise<{
  totalOutstanding: number;
  borrowerCount: number;
}> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    total: number | null;
    cnt: number | null;
  }>(
    `SELECT 
      SUM(amount - paid_amount) as total,
      COUNT(*) as cnt
     FROM receivables
     WHERE status != 'paid' AND COALESCE(kind, 'receivable') = 'receivable'`
  );
  return {
    totalOutstanding: Math.max(0, row?.total ?? 0),
    borrowerCount: row?.cnt ?? 0,
  };
}

const normalizeBorrowerName = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

/** Finds active receivable by main borrower name; legacy "Teman" rows may use note. */
export async function findActiveReceivableByBorrower(borrower: string): Promise<Receivable | null> {
  const normalized = normalizeBorrowerName(borrower);
  if (!normalized) return null;
  const active = (await getAllReceivables()).filter((item) => item.status !== "paid" && (item.kind ?? "receivable") === "receivable");
  return active.find((item) => normalizeBorrowerName(item.borrower_name) === normalized)
    ?? active.find((item) => normalizeBorrowerName(item.borrower_name) === "teman" && normalizeBorrowerName(item.note ?? "").includes(normalized))
    ?? null;
}

export interface CreateReceivableInput {
  borrower_name: string;
  amount: number;
  source_pocket_id: number;
  due_date?: string | null;
  note?: string | null;
}

export interface CreateReceivableResult {
  receivableId: number;
  transactionId: number;
}

export async function createReceivable(
  input: CreateReceivableInput
): Promise<CreateReceivableResult> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const amount = Math.max(0, Math.round(input.amount));
  let receivableId = 0;
  let transactionId = 0;
 
  const pocket = await db.getFirstAsync<{ balance: number }>(
    "SELECT balance FROM pockets WHERE id = ?",
    [input.source_pocket_id]
  );
  if (!pocket || pocket.balance < amount) {
    throw new InsufficientBalanceError();
  }

  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO receivables 
        (borrower_name, amount, paid_amount, source_pocket_id, due_date, status, note, created_at, kind)
       VALUES (?, ?, 0, ?, ?, 'unpaid', ?, ?, 'receivable')`,
      [
        input.borrower_name.trim(),
        amount,
        input.source_pocket_id,
        input.due_date || null,
        input.note?.trim() || null,
        now,
      ]
    );
    receivableId = res.lastInsertRowId;

    await db.runAsync(
      "UPDATE pockets SET balance = balance - ? WHERE id = ?",
      [amount, input.source_pocket_id]
    );

    const countRow = await db.getFirstAsync<{ maxId: number | null }>(
      "SELECT MAX(id) as maxId FROM transactions"
    );
    const nextNum = (countRow?.maxId ?? 0) + 1;
    const refCode = `ZNF-${String(nextNum).padStart(4, "0")}`;

    const transaction = await db.runAsync(
      `INSERT INTO transactions
        (ref_code, type, amount, pocket_id, target_pocket_id, category, note, receipt_uri, transaction_date, created_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?, NULL, ?, ?)`,
      [
        refCode,
        "expense",
        amount,
        input.source_pocket_id,
        "Piutang",
        `Pinjaman kepada - ${input.borrower_name.trim()}`, 
        now,
        now,
      ]
    );
    transactionId = transaction.lastInsertRowId;
    await db.runAsync(
      "UPDATE receivables SET origin_transaction_id = ? WHERE id = ?",
      [transactionId, receivableId]
    );
  });

  notifyTransactionsChanged();
  return { receivableId, transactionId };
}

export interface SettleReceivableInput {
  receivable_id: number;
  pay_amount: number;
  target_pocket_id: number;
}

export interface SettleReceivableResult {
  transactionId: number;
  actualPay: number;
  previousPaidAmount: number;
  previousStatus: string;
}

export async function settleReceivable(
  input: SettleReceivableInput
): Promise<SettleReceivableResult | null> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  let result: SettleReceivableResult | null = null;

  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync<Receivable>(
      "SELECT * FROM receivables WHERE id = ?",
      [input.receivable_id]
    );
    if (!item || item.status === "paid") return;

    const remaining = Math.max(0, item.amount - item.paid_amount);
    const actualPay = Math.min(remaining, Math.max(0, Math.round(input.pay_amount)));
    if (actualPay <= 0) return;
    const newPaid = item.paid_amount + actualPay;
    const newStatus = newPaid >= item.amount ? "paid" : "partial";
    const settledAt = newStatus === "paid" ? now : null;

    await db.runAsync(
      "UPDATE receivables SET paid_amount = ?, status = ?, settled_at = ? WHERE id = ?",
      [newPaid, newStatus, settledAt, item.id]
    );

    await db.runAsync(
      "UPDATE pockets SET balance = balance + ? WHERE id = ?",
      [actualPay, input.target_pocket_id]
    );

    const countRow = await db.getFirstAsync<{ maxId: number | null }>(
      "SELECT MAX(id) as maxId FROM transactions"
    );
    const nextNum = (countRow?.maxId ?? 0) + 1;
    const refCode = `ZNF-${String(nextNum).padStart(4, "0")}`;

    const transaction = await db.runAsync(
      `INSERT INTO transactions
        (ref_code, type, amount, pocket_id, target_pocket_id, category, note, receipt_uri, transaction_date, created_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?, NULL, ?, ?)`,
      [
        refCode,
        "income",
        actualPay,
        input.target_pocket_id,
        "Piutang",
        `Pelunasan dari - ${item.borrower_name}`, 
        now,
        now,
      ]
    );
    result = {
      transactionId: transaction.lastInsertRowId,
      actualPay,
      previousPaidAmount: item.paid_amount,
      previousStatus: item.status,
    };
  });
  notifyTransactionsChanged();
  return result;
}

export interface RestoreReceivableStateInput {
  receivable_id: number;
  previous_paid_amount: number;
  previous_status: string;
}

export async function restoreReceivableState(
  input: RestoreReceivableStateInput
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE receivables SET paid_amount = ?, status = ?, settled_at = CASE WHEN ? = 'paid' THEN settled_at ELSE NULL END WHERE id = ?",
    [input.previous_paid_amount, input.previous_status, input.previous_status, input.receivable_id]
  );
  notifyTransactionsChanged();
}

export async function deleteReceivable(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM receivables WHERE id = ?", [id]);
  notifyTransactionsChanged();
}
