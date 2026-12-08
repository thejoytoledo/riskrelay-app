import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";
const KEY = "chainsight-theme";

function apply(t: Theme) {
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => { setTheme((localStorage.getItem(KEY) as Theme) || "system"); }, []);
  useEffect(() => {
    apply(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);
  const pick = (t: Theme) => { localStorage.setItem(KEY, t); setTheme(t); };
  const opts: [Theme, typeof Sun, string][] = [["light", Sun, "Light"], ["dark", Moon, "Dark"], ["system", Monitor, "Auto"]];
  return (
    <div role="radiogroup" aria-label="Color theme" className="inline-flex rounded-md border border-border bg-card p-0.5">
      {opts.map(([t, Icon, label]) => (
        <button key={t} role="radio" aria-checked={theme === t} title={label} onClick={() => pick(t)}
          className={cn("inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]", theme === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          <Icon className="h-3.5 w-3.5" /><span className="hidden md:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
