import { useEffect, useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import { summarizeVendor } from "@/lib/ai-summary.functions";

type Saved = { summary: string; generatedAt: string };
const key = (id: string) => `chainsight-summary:${id}`;

export function AiSummary({ vendorId }: { vendorId: string }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    const raw = localStorage.getItem(key(vendorId));
    setSaved(raw ? (JSON.parse(raw) as Saved) : null);
  }, [vendorId]);

  async function run() {
    setLoading(true); setError(null);
    try {
      const r = await summarizeVendor({ data: { vendorId } });
      if (!r.ok) { setError(r.error); return; }
      const s = { summary: r.summary, generatedAt: r.generatedAt };
      localStorage.setItem(key(vendorId), JSON.stringify(s));
      setSaved(s);
    } catch {
      setError("The AI summary couldn't be generated.");
    } finally { setLoading(false); }
  }

  return (
    <div className="border-t border-border bg-accent/30 px-6 py-4 text-sm">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4" />
        <h3 className="text-xs font-semibold">AI risk summary</h3>
        <button onClick={run} disabled={loading}
          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5 text-xs hover:bg-secondary disabled:opacity-50">
          <RefreshCw className={loading ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
          {loading ? "Generating…" : saved ? "Regenerate" : "Generate"}
        </button>
      </div>
      {saved ? (
        <>
          <AiText text={saved.summary} />
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            Last generated {new Date(saved.generatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · Lovable AI · check against source data
          </p>
        </>
      ) : !loading && <p className="mt-2 text-xs text-muted-foreground">No summary yet. Generate one from this vendor's risk data.</p>}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function AiText({ text }: { text: string }) {
  const [summaryPart, advicePart = ""] = text.split(/\n?\s*Advice:\s*/i);
  const advice = advicePart.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
  return (
    <div className="mt-2 space-y-2">
      <p className="leading-relaxed">{summaryPart!.replace(/^\s*Summary:\s*/i, "")}</p>
      {advice.length > 0 && (
        <>
          <div className="text-xs font-semibold">AI advice</div>
          <ul className="list-disc space-y-1 pl-5 text-sm">{advice.map((a) => <li key={a}>{a}</li>)}</ul>
        </>
      )}
    </div>
  );
}
