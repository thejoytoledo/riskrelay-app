import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ProfileChip } from "@/components/tprm/ProfileChip";
import { ThemeSwitch } from "@/components/tprm/ThemeSwitch";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "RiskRelay — Supply chain risk" },
      { name: "description", content: "See third-party risk across your whole supply chain." },
      { property: "og:title", content: "RiskRelay — Supply chain risk" },
      { property: "og:description", content: "See third-party risk across your whole supply chain." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("chainsight-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

function AppShell({ children }: { children: ReactNode }) {
  const nav = "flex h-10 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground";
  const act = { className: "bg-accent font-medium text-accent-foreground" };
  return (
    <div className="min-h-screen md:pl-56">
      <aside className="flex items-center gap-4 border-b border-border bg-sidebar px-4 py-3 md:fixed md:inset-y-0 md:left-0 md:w-56 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-4 md:py-7">
        <Link to="/" className="flex items-center gap-2 px-2 text-xl font-bold"><span className="grid h-7 w-7 place-items-center rounded-md bg-primary text-sm text-primary-foreground">R</span>RiskRelay<span className="-ml-1.5 text-primary">.</span></Link>
        <p className="hidden px-3 pt-6 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground md:block">Workspace</p>
        <nav className="flex gap-1 md:flex-col">
          <Link to="/" className={nav} activeProps={act} activeOptions={{ exact: true }}>Overview</Link>
          <Link to="/vendors" className={nav} activeProps={act} activeOptions={{ exact: true }}>Vendors</Link>
          <Link to="/reviews" className={nav} activeProps={act}>Needs attention</Link>
          <Link to="/evidence" className={nav} activeProps={act}>Out-of-date reports</Link>
          <Link to="/reports" className={nav} activeProps={act}>Reports</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0 md:mt-auto md:flex-col md:items-stretch md:pb-4"><ProfileChip /><div className="md:px-3"><ThemeSwitch /></div></div>
        <div className="hidden px-3 text-[11px] md:block">
          <p className="flex items-center gap-2 font-medium"><span className="h-1.5 w-1.5 rounded-full bg-low" />Sample data</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Vendor export of Nov 12, 2026. Not live-connected to Vanta.</p>
        </div>
      </aside>
      {children}
    </div>
  );
}

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AppShell><Outlet /></AppShell>
    </QueryClientProvider>
  );
}
