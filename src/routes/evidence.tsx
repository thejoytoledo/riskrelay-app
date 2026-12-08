import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FileClock, ArrowRight } from "lucide-react";
import { evidenceIssues, useVendorUpdates } from "@/lib/vendor-updates";
import { EVIDENCE_MAX_AGE_DAYS } from "@/lib/risk";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/evidence")({
  head: () => ({
    meta: [
      { title: "Stale & missing evidence — RiskRelay" },
      { name: "description", content: "Every vendor whose assurance evidence is stale or missing, with a link to update it." },
      { property: "og:title", content: "Stale & missing evidence — RiskRelay" },
      { property: "og:description", content: "Every vendor whose assurance evidence is stale or missing, with a link to update it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvidencePage,
});

const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—");

function EvidencePage() {
  const updates = useVendorUpdates();
  const issues = evidenceIssues(updates);
  const stale = issues.filter((i) => i.kind === "Stale").length;
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-5xl px-6 py-6">
          <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:opacity-100"><ArrowLeft className="h-3 w-3" /> Overview</Link>
          <h1 className="mt-2 text-2xl font-semibold">Out-of-date or missing security reports</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Vendors should regularly send you proof that they protect your data — usually an independent audit report (like SOC 2). Old proof means you don't really know if they're still safe. Click a vendor to add a newer report.</p>
          <p className="mt-1 text-sm text-muted-foreground">{stale} out of date · {issues.length - stale} missing. A report counts as out of date when its covered period ended more than {EVIDENCE_MAX_AGE_DAYS} days ago.</p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-6">
        {!issues.length ? (
          <p className="rounded-lg border border-border bg-card p-6 text-sm">All evidence is current. Nothing to update.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {issues.map((i) => (
              <li key={i.vendor.id}>
                <Link to="/vendors/$vendorId" params={{ vendorId: i.vendor.id }} className="flex items-center gap-4 px-5 py-4 hover:bg-secondary">
                  <FileClock className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold">{i.vendor.name}</span>
                      <span className={cn("px-1.5 py-0.5 font-mono text-[10px] uppercase", i.kind === "Stale" ? "bg-critical text-primary-foreground" : "bg-high text-primary-foreground")}>{i.kind}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{i.vendor.inherent} · {i.vendor.category}</span>
                    </div>
                    <div className="mt-0.5 text-sm text-muted-foreground">{i.detail}</div>
                    {i.latest && <div className="mt-0.5 text-xs text-muted-foreground">On file: {i.latest.document} · period ended {fmt(i.latest.periodEnd)}</div>}
                    <div className="mt-0.5 text-xs text-muted-foreground">Security owner: {i.vendor.securityOwner ?? <span className="text-critical">unassigned</span>}</div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 border border-border bg-background px-3 py-1.5 text-xs font-medium">Update <ArrowRight className="h-3 w-3" /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
