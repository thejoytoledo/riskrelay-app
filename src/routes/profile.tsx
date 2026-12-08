import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, UserRound } from "lucide-react";
import { $getSessionUser } from "@/lib/session";
import { PageHeader } from "@/components/tprm/PageHeader";

export const ROLES = ["Third-party risk analyst", "Security lead", "Vendor / business owner", "Procurement", "Viewer"] as const;
const KEY = "chainsight-role";

export const Route = createFileRoute("/profile")({
  loader: () => $getSessionUser(),
  head: () => ({ meta: [
    { title: "Your profile — RiskRelay" },
    { name: "description", content: "Your name, email and role in RiskRelay." },
    { property: "og:title", content: "Your profile — RiskRelay" },
    { property: "og:description", content: "Your name, email and role in RiskRelay." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ProfilePage,
});

function ProfilePage() {
  const user = Route.useLoaderData();
  const [role, setRole] = useState<string>(ROLES[0]);
  const [saved, setSaved] = useState(false);
  useEffect(() => { const r = localStorage.getItem(KEY); if (r) setRole(r); }, []);
  const initials = (user?.displayName ?? user?.email ?? "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");
  return (
    <div>
      <PageHeader eyebrow="Account" title="Your profile" />
      <main className="mx-auto max-w-2xl px-6 py-6">
        {!user ? (
          <p className="rounded-lg border border-border bg-card p-6 text-sm">You're not signed in, so we can't show your details. Open this app while signed in to Lovable.</p>
        ) : (
          <section className="rounded-lg border border-border bg-card">
            <div className="flex items-center gap-4 border-b border-border p-6">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-accent text-lg font-semibold text-accent-foreground">{initials || <UserRound />}</span>
              <div><div className="text-lg font-semibold">{user.displayName ?? "No name set"}</div><div className="text-sm text-muted-foreground">{role}</div></div>
            </div>
            <dl className="grid gap-4 p-6 text-sm sm:grid-cols-[120px_1fr]">
              <dt className="text-muted-foreground">Name</dt><dd>{user.displayName ?? "—"}</dd>
              <dt className="text-muted-foreground">Email</dt><dd>{user.email ?? "—"}</dd>
              <dt className="text-muted-foreground">Role</dt>
              <dd>
                <div className="flex flex-wrap gap-2">
                  <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2">{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
                  <button onClick={() => { localStorage.setItem(KEY, role); window.dispatchEvent(new Event("chainsight-role")); setSaved(true); setTimeout(() => setSaved(false), 2000); }} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">{saved ? <><Check className="h-3.5 w-3.5" /> Saved</> : "Save role"}</button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Your role describes what you do here. It's saved in this browser and doesn't change what you can see.</p>
              </dd>
            </dl>
            <p className="border-t border-border px-6 py-3 text-xs text-muted-foreground">Name and email come from your Lovable sign-in.</p>
          </section>
        )}
      </main>
    </div>
  );
}
