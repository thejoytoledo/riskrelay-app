import { useSyncExternalStore } from "react";
import type { KevItem } from "./kev";

export interface KevScan { scannedAt: string; results: Record<string, KevItem[]> }
const KEY = "chainsight-kev";
const subs = new Set<() => void>();
let cache: KevScan | null | undefined;

function read(): KevScan | null {
  if (cache !== undefined) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { cache = null; }
  return cache ?? null;
}
export function saveKev(s: KevScan) {
  cache = s;
  localStorage.setItem(KEY, JSON.stringify(s));
  subs.forEach((f) => f());
}
export function useKev() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => null);
}
