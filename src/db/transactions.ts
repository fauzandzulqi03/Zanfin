import { DeviceEventEmitter, EmitterSubscription } from "react-native";
import { Transaction, TransactionType } from "../types/models";
import { parseTransactionLocalDate } from "../utils/statistics";
import { getDatabase } from "./client";
import { notifyPocketsChanged } from "./pockets";

const TRANSACTIONS_CHANGED_EVENT = "zanfin:transactions-changed";

export function notifyTransactionsChanged(): void {
  notifyPocketsChanged();
  DeviceEventEmitter.emit(TRANSACTIONS_CHANGED_EVENT);
}

export function subscribeTransactionsChanged(listener: () => void): EmitterSubscription {
  return DeviceEventEmitter.addListener(TRANSACTIONS_CHANGED_EVENT, listener);
}

const BASE_SELECT = `
  SELECT 
    t.*,
    p.name AS pocket_name,
    p.logo_key AS pocket_logo_key,
    tp.name AS target_pocket_name
  FROM transactions t
  LEFT JOIN pockets p ON t.pocket_id = p.id
  LEFT JOIN pockets tp ON t.target_pocket_id = tp.id
`;

export async function getRecentTransactions(limit = 5): Promise<Transaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<Transaction>(
    `${BASE_SELECT} ORDER BY t.transaction_date DESC, t.id DESC LIMIT ?`,
    [limit]
  );
}

export async function getAllTransactions(): Promise<Transaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<Transaction>(
    `${BASE_SELECT} ORDER BY t.transaction_date DESC, t.id DESC`
  );
}

export async function getPureExpenseTransactionsSince(
  startIso: string
): Promise<Transaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<Transaction>(
    `${BASE_SELECT}
     WHERE t.type = 'expense'
       AND t.id NOT IN (
         SELECT origin_transaction_id
         FROM receivables
         WHERE origin_transaction_id IS NOT NULL
       )
       AND datetime(t.transaction_date) >= datetime(?, '-1 day')
     ORDER BY t.transaction_date ASC, t.id ASC`,
    [startIso]
  );
}

export async function getTransactionById(id: number): Promise<Transaction | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Transaction>(`${BASE_SELECT} WHERE t.id = ?`, [id]);
}

export async function getMonthlyCashflow(): Promise<{
  income: number;
  expense: number;
}> {
  const db = await getDatabase();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthStartIso = new Date(
    currentYear,
    currentMonth,
    1,
    0,
    0,
    0,
    0
  ).toISOString();
  const nextMonthStartIso = new Date(
    currentYear,
    currentMonth + 1,
    1,
    0,
    0,
    0,
    0
  ).toISOString();

  const rows = await db.getAllAsync<{
    type: string;
    amount: number;
    transaction_date: string;
  }>(
    `SELECT type, amount, transaction_date
     FROM transactions
     WHERE type IN ('income', 'expense')
       AND datetime(transaction_date) >= datetime(?, '-1 day')
       AND datetime(transaction_date) <= datetime(?, '+1 day')`,
    [monthStartIso, nextMonthStartIso]
  );

  let income = 0;
  let expense = 0;
  for (const row of rows) {
    const localDate = parseTransactionLocalDate(row.transaction_date);
    if (!localDate) continue;
    if (
      localDate.getFullYear() !== currentYear ||
      localDate.getMonth() !== currentMonth
    ) {
      continue;
    }
    if (row.type === "income") income += row.amount ?? 0;
    if (row.type === "expense") expense += row.amount ?? 0;
  }
  return { income, expense };
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount: number;
  pocket_id: number;
  target_pocket_id?: number | null;
  category: string;
  note?: string | null;
  receipt_uri?: string | null;
  transaction_date?: string;
}

export async function createTransaction(
  input: CreateTransactionInput
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const txDate = input.transaction_date || now;
  const amount = Math.max(0, Math.round(input.amount));

  let insertedId = 0;

  await db.withTransactionAsync(async () => {
    const countRow = await db.getFirstAsync<{ maxId: number | null }>(
      "SELECT MAX(id) as maxId FROM transactions"
    );
    const nextNum = (countRow?.maxId ?? 0) + 1;
    const refCode = `ZNF-${String(nextNum).padStart(4, "0")}`;

    const res = await db.runAsync(
      `INSERT INTO transactions 
        (ref_code, type, amount, pocket_id, target_pocket_id, category, note, receipt_uri, transaction_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        refCode,
        input.type,
        amount,
        input.pocket_id,
        input.type === "transfer" ? (input.target_pocket_id ?? null) : null,
        input.category,
        input.note?.trim() || null,
        input.receipt_uri || null,
        txDate,
        now,
      ]
    );
    insertedId = res.lastInsertRowId;

    if (input.type === "income") {
      await db.runAsync(
        "UPDATE pockets SET balance = balance + ? WHERE id = ?",
        [amount, input.pocket_id]
      );
    } else if (input.type === "expense") {
      await db.runAsync(
        "UPDATE pockets SET balance = balance - ? WHERE id = ?",
        [amount, input.pocket_id]
      );
    } else if (input.type === "transfer" && input.target_pocket_id) {
      await db.runAsync(
        "UPDATE pockets SET balance = balance - ? WHERE id = ?",
        [amount, input.pocket_id]
      );
      await db.runAsync(
        "UPDATE pockets SET balance = balance + ? WHERE id = ?",
        [amount, input.target_pocket_id]
      );
    }
  });

  notifyTransactionsChanged();
  return insertedId;
}

export async function updateTransaction(
  id: number,
  input: CreateTransactionInput
): Promise<void> {
  const db = await getDatabase();
  const amount = Math.max(0, Math.round(input.amount));
  const transactionDate = input.transaction_date || new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const previous = await db.getFirstAsync<Transaction>(
      "SELECT * FROM transactions WHERE id = ?",
      [id]
    );
    if (!previous) throw new Error("Transaksi tidak ditemukan");

    if (previous.type === "income") {
      await db.runAsync("UPDATE pockets SET balance = balance - ? WHERE id = ?", [previous.amount, previous.pocket_id]);
    } else if (previous.type === "expense") {
      await db.runAsync("UPDATE pockets SET balance = balance + ? WHERE id = ?", [previous.amount, previous.pocket_id]);
    } else if (previous.type === "transfer" && previous.target_pocket_id) {
      await db.runAsync("UPDATE pockets SET balance = balance + ? WHERE id = ?", [previous.amount, previous.pocket_id]);
      await db.runAsync("UPDATE pockets SET balance = balance - ? WHERE id = ?", [previous.amount, previous.target_pocket_id]);
    }

    await db.runAsync(
      `UPDATE transactions SET type = ?, amount = ?, pocket_id = ?, target_pocket_id = ?, category = ?, note = ?, receipt_uri = ?, transaction_date = ? WHERE id = ?`,
      [input.type, amount, input.pocket_id, input.type === "transfer" ? (input.target_pocket_id ?? null) : null, input.category, input.note?.trim() || null, input.receipt_uri || null, transactionDate, id]
    );

    if (input.type === "income") {
      await db.runAsync("UPDATE pockets SET balance = balance + ? WHERE id = ?", [amount, input.pocket_id]);
    } else if (input.type === "expense") {
      await db.runAsync("UPDATE pockets SET balance = balance - ? WHERE id = ?", [amount, input.pocket_id]);
    } else if (input.type === "transfer" && input.target_pocket_id) {
      await db.runAsync("UPDATE pockets SET balance = balance - ? WHERE id = ?", [amount, input.pocket_id]);
      await db.runAsync("UPDATE pockets SET balance = balance + ? WHERE id = ?", [amount, input.target_pocket_id]);
    }
  });
  notifyTransactionsChanged();
}

export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<Transaction>(
      "SELECT * FROM transactions WHERE id = ?",
      [id]
    );
    if (!tx) return;

    if (tx.type === "income") {
      await db.runAsync(
        "UPDATE pockets SET balance = balance - ? WHERE id = ?",
        [tx.amount, tx.pocket_id]
      );
    } else if (tx.type === "expense") {
      await db.runAsync(
        "UPDATE pockets SET balance = balance + ? WHERE id = ?",
        [tx.amount, tx.pocket_id]
      );
    } else if (tx.type === "transfer" && tx.target_pocket_id) {
      await db.runAsync(
        "UPDATE pockets SET balance = balance + ? WHERE id = ?",
        [tx.amount, tx.pocket_id]
      );
      await db.runAsync(
        "UPDATE pockets SET balance = balance - ? WHERE id = ?",
        [tx.amount, tx.target_pocket_id]
      );
    }

    await db.runAsync("DELETE FROM transactions WHERE id = ?", [id]);
  });
  notifyTransactionsChanged();
}
