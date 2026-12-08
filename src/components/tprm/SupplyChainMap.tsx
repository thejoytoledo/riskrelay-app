import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, Zap, ExternalLink } from "lucide-react";
import { vendors, triggers, type Vendor } from "@/lib/risk";
import { relationships, supplyChain, layers, blastRadius, dependsOn, EDGE_LABEL, type Band } from "@/lib/supply-chain";
import { evidenceIssues, useVendorUpdates, useChangeEvents, changeTriggers } from "@/lib/vendor-updates";
import { cn } from "@/lib/utils";

const W = 1000, BW = 200, BH = 66, ROW = 118, TOP = 34;
const TYPE_COLOR: Record<string, string> = { Subprocessor: "var(--primary)", Hosting: "var(--ink)", SSO: "var(--high)", "Data transfer": "var(--critical)", API: "var(--muted-foreground)", OAuth: "var(--medium)" };
const TYPE_TEXT: Record<string, string> = { Subprocessor: "Uses as a supplier", Hosting: "Runs on (hosting)", SSO: "Signs in through (SSO)", "Data transfer": "Sends data to", API: "Connects by API", OAuth: "Posts via app link" };
const BAND_BG: Record<Band, string> = { Critical: "var(--critical)", High: "var(--high)", Medium: "var(--medium)", Low: "var(--low)" };
const ROW_LABEL = ["Foundations", "Platforms", "Business apps", "Business apps", "Business apps"];

function useLayout() {
  return useMemo(() => {
    const depth = layers();
    const max = Math.max(...depth.values());
    const rows: string[][] = Array.from({ length: max + 1 }, () => []);
    for (const v of vendors) rows[depth.get(v.name)!]!.push(v.name);
    const pos = new Map<string, { x: number; y: number }>();
    const place = (row: string[], d: number) => row.forEach((n, i) => pos.set(n, { x: (W / (row.length + 1)) * (i + 1) - BW / 2, y: TOP + (max - d) * ROW }));
    // Highest connected risk on the left of every row, so critical vendors are read first.
    const score = (n: string) => supplyChain.find((c) => c.vendor.name === n)?.score ?? 0;
    for (let d = 0; d <= max; d++) { rows[d]!.sort((a, b) => score(b) - score(a) || a.localeCompare(b)); place(rows[d]!, d); }
    return { pos, height: TOP + (max + 1) * ROW - 30, max };
  }, []);
}

export function SupplyChainMap({ onOpen }: { onOpen: (vendorId: string) => void }) {
  const { pos, height, max } = useLayout();
  const updates = useVendorUpdates();
  const issues = evidenceIssues(updates);
  const spof = [...supplyChain].sort((a, b) => b.impacted.length - a.impacted.length)[0]!;
  const [sel, setSel] = useState<string>(spof.vendor.name);
  const [hover, setHover] = useState<string | null>(null);
  const active = hover ?? sel;
  const radius = blastRadius(active);
  const deps = dependsOn(active);
  const c = supplyChain.find((x) => x.vendor.name === active)!;
  const byName = Object.fromEntries(vendors.map((v) => [v.name, v])) as Record<string, Vendor>;
  const events = [] as ReturnType<typeof useChangeEvents>;
  const live = changeTriggers(events, (n) => blastRadius(n));
  const vTriggers = (n: string) => triggers.filter((t) => t.vendor === n).length + live.filter((t) => t.vendor === n).length;
  const newReview = new Set(live.filter((t) => t.severity === "high").map((t) => t.vendor));
  const upstream = new Set(live.filter((t) => t.severity === "medium").map((t) => t.vendor));
  const myLinks = relationships.filter((r) => r.source === active || r.target === active);
  const issueOf = (n: string) => issues.find((i) => i.vendor.name === n);
  const hidden = supplyChain.filter((x) => x.uplift > 0).sort((a, b) => b.score - b.own - (a.score - a.own));
  const touches = (s: string, t: string) => (s === active || radius.has(s)) && (t === active || radius.has(t) || deps.has(t) || t === active) && (radius.has(s) ? true : deps.has(t));

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-border px-5 py-4">
        <div>
          <h2 className="font-display text-2xl">Your supply chain at a glance</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Each box is a vendor. A line means the upper vendor <strong className="text-foreground">relies on</strong> the lower one. Within each row, the riskiest vendor is on the left. Click a vendor to see who gets hit if it has an incident.</p>
        </div>
      </div>
      <details open className="group border-b border-border bg-background/60 px-5 py-3 text-xs">
        <summary className="cursor-pointer select-none text-sm font-semibold">How to read this map</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="mb-1.5 font-semibold">Box = a vendor</p>
            <p className="mb-1.5 text-muted-foreground">The color strip on the left shows how risky it is, counting its links:</p>
            <ul className="space-y-1">{(["Critical", "High", "Medium", "Low"] as Band[]).map((b) => <li key={b} className="flex items-center gap-2"><span className="h-3 w-1.5 rounded-sm" style={{ background: BAND_BG[b] }} />{b}</li>)}</ul>
          </div>
          <div>
            <p className="mb-1.5 font-semibold">Labels inside a box</p>
            <ul className="space-y-1">
              <li><span className="font-mono text-high">● 2 reviews</span> — things to check</li>
              <li><span className="font-mono text-critical">● stale / no evidence</span> — security report out of date or missing</li>
              <li><span className="font-mono text-low">● no open issues</span> — all good</li>
              <li><span className="font-mono">▲</span> — riskier than it looks on its own</li>
              <li><span className="font-mono text-critical">HIT · 1 step</span> (above the box) — affected if the selected vendor has a problem</li>
              <li><span className="font-mono text-high">NEW REVIEW</span> — a change just triggered a review; <span className="font-mono text-high">CHECK</span> — follow-up because a vendor it relies on changed</li>
            </ul>
          </div>
          <div>
            <p className="mb-1.5 font-semibold">Line = one vendor relies on another</p>
            <p className="mb-1.5 text-muted-foreground">The upper vendor depends on the lower one. Color shows how:</p>
            <ul className="space-y-1">{Object.entries(TYPE_TEXT).map(([k, t]) => <li key={k} className="flex items-center gap-2"><span className="h-1 w-6 rounded" style={{ background: TYPE_COLOR[k] }} />{t}</li>)}</ul>
          </div>
          <div>
            <p className="mb-1.5 font-semibold">Is the link proven?</p>
            <ul className="space-y-2">
              <li className="flex items-start gap-2"><span className="mt-1.5 w-6 shrink-0 border-t-2 border-foreground" /><span><strong>Solid</strong> — from a source: the vendor's own supplier list (Vanta or its public web page)</span></li>
              <li className="flex items-start gap-2"><span className="mt-1.5 w-6 shrink-0 border-t-2 border-dashed border-foreground" /><span><strong>Dashed</strong> — assumed for this demo; still needs confirming with the vendor</span></li>
            </ul>
            <p className="mt-2 text-muted-foreground">Thicker, brighter lines = linked to the vendor you selected.</p>
          </div>
        </div>
      </details>
      <div className="border-b border-border px-5 py-3">
        <p className="mb-2 text-xs font-semibold">Start here — vendors from most to least risky</p>
        <ol className="flex flex-wrap gap-1.5">
          {[...supplyChain].sort((a, b) => b.score - a.score || a.vendor.name.localeCompare(b.vendor.name)).map((c, i) => (
            <li key={c.vendor.id}>
              <button onClick={() => setSel(c.vendor.name)} aria-pressed={active === c.vendor.name}
                className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-secondary", active === c.vendor.name ? "border-foreground bg-accent" : "border-border bg-card")}>
                <span className="font-mono text-[10px] text-muted-foreground">{i + 1}</span>
                <span className="h-2.5 w-1.5 rounded-sm" style={{ background: BAND_BG[c.band] }} />
                {c.vendor.name}<span className="font-mono text-[10px] text-muted-foreground">{c.score}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid lg:grid-cols-[1fr_340px]">
        <div className="overflow-x-auto p-2">
          <svg viewBox={`0 0 ${W} ${height}`} className="min-w-[720px] w-full" role="img" aria-label="Vendor dependency map">
            {Array.from({ length: max + 1 }, (_, d) => (
              <text key={d} x={6} y={TOP + (max - d) * ROW - 8} className="fill-muted-foreground font-mono text-[10px] uppercase tracking-widest">{d === max ? "Business apps — you use these" : ROW_LABEL[d]}</text>
            ))}
            {relationships.map((r) => {
              const a = pos.get(r.source)!, b = pos.get(r.target)!;
              const x1 = a.x + BW / 2, y1 = a.y + BH, x2 = b.x + BW / 2, y2 = b.y;
              const on = touches(r.source, r.target);
              const my = (y1 + y2) / 2;
              return (
                <path key={r.id} d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`} fill="none" stroke={TYPE_COLOR[r.type]}
                  strokeWidth={on ? 3 : 1.2} opacity={on ? 0.95 : 0.18} strokeDasharray={r.basis === "Assumed" ? "5 4" : undefined}>
                  <title>{`${r.source} ${EDGE_LABEL[r.type] ?? "relies on"} ${r.target} — ${r.permission}. Source: ${r.sourceLabel}`}</title>
                </path>
              );
            })}
            {vendors.map((v) => {
              const p = pos.get(v.name)!;
              const cr = supplyChain.find((x) => x.vendor.name === v.name)!;
              const isSel = v.name === active, inR = radius.has(v.name), isDep = deps.has(v.name);
              const dim = !isSel && !inR && !isDep;
              const t = vTriggers(v.name), iss = issueOf(v.name);
              return (
                <g key={v.name} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" opacity={dim ? 0.45 : 1}
                  onClick={() => setSel(v.name)} onMouseEnter={() => setHover(v.name)} onMouseLeave={() => setHover(null)}
                  role="button" tabIndex={0} aria-label={`${v.name}, ${cr.band} connected risk`} onKeyDown={(e) => e.key === "Enter" && setSel(v.name)}>
                  {newReview.has(v.name) && <rect x={-5} y={-5} width={BW + 10} height={BH + 10} rx={6} fill="none" stroke="var(--high)" strokeWidth={2} className="animate-pulse" />}
                  <rect width={BW} height={BH} rx={3} fill="var(--card)" stroke={isSel ? "var(--ink)" : inR ? "var(--critical)" : "var(--border)"} strokeWidth={isSel ? 3 : inR ? 2 : 1} />
                  <rect width={6} height={BH} fill={BAND_BG[cr.band]} />
                  <text x={16} y={22} className="fill-foreground text-[13px] font-semibold">{v.name.length > 21 ? v.name.slice(0, 20) + "…" : v.name}</text>
                  <text x={16} y={40} className="fill-muted-foreground text-[10px]">{cr.band} risk · {cr.score}/100{cr.uplift > 0 ? " ▲" : ""}</text>
                  <text x={16} y={56} className="font-mono text-[9.5px]">
                    {t > 0 && <tspan className="fill-high">● {t} review{t > 1 ? "s" : ""}  </tspan>}
                    {iss && <tspan className="fill-critical">● {iss.kind === "Stale" ? "stale evidence" : "no evidence"}</tspan>}
                    {!t && !iss && <tspan className="fill-low">● no open issues</tspan>}
                  </text>
                  {newReview.has(v.name) && <g transform={`translate(${BW - 78},-9)`}><rect width={74} height={14} rx={3} fill="var(--high)" /><text x={37} y={10} textAnchor="middle" className="fill-primary-foreground font-mono text-[8.5px] font-semibold">NEW REVIEW</text></g>}
                  {!newReview.has(v.name) && upstream.has(v.name) && <g transform={`translate(${BW - 48},-9)`}><rect width={44} height={14} rx={3} fill="var(--card)" stroke="var(--high)" /><text x={22} y={10} textAnchor="middle" className="fill-high font-mono text-[8.5px]">CHECK</text></g>}
                  {inR && <text x={8} y={-3} className="fill-critical font-mono text-[9px] font-semibold">HIT · {radius.get(v.name)} step{radius.get(v.name)! > 1 ? "s" : ""}</text>}
                </g>
              );
            })}
          </svg>
          
        </div>

        <aside className="space-y-4 border-t border-border bg-secondary/40 p-5 lg:border-l lg:border-t-0">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{active === spof.vendor.name && !hover ? "Biggest single point of failure" : "Selected vendor"}</p>
            <h3 className="mt-1 text-lg font-semibold leading-tight">{active}</h3>
            <div className="mt-2 flex items-center gap-3 text-sm">
              <span className="px-2 py-0.5 font-mono text-xs text-primary-foreground" style={{ background: BAND_BG[c.band] }}>{c.band} · {c.score}</span>
              <span className="text-xs text-muted-foreground">on its own: {c.ownBand} · {c.own}</span>
            </div>
            {c.score > c.own && <p className="mt-1 text-xs text-muted-foreground">+{c.inherited} from what it relies on · +{c.concentration} because others rely on it</p>}
          </div>
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><Zap className="h-4 w-4 text-critical" /> If {active.split(" (")[0]} has an incident</p>
            {c.impacted.length ? (
              <>
                <p className="mt-1 text-sm"><strong className="text-critical">{c.impacted.length} vendor{c.impacted.length > 1 ? "s" : ""}</strong> could be affected{c.importantImpacted ? <>, {c.importantImpacted} of them business-critical</> : null}.</p>
                <ul className="mt-2 space-y-0.5 text-xs">{c.impacted.map((i) => <li key={i.vendor.name} className="flex justify-between"><span>{i.vendor.name}</span><span className="font-mono text-muted-foreground">{i.hops === 1 ? "direct" : `${i.hops} steps away`}</span></li>)}</ul>
                {c.dataExposed.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Data at risk: {c.dataExposed.slice(0, 4).map((d) => d.replace(/VantaCon Hackathon 2026's /g, "")).join(", ")}{c.dataExposed.length > 4 ? ` +${c.dataExposed.length - 4} more` : ""}</p>}
              </>
            ) : <p className="mt-1 text-sm text-muted-foreground">No other vendor relies on it — the impact stays with this vendor.</p>}
            {deps.size > 0 && <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">It relies on: {[...deps].join(", ")}</p>}
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Its links and where they come from</p>
            <ul className="mt-1 space-y-1.5 text-xs">
              {myLinks.map((r) => (
                <li key={r.id}>
                  <span className="font-medium">{r.source}</span> {EDGE_LABEL[r.type] ?? "relies on"} <span className="font-medium">{r.target}</span>
                  <div className="flex items-center gap-1.5">
                    <span className={cn("rounded px-1.5 py-px text-[10px] font-semibold", r.basis === "Listed" ? "bg-low/15 text-low" : "bg-muted text-muted-foreground")}>{r.basis === "Listed" ? "From a source" : "Assumed"}</span>
                    {r.sourceUrl ? <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-primary hover:underline">{r.sourceLabel}<ExternalLink className="h-3 w-3" /></a> : <span className="text-muted-foreground">{r.sourceLabel}</span>}
                  </div>
                </li>
              ))}
              {!myLinks.length && <li className="text-muted-foreground">No known links.</li>}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onOpen(byName[active]!.id)} className="inline-flex items-center gap-1 bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Open full profile <ArrowRight className="h-3 w-3" /></button>
            <Link to="/vendors/$vendorId" params={{ vendorId: byName[active]!.id }} className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary">Update evidence</Link>
          </div>
          {hidden.length > 0 && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Hidden risk — riskier than they look alone</p>
              <ul className="mt-1 space-y-1 text-sm">{hidden.slice(0, 5).map((h) => (
                <li key={h.vendor.name}><button onClick={() => setSel(h.vendor.name)} className="flex w-full justify-between text-left hover:underline"><span>{h.vendor.name}</span><span className="font-mono text-xs text-muted-foreground">{h.ownBand} → <span className="text-critical">{h.band}</span></span></button></li>
              ))}</ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
