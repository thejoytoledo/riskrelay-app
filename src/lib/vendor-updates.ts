import { useSyncExternalStore } from "react";
import { daysBetween, EVIDENCE_MAX_AGE_DAYS, evidence as baseEvidence, parseDate, TODAY, tierWeight, vendors, type Evidence, type Vendor } from "./risk";

export const ASSESSMENT_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "DUE_SOON", "COMPLETE"] as const;
export const EVIDENCE_TYPES = ["SOC 2 Type II", "SOC 2 Type I", "ISO 27001 certificate", "Bridge letter", "Penetration test", "Security questionnaire"] as const;

export interface AddedEvidence { type: string; document: string; periodEnd: string; addedAt: string; addedBy: string }
export interface VendorUpdate { securityOwner?: string; businessOwner?: string; status?: string; evidence?: AddedEvidence[]; updatedAt?: string }
export type Updates = Record<string, VendorUpdate>;

/** Apply in-browser edits on top of the spreadsheet vendor. */
export function applyVendorUpdate(v: Vendor, u?: VendorUpdate): Vendor {
  if (!u) return v;
  return { ...v, securityOwner: u.securityOwner || v.securityOwner, businessOwner: u.businessOwner || v.businessOwner, status: u.status || v.status };
}

/** Spreadsheet evidence plus anything added in the app; same staleness rule (period end older than the limit). */
export function evidenceFor(v: Vendor, u?: VendorUpdate, base: Evidence[] = baseEvidence): Evidence[] {
  const added: Evidence[] = (u?.evidence ?? []).map((a) => {
    const periodEnd = /^\d{4}-\d{2}-\d{2}$/.test(a.periodEnd) ? new Date(a.periodEnd + "T00:00:00Z") : parseDate(a.periodEnd);
    const ageDays = periodEnd ? daysBetween(periodEnd, TODAY) : null;
    return { vendorId: v.id, vendor: v.name, document: a.document || `${a.type} (added in app)`, type: a.type, uploaded: new Date(a.addedAt), uploadedBy: a.addedBy || "You", periodEnd, ageDays, stale: ageDays === null || ageDays > EVIDENCE_MAX_AGE_DAYS };
  });
  return [...base.filter((e) => e.vendorId === v.id), ...added];
}

export type EvidenceIssue = { vendor: Vendor; kind: "Stale" | "Missing"; detail: string; latest: Evidence | null };

/** Vendors whose newest evidence is stale, or high/critical vendors with none. A fresh upload clears the issue. */
export function evidenceIssues(updates: Updates = {}): EvidenceIssue[] {
  const out: EvidenceIssue[] = [];
  for (const raw of vendors) {
    const v = applyVendorUpdate(raw, updates[raw.id]);
    const ev = evidenceFor(v, updates[v.id]);
    const latest = [...ev].sort((a, b) => (b.periodEnd?.getTime() ?? 0) - (a.periodEnd?.getTime() ?? 0))[0] ?? null;
    if (latest && latest.stale) out.push({ vendor: v, kind: "Stale", detail: `${latest.type} period ended ${latest.ageDays} days ago (limit ${EVIDENCE_MAX_AGE_DAYS})`, latest });
    else if (!latest && tierWeight(v.inherent) >= 3) out.push({ vendor: v, kind: "Missing", detail: `${v.inherent.toLowerCase()} risk vendor with no report on file`, latest: null });
  }
  return out.sort((a, b) => (a.kind === b.kind ? b.vendor.exposure - a.vendor.exposure : a.kind === "Stale" ? -1 : 1));
}

const KEY = "chainsight-vendor-updates";
const subs = new Set<() => void>();
let cache: Updates | undefined;
const EMPTY: Updates = {};
function read(): Updates {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Updates; } catch { cache = {}; }
  return cache;
}
export function saveVendorUpdate(id: string, patch: VendorUpdate) {
  const all = { ...read() };
  all[id] = { ...all[id], ...patch, updatedAt: new Date().toISOString() };
  cache = all;
  localStorage.setItem(KEY, JSON.stringify(all));
  subs.forEach((f) => f());
}
export function useVendorUpdates(): Updates {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => EMPTY);
}

// ---- Vendor change events (e.g. a newly announced subprocessor) that trigger a review ----
export interface ChangeEvent { id: string; vendorId: string; kind: "New subprocessor"; detail: string; at: string }
/** Each change becomes an urgent review for the vendor, plus a follow-up check for every vendor that relies on it. */
export function changeTriggers(events: ChangeEvent[], radius: (name: string) => Map<string, number>) {
  const out: { vendorId: string; vendor: string; kind: string; detail: string; severity: "high" | "medium"; eventId: string }[] = [];
  for (const e of events) {
    const v = vendors.find((x) => x.id === e.vendorId);
    if (!v) continue;
    out.push({ vendorId: v.id, vendor: v.name, kind: "New subprocessor", detail: e.detail, severity: "high", eventId: e.id });
    for (const [name] of radius(v.name)) {
      const d = vendors.find((x) => x.name === name)!;
      out.push({ vendorId: d.id, vendor: d.name, kind: "Upstream change", detail: `${v.name} added a subprocessor — check whether your data reaches it`, severity: "medium", eventId: e.id });
    }
  }
  return out;
}
const EKEY = "chainsight-change-events";
const esubs = new Set<() => void>();
let ecache: ChangeEvent[] | undefined;
const NO_EVENTS: ChangeEvent[] = [];
function readEvents(): ChangeEvent[] {
  if (ecache) return ecache;
  try { ecache = JSON.parse(localStorage.getItem(EKEY) ?? "[]") as ChangeEvent[]; } catch { ecache = []; }
  return ecache;
}
function writeEvents(e: ChangeEvent[]) { ecache = e; localStorage.setItem(EKEY, JSON.stringify(e)); esubs.forEach((f) => f()); }
export function addChangeEvent(vendorId: string, subprocessor: string) {
  const e: ChangeEvent = { id: `${Date.now()}`, vendorId, kind: "New subprocessor", detail: `Added "${subprocessor}" as a new subprocessor`, at: new Date().toISOString() };
  writeEvents([...readEvents(), e]);
  return e;
}
export function clearChangeEvents() { writeEvents([]); }
export function useChangeEvents(): ChangeEvent[] {
  return useSyncExternalStore((f) => { esubs.add(f); return () => esubs.delete(f); }, readEvents, () => NO_EVENTS);
}
