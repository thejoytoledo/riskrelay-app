import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

type Decision = { decision: "Approved" | "Conditional"; reason: string; at: string };
const key = (id: string) => `chainsight-approval:${id}`;

/** Approval decision adapted from RiskRelay; conditional approval needs a reason. Saved in this browser only. */
export function Approval({ vendorId }: { vendorId: string }) {
  const [saved, setSaved] = useState<Decision | null>(null);
  const [mode, setMode] = useState<"Conditional" | "edit" | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const raw = localStorage.getItem(key(vendorId));
    setSaved(raw ? (JSON.parse(raw) as Decision) : null); setMode(null); setReason(""); setErr(null);
  }, [vendorId]);
  function save(decision: "Approved" | "Conditional") {
    if (decision === "Conditional" && !reason.trim()) { setErr("Tell us what the vendor must do first, e.g. “Send a current security report before renewal.”"); return; }
    const d = { decision, reason: decision === "Approved" ? "" : reason.trim(), at: new Date().toISOString() };
    localStorage.setItem(key(vendorId), JSON.stringify(d)); setSaved(d); setMode(null); setErr(null);
  }
  const green = "inline-flex items-center gap-1.5 rounded-md bg-low px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90";
  const orange = "inline-flex items-center gap-1.5 rounded-md bg-high px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90";
  return (
    <section className="border-t border-border px-6 py-4 text-sm">
      <h3 className="text-sm font-semibold">Your decision</h3>
      <p className="text-xs text-muted-foreground">Are you OK to keep using this vendor?</p>
      {saved && !mode ? (
        <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-md border p-3 ${saved.decision === "Approved" ? "border-low bg-low/10" : "border-high bg-high/10"}`}>
          {saved.decision === "Approved" ? <CheckCircle2 className="h-5 w-5 text-low" /> : <AlertCircle className="h-5 w-5 text-high" />}
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{saved.decision === "Approved" ? "Approved" : "Approved with conditions"}</div>
            {saved.reason && <div className="text-xs">Condition: {saved.reason}</div>}
            <div className="text-[11px] text-muted-foreground">Decided {new Date(saved.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</div>
          </div>
          <button onClick={() => { setMode("edit"); setReason(saved.reason); }} className="rounded-md border border-border bg-card px-3 py-1 text-xs font-medium hover:bg-secondary">Change decision</button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => save("Approved")} className={green}><CheckCircle2 className="h-4 w-4" /> Approve</button>
            <button onClick={() => { setMode("Conditional"); setErr(null); }} aria-pressed={mode === "Conditional"} className={orange}><AlertCircle className="h-4 w-4" /> Approve with conditions</button>
          </div>
          <p className="text-[11px] text-muted-foreground"><strong>Approve</strong> = no concerns. <strong>With conditions</strong> = OK for now, but the vendor must fix something.</p>
          {mode === "Conditional" && (
            <div className="space-y-2 rounded-md border border-high bg-high/10 p-3">
              <label className="block text-xs font-medium">What must the vendor do?
                <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Send a current security report before renewal"
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-ring" />
              </label>
              <div className="flex gap-2">
                <button onClick={() => save("Conditional")} className={orange}>Save decision</button>
                <button onClick={() => { setMode(saved ? null : null); setErr(null); }} className="text-xs text-muted-foreground hover:underline">Cancel</button>
              </div>
            </div>
          )}
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
      )}
      <p className="mt-2 text-[10px] text-muted-foreground">Saved in this browser only.</p>
    </section>
  );
}
