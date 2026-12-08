import raw from "@/data/vendors.json";

export type Tier = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNSCORED";
export type RawVendor = (typeof raw.vendors)[number];

export const TODAY = new Date("2026-11-12T00:00:00Z");
export const RENEWAL_WINDOW_DAYS = 90;
export const EVIDENCE_MAX_AGE_DAYS = 180;

const TIER_WEIGHT: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, UNSCORED: 0 };
export const tierWeight = (t: string | null) => TIER_WEIGHT[t ?? "UNSCORED"] ?? 0;

const ACCESS_WEIGHT: Record<string, number> = {
  "Write or modify production systems": 3,
  "Read production systems": 2,
  "Write or modify internal systems": 1,
};
const CRIT_WEIGHT: Record<string, number> = { "Critical effects": 3, "Major effects": 2, "Minor effects": 1 };

export const parseDate = (s: string | null | undefined) => (s ? new Date(s + " UTC") : null);
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);

export type Stage = "Procurement" | "Assessment" | "Assurance" | "Renewal";

export interface Vendor {
  id: string;
  name: string;
  category: string;
  inherent: Tier;
  residual: Tier;
  status: string;
  criticality: string;
  access: string;
  dataTypes: string[];
  sensitive: boolean;
  securityOwner: string | null;
  businessOwner: string | null;
  services: string | null;
  notes: string | null;
  renewal: Date | null;
  contractStart: Date | null;
  amount: number | null;
  twoFactor: boolean;
  auth: string | null;
  website: string | null;
  exposure: number;
  stage: Stage;
}

export function exposureScore(v: Pick<Vendor, "inherent" | "access" | "criticality" | "sensitive">) {
  return tierWeight(v.inherent) * 2 + (ACCESS_WEIGHT[v.access] ?? 0) * 2 + (CRIT_WEIGHT[v.criticality] ?? 0) + (v.sensitive ? 2 : 0);
}

export function toVendor(r: RawVendor): Vendor {
  const dataTypes = (r["Types of data processed"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const base = {
    id: r.Name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: r.Name,
    category: r.Category ?? "Uncategorized",
    inherent: (r["Inherent risk score"] ?? "UNSCORED") as Tier,
    residual: (r["Residual risk score"] ?? "UNSCORED") as Tier,
    status: r["Aggregate assessment status"] ?? "NOT_STARTED",
    criticality: r["Business criticality"] ?? "",
    access: r["Integration access"] ?? "",
    dataTypes,
    sensitive: dataTypes.some((d) => /sensitive|cardholder/i.test(d)),
    securityOwner: r["Internal security owner"],
    businessOwner: r["Internal business owner"],
    services: r["Services provided"],
    notes: r["Additional notes"],
    renewal: parseDate(r["Contract renewal"]),
    contractStart: parseDate(r["Contract start"]),
    amount: r["Contract amount"] as number | null,
    twoFactor: r["Two-factor authentication enabled"] === "Yes",
    auth: r["Auth method"],
    website: r.Website,
  };
  const contractStart = base.contractStart;
  const stage: Stage =
    base.renewal && daysBetween(TODAY, base.renewal) <= RENEWAL_WINDOW_DAYS
      ? "Renewal"
      : contractStart && contractStart > TODAY
        ? "Procurement"
        : base.status === "NOT_STARTED"
          ? "Assessment"
          : "Assurance";
  return { ...base, exposure: exposureScore(base), stage };
}

export interface Evidence {
  vendorId: string;
  vendor: string;
  document: string;
  type: string;
  uploaded: Date | null;
  uploadedBy: string;
  periodEnd: Date | null;
  ageDays: number | null;
  stale: boolean;
}

/** Report period end is read from vendor notes ("... through <date>"). */
export function reportPeriodEnd(notes: string | null): Date | null {
  const m = notes?.match(/through ([A-Z][a-z]+ \d{1,2}, \d{4})/);
  return m ? parseDate(m[1]) : null;
}

export function buildEvidence(vendors: Vendor[], docs = raw.documents): Evidence[] {
  return docs.map((d) => {
    const v = vendors.find((x) => x.name === d["Vendor Name"]);
    const periodEnd = reportPeriodEnd(v?.notes ?? null);
    const ageDays = periodEnd ? daysBetween(periodEnd, TODAY) : null;
    return {
      vendorId: v?.id ?? "",
      vendor: d["Vendor Name"],
      document: d["Document Name"],
      type: d["Document Type"] === "soc2report" ? "SOC 2 Type II" : d["Document Type"],
      uploaded: parseDate(d["Upload Date"]),
      uploadedBy: d["Uploaded By"],
      periodEnd,
      ageDays,
      stale: ageDays === null || ageDays > EVIDENCE_MAX_AGE_DAYS,
    };
  });
}

export type Severity = "high" | "medium" | "low";
export interface Trigger { vendorId: string; vendor: string; kind: string; detail: string; severity: Severity; }

export function reviewTriggers(vendors: Vendor[], evidence: Evidence[]): Trigger[] {
  const out: Trigger[] = [];
  for (const v of vendors) {
    const push = (kind: string, detail: string, severity: Severity) => out.push({ vendorId: v.id, vendor: v.name, kind, detail, severity });
    const high = tierWeight(v.inherent) >= 3;
    if (v.renewal) {
      const d = daysBetween(TODAY, v.renewal);
      if (d >= 0 && d <= RENEWAL_WINDOW_DAYS) push("Renewal approaching", `Contract renews in ${d} days`, high ? "high" : "medium");
    }
    if (v.contractStart && v.contractStart > TODAY) push("In procurement", "Contract not yet started — review before go-live", "medium");
    if (v.status === "DUE_SOON") push("Assessment due", "Assessment due soon", high ? "high" : "medium");
    if (high && v.status === "NOT_STARTED") push("Unassessed high-risk", `${v.inherent} inherent risk, assessment not started`, "high");
    if (high && v.residual === "UNSCORED") push("Residual risk unscored", "No residual risk recorded", "medium");
    if (!v.securityOwner && high) push("No security owner", "High-risk vendor has no internal security owner", "medium");
    if (high && !evidence.some((e) => e.vendorId === v.id)) push("No assurance evidence", "No report on file", tierWeight(v.inherent) === 4 ? "high" : "medium");
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export interface Connection { a: string; b: string; reasons: string[]; score: number; }

/** Two vendors are connected when they share sensitive data, production write access, a category (concentration) or an owner. */
export function connections(vendors: Vendor[]): Connection[] {
  const out: Connection[] = [];
  for (let i = 0; i < vendors.length; i++)
    for (let j = i + 1; j < vendors.length; j++) {
      const a = vendors[i]!, b = vendors[j]!;
      const reasons: string[] = [];
      if (a.sensitive && b.sensitive) reasons.push("Both hold sensitive data");
      if (a.access === "Write or modify production systems" && b.access === a.access) reasons.push("Both write to production");
      if (a.category === b.category) reasons.push(`Concentration: ${a.category}`);
      if (a.securityOwner && a.securityOwner === b.securityOwner) reasons.push(`Shared owner: ${a.securityOwner}`);
      if (!reasons.length) continue;
      out.push({ a: a.id, b: b.id, reasons, score: Math.round(((a.exposure + b.exposure) * reasons.length) / 2) });
    }
  return out.sort((x, y) => y.score - x.score);
}

export const vendors: Vendor[] = raw.vendors.map(toVendor);
export const evidence = buildEvidence(vendors);
export const triggers = reviewTriggers(vendors, evidence);
export const links = connections(vendors);
export const archivedCount = 0;

export interface ExposureFactor { label: string; points: number; why: string }

/** Plain-language breakdown of the exposure score (same weights as exposureScore). */
export function exposureFactors(v: Vendor): ExposureFactor[] {
  const f: ExposureFactor[] = [
    { label: `${v.inherent.toLowerCase()} inherent risk`, points: tierWeight(v.inherent) * 2, why: "How risky this kind of vendor is before any controls" },
    { label: v.access || "No system access recorded", points: (ACCESS_WEIGHT[v.access] ?? 0) * 2, why: "What it can touch in your systems" },
    { label: v.criticality || "Criticality not recorded", points: CRIT_WEIGHT[v.criticality] ?? 0, why: "How much an outage would hurt the business" },
  ];
  if (v.sensitive) f.push({ label: "Handles sensitive data", points: 2, why: v.dataTypes.filter((d) => /sensitive|cardholder/i.test(d)).join(", ") });
  return f;
}

export const MAX_EXPOSURE = 4 * 2 + 3 * 2 + 3 + 2;

export function exposureLevel(score: number) {
  const pct = score / MAX_EXPOSURE;
  return pct >= 0.75 ? "Very high" : pct >= 0.5 ? "High" : pct >= 0.3 ? "Moderate" : "Low";
}

export interface Action { priority: "Now" | "Soon" | "Next review"; text: string }

/** Deterministic action items that lower or mitigate a vendor's risk. */
export function recommendedActions(v: Vendor, ev: Evidence[], hasSubprocessors: boolean, partialSubs = false): Action[] {
  const a: Action[] = [];
  const high = tierWeight(v.inherent) >= 3;
  const days = v.renewal ? daysBetween(TODAY, v.renewal) : null;
  if (v.status === "NOT_STARTED" && high) a.push({ priority: "Now", text: "Start a security assessment — this vendor is high risk and has never been assessed." });
  if (v.status === "DUE_SOON") a.push({ priority: "Now", text: "Complete the assessment that is due soon." });
  if (days !== null && days >= 0 && days <= RENEWAL_WINDOW_DAYS) a.push({ priority: "Now", text: `Finish the review before the contract renews in ${days} days; make renewal conditional on open issues.` });
  for (const e of ev.filter((x) => x.stale)) a.push({ priority: "Now", text: `Request a current ${e.type} report or a bridge letter — the one on file ended ${e.ageDays} days ago.` });
  if (!ev.length && high) a.push({ priority: "Soon", text: "Collect assurance evidence (e.g. SOC 2 Type II or ISO 27001 certificate)." });
  if (!v.securityOwner) a.push({ priority: "Soon", text: "Assign an internal security owner accountable for this vendor." });
  if (v.residual === "UNSCORED" && high) a.push({ priority: "Soon", text: "Score residual risk once controls are reviewed." });
  if (v.access === "Write or modify production systems") a.push({ priority: "Soon", text: "Review its production write access; limit to least privilege and log its activity." });
  if (v.sensitive) a.push({ priority: "Soon", text: "Confirm encryption, retention and deletion terms for the sensitive data it handles." });
  if (!v.twoFactor && v.auth !== "Single Sign-On" && v.auth !== "Google Workspace") a.push({ priority: "Next review", text: "Require SSO or two-factor login for staff using this vendor." });
  if (!hasSubprocessors) a.push({ priority: "Next review", text: "Ask for the vendor's subprocessor list — today it is unknown." });
  else if (partialSubs) a.push({ priority: "Next review", text: "Ask for the full subprocessor list — the one we have is partial." });
  return a;
}

export type StageStatus = "Complete" | "Attention" | "Gap";
export interface LifecycleStep { name: string; status: StageStatus; detail: string }

/** Lifecycle checklist adapted from RiskRelay, using real report periods for assurance. */
export function lifecycleSteps(v: Vendor, ev: Evidence[]): LifecycleStep[] {
  const days = v.renewal ? daysBetween(TODAY, v.renewal) : null;
  const fresh = ev.filter((e) => !e.stale);
  return [
    v.inherent !== "UNSCORED" && v.criticality
      ? { name: "Intake", status: "Complete", detail: `${v.inherent} inherent risk; ${v.criticality}` }
      : { name: "Intake", status: "Gap", detail: "Inherent risk or criticality missing" },
    v.status === "NOT_STARTED" ? { name: "Due diligence", status: "Gap", detail: "Assessment not started" }
      : v.status === "DUE_SOON" ? { name: "Due diligence", status: "Attention", detail: "Assessment due soon" }
      : { name: "Due diligence", status: "Complete", detail: `Assessment ${v.status.toLowerCase()}` },
    days === null ? { name: "Contract", status: "Gap", detail: "No renewal date recorded" }
      : days < 0 ? { name: "Contract", status: "Gap", detail: "Renewal date has passed" }
      : days <= RENEWAL_WINDOW_DAYS ? { name: "Contract", status: "Attention", detail: `Renews in ${days} days` }
      : { name: "Contract", status: "Complete", detail: `Renews in ${days} days` },
    !ev.length ? { name: "Assurance", status: "Gap", detail: "No report on file" }
      : fresh.length ? { name: "Assurance", status: "Complete", detail: `${fresh[0]!.type} current (${fresh[0]!.ageDays} days old)` }
      : { name: "Assurance", status: "Attention", detail: `${ev[0]!.type} stale (${ev[0]!.ageDays} days old)` },
    v.residual === "UNSCORED" ? { name: "Monitoring", status: "Gap", detail: "Residual risk not scored" }
      : { name: "Monitoring", status: "Complete", detail: `Residual risk ${v.residual}` },
  ];
}

export const lifecycleGaps = (v: Vendor) => lifecycleSteps(v, evidence.filter((e) => e.vendorId === v.id)).filter((s) => s.status !== "Complete").length;
