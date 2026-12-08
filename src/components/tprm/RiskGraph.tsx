import { useMemo } from "react";
import type { Connection, Vendor } from "@/lib/risk";
import { cn } from "@/lib/utils";

const COLS = [
  { title: "Critical risk", tiers: ["CRITICAL"], bar: "fill-critical" },
  { title: "High risk", tiers: ["HIGH"], bar: "fill-high" },
  { title: "Medium & low risk", tiers: ["MEDIUM", "LOW", "UNSCORED"], bar: "fill-medium" },
];
const BW = 210, BH = 46, GAP = 16, COLX = [20, 330, 640], TOP = 40;

export function RiskGraph({ vendors, links, selected, onSelect }: {
  vendors: Vendor[]; links: Connection[]; selected: string | null; onSelect: (id: string | null) => void;
}) {
  const pos = useMemo(() => {
    const out: Record<string, { x: number; y: number; col: number }> = {};
    COLS.forEach((c, ci) => {
      vendors.filter((v) => c.tiers.includes(v.inherent)).sort((a, b) => b.exposure - a.exposure)
        .forEach((v, i) => { out[v.id] = { x: COLX[ci]!, y: TOP + i * (BH + GAP), col: ci }; });
    });
    return out;
  }, [vendors]);
  const rows = Math.max(...COLS.map((c) => vendors.filter((v) => c.tiers.includes(v.inherent)).length));
  const W = COLX[2]! + BW + 20, H = TOP + rows * (BH + GAP) + 10;
  const shown = selected ? links.filter((l) => l.a === selected || l.b === selected) : links.slice(0, 8);
  const max = Math.max(...links.map((l) => l.score));
  const connected = new Set(shown.flatMap((l) => [l.a, l.b]));

  const path = (l: Connection) => {
    let a = pos[l.a]!, b = pos[l.b]!;
    if (a.col > b.col) [a, b] = [b, a];
    const ay = a.y + BH / 2, by = b.y + BH / 2;
    if (a.col === b.col) {
      const x = a.x + BW, bend = x + 26 + Math.abs(by - ay) * 0.08;
      return `M${x},${ay} H${bend} V${by} H${x}`;
    }
    const x1 = a.x + BW, x2 = b.x, mid = (x1 + x2) / 2 + (b.col - a.col > 1 ? 0 : 0);
    return `M${x1},${ay} H${mid} V${by} H${x2}`;
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Boxes are vendors; lines show which vendors share risk">
      {COLS.map((c, i) => (
        <text key={c.title} x={COLX[i]} y={22} className="fill-muted-foreground font-mono text-[11px] uppercase">{c.title}</text>
      ))}
      {shown.map((l) => {
        const sensitive = l.reasons.some((r) => r.includes("sensitive"));
        return (
          <path key={l.a + l.b} d={path(l)} fill="none" strokeLinejoin="round"
            strokeWidth={1.5 + (l.score / max) * 2.5}
            className={sensitive ? "stroke-critical" : "stroke-high"} opacity={selected ? 0.9 : 0.55}>
            <title>{l.reasons.join(" · ")}</title>
          </path>
        );
      })}
      {vendors.map((v) => {
        const p = pos[v.id];
        if (!p) return null;
        const dim = selected ? !connected.has(v.id) && selected !== v.id : false;
        const col = COLS[p.col]!;
        return (
          <g key={v.id} className="cursor-pointer" opacity={dim ? 0.35 : 1} onClick={() => onSelect(v.id)}>
            <rect x={p.x} y={p.y} width={BW} height={BH} rx={3}
              className={cn("fill-card", selected === v.id ? "stroke-ink" : "stroke-border")} strokeWidth={selected === v.id ? 2.5 : 1} />
            <rect x={p.x} y={p.y} width={5} height={BH} className={col.bar} />
            <text x={p.x + 14} y={p.y + 19} className="fill-foreground text-[13px] font-semibold">{v.name.length > 26 ? v.name.slice(0, 25) + "…" : v.name}</text>
            <text x={p.x + 14} y={p.y + 35} className="fill-muted-foreground text-[10px]">{v.category}</text>
            <text x={p.x + BW - 10} y={p.y + 35} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">exp {v.exposure}</text>
          </g>
        );
      })}
    </svg>
  );
}
