import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { triggers, vendors } from "@/lib/risk";
import { supplyChain, blastRadius } from "@/lib/supply-chain";
import { changeTriggers, useChangeEvents } from "@/lib/vendor-updates";
import { PageHeader } from "@/components/tprm/PageHeader";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reviews")({
  head: () => ({ meta: [
    { title: "Urgent reviews — RiskRelay" },
    { name: "description", content: "Changes that trigger a vendor review, with urgent ones first and their supply-chain impact." },
    { property: "og:title", content: "Urgent reviews — RiskRelay" },
    { property: "og:description", content: "Changes that trigger a vendor review, urgent ones first." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const [all, setAll] = useState(false);
  const reach = (id: string) => supplyChain.find((c) => c.vendor.id === id)?.impacted.length ?? 0;
  const events = [] as ReturnType<typeof useChangeEvents>;
  const allT = [...changeTriggers(events, (n) => blastRadius(n)), ...triggers];
  const list = allT.filter((t) => all || t.severity === "high").sort((a, b) => (a.severity === b.severity ? reach(b.vendorId) - reach(a.vendorId) : a.severity === "high" ? -1 : 1));
  const byVendor = [...new Set(list.map((t) => t.vendorId))];
  const urgent = allT.filter((t) => t.severity === "high").length;
  return (
    <div>
      <PageHeader eyebrow="Review queue" title="Vendors that need attention" sub={`Something changed — a contract is renewing, a check is overdue, or no one owns the vendor. ${urgent} need attention now (of ${allT.length} total). Vendors others depend on come first.`}>
        <div className="flex rounded-md border border-border bg-card p-0.5 text-xs">
          {[false, true].map((v) => <button key={String(v)} aria-pressed={all === v} onClick={() => setAll(v)} className={cn("rounded px-3 py-1.5", all === v && "bg-primary text-primary-foreground")}>{v ? `All (${allT.length})` : `Urgent (${urgent})`}</button>)}
        </div>
      </PageHeader>
      <main className="mx-auto max-w-6xl space-y-3 px-6 py-6">
        {byVendor.map((id) => {
          const v = vendors.find((x) => x.id === id)!;
          const ts = list.filter((t) => t.vendorId === id);
          const r = reach(id);
          return (
            <section key={id} className="rounded-lg border border-border bg-card">
              <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
                <h2 className="font-semibold">{v.name}</h2>
                <span className="text-xs text-muted-foreground">{v.inherent.toLowerCase()} risk · {v.stage}</span>
                {r > 0 && <span className="rounded bg-critical/10 px-2 py-0.5 text-xs text-critical">{r} vendors rely on it</span>}
                <Link to="/vendors/$vendorId" params={{ vendorId: id }} className="ml-auto rounded-md border border-border px-3 py-1 text-xs font-medium hover:bg-secondary">Open vendor</Link>
              </header>
              <ul className="divide-y divide-border">
                {ts.map((t, i) => (
                  <li key={i} className="flex gap-3 px-5 py-2.5">
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", t.severity === "high" ? "bg-critical" : "bg-medium")} />
                    <div><div className="text-sm font-medium">{t.kind}</div><div className="text-xs text-muted-foreground">{t.detail}</div></div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!byVendor.length && <p className="rounded-lg border border-border bg-card p-6 text-sm">No reviews pending.</p>}
      </main>
    </div>
  );
}
