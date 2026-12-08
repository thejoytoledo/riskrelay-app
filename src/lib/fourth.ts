import rows from "@/data/subprocessors.json";
import webRows from "@/data/web_subprocessors.json";
import { tierWeight } from "@/lib/risk";

export interface SubRow { vendor: string; vendor_state: string; inherent_risk: string; subprocessor: string }

/** Normalize legal-entity punctuation/suffixes so "OpenAI, LLC" == "OpenAI, L.L.C.". Parentheticals are kept (distinct services). */
export function normalizeName(s: string) {
  return s
    .toLowerCase()
    .replace(/[.,]/g, "")
    .replace(/\b(llc|inc|ltd|limited|corp|corporation|co)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface WebRow { vendor: string; subprocessor: string; source_url: string; confidence_or_note: string }
export type SubSource = "vanta" | "web" | null;
export interface VendorSubs {
  vendor: string; state: string; risk: string; hasData: boolean; subs: string[];
  source: SubSource; sourceUrl: string | null; note: string | null; partial: boolean;
}
/** Lists the user confirmed as partial, in addition to any whose source note says "partial". */
export const KNOWN_PARTIAL = ["Entra (Office 365)", "Slack"];
export interface SharedSub { key: string; name: string; vendors: string[]; count: number; concentration: number }

export function buildFourthParty(data: SubRow[] = rows as SubRow[], directVendors: string[] = [], web: WebRow[] = webRows as WebRow[]) {
  const byVendor = new Map<string, VendorSubs>();
  const bySub = new Map<string, { names: Set<string>; vendors: Set<string> }>();
  for (const r of data) {
    const v = byVendor.get(r.vendor) ?? { vendor: r.vendor, state: r.vendor_state, risk: r.inherent_risk, hasData: false, subs: [], source: null, sourceUrl: null, note: null, partial: false } as VendorSubs;
    byVendor.set(r.vendor, v);
    const name = r.subprocessor?.trim();
    if (!name) continue;
    // A vendor listing its own entity is not a fourth party.
    if (normalizeName(name) === normalizeName(r.vendor)) continue;
    v.hasData = true;
    v.source = "vanta";
    v.subs.push(name);
    const k = normalizeName(name);
    const e = bySub.get(k) ?? { names: new Set(), vendors: new Set() };
    e.names.add(name);
    e.vendors.add(r.vendor);
    bySub.set(k, e);
  }
  // Fill gaps from the web research; Vanta data always wins where present.
  for (const r of web) {
    const v = byVendor.get(r.vendor);
    if (!v || v.source === "vanta") continue;
    v.note ??= r.confidence_or_note || null;
    v.sourceUrl ??= r.source_url || null;
    v.partial ||= KNOWN_PARTIAL.includes(r.vendor) || /partial/i.test(r.confidence_or_note ?? "");
    const name = r.subprocessor?.trim();
    if (!name || normalizeName(name) === normalizeName(r.vendor)) continue;
    v.hasData = true;
    v.source = "web";
    v.subs.push(name);
    const k = normalizeName(name);
    const e = bySub.get(k) ?? { names: new Set(), vendors: new Set() };
    e.names.add(name);
    e.vendors.add(r.vendor);
    bySub.set(k, e);
  }
  const risk = (n: string) => byVendor.get(n)?.risk ?? "UNSCORED";
  const shared: SharedSub[] = [...bySub.entries()]
    .filter(([, e]) => e.vendors.size > 1)
    .map(([key, e]) => {
      const vendors = [...e.vendors].sort();
      return { key, name: [...e.names][0]!, vendors, count: vendors.length, concentration: vendors.reduce((s, v) => s + tierWeight(risk(v)), 0) };
    })
    .sort((a, b) => b.count - a.count || b.concentration - a.concentration);
  const sharedKeys = new Set(shared.map((s) => s.key));
  const directKeys = new Map(directVendors.map((d) => [normalizeName(d), d]));
  /** Subprocessors that are also one of our own direct vendors. */
  const alsoDirect = [...bySub.entries()]
    .filter(([k]) => directKeys.has(k))
    .map(([k, e]) => ({ vendor: directKeys.get(k)!, via: [...e.vendors] }));
  const vendorsList = [...byVendor.values()].sort((a, b) => b.subs.length - a.subs.length || a.vendor.localeCompare(b.vendor));
  const unique = (v: VendorSubs) => v.subs.filter((s) => !sharedKeys.has(normalizeName(s)));
  return { vendors: vendorsList, shared, alsoDirect, unique, sharedKeys };
}
