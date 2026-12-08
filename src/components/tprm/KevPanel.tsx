import { useState } from "react";
import { ShieldAlert, RefreshCw, ExternalLink } from "lucide-react";
import { scanKev } from "@/lib/kev.functions";
import { CISA_KEV_URL, KEV_ALIASES } from "@/lib/kev";
import { saveKev, useKev } from "@/lib/kev-store";

export function KevPanel({ onSelectVendor }: { onSelectVendor: (name: string) => void }) {
  const scan = useKev();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    setBusy(true); setError(null);
    try {
      const r = await scanKev();
      if (!r.ok) setError(r.error); else saveKev({ scannedAt: r.scannedAt, results: r.results });
    } catch { setError("The check couldn't run. Try again in a moment."); }
    finally { setBusy(false); }
  }
  const rows = scan ? Object.entries(scan.results).sort((a, b) => b[1].length - a[1].length) : [];
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <ShieldAlert className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Security holes attackers are actively using (last 12 months)</h2>
        <button onClick={run} disabled={busy} className="ml-auto inline-flex items-center gap-1 border border-border bg-background px-2 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-50">
          <RefreshCw className={busy ? "h-3 w-3 animate-spin" : "h-3 w-3"} />{busy ? "Checking…" : scan ? "Check again" : "Check now"}
        </button>
      </header>
      <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
        Checks the US government's <a href={CISA_KEV_URL} target="_blank" rel="noreferrer" className="underline">CISA list of vulnerabilities attackers are using right now</a> for your vendors' products. A match means the vendor makes an affected product — confirm it is one you use. {Object.keys(KEV_ALIASES).length} vendors checked; Kestrel and Lumenrift aren't in the list.
        {scan && <> Last checked {new Date(scan.scannedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.</>}
      </p>
      {error && <p role="alert" className="px-4 py-2 text-sm text-destructive">{error}</p>}
      {!scan ? <p className="px-4 py-4 text-sm text-muted-foreground">Not checked yet. Click "Check now".</p> : (
        <ul className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
          {rows.map(([vendor, items]) => (
            <li key={vendor} className="border-border px-4 py-2.5 sm:border-b">
              <button onClick={() => onSelectVendor(vendor)} className="flex w-full items-baseline justify-between text-left text-sm">
                <span className="font-medium hover:underline">{vendor}</span>
                <span className={items.length ? "font-mono text-xs font-semibold text-critical" : "font-mono text-xs text-muted-foreground"}>{items.length ? `${items.length} found` : "none"}</span>
              </button>
              {items[0] && (
                <a href={items[0].url} target="_blank" rel="noreferrer" className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground hover:underline">
                  Latest: {items[0].cve} · {items[0].product} <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function VendorKev({ vendor }: { vendor: string }) {
  const scan = useKev();
  if (!KEV_ALIASES[vendor]) return <p className="text-xs text-muted-foreground">Not covered by the CISA list.</p>;
  if (!scan) return <p className="text-xs text-muted-foreground">Not checked yet — use "Check now" on the dashboard.</p>;
  const items = scan.results[vendor] ?? [];
  if (!items.length) return <p className="text-xs text-low">None in the last 12 months.</p>;
  return (
    <ul className="space-y-1 text-xs">
      {items.slice(0, 5).map((i) => (
        <li key={i.cve}><a href={i.url} target="_blank" rel="noreferrer" className="font-mono font-medium text-critical hover:underline">{i.cve}</a> <span className="text-muted-foreground">{i.product} · added {i.added}{i.ransomware ? " · used in ransomware" : ""}</span></li>
      ))}
      {items.length > 5 && <li className="text-muted-foreground">+{items.length - 5} more</li>}
    </ul>
  );
}
