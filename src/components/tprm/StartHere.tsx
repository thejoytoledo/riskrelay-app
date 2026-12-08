import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";

const TERMS: [string, string][] = [
  ["Vendor", "A company you pay for a product or service, like Slack or Amazon Web Services."],
  ["Supplier of a vendor (fourth party)", "A company your vendor relies on. If it has a problem, your vendor — and you — may too."],
  ["Risk before / after checks", "How risky a vendor is by nature, and how risky it still is after your team reviewed its security."],
  ["Security report (SOC 2, ISO 27001)", "An independent audit proving a vendor protects data. It covers a past period, so it goes out of date."],
  ["Out of date", "The report covers a period that ended more than 6 months ago."],
  ["Single sign-on (SSO)", "One login (e.g. Microsoft) used to get into many tools. If it breaks, all those tools are affected."],
  ["Exposure score", "How much harm a vendor could do: the data it holds, the access it has and how much you depend on it."],
];

export function StartHere() {
  const [open, setOpen] = useState(true);
  const [terms, setTerms] = useState(false);
  useEffect(() => { if (localStorage.getItem("chainsight-start-dismissed")) setOpen(false); }, []);
  if (!open) return <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"><BookOpen className="h-3.5 w-3.5" /> How to use this page</button>;
  return (
    <section className="rounded-lg border border-border bg-accent p-5">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 className="font-semibold text-accent-foreground">New here? Start with these three things</h2>
          <ol className="mt-2 grid gap-2 text-sm md:grid-cols-3">
            <li className="rounded-md bg-card p-3"><strong>1. Look at the map below.</strong> Click any vendor to see which other vendors would be hit if it had a problem.</li>
            <li className="rounded-md bg-card p-3"><strong>2. Fix what <Link to="/reviews" className="text-primary underline">needs attention</Link>.</strong> These are vendors with a renewal, overdue check or no owner.</li>
            <li className="rounded-md bg-card p-3"><strong>3. Refresh <Link to="/evidence" className="text-primary underline">out-of-date reports</Link>.</strong> Ask the vendor for a newer security report and add it.</li>
          </ol>
          <button onClick={() => setTerms(!terms)} className="mt-3 text-xs font-medium text-primary hover:underline">{terms ? "Hide" : "What do these words mean?"}</button>
          {terms && <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">{TERMS.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>)}</dl>}
        </div>
        <button aria-label="Hide guide" onClick={() => { setOpen(false); localStorage.setItem("chainsight-start-dismissed", "1"); }} className="rounded p-1 hover:bg-card"><X className="h-4 w-4" /></button>
      </div>
    </section>
  );
}
