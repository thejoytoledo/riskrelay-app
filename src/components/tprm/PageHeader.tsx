import type { ReactNode } from "react";
export function PageHeader({ eyebrow, title, sub, children }: { eyebrow: string; title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-4 px-6 py-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-semibold">{title}</h1>
          {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
        </div>
        {children && <div className="ml-auto">{children}</div>}
      </div>
    </header>
  );
}
