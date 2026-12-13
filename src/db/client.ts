import * as SQLite from "expo-sqlite";

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const DEFAULT_CATEGORIES = [
  { name: "Makan", type: "expense", icon_name: "utensils" },
  { name: "Jajan", type: "expense", icon_name: "coffee" },
  { name: "Bensin", type: "expense", icon_name: "fuel" },
  { name: "Ongkos", type: "expense", icon_name: "bus" },
  { name: "Tagihan", type: "expense", icon_name: "receipt" },
  { name: "Lainnya", type: "expense", icon_name: "circle-ellipsis" },
  { name: "Gaji", type: "income", icon_name: "briefcase" },
  { name: "Uang Saku", type: "income", icon_name: "wallet" },
  { name: "Bonus", type: "income", icon_name: "gift" },
  { name: "Lainnya", type: "income", icon_name: "circle-ellipsis" },
] as const;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync("zanfin.db");
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS pockets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'ewallet',
        logo_key TEXT NOT NULL DEFAULT 'other',
        color_hex TEXT NOT NULL DEFAULT '#0F172A',
        balance INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ref_code TEXT NOT NULL,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        pocket_id INTEGER NOT NULL,
        target_pocket_id INTEGER,
        category TEXT NOT NULL,
        note TEXT,
        receipt_uri TEXT,
        transaction_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (pocket_id) REFERENCES pockets(id) ON DELETE CASCADE,
        FOREIGN KEY (target_pocket_id) REFERENCES pockets(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS receivables (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        borrower_name TEXT NOT NULL,
        amount INTEGER NOT NULL,
        paid_amount INTEGER NOT NULL DEFAULT 0,
        source_pocket_id INTEGER NOT NULL,
        due_date TEXT,
        status TEXT NOT NULL DEFAULT 'unpaid',
        note TEXT,
        created_at TEXT NOT NULL,
        settled_at TEXT,
        origin_transaction_id INTEGER,
        kind TEXT NOT NULL DEFAULT 'receivable',
        FOREIGN KEY (source_pocket_id) REFERENCES pockets(id) ON DELETE CASCADE,
        FOREIGN KEY (origin_transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        icon_name TEXT NOT NULL DEFAULT 'circle-ellipsis'
      );
    `);

    const receivableColumns = await db.getAllAsync<{ name: string }>(
      "PRAGMA table_info(receivables)"
    );
    if (!receivableColumns.some((column) => column.name === "settled_at")) {
      await db.execAsync("ALTER TABLE receivables ADD COLUMN settled_at TEXT");
    }
    if (!receivableColumns.some((column) => column.name === "origin_transaction_id")) {
      await db.execAsync("ALTER TABLE receivables ADD COLUMN origin_transaction_id INTEGER");
    }
    if (!receivableColumns.some((column) => column.name === "kind")) {
      await db.execAsync("ALTER TABLE receivables ADD COLUMN kind TEXT NOT NULL DEFAULT 'receivable'");
    }

    const countRow = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) as count FROM categories"
    );
    if (!countRow || countRow.count === 0) {
      for (const cat of DEFAULT_CATEGORIES) {
        await db.runAsync(
          "INSERT INTO categories (name, type, icon_name) VALUES (?, ?, ?)",
          [cat.name, cat.type, cat.icon_name]
        );
      }
    }

    dbInstance = db;
    return db;
  })();

  return initPromise;
}

export async function resetAllDatabaseData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM transactions;
      DELETE FROM receivables;
      DELETE FROM pockets;
      DELETE FROM categories;
    `);
    for (const cat of DEFAULT_CATEGORIES) {
      await db.runAsync(
        "INSERT INTO categories (name, type, icon_name) VALUES (?, ?, ?)",
        [cat.name, cat.type, cat.icon_name]
      );
    }
  });
}

export interface BackupPayload {
  exportedAt?: string;
  app?: string;
  userName?: string;
  pockets: Array<{
    id: number;
    name: string;
    type?: string;
    logo_key?: string;
    color_hex?: string;
    balance?: number;
    created_at?: string;
  }>;
  transactions: Array<{
    id?: number;
    ref_code?: string;
    type: string;
    amount: number;
    pocket_id: number;
    target_pocket_id?: number | null;
    category?: string;
    note?: string | null;
    receipt_uri?: string | null;
    transaction_date?: string;
    created_at?: string;
  }>;
  receivables?: Array<{
    id?: number;
    borrower_name: string;
    amount: number;
    paid_amount?: number;
    source_pocket_id: number;
    due_date?: string | null;
    status?: string;
    note?: string | null;
    created_at?: string;
    settled_at?: string | null;
    kind?: "receivable" | "personal_debt";
  }>;
  categories?: Array<{
    id?: number;
    name: string;
    type: string;
    icon_name?: string;
  }>;
}

export async function restoreDatabaseData(data: BackupPayload): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM transactions;
      DELETE FROM receivables;
      DELETE FROM pockets;
      DELETE FROM categories;
    `);

    const validPocketIds = new Set<number>();

    for (const pocket of data.pockets) {
      if (typeof pocket.id === "number") {
        await db.runAsync(
          `INSERT INTO pockets (id, name, type, logo_key, color_hex, balance, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            pocket.id,
            pocket.name || "Kantong",
            pocket.type || "ewallet",
            pocket.logo_key || "other",
            pocket.color_hex || "#0F172A",
            Number(pocket.balance) || 0,
            pocket.created_at || now,
          ]
        );
        validPocketIds.add(pocket.id);
      } else {
        const res = await db.runAsync(
          `INSERT INTO pockets (name, type, logo_key, color_hex, balance, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            pocket.name || "Kantong",
            pocket.type || "ewallet",
            pocket.logo_key || "other",
            pocket.color_hex || "#0F172A",
            Number(pocket.balance) || 0,
            pocket.created_at || now,
          ]
        );
        validPocketIds.add(res.lastInsertRowId);
      }
    }

    for (const tx of data.transactions) {
      if (!validPocketIds.has(tx.pocket_id)) continue;
      const targetPocketId =
        tx.target_pocket_id != null && validPocketIds.has(tx.target_pocket_id)
          ? tx.target_pocket_id
          : null;

      await db.runAsync(
        `INSERT INTO transactions (
          ${typeof tx.id === "number" ? "id, " : ""}ref_code, type, amount, pocket_id, target_pocket_id, category, note, receipt_uri, transaction_date, created_at
        ) VALUES (${typeof tx.id === "number" ? "?, " : ""}?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ...(typeof tx.id === "number" ? [tx.id] : []),
          tx.ref_code || `ZF-${Date.now()}`,
          tx.type || "expense",
          Number(tx.amount) || 0,
          tx.pocket_id,
          targetPocketId,
          tx.category || "Lainnya",
          tx.note ?? null,
          tx.receipt_uri ?? null,
          tx.transaction_date || now,
          tx.created_at || now,
        ]
      );
    }

    if (Array.isArray(data.receivables)) {
      for (const rec of data.receivables) {
        if (!validPocketIds.has(rec.source_pocket_id)) continue;
        await db.runAsync(
          `INSERT INTO receivables (
            ${typeof rec.id === "number" ? "id, " : ""}borrower_name, amount, paid_amount, source_pocket_id, due_date, status, note, created_at, settled_at, kind
          ) VALUES (${typeof rec.id === "number" ? "?, " : ""}?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ...(typeof rec.id === "number" ? [rec.id] : []),
            rec.borrower_name || "Tanpa Nama",
            Number(rec.amount) || 0,
            Number(rec.paid_amount) || 0,
            rec.source_pocket_id,
            rec.due_date ?? null,
            rec.status || "unpaid",
            rec.note ?? null,
            rec.created_at || now,
            rec.settled_at ?? null,
            rec.kind === "personal_debt" ? "personal_debt" : "receivable",
          ]
        );
      }
    }

    if (Array.isArray(data.categories) && data.categories.length > 0) {
      for (const cat of data.categories) {
        await db.runAsync(
          `INSERT INTO categories (${typeof cat.id === "number" ? "id, " : ""}name, type, icon_name)
           VALUES (${typeof cat.id === "number" ? "?, " : ""}?, ?, ?)`,
          [
            ...(typeof cat.id === "number" ? [cat.id] : []),
            cat.name || "Lainnya",
            cat.type === "income" ? "income" : "expense",
            cat.icon_name || "circle-ellipsis",
          ]
        );
      }
    } else {
      for (const cat of DEFAULT_CATEGORIES) {
        await db.runAsync(
          "INSERT INTO categories (name, type, icon_name) VALUES (?, ?, ?)",
          [cat.name, cat.type, cat.icon_name]
        );
      }
    }
  });
}
