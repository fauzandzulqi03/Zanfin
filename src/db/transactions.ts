import { DeviceEventEmitter, EmitterSubscription } from "react-native";
import { Transaction, TransactionType } from "../types/models";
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
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const rows = await db.getAllAsync<{ type: string; total: number }>(
    `SELECT type, SUM(amount) as total
     FROM transactions
     WHERE substr(transaction_date, 1, 7) = ?
       AND type IN ('income', 'expense')
     GROUP BY type`,
    [monthPrefix]
  );

  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.type === "income") income = r.total ?? 0;
    if (r.type === "expense") expense = r.total ?? 0;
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
