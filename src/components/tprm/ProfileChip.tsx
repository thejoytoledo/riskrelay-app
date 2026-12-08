import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { $getSessionUser, type SessionUser } from "@/lib/session";

export function ProfileChip() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [role, setRole] = useState("Third-party risk analyst");
  useEffect(() => {
    $getSessionUser().then(setUser).catch(() => setUser(null));
    const read = () => { const r = localStorage.getItem("chainsight-role"); if (r) setRole(r); };
    read(); window.addEventListener("chainsight-role", read);
    return () => window.removeEventListener("chainsight-role", read);
  }, []);
  const name = user?.displayName ?? user?.email ?? "Your profile";
  return (
    <Link to="/profile" className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-accent" activeProps={{ className: "bg-accent" }}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{name.slice(0, 1).toUpperCase()}</span>
      <span className="hidden min-w-0 md:block"><span className="block truncate text-xs font-medium">{name}</span><span className="block truncate text-[10px] text-muted-foreground">{user ? role : "Not signed in"}</span></span>
    </Link>
  );
}
