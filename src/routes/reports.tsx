import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { buildReport } from "@/lib/report";
import { useVendorUpdates } from "@/lib/vendor-updates";
import { EDGE_LABEL } from "@/lib/supply-chain";
import { PageHeader } from "@/components/tprm/PageHeader";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [
    { title: "Supply chain risk report — RiskRelay" },
    { name: "description", content: "A summary of supply chain risk built from the current vendor data." },
    { property: "og:title", content: "Supply chain risk report — RiskRelay" },
    { property: "og:description", content: "Supply chain risk summary built from current vendor data." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ReportsPage,
});

const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const clean = (s: string) => s.replace(/VantaCon Hackathon 2026's /g, "");

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="break-inside-avoid rounded-lg border border-border bg-card p-5"><h2 className="mb-3 text-sm font-semibold">{title}</h2>{children}</section>;
}
const VLink = ({ id, name }: { id: string; name: string }) => <Link to="/vendors/$vendorId" params={{ vendorId: id }} className="font-medium hover:underline">{name}</Link>;

function ReportsPage() {
  const r = buildReport(useVendorUpdates());
  return (
    <div>
      <PageHeader eyebrow="Reports" title="Supply chain risk summary" sub={`Built from the current data · as of ${fmt(r.asOf)} · includes updates made in this browser`}>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground print:hidden"><Printer className="h-3.5 w-3.5" /> Print / save as PDF</button>
      </PageHeader>
      <main className="mx-auto grid max-w-6xl gap-4 px-6 py-6 md:grid-cols-2">
        <section className="rounded-lg border border-border bg-accent p-5 md:col-span-2">
          <h2 className="mb-2 text-sm font-semibold text-accent-foreground">Headline</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">{r.headline.map((h) => <li key={h}>{h}</li>)}</ul>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {Object.entries(r.bands).map(([b, n]) => <div key={b} className="rounded-md bg-card p-2"><div className="text-2xl font-semibold">{n}</div><div className="text-xs text-muted-foreground">{b}</div></div>)}
          </div>
        </section>
        <Card title={`Needs attention now (${r.urgent.length})`}>
          <ul className="space-y-1.5 text-sm">{r.urgent.map((t, i) => <li key={i}><VLink id={t.vendorId} name={t.vendor} /> — {t.kind}<div className="text-xs text-muted-foreground">{t.detail}</div></li>)}</ul>
        </Card>
        <Card title={`Out-of-date or missing security reports (${r.issues.length})`}>
          <ul className="space-y-1.5 text-sm">{r.issues.map((i) => <li key={i.vendor.id}><VLink id={i.vendor.id} name={i.vendor.name} /> — <span className="text-critical">{i.kind}</span><div className="text-xs text-muted-foreground">{i.detail}</div></li>)}</ul>
        </Card>
        <Card title="Single point of failure">
          <p className="text-sm"><VLink id={r.spof.vendor.id} name={r.spof.vendor.name} />: {r.spof.impacted.length} vendors rely on it, {r.spof.importantImpacted} business-critical.</p>
          <p className="mt-1 text-xs text-muted-foreground">{r.spof.impacted.map((i) => i.vendor.name).join(", ")}</p>
          {r.hidden.length > 0 && <><h3 className="mt-4 text-xs font-semibold">Hidden risk (riskier once connections count)</h3><ul className="mt-1 text-sm">{r.hidden.map((h) => <li key={h.vendor.id}><VLink id={h.vendor.id} name={h.vendor.name} />: {h.ownBand} → {h.band}</li>)}</ul></>}
        </Card>
        <Card title="Riskiest links between vendors">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">{r.links.map(({ r: l, score }) => <li key={l.id}>{l.source} {EDGE_LABEL[l.type]} {l.target} <span className="text-xs text-muted-foreground">· {score} · {l.dataShared.map(clean).join(", ")}</span></li>)}</ol>
        </Card>
        <Card title="Suppliers many of your vendors share">
          <ul className="space-y-1 text-sm">{r.shared.map((s) => <li key={s.key}><strong>{s.name}</strong> — used by {s.vendors.join(", ")}</li>)}</ul>
          <p className="mt-3 text-xs text-muted-foreground">No supplier list for: {r.noData.join(", ") || "none"}</p>
        </Card>
        <Card title="Ownership & assessment gaps">
          <p className="text-sm"><strong>{r.noOwner.length}</strong> without a security owner{r.noOwner.length ? `: ${r.noOwner.map((v) => v.name).join(", ")}` : ""}.</p>
          <p className="mt-1 text-sm"><strong>{r.notStarted.length}</strong> assessments not started{r.notStarted.length ? `: ${r.notStarted.map((v) => v.name).join(", ")}` : ""}.</p>
        </Card>
        <p className="text-xs text-muted-foreground md:col-span-2">Vendor links are assumed for this demo. Sample data — not live-connected to Vanta.</p>
      </main>
    </div>
  );
}
