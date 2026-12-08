import { vendors, triggers, TODAY } from "./risk";
import { supplyChain, riskiestLinks } from "./supply-chain";
import { evidenceIssues, applyVendorUpdate, type Updates } from "./vendor-updates";
import { buildFourthParty } from "./fourth";

/** Portfolio summary computed from the current data (including in-app evidence/owner updates). */
export function buildReport(updates: Updates = {}) {
  const vs = vendors.map((v) => applyVendorUpdate(v, updates[v.id]));
  const issues = evidenceIssues(updates);
  const urgent = triggers.filter((t) => t.severity === "high");
  const fp = buildFourthParty(undefined, vendors.map((v) => v.name));
  const spof = [...supplyChain].sort((a, b) => b.impacted.length - a.impacted.length)[0]!;
  const hidden = supplyChain.filter((c) => c.uplift > 0);
  const bands = { Critical: 0, High: 0, Medium: 0, Low: 0 } as Record<string, number>;
  for (const c of supplyChain) bands[c.band]!++;
  const noOwner = vs.filter((v) => !v.securityOwner);
  const notStarted = vs.filter((v) => v.status === "NOT_STARTED");
  const headline = [
    `${vendors.length} vendors; ${bands["Critical"]} are critical once their connections are counted.`,
    `${urgent.length} urgent review trigger${urgent.length === 1 ? "" : "s"} across ${new Set(urgent.map((t) => t.vendorId)).size} vendors.`,
    `${issues.filter((i) => i.kind === "Stale").length} stale and ${issues.filter((i) => i.kind === "Missing").length} missing evidence items.`,
    `${spof.vendor.name} is the biggest single point of failure: ${spof.impacted.length} vendors rely on it.`,
    `${fp.shared.length} suppliers are shared by more than one vendor (fourth-party concentration).`,
  ];
  return { asOf: TODAY, headline, bands, urgent, issues, spof, hidden, links: riskiestLinks().slice(0, 5), shared: fp.shared.slice(0, 5), noData: fp.vendors.filter((v) => !v.hasData).map((v) => v.vendor), noOwner, notStarted };
}
