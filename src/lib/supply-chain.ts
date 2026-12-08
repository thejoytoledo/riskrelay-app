import rels from "@/data/relationships.json";
import { evidence, vendors, type Vendor } from "./risk";
import { buildFourthParty } from "./fourth";

/** Vendor-to-vendor dependencies (from RiskRelay; assumed for the demo). source depends on target. */
export type Basis = "Listed" | "Assumed";
export interface Relationship {
  id: string; source: string; target: string; type: string; dataShared: string[]; permission: string;
  /** Listed = the source vendor names the target in its published subprocessor list; Assumed = demo assumption (RiskRelay). */
  basis: Basis; sourceLabel: string; sourceUrl: string | null;
}
const names = new Set(vendors.map((v) => v.name));

/** Merge assumed links with links proven by subprocessor lists. A listed link upgrades a matching assumed one. */
export function buildRelationships(assumed: { id: string; source: string; target: string; type: string; dataShared: string[]; permission: string }[] = rels, fp = buildFourthParty(undefined, vendors.map((v) => v.name))) {
  const out: Relationship[] = assumed.filter((r) => names.has(r.source) && names.has(r.target))
    .map((r) => ({ ...r, basis: "Assumed" as Basis, sourceLabel: "Assumed for this demo (not confirmed by the vendor)", sourceUrl: null }));
  for (const d of fp.alsoDirect) for (const via of d.via) {
    if (!names.has(via) || via === d.vendor) continue;
    const vs = fp.vendors.find((v) => v.vendor === via);
    const label = vs?.source === "web" ? `${via}'s public subprocessor list` : `${via}'s subprocessor list (from Vanta)`;
    const existing = out.find((r) => r.source === via && r.target === d.vendor);
    if (existing) Object.assign(existing, { basis: "Listed", sourceLabel: label, sourceUrl: vs?.sourceUrl ?? null });
    else out.push({ id: `s-${via}-${d.vendor}`, source: via, target: d.vendor, type: "Subprocessor", dataShared: [], permission: `Named as a subprocessor by ${via}`, basis: "Listed", sourceLabel: label, sourceUrl: vs?.sourceUrl ?? null });
  }
  return out;
}
export const relationships: Relationship[] = buildRelationships();

export const EDGE_WEIGHT: Record<string, number> = { Subprocessor: 0.4, Hosting: 0.5, SSO: 0.4, "Data transfer": 0.4, API: 0.3, OAuth: 0.25 };
export const EDGE_LABEL: Record<string, string> = { Subprocessor: "uses supplier", Hosting: "runs on", SSO: "signs in through", "Data transfer": "sends data to", API: "connects to", OAuth: "posts to" };

const INHERENT: Record<string, number> = { CRITICAL: 40, HIGH: 30, MEDIUM: 18, LOW: 8, UNSCORED: 25 };
const CRIT: Record<string, number> = { "Critical effects": 20, "Major effects": 12, "Minor effects": 5 };
const ACCESS: Record<string, number> = { "Write or modify production systems": 10, "Write or modify internal systems": 6, "Read production systems": 5 };
const GAP: Record<string, number> = { NOT_STARTED: 10, DUE_SOON: 5 };

export function dataSensitivity(t: string) {
  const s = t.toLowerCase();
  if (s.includes("cardholder")) return 20;
  if (s.startsWith("customer data")) return 18;
  if (s.includes("sensitive employee")) return 18;
  if (s.includes("sensitive")) return 16;
  if (s.includes("employee")) return 12;
  if (s.includes("customer metadata")) return 10;
  if (s.endsWith("metadata")) return 4;
  return 6;
}

/** Own risk on a 0–100 scale (RiskRelay model; fresh evidence reduces the assurance gap). */
export function ownRisk(v: Vendor) {
  const fresh = evidence.some((e) => e.vendorId === v.id && !e.stale);
  const parts = {
    inherent: INHERENT[v.inherent] ?? 25,
    criticality: CRIT[v.criticality] ?? 0,
    sensitivity: Math.max(0, ...v.dataTypes.map(dataSensitivity)),
    access: ACCESS[v.access] ?? 0,
    assurance: Math.max(0, (GAP[v.status] ?? 0) - (fresh ? 3 : 0)),
  };
  return { parts, score: Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0)) };
}

export type Band = "Critical" | "High" | "Medium" | "Low";
export const band = (s: number): Band => (s >= 75 ? "Critical" : s >= 55 ? "High" : s >= 35 ? "Medium" : "Low");
const RANK: Record<Band, number> = { Low: 0, Medium: 1, High: 2, Critical: 3 };

/** Everyone that depends on `name`, directly or through others, with hop count. */
export function blastRadius(name: string, rows: readonly Relationship[] = relationships) {
  const hops = new Map<string, number>();
  const queue = [name];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i]!;
    for (const r of rows) if (r.target === cur && r.source !== name && !hops.has(r.source)) { hops.set(r.source, (hops.get(cur) ?? 0) + 1); queue.push(r.source); }
  }
  return hops;
}
/** What `name` depends on, directly or indirectly. */
export function dependsOn(name: string, rows: readonly Relationship[] = relationships) {
  const seen = new Set<string>();
  const queue = [name];
  for (let i = 0; i < queue.length; i++) for (const r of rows) if (r.source === queue[i] && !seen.has(r.target) && r.target !== name) { seen.add(r.target); queue.push(r.target); }
  return seen;
}

export function connectedRisk(rows: readonly Vendor[] = vendors, edges: readonly Relationship[] = relationships) {
  const own = new Map(rows.map((v) => [v.name, ownRisk(v)]));
  return rows.map((v) => {
    const o = own.get(v.name)!;
    const deps = edges.filter((r) => r.source === v.name).map((r) => ({ r, contribution: (own.get(r.target)?.score ?? 0) * (EDGE_WEIGHT[r.type] ?? 0.3) * 0.3 }));
    const inherited = Math.min(25, deps.reduce((s, d) => s + d.contribution, 0));
    const radius = blastRadius(v.name, edges);
    const concentration = Math.min(15, 3 * radius.size);
    const score = Math.min(100, Math.round(o.score + inherited + concentration));
    const impacted = rows.filter((x) => radius.has(x.name)).map((x) => ({ vendor: x, hops: radius.get(x.name)! })).sort((a, b) => a.hops - b.hops || a.vendor.name.localeCompare(b.vendor.name));
    return {
      vendor: v, own: o.score, parts: o.parts, inherited: Math.round(inherited), concentration, score,
      ownBand: band(o.score), band: band(score), uplift: RANK[band(score)] - RANK[band(o.score)],
      impacted, dataExposed: [...new Set(impacted.flatMap((i) => i.vendor.dataTypes))],
      importantImpacted: impacted.filter((i) => ["Critical effects", "Major effects"].includes(i.vendor.criticality)).length,
    };
  });
}
export type ConnectedRisk = ReturnType<typeof connectedRisk>[number];

/** Depth in the supply chain: 0 = foundation (depends on nothing), higher = built on more layers. */
export function layers(rows: readonly Vendor[] = vendors, edges: readonly Relationship[] = relationships) {
  const memo = new Map<string, number>();
  const depth = (n: string, seen = new Set<string>()): number => {
    if (memo.has(n)) return memo.get(n)!;
    if (seen.has(n)) return 0;
    seen.add(n);
    const outs = edges.filter((r) => r.source === n);
    const d = outs.length ? 1 + Math.max(...outs.map((r) => depth(r.target, seen))) : 0;
    memo.set(n, d);
    return d;
  };
  return new Map(rows.map((v) => [v.name, depth(v.name)]));
}

/** Highest-risk dependency links: both ends' own risk weighted by link type. */
export function riskiestLinks(edges: readonly Relationship[] = relationships, rows: readonly Vendor[] = vendors) {
  const own = new Map(rows.map((v) => [v.name, ownRisk(v).score]));
  return edges
    .map((r) => ({ r, score: Math.round(((own.get(r.source) ?? 0) + (own.get(r.target) ?? 0)) * (EDGE_WEIGHT[r.type] ?? 0.3)) }))
    .sort((a, b) => b.score - a.score);
}

export const supplyChain = connectedRisk();
