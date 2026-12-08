import { useState } from "react";
import { Layers, ExternalLink } from "lucide-react";
import { buildFourthParty, normalizeName } from "@/lib/fourth";
import { vendors as directVendors } from "@/lib/risk";
import { cn } from "@/lib/utils";

const fp = buildFourthParty(undefined, directVendors.map((v) => v.name));
const FILL: Record<string, string> = { CRITICAL: "fill-critical", HIGH: "fill-high", MEDIUM: "fill-medium", LOW: "fill-low" };
const HUBS = fp.shared.slice(0, 10);

function Legend() {
  const dot = (c: string, l: string) => (
    <span className="inline-flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded-full", c)} />{l}</span>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border px-4 py-2.5 text-xs">
      <span className="text-muted-foreground">Your vendor's risk:</span>
      {dot("bg-critical", "Critical")}{dot("bg-high", "High")}{dot("bg-medium", "Medium")}
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-dashed border-muted-foreground" />Unknown — no supplier list found</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-full bg-ink" />Supplier shared by several vendors (bigger = more)</span>
    </div>
  );
}

export function FourthPartyMap({ onSelectVendor }: { onSelectVendor?: (name: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [hub, setHub] = useState<string | null>(null);
  const ROW = 36, TOP = 16, W = 900;
  const H = TOP + fp.vendors.length * ROW + 10;
  const vy = (i: number) => TOP + i * ROW + ROW / 2;
  const VX = 300, HX = 640;
  const hubStep = (H - 2 * TOP) / HUBS.length;
  const hy = (j: number) => TOP + hubStep * (j + 0.5);
  const openV = fp.vendors.find((v) => v.vendor === open);
  const withData = fp.vendors.filter((v) => v.hasData).length;
  const unknown = fp.vendors.filter((v) => !v.hasData);
  const lit = (vendor: string, key: string) =>
    (!open && !hub) || open === vendor || hub === key;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <Layers className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Your vendors' own suppliers</h2>
        <span className="ml-auto font-mono text-[10px] text-muted-foreground">Sources: Vanta + public web lists</span>
      </header>
      <p className="border-b border-border bg-secondary/50 px-4 py-3 text-sm">
        Your vendors use their own suppliers. When <strong>one supplier serves several of your vendors</strong>, a single problem there can hit all of them at once.{" "}
        We have supplier lists for <strong>{withData} of {fp.vendors.length}</strong> vendors, and found <strong>{fp.shared.length} suppliers shared</strong> by two or more.
        Click any name to highlight its links.
      </p>
      <Legend />
      <div className="grid lg:grid-cols-3">
        <div className="lg:col-span-2 lg:border-r lg:border-border">
          <div className="flex justify-between px-4 pt-3 font-mono text-[10px] uppercase text-muted-foreground">
            <span>Your vendors</span><span>Their shared suppliers</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Map of your vendors and the suppliers they share">
            {fp.vendors.map((v, i) =>
              HUBS.map((s, j) =>
                s.vendors.includes(v.vendor) ? (
                  <path key={v.vendor + s.key} d={`M${VX + 10},${vy(i)} C${(VX + HX) / 2},${vy(i)} ${(VX + HX) / 2},${hy(j)} ${HX},${hy(j)}`}
                    fill="none" strokeWidth={lit(v.vendor, s.key) ? 2 : 1} className={lit(v.vendor, s.key) && (open || hub) ? "stroke-ink" : "stroke-muted-foreground"}
                    opacity={lit(v.vendor, s.key) ? (open || hub ? 0.9 : 0.35) : 0.06} />
                ) : null,
              ),
            )}
            {fp.vendors.map((v, i) => (
              <g key={v.vendor} className="cursor-pointer" onClick={() => { setHub(null); setOpen(open === v.vendor ? null : v.vendor); }}
                opacity={!open && !hub ? 1 : open === v.vendor || (hub && HUBS.find((h) => h.key === hub)?.vendors.includes(v.vendor)) ? 1 : 0.35}>
                <rect x={0} y={vy(i) - ROW / 2 + 2} width={VX + 20} height={ROW - 4} className={open === v.vendor ? "fill-accent" : "fill-transparent"} />
                <text x={VX - 14} y={vy(i) - 2} textAnchor="end" className="fill-foreground text-[13px] font-medium">{v.vendor}</text>
                <text x={VX - 14} y={vy(i) + 12} textAnchor="end" className={cn("text-[10px]", v.hasData ? "fill-muted-foreground" : "fill-high")}>
                  {v.hasData ? `${v.subs.length} suppliers${v.partial ? " · partial list" : ""}` : "Unknown — no list found"}
                </text>
                {v.hasData ? <circle cx={VX} cy={vy(i)} r={8} className={FILL[v.risk] ?? "fill-muted-foreground"} />
                  : <circle cx={VX} cy={vy(i)} r={7} fill="none" strokeDasharray="3 2" strokeWidth={2} className="stroke-muted-foreground" />}
              </g>
            ))}
            {HUBS.map((s, j) => (
              <g key={s.key} className="cursor-pointer" onClick={() => { setOpen(null); setHub(hub === s.key ? null : s.key); }}
                opacity={!open && !hub ? 1 : hub === s.key || (open && s.vendors.includes(open)) ? 1 : 0.3}>
                <circle cx={HX + 14} cy={hy(j)} r={6 + s.count * 3} className="fill-ink" />
                <text x={HX + 14} y={hy(j) + 4} textAnchor="middle" className="fill-ink-foreground font-mono text-[11px] font-medium">{s.count}</text>
                <text x={HX + 36} y={hy(j) - 1} className="fill-foreground text-[13px] font-semibold">{s.name}</text>
                <text x={HX + 36} y={hy(j) + 13} className="fill-muted-foreground text-[10px]">used by {s.count} of your vendors</text>
              </g>
            ))}
          </svg>
          {fp.shared.length > HUBS.length && (
            <p className="px-4 pb-2 text-xs text-muted-foreground">Showing the {HUBS.length} most shared suppliers of {fp.shared.length}.</p>
          )}
        </div>
        <div className="divide-y divide-border">
          <div className="px-4 py-3">
            <h3 className="text-xs font-semibold">Where risk piles up</h3>
            <ul className="mt-2 space-y-2.5">
              {fp.shared.slice(0, 5).map((s) => (
                <li key={s.key} className="border-l-2 border-critical pl-3">
                  <button className="text-left" onClick={() => { setOpen(null); setHub(s.key); }}>
                    <div className="text-sm"><strong>{s.name}</strong> supports <strong>{s.count}</strong> of your vendors</div>
                  </button>
                  <div className="text-xs text-muted-foreground">
                    {s.vendors.map((v, i) => (
                      <span key={v}>{i > 0 && ", "}<button className="hover:underline" onClick={() => { setHub(null); setOpen(v); onSelectVendor?.(v); }}>{v}</button></span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {fp.alsoDirect.length > 0 && (
            <div className="px-4 py-3 text-xs">
              <h3 className="font-semibold">Suppliers you also contract with directly</h3>
              <ul className="mt-1 space-y-1">{fp.alsoDirect.map((d) => <li key={d.vendor}><span className="font-medium">{d.vendor}</span> <span className="text-muted-foreground">— also used by {d.via.join(", ")}</span></li>)}</ul>
            </div>
          )}
          <div className="px-4 py-3 text-xs">
            <h3 className="font-semibold">We don't know who these rely on ({unknown.length})</h3>
            <p className="mt-1 text-muted-foreground">{unknown.map((v) => v.vendor).join(", ")}. No public list was found — that's unknown, not "none". Ask for it at their next review.</p>
          </div>
          {openV && (
            <div className="px-4 py-3 text-xs">
              <h3 className="font-semibold">{openV.vendor} relies on {openV.hasData ? `${openV.subs.length} suppliers` : "unknown suppliers"}</h3>
              <p className="mt-1 text-muted-foreground">
                Source: {openV.source === "vanta" ? "Vanta" : openV.source === "web" ? "public web list" : "none found"}
                {openV.partial && <span className="ml-1 font-medium text-high">· partial list</span>}
                {openV.sourceUrl && <a href={openV.sourceUrl} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-0.5 underline">open <ExternalLink className="h-3 w-3" /></a>}
              </p>
              {openV.note && <p className="mt-1 italic text-muted-foreground">{openV.note}</p>}
              {openV.hasData && (
                <ul className="mt-2 max-h-64 space-y-0.5 overflow-auto">
                  {openV.subs.map((s) => <li key={s} className={cn(fp.sharedKeys.has(normalizeName(s)) && "font-semibold text-critical")}>{s}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
