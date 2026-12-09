import { Category } from "../types/models";
import { getDatabase } from "./client";

export async function getCategories(
  type?: "income" | "expense"
): Promise<Category[]> {
  const db = await getDatabase();
  if (type) {
    return db.getAllAsync<Category>(
      "SELECT * FROM categories WHERE type = ? ORDER BY id ASC",
      [type]
    );
  }
  return db.getAllAsync<Category>("SELECT * FROM categories ORDER BY id ASC");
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
  return res.lastInsertRowId;
}

export async function deleteCategory(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM categories WHERE id = ?", [id]);
}
