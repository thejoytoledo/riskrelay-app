import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { refreshFromVanta } from "@/lib/vanta-sync.functions";
import { saveVantaSnapshot, useVantaSnapshot, vantaDifferences } from "@/lib/vanta-store";
import { vendors } from "@/lib/risk";

export function VantaRefresh() {
  const run = useServerFn(refreshFromVanta);
  const snap = useVantaSnapshot();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const changed = snap ? vendors.filter((v) => vantaDifferences(v, snap.vendors.find((l) => l.name === v.name)).length).length : 0;
  const added = snap ? snap.vendors.filter((l) => !vendors.some((v) => v.name === l.name)).length : 0;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <button disabled={busy} onClick={async () => {
        setBusy(true); setErr(null);
        const r = await run();
        if (r.ok) saveVantaSnapshot({ pulledAt: r.pulledAt, vendors: r.vendors }); else setErr(r.error);
        setBusy(false);
      }} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
        <RefreshCw className={busy ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />{busy ? "Refreshing…" : "Refresh from Vanta"}
      </button>
      {err ? <span className="text-critical">{err}</span>
        : snap ? <span className="text-muted-foreground">Pulled {new Date(snap.pulledAt).toLocaleString()} · {snap.vendors.length} vendors · {changed ? `${changed} changed in Vanta` : "no changes"}{added ? ` · ${added} new in Vanta` : ""}</span>
        : <span className="text-muted-foreground">Get the latest details straight from Vanta.</span>}
    </div>
  );
}
