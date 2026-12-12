import { Receivable } from "../types/models";
import { getDatabase } from "./client";
import { notifyTransactionsChanged } from "./transactions";

export async function getAllReceivables(): Promise<Receivable[]> {
  const db = await getDatabase();
  return db.getAllAsync<Receivable>(
    `SELECT 
      r.*,
      p.name AS source_pocket_name,
      p.logo_key AS source_pocket_logo_key
     FROM receivables r
     LEFT JOIN pockets p ON r.source_pocket_id = p.id
     ORDER BY r.created_at DESC, r.id DESC`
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
     WHERE status != 'paid'`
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
  const active = (await getAllReceivables()).filter((item) => item.status !== "paid");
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

export async function createReceivable(
  input: CreateReceivableInput
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const amount = Math.max(0, Math.round(input.amount));
  let insertedId = 0;

  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO receivables 
        (borrower_name, amount, paid_amount, source_pocket_id, due_date, status, note, created_at)
       VALUES (?, ?, 0, ?, ?, 'unpaid', ?, ?)`,
      [
        input.borrower_name.trim(),
        amount,
        input.source_pocket_id,
        input.due_date || null,
        input.note?.trim() || null,
        now,
      ]
    );
    insertedId = res.lastInsertRowId;

    // Deduct from source pocket & record in transactions for full audit trail
    await db.runAsync(
      "UPDATE pockets SET balance = balance - ? WHERE id = ?",
      [amount, input.source_pocket_id]
    );

    const countRow = await db.getFirstAsync<{ maxId: number | null }>(
      "SELECT MAX(id) as maxId FROM transactions"
    );
    const nextNum = (countRow?.maxId ?? 0) + 1;
    const refCode = `ZNF-${String(nextNum).padStart(4, "0")}`;

    await db.runAsync(
      `INSERT INTO transactions
        (ref_code, type, amount, pocket_id, target_pocket_id, category, note, receipt_uri, transaction_date, created_at)
       VALUES (?, 'expense', ?, ?, NULL, 'Piutang', ?, NULL, ?, ?)`,
      [
        refCode,
        amount,
        input.source_pocket_id,
        `Pinjaman - ${input.borrower_name.trim()}`,
        now,
        now,
      ]
    );
  });

  notifyTransactionsChanged();
  return insertedId;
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

    await db.runAsync(
      "UPDATE receivables SET paid_amount = ?, status = ? WHERE id = ?",
      [newPaid, newStatus, item.id]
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
       VALUES (?, 'income', ?, ?, NULL, 'Piutang', ?, NULL, ?, ?)`,
      [
        refCode,
        actualPay,
        input.target_pocket_id,
        `Pelunasan - ${item.borrower_name}`,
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
    "UPDATE receivables SET paid_amount = ?, status = ? WHERE id = ?",
    [input.previous_paid_amount, input.previous_status, input.receivable_id]
  );
}

export async function deleteReceivable(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM receivables WHERE id = ?", [id]);
  notifyTransactionsChanged();
}
