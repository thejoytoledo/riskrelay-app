import { createFileRoute, Link } from "@tanstack/react-router";
import { evidenceIssues, useVendorUpdates } from "@/lib/vendor-updates";
import { useMemo, useState } from "react";
import { AlertTriangle, FileClock, Network, X } from "lucide-react";
import { exposureFactors, exposureLevel, MAX_EXPOSURE, recommendedActions, lifecycleSteps, lifecycleGaps } from "@/lib/risk";
import { buildFourthParty } from "@/lib/fourth";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { vendors, evidence, triggers, links, TODAY, EVIDENCE_MAX_AGE_DAYS, type Stage, type Vendor } from "@/lib/risk";
import { StartHere } from "@/components/tprm/StartHere";
import { SupplyChainMap } from "@/components/tprm/SupplyChainMap";
import { riskiestLinks, EDGE_LABEL } from "@/lib/supply-chain";
import { FourthPartyMap } from "@/components/tprm/FourthPartyMap";
import { AiSummary } from "@/components/tprm/AiSummary";
import { KevPanel, VendorKev } from "@/components/tprm/KevPanel";
import { Approval } from "@/components/tprm/Approval";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RiskRelay — Third-party risk across the supply chain" },
      { name: "description", content: "Review triggers, stale evidence and the highest-risk vendor connections in one view." },
      { property: "og:title", content: "RiskRelay — Third-party risk across the supply chain" },
      { property: "og:description", content: "Review triggers, stale evidence and the highest-risk vendor connections in one view." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—");
const byId = Object.fromEntries(vendors.map((v) => [v.id, v])) as Record<string, Vendor>;
const idOf = (name: string) => vendors.find((v) => v.name === name)?.id ?? null;
const STAGES: Stage[] = ["Procurement", "Assessment", "Assurance", "Renewal"];

function TierBadge({ tier }: { tier: string }) {
  const c: Record<string, string> = { CRITICAL: "bg-critical text-primary-foreground", HIGH: "bg-high text-primary-foreground", MEDIUM: "bg-medium text-foreground", LOW: "bg-low text-primary-foreground" };
  return <span className={cn("inline-block rounded-sm px-1.5 py-0.5 font-mono text-[10px] tracking-wide", c[tier] ?? "border border-border text-muted-foreground")}>{tier}</span>;
}

function Panel({ icon: Icon, title, count, children, className }: { icon: typeof Network; title: string; count?: number; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col rounded-lg border border-border bg-card", className)}>
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">{title}</h2>
        {count !== undefined && <span className="ml-auto font-mono text-xs text-muted-foreground">{count}</span>}
      </header>
      {children}
    </section>
  );
}

function Index() {
  const [selected, setSelected] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const sel = selected ? byId[selected] : null;
  const filteredTriggers = useMemo(() => triggers.filter((t) => (!stage || byId[t.vendorId]!.stage === stage) && (!selected || t.vendorId === selected)), [stage, selected]);
  const chainLinks = riskiestLinks().filter(({ r }) => !selected || idOf(r.source) === selected || idOf(r.target) === selected);
  const [q, setQ] = useState("");
  const [tf, setTf] = useState<"All" | "High risk" | "Has gaps">("All");
  const tableVendors = [...vendors]
    .filter((v) => !stage || v.stage === stage)
    .filter((v) => !q || `${v.name} ${v.category}`.toLowerCase().includes(q.toLowerCase()))
    .filter((v) => tf === "All" || (tf === "High risk" ? ["CRITICAL", "HIGH"].includes(v.inherent) : lifecycleGaps(v) > 0))
    .sort((a, b) => b.exposure - a.exposure);
  const highCount = triggers.filter((t) => t.severity === "high").length;
  const updates = useVendorUpdates();
  const issues = evidenceIssues(updates);

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end gap-6 px-6 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">Overview</p>
            <h1 className="mt-1 font-display text-2xl">How risky are your vendors — together?</h1>
          </div>
          <dl className="ml-auto flex gap-8 font-mono text-xs">
            <div><dt className="opacity-60">As of</dt><dd className="mt-1 text-base">{fmt(TODAY)}</dd></div>
            <div><dt className="opacity-60">Vendors</dt><dd className="mt-1 text-base">{vendors.length}</dd></div>
            <div><dt className="opacity-60">Needs attention</dt><dd className="mt-1 text-base"><Link to="/reviews" className="text-high underline underline-offset-4 hover:opacity-80">{highCount} →</Link></dd></div>
            <div><dt className="opacity-60">Out-of-date reports</dt><dd className="mt-1 text-base"><Link to="/evidence" className="text-high underline underline-offset-4 hover:opacity-80">{issues.length} to update →</Link></dd></div>
          </dl>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <StartHere />
        <SupplyChainMap onOpen={setSelected} />

        <nav aria-label="Lifecycle stages" className="grid grid-cols-2 rounded-lg border border-border bg-card md:grid-cols-4">
          {STAGES.map((s, i) => {
            const n = vendors.filter((v) => v.stage === s).length;
            const t = triggers.filter((x) => byId[x.vendorId]!.stage === s).length;
            return (
              <button key={s} onClick={() => setStage(stage === s ? null : s)}
                className={cn("relative px-4 py-3 text-left transition-colors hover:bg-secondary", i > 0 && "border-l border-border", stage === s && "bg-accent")}>
                <span className="font-mono text-[10px] text-muted-foreground">0{i + 1}</span>
                <div className="text-sm font-semibold">{s}</div>
                <div className="font-mono text-xs text-muted-foreground">{n} vendors · {t} triggers</div>
              </button>
            );
          })}
        </nav>

        {(sel || stage) && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Filtered to</span>
            {stage && <button onClick={() => setStage(null)} className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5">{stage} <X className="h-3 w-3" /></button>}
            {sel && <button onClick={() => setSelected(null)} className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5">{sel.name} <X className="h-3 w-3" /></button>}
          </div>
        )}

        <div id="triggers" className="grid scroll-mt-4 gap-6 lg:grid-cols-3">
          <Panel icon={AlertTriangle} title="Vendors that need a check-up" count={filteredTriggers.length}>
            <ul className="max-h-[420px] divide-y divide-border overflow-auto">
              {filteredTriggers.map((t, i) => (
                <li key={i}>
                  <button onClick={() => setSelected(t.vendorId)} className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-secondary">
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", t.severity === "high" ? "bg-critical" : "bg-medium")} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{t.kind} <span className="font-normal text-muted-foreground">· {t.vendor}</span></span>
                      <span className="block text-xs text-muted-foreground">{t.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
              {!filteredTriggers.length && <li className="px-4 py-6 text-sm text-muted-foreground">No triggers for this filter.</li>}
            </ul>
          </Panel>

          <Panel icon={FileClock} title="Out-of-date security reports" count={issues.length}>
            <ul className="divide-y divide-border">
              {issues.slice(0, 5).map((i) => (
                <li key={i.vendor.id}>
                  <Link to="/vendors/$vendorId" params={{ vendorId: i.vendor.id }} className="block px-4 py-2.5 hover:bg-secondary">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{i.vendor.name}</span>
                      <span className={cn("font-mono text-[10px] uppercase", i.kind === "Stale" ? "text-critical" : "text-high")}>{i.kind}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">{i.detail}</div>
                    {i.latest?.ageDays != null && (
                      <div className="mt-1.5 h-1.5 bg-secondary"><div className="h-full bg-critical" style={{ width: `${Math.min(100, (i.latest.ageDays / 365) * 100)}%` }} /></div>
                    )}
                  </Link>
                </li>
              ))}
              {!issues.length && <li className="px-4 py-6 text-sm text-low">All evidence is current.</li>}
            </ul>
            <Link to="/evidence" className="mt-auto block border-t border-border px-4 py-3 text-xs font-medium hover:bg-secondary">
              See all {issues.length} stale or missing → update evidence
            </Link>
          </Panel>

          <Panel icon={Network} title="Riskiest links between vendors" count={chainLinks.length}>
            <ol className="divide-y divide-border">
              {chainLinks.slice(0, 6).map(({ r, score }) => (
                <li key={r.id} className="px-4 py-2.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span><button className="font-medium hover:underline" onClick={() => setSelected(idOf(r.source))}>{r.source}</button> <span className="text-muted-foreground">{EDGE_LABEL[r.type] ?? "relies on"}</span> <button className="font-medium hover:underline" onClick={() => setSelected(idOf(r.target))}>{r.target}</button></span>
                    <span className="font-mono text-xs">{score}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{r.permission} · {r.dataShared.map((d) => d.replace(/VantaCon Hackathon 2026's /g, "")).join(", ")}</div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <KevPanel onSelectVendor={(n) => setSelected(vendors.find((v) => v.name === n)?.id ?? null)} />

        <FourthPartyMap onSelectVendor={(n) => setSelected(vendors.find((v) => v.name === n)?.id ?? null)} />

        <Panel icon={AlertTriangle} title="All vendors by exposure" count={tableVendors.length}>
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
            <input aria-label="Search vendors" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendors or categories"
              className="h-8 w-64 border border-input bg-background px-2 text-sm outline-none focus:border-ring" />
            {(["All", "High risk", "Has gaps"] as const).map((f) => (
              <button key={f} aria-pressed={tf === f} onClick={() => setTf(f)}
                className={cn("border px-2.5 py-1 text-xs", tf === f ? "border-ink bg-ink text-ink-foreground" : "border-border bg-card hover:bg-secondary")}>{f}</button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left font-mono text-[10px] uppercase text-muted-foreground">
                <tr>{["Vendor", "Stage", "Risk before checks", "Risk after checks", "Security check", "Missing steps", "Contract renews", "Exposure score"].map((h) => <th key={h} className="px-4 py-2 font-normal">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tableVendors.map((v) => (
                  <tr key={v.id} onClick={() => setSelected(v.id)} className={cn("cursor-pointer hover:bg-secondary", selected === v.id && "bg-accent")}>
                    <td className="px-4 py-2"><div className="font-medium">{v.name}</div><div className="text-xs text-muted-foreground">{v.category}</div></td>
                    <td className="px-4 py-2 text-xs">{v.stage}</td>
                    <td className="px-4 py-2"><TierBadge tier={v.inherent} /></td>
                    <td className="px-4 py-2"><TierBadge tier={v.residual} /></td>
                    <td className="px-4 py-2 font-mono text-xs">{v.status.replace("_", " ")}</td>
                    <td className="px-4 py-2 font-mono text-xs">{lifecycleGaps(v) ? <span className="text-high">{lifecycleGaps(v)} of 5</span> : "none"}</td>
                    <td className="px-4 py-2 font-mono text-xs">{fmt(v.renewal)}</td>
                    <td className="px-4 py-2 font-mono">{v.exposure}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Archived vendors: 0 · Sample data from vendors_data_export_2026-11-12. Not yet connected live to Vanta.</p>
        </Panel>
      </main>
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto p-0">{sel && <VendorDetail v={sel} />}</DialogContent>
      </Dialog>
    </div>
  );
}

const fpData = buildFourthParty(undefined, vendors.map((v) => v.name));

function VendorDetail({ v }: { v: Vendor }) {
  const ev = evidence.filter((e) => e.vendorId === v.id);
  const conn = links.filter((l) => l.a === v.id || l.b === v.id);
  const tr = triggers.filter((t) => t.vendorId === v.id);
  const fp = fpData.vendors.find((x) => x.vendor === v.name);
  const shared = fpData.shared.filter((s) => s.vendors.includes(v.name));
  const factors = exposureFactors(v);
  const level = exposureLevel(v.exposure);
  const gaps = [
    !v.securityOwner && "no security owner",
    !ev.length && "no assurance report on file",
    ev.some((e) => e.stale) && "a stale assurance report",
    v.status === "NOT_STARTED" && "no assessment started",
    v.residual === "UNSCORED" && "no residual risk score",
    !fp?.hasData && "no subprocessor list",
  ].filter(Boolean) as string[];
  return (
    <div>
      <DialogHeader className="border-b border-border px-6 pb-4 pt-6 text-left">
        <DialogTitle className="font-display text-2xl font-medium">{v.name}</DialogTitle>
        <DialogDescription>{v.category} · {v.criticality}</DialogDescription>
      </DialogHeader>
      <section className="px-6 py-4">
        <div className="flex items-baseline gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Exposure</h3>
          <span className="font-display text-xl">{level}</span>
          <span className="font-mono text-xs text-muted-foreground">{v.exposure} / {MAX_EXPOSURE}</span>
        </div>
        <div className="mt-2 h-2 bg-secondary"><div className="h-full bg-critical" style={{ width: `${(v.exposure / MAX_EXPOSURE) * 100}%` }} /></div>
        <p className="mt-3 text-sm leading-relaxed">
          {v.name} has <strong>{level.toLowerCase()} exposure</strong>: it is rated {v.inherent.toLowerCase()} risk, can <strong>{v.access.toLowerCase() || "access nothing recorded"}</strong>
          {v.sensitive ? ", and handles sensitive data" : ""}. It is linked to <strong>{conn.length}</strong> of your other vendors
          {fp?.hasData ? <> and relies on <strong>{fp.subs.length}</strong> suppliers{fp.partial ? " (partial list)" : ""}{shared.length ? <>, {shared.length} of them shared with other vendors</> : null}</> : <>; who it relies on is unknown</>}.
          {gaps.length ? <> Gaps: {gaps.join(", ")}.</> : null}
        </p>
        <ul className="mt-3 divide-y divide-border border border-border text-xs">
          {factors.map((f) => (
            <li key={f.why} className="flex items-center gap-3 px-3 py-2">
              <span className="w-8 font-mono text-sm">+{f.points}</span>
              <span><span className="font-medium capitalize">{f.label}</span><span className="block text-muted-foreground">{f.why}</span></span>
            </li>
          ))}
        </ul>
        {tr.length > 0 && (
          <div className="mt-3 text-xs"><span className="font-semibold">Needs review: </span>{tr.map((t) => t.kind).join(" · ")}</div>
        )}
      </section>
      <section className="border-t border-border px-6 py-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Action items to lower the risk</h3>
        <ol className="mt-2 space-y-1.5 text-sm">
          {recommendedActions(v, ev, !!fp?.hasData, !!fp?.partial).map((a) => (
            <li key={a.text} className="flex gap-3">
              <span className={cn("mt-0.5 w-20 shrink-0 text-center font-mono text-[10px] uppercase leading-5", a.priority === "Now" ? "bg-critical text-primary-foreground" : a.priority === "Soon" ? "bg-medium text-foreground" : "bg-secondary text-secondary-foreground")}>{a.priority}</span>
              <span>{a.text}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="border-t border-border px-6 py-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Lifecycle checklist</h3>
        <ol className="mt-2 grid gap-1.5 sm:grid-cols-5">
          {lifecycleSteps(v, ev).map((st) => (
            <li key={st.name} className={cn("border-t-4 bg-secondary/60 px-2 py-1.5 text-xs", st.status === "Complete" ? "border-low" : st.status === "Attention" ? "border-medium" : "border-critical")}>
              <div className="font-semibold">{st.name}</div>
              <div className="font-mono text-[10px] uppercase text-muted-foreground">{st.status}</div>
              <div className="mt-0.5 text-muted-foreground">{st.detail}</div>
            </li>
          ))}
        </ol>
      </section>
      <section className="border-t border-border px-6 py-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Security holes attackers are using now</h3>
        <VendorKev vendor={v.name} />
      </section>
      <AiSummary vendorId={v.id} />
      <Approval vendorId={v.id} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border px-6 py-4 text-xs">
        <dt className="text-muted-foreground">Risk before / after our checks</dt><dd className="flex gap-1"><TierBadge tier={v.inherent} /><TierBadge tier={v.residual} /></dd>
        <dt className="text-muted-foreground">Security owner</dt><dd>{v.securityOwner ?? <span className="text-critical">Unassigned</span>}</dd>
        <dt className="text-muted-foreground">Business owner</dt><dd>{v.businessOwner ?? "—"}</dd>
        <dt className="text-muted-foreground">Contract</dt><dd>{fmt(v.contractStart)} → {fmt(v.renewal)}{v.amount ? ` · $${v.amount.toLocaleString()}` : ""}</dd>
        <dt className="text-muted-foreground">Evidence</dt><dd>{ev.length ? ev.map((e) => `${e.type}${e.stale ? " (stale)" : ""}`).join(", ") : <span className="text-critical">None on file</span>}</dd>
        <dt className="text-muted-foreground">Data processed</dt><dd>{v.dataTypes.join(", ") || "—"}</dd>
      </dl>
      {(v.services || v.notes) && <div className="border-t border-border px-6 py-4 text-xs leading-relaxed">{v.services && <p className="mb-2">{v.services}</p>}{v.notes && <p className="text-muted-foreground">{v.notes}</p>}</div>}
    </div>
  );
}
