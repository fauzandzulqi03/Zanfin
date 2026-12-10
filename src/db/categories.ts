import { Category } from "../types/models";
import { getDatabase } from "./client";

let cachedAllCategories: Category[] | null = null;

export function invalidateCategoriesCache(): void {
  cachedAllCategories = null;
}

export function getCachedCategories(
  type?: "income" | "expense"
): Category[] {
  if (!cachedAllCategories) return [];
  if (!type) return cachedAllCategories;
  return cachedAllCategories.filter((c) => c.type === type);
}

export async function getCategories(
  type?: "income" | "expense"
): Promise<Category[]> {
  const db = await getDatabase();
  if (type) {
    const rows = await db.getAllAsync<Category>(
      "SELECT * FROM categories WHERE type = ? ORDER BY id ASC",
      [type]
    );
    if (cachedAllCategories) {
      const other = cachedAllCategories.filter((c) => c.type !== type);
      cachedAllCategories =
        type === "expense" ? [...rows, ...other] : [...other, ...rows];
    }
    return rows;
  }
  const rows = await db.getAllAsync<Category>(
    "SELECT * FROM categories ORDER BY id ASC"
  );
  cachedAllCategories = rows;
  return rows;
}

export async function createCategory(
  name: string,
  type: "income" | "expense",
  iconName = "circle-ellipsis"
): Promise<number> {
  const db = await getDatabase();
  const res = await db.runAsync(
    "INSERT INTO categories (name, type, icon_name) VALUES (?, ?, ?)",
    [name.trim(), type, iconName]
  );
  invalidateCategoriesCache();
  return res.lastInsertRowId;
}

export async function deleteCategory(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM categories WHERE id = ?", [id]);
  invalidateCategoriesCache();
}
