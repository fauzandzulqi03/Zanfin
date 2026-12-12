import { DeviceEventEmitter, EmitterSubscription } from "react-native";
import { LogoKey, Pocket, PocketType } from "../types/models";
import { getDatabase } from "./client";

const POCKETS_CHANGED_EVENT = "zanfin:pockets-changed";
let cachedPockets: Pocket[] | null = null;

export function invalidatePocketsCache(): void {
  cachedPockets = null;
}

export function notifyPocketsChanged(): void {
  invalidatePocketsCache();
  DeviceEventEmitter.emit(POCKETS_CHANGED_EVENT);
}

export function subscribePocketsChanged(listener: () => void): EmitterSubscription {
  return DeviceEventEmitter.addListener(POCKETS_CHANGED_EVENT, listener);
}

export function getCachedPockets(): Pocket[] {
  return cachedPockets ?? [];
}

export async function getAllPockets(): Promise<Pocket[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Pocket>(
    "SELECT * FROM pockets ORDER BY id ASC"
  );
  cachedPockets = rows;
  return rows;
}

export async function getTotalBalance(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number | null }>(
    "SELECT SUM(balance) as total FROM pockets"
  );
  return row?.total ?? 0;
}

export interface CreatePocketInput {
  name: string;
  type: PocketType;
  logo_key: LogoKey;
  color_hex: string;
  balance: number;
}

export async function createPocket(input: CreatePocketInput): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    "INSERT INTO pockets (name, type, logo_key, color_hex, balance, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      input.name.trim(),
      input.type,
      input.logo_key,
      input.color_hex,
      Math.max(0, Math.round(input.balance)),
      now,
    ]
  );
  notifyPocketsChanged();
  return result.lastInsertRowId;
}

export interface UpdatePocketInput {
  id: number;
  name: string;
  type: PocketType;
  logo_key: LogoKey;
  color_hex: string;
  balance: number;
}

export async function updatePocket(input: UpdatePocketInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE pockets SET name = ?, type = ?, logo_key = ?, color_hex = ?, balance = ? WHERE id = ?",
    [
      input.name.trim(),
      input.type,
      input.logo_key,
      input.color_hex,
      Math.max(0, Math.round(input.balance)),
      input.id,
    ]
  );
  notifyPocketsChanged();
}

export async function deletePocket(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM pockets WHERE id = ?", [id]);
  notifyPocketsChanged();
}
