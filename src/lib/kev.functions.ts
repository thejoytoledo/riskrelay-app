import { createServerFn } from "@tanstack/react-start";
import { CISA_KEV_URL, KEV_ALIASES, matchKev, type KevItem, type KevRaw } from "./kev";

export const scanKev = createServerFn({ method: "POST" }).handler(async () => {
  try {
    const res = await fetch(CISA_KEV_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { ok: false as const, error: `CISA catalog returned ${res.status}.` };
    const body = (await res.json()) as { vulnerabilities?: KevRaw[] };
    if (!Array.isArray(body.vulnerabilities)) return { ok: false as const, error: "CISA catalog could not be read." };
    const results: Record<string, KevItem[]> = {};
    for (const v of Object.keys(KEV_ALIASES)) results[v] = matchKev(v, body.vulnerabilities).slice(0, 25);
    return { ok: true as const, scannedAt: new Date().toISOString(), results };
  } catch {
    return { ok: false as const, error: "CISA catalog is unavailable right now." };
  }
});
