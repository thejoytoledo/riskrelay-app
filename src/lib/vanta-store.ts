import { useSyncExternalStore } from "react";
import type { Vendor } from "./risk";

export interface LiveVendor {
  name: string; state: string | null; website: string | null; category: string | null;
  inherent: string | null; residual: string | null; renewal: string | null; contractStart: string | null;
  services: string | null; contactName: string | null; contactEmail: string | null; notes: string | null;
}
export interface VantaSnapshot { pulledAt: string; vendors: LiveVendor[] }
const KEY = "chainsight-vanta-live";
const subs = new Set<() => void>();
let cache: VantaSnapshot | null | undefined;
function read(): VantaSnapshot | null {
  if (cache !== undefined) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { cache = null; }
  return cache ?? null;
}
export function saveVantaSnapshot(s: VantaSnapshot) { cache = s; localStorage.setItem(KEY, JSON.stringify(s)); subs.forEach((f) => f()); }
export function useVantaSnapshot() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => null);
}

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
/** Fields where Vanta now differs from the app's data for this vendor. */
export function vantaDifferences(v: Vendor, live: LiveVendor | undefined): { field: string; app: string; vanta: string }[] {
  if (!live) return [];
  const rows: [string, string | null, string | null][] = [
    ["Risk before checks", v.inherent, live.inherent],
    ["Risk after checks", v.residual, live.residual],
    ["Contract start", iso(v.contractStart), live.contractStart],
    ["Contract renewal", iso(v.renewal), live.renewal],
    ["Category", v.category, live.category],
    ["Services", v.services, live.services],
  ];
  return rows.filter(([, a, b]) => b !== null && (a ?? "") !== b).map(([field, a, b]) => ({ field, app: a ?? "—", vanta: b! }));
}
