import { VantaRefresh } from "@/components/tprm/VantaRefresh";
import { useVantaSnapshot, vantaDifferences } from "@/lib/vanta-store";
import { vantaDetails, VANTA_SYNCED_AT } from "@/lib/vanta";
import { LifecycleStatus } from "@/components/tprm/LifecycleStatus";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { vendors, EVIDENCE_MAX_AGE_DAYS } from "@/lib/risk";
import { applyVendorUpdate, ASSESSMENT_STATUSES, evidenceFor, EVIDENCE_TYPES, saveVendorUpdate, useVendorUpdates } from "@/lib/vendor-updates";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vendors/$vendorId")({
  loader: ({ params }) => {
    const v = vendors.find((x) => x.id === params.vendorId);
    if (!v) throw notFound();
    return { name: v.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} — update evidence · RiskRelay` : "Vendor — RiskRelay" },
      { name: "description", content: loaderData ? `Update ${loaderData.name}'s owners, assessment status and assurance evidence.` : "Vendor details." },
      { property: "og:title", content: loaderData ? `${loaderData.name} — RiskRelay` : "Vendor — RiskRelay" },
      { property: "og:description", content: "Update vendor details and assurance evidence." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
    ],
  }),
  notFoundComponent: () => (
    <div className="p-10 text-center"><p>Vendor not found.</p><Link to="/evidence" className="underline">Back to evidence</Link></div>
  ),
  component: VendorPage,
});

const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—");
const input = "h-9 w-full border border-input bg-background px-2 text-sm outline-none focus:border-ring";

function VendorPage() {
  const { vendorId } = Route.useParams();
  const updates = useVendorUpdates();
  const base = vendors.find((x) => x.id === vendorId)!;
  const u = updates[vendorId];
  const v = applyVendorUpdate(base, u);
  const ev = evidenceFor(v, u);
  const vd = vantaDetails(base.name);
  const snap = useVantaSnapshot();
  const live = snap?.vendors.find((l) => l.name === base.name);
  const diffs = vantaDifferences(base, live);
  const [sec, setSec] = useState(v.securityOwner ?? "");
  const [biz, setBiz] = useState(v.businessOwner ?? "");
  const [status, setStatus] = useState(v.status);
  const [saved, setSaved] = useState(false);
  const [type, setType] = useState<string>(EVIDENCE_TYPES[0]);
  const [doc, setDoc] = useState("");
  const [end, setEnd] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    saveVendorUpdate(vendorId, { securityOwner: sec.trim(), businessOwner: biz.trim(), status });
    setSaved(true); setTimeout(() => setSaved(false), 2500);
  }
  function addEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!end) { setErr("Enter the date the report's covered period ends."); return; }
    if (new Date(end + "T00:00:00Z") > new Date("2026-11-12T00:00:00Z")) { setErr("The period end can't be in the future."); return; }
    setErr(null);
    saveVendorUpdate(vendorId, { evidence: [...(u?.evidence ?? []), { type, document: doc.trim(), periodEnd: end, addedAt: new Date().toISOString(), addedBy: sec.trim() || "You" }] });
    setDoc(""); setEnd(""); setAdded(true); setTimeout(() => setAdded(false), 2500);
  }
  const latest = [...ev].sort((a, b) => (b.periodEnd?.getTime() ?? 0) - (a.periodEnd?.getTime() ?? 0))[0];

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-4xl px-6 py-6">
          <div className="flex gap-4 text-xs font-medium text-primary">
            <Link to="/evidence" className="inline-flex items-center gap-1 hover:opacity-100"><ArrowLeft className="h-3 w-3" /> Out-of-date reports</Link>
            <Link to="/" className="hover:opacity-100">Dashboard</Link>
          </div>
          <h1 className="mt-2 text-2xl font-semibold">{v.name}</h1>
          <p className="mt-1 text-sm opacity-70">{v.category} · {v.inherent.toLowerCase()} risk before checks · {v.criticality}</p>
        </div>
      </header>
      <main className="mx-auto grid max-w-4xl gap-6 px-6 py-6 md:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5 md:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Lifecycle status</h2>
          <LifecycleStatus vendor={v} evidence={ev} large />
        </section>
        {vd && (
          <section className="rounded-lg border border-border bg-card p-5 md:col-span-2">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold">From Vanta</h2>
              <span className="text-xs text-muted-foreground">Last pulled {VANTA_SYNCED_AT.toLocaleString()} · {vd.state === "PROCUREMENT" ? "In procurement" : "Active"}</span>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-3">
              <div><div className="text-xs text-muted-foreground">Vendor contact</div>{vd.contactName || vd.contactEmail ? <>{vd.contactName}{vd.contactEmail && <div><a className="text-primary underline" href={`mailto:${vd.contactEmail}`}>{vd.contactEmail}</a></div>}</> : <span className="text-muted-foreground">None recorded</span>}</div>
              <div><div className="text-xs text-muted-foreground">Public security pages</div>{vd.trustCenterUrls.length ? vd.trustCenterUrls.map((t) => <div key={t}><a className="text-primary underline" href={t} target="_blank" rel="noreferrer">{t.replace(/^https?:\/\//, "")}</a></div>) : <span className="text-muted-foreground">None recorded</span>}</div>
              <div><div className="text-xs text-muted-foreground">Why Vanta rates its risk</div>{vd.riskAttributes.length ? <ul className="space-y-0.5">{vd.riskAttributes.map((a) => <li key={a.label} className="flex justify-between gap-2"><span>{a.label}</span><span className="text-xs text-muted-foreground">{a.riskLevel.toLowerCase()}</span></li>)}</ul> : <span className="text-muted-foreground">None recorded</span>}</div>
            </div>
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <VantaRefresh />
              {snap && !live && <p className="text-xs text-critical">This vendor wasn't found in Vanta on the last refresh.</p>}
              {live && (diffs.length ? (
                <div className="rounded-md bg-high/10 p-3 text-xs"><b>Changed in Vanta since this app's data:</b>
                  <ul className="mt-1 space-y-0.5">{diffs.map((d) => <li key={d.field}>{d.field}: <s className="text-muted-foreground">{d.app}</s> → <b>{d.vanta}</b></li>)}</ul>
                </div>
              ) : <p className="text-xs text-low">Matches Vanta.</p>)}
            </div>
          </section>
        )}
        <section className="rounded-lg border border-border bg-card md:col-span-2">
          <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">Evidence on file</h2>
          {latest && (
            <p className={cn("px-5 pt-3 text-sm", latest.stale ? "text-critical" : "text-low")}>
              {latest.stale ? `Stale — newest report's period ended ${latest.ageDays} days ago (limit ${EVIDENCE_MAX_AGE_DAYS}).` : `Current — newest report's period ended ${latest.ageDays} days ago.`}
            </p>
          )}
          {!ev.length ? <p className="px-5 py-4 text-sm text-muted-foreground">No reports on file.</p> : (
            <ul className="divide-y divide-border">
              {ev.map((e, i) => (
                <li key={e.document + i} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-sm">
                  <span><span className="font-medium">{e.type}</span> <span className="text-muted-foreground">· {e.document}</span></span>
                  <span className="font-mono text-xs text-muted-foreground">period ends {fmt(e.periodEnd)} · added {fmt(e.uploaded)} by {e.uploadedBy} · <span className={e.stale ? "text-critical" : "text-low"}>{e.stale ? "stale" : "current"}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <form onSubmit={addEvidence} className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Add new evidence</h2>
          <label className="block text-xs">Type
            <select value={type} onChange={(e) => setType(e.target.value)} className={input}>{EVIDENCE_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label className="block text-xs">Report period ends
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} max="2026-11-12" className={input} />
          </label>
          <label className="block text-xs">Document name (optional)
            <input value={doc} onChange={(e) => setDoc(e.target.value)} maxLength={120} placeholder="e.g. kestrel-soc2-2026.pdf" className={input} />
          </label>
          {err && <p className="text-xs text-destructive">{err}</p>}
          <button className="inline-flex items-center gap-1 bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{added ? <><Check className="h-4 w-4" /> Added</> : "Add evidence"}</button>
        </form>

        <form onSubmit={saveDetails} className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Vendor details</h2>
          <label className="block text-xs">Security owner
            <input value={sec} onChange={(e) => setSec(e.target.value)} maxLength={80} placeholder="Unassigned" className={input} />
          </label>
          <label className="block text-xs">Business owner
            <input value={biz} onChange={(e) => setBiz(e.target.value)} maxLength={80} placeholder="Unassigned" className={input} />
          </label>
          <label className="block text-xs">Assessment status
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={input}>{ASSESSMENT_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}</select>
          </label>
          <button className="inline-flex items-center gap-1 bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{saved ? <><Check className="h-4 w-4" /> Saved</> : "Save details"}</button>
        </form>
        <p className="text-xs text-muted-foreground md:col-span-2">Changes are saved in this browser only. The original spreadsheet data isn't changed.</p>
      </main>
    </div>
  );
}
