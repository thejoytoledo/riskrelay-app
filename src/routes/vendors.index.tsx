import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { vendors, triggers } from "@/lib/risk";
import { LifecycleStatus } from "@/components/tprm/LifecycleStatus";
import { supplyChain, type Band } from "@/lib/supply-chain";
import { evidenceIssues, evidenceFor, applyVendorUpdate, useVendorUpdates } from "@/lib/vendor-updates";
import { VantaRefresh } from "@/components/tprm/VantaRefresh";
import { PageHeader } from "@/components/tprm/PageHeader";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vendors/")({
  head: () => ({ meta: [
    { title: "Vendors — RiskRelay" },
    { name: "description", content: "Every vendor with its connected risk, open reviews, evidence status and owners." },
    { property: "og:title", content: "Vendors — RiskRelay" },
    { property: "og:description", content: "Every vendor with its connected risk, open reviews and evidence status." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: VendorsPage,
});

const BAND: Record<Band, string> = { Critical: "bg-critical", High: "bg-high", Medium: "bg-medium", Low: "bg-low" };

function VendorsPage() {
  const updates = useVendorUpdates();
  const issues = evidenceIssues(updates);
  const [q, setQ] = useState("");
  const [band, setBand] = useState<Band | "All">("All");
  const rows = supplyChain
    .map((c) => ({ c, v: applyVendorUpdate(c.vendor, updates[c.vendor.id]) }))
    .filter(({ c }) => band === "All" || c.band === band)
    .filter(({ v }) => !q || `${v.name} ${v.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.c.score - a.c.score);
  return (
    <div>
      <PageHeader eyebrow="Inventory" title="Vendors" sub={`${vendors.length} vendors, ranked by risk once their connections are counted.`} />
      <main className="mx-auto max-w-6xl space-y-4 px-6 py-6">
        <VantaRefresh />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-9 w-72 items-center gap-2 rounded-md border border-border bg-card px-3 text-muted-foreground">
            <Search className="h-4 w-4" /><input aria-label="Search vendors" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendors or categories" className="w-full bg-transparent text-sm text-foreground outline-none" />
          </label>
          {(["All", "Critical", "High", "Medium", "Low"] as const).map((b) => (
            <button key={b} aria-pressed={band === b} onClick={() => setBand(b)} className={cn("rounded-md border px-3 py-1.5 text-xs", band === b ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary")}>{b}</button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-[11px] font-semibold text-muted-foreground"><tr>{["Vendor", "Connected risk", "Relied on by", "Needs attention", "Security report", "Lifecycle status", "Security owner", ""].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ c, v }) => {
                const t = triggers.filter((x) => x.vendorId === v.id);
                const iss = issues.find((i) => i.vendor.id === v.id);
                return (
                  <tr key={v.id} className="hover:bg-secondary/60">
                    <td className="px-4 py-3"><div className="font-medium">{v.name}</div><div className="text-xs text-muted-foreground">{v.category}</div></td>
                    <td className="px-4 py-3"><span className="inline-flex items-center gap-1.5"><i className={cn("h-2 w-2 rounded-full", BAND[c.band])} />{c.band} · {c.score}</span>{c.uplift > 0 && <div className="text-xs text-muted-foreground">alone: {c.ownBand}</div>}</td>
                    <td className="px-4 py-3">{c.impacted.length ? `${c.impacted.length} vendors` : "—"}</td>
                    <td className="px-4 py-3">{t.length ? <span className={cn("rounded px-2 py-0.5 text-xs", t.some((x) => x.severity === "high") ? "bg-critical/10 text-critical" : "bg-medium/20")}>{t.length}{t.some((x) => x.severity === "high") ? " · urgent" : ""}</span> : <span className="text-xs text-low">none</span>}</td>
                    <td className="px-4 py-3 text-xs">{iss ? <span className="text-critical">{iss.kind}</span> : <span className="text-low">OK</span>}</td>
                    <td className="px-4 py-3"><LifecycleStatus vendor={v} evidence={evidenceFor(v, updates[v.id])} /></td>
                    <td className="px-4 py-3 text-xs">{v.securityOwner ?? <span className="text-critical">unassigned</span>}</td>
                    <td className="px-4 py-3"><Link to="/vendors/$vendorId" params={{ vendorId: v.id }} className="rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary">Open</Link></td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">No vendors match.</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
