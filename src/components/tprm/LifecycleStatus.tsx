import { lifecycleSteps, type Vendor, type Evidence, type StageStatus } from "@/lib/risk";
import { cn } from "@/lib/utils";

const DOT: Record<StageStatus, string> = { Complete: "bg-low", Attention: "bg-high", Gap: "bg-critical" };
const WORD: Record<StageStatus, string> = { Complete: "done", Attention: "needs attention", Gap: "missing" };

/** Current lifecycle stage plus a 5-step tracker (Intake → Monitoring). */
export function LifecycleStatus({ vendor, evidence, large }: { vendor: Vendor; evidence: Evidence[]; large?: boolean }) {
  const steps = lifecycleSteps(vendor, evidence);
  const open = steps.filter((s) => s.status !== "Complete").length;
  return (
    <div className={cn("space-y-1", large && "space-y-2")}>
      <div className="flex items-center gap-1.5 text-xs">
        <span className="rounded bg-secondary px-1.5 py-0.5 font-medium">{vendor.stage}</span>
        <span className={open ? "text-muted-foreground" : "text-low"}>{open ? `${5 - open} of 5 steps done` : "all steps done"}</span>
      </div>
      <div className="flex gap-1" aria-label="Lifecycle steps">
        {steps.map((s) => (
          <div key={s.name} title={`${s.name}: ${WORD[s.status]} — ${s.detail}`} className={large ? "flex-1" : ""}>
            <i className={cn("block rounded-full", DOT[s.status], large ? "h-1.5" : "h-1.5 w-5")} />
            {large && <div className="mt-1 text-[11px]"><b className="font-medium">{s.name}</b><div className="text-muted-foreground">{s.detail}</div></div>}
          </div>
        ))}
      </div>
    </div>
  );
}
