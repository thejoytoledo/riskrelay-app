// Server-only: fetches vendors from the Vanta REST API with the app's own credentials.
import type { LiveVendor } from "./vanta-store";
export type { LiveVendor };
type Raw = Record<string, unknown>;
const str = (x: unknown) => (typeof x === "string" && x.trim() ? x : null);
const pick = (o: Raw, ...keys: string[]) => { for (const k of keys) { const v = str(o[k]); if (v) return v; } return null; };

export function mapVendor(o: Raw): LiveVendor {
  const cat = o["category"] as Raw | string | undefined;
  return {
    name: String(o["name"] ?? ""),
    state: pick(o, "status", "state"),
    website: pick(o, "websiteUrl"),
    category: typeof cat === "string" ? cat : cat ? pick(cat, "displayName", "label") : null,
    inherent: pick(o, "inherentRiskLevel"),
    residual: pick(o, "residualRiskLevel"),
    renewal: pick(o, "contractRenewalDate")?.slice(0, 10) ?? null,
    contractStart: pick(o, "contractStartDate")?.slice(0, 10) ?? null,
    services: pick(o, "servicesProvided"),
    contactName: pick(o, "accountManagerName", "contactName"),
    contactEmail: pick(o, "accountManagerEmail", "contactEmail"),
    notes: pick(o, "additionalNotes", "otherInformation"),
  };
}

export async function fetchVantaVendors(clientId: string, clientSecret: string): Promise<LiveVendor[]> {
  const tok = await fetch("https://api.vanta.com/oauth/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, scope: "vanta-api.all:read", grant_type: "client_credentials" }),
  });
  if (!tok.ok) throw new Error(`Vanta sign-in failed [${tok.status}]: ${await tok.text()}`);
  const { access_token } = (await tok.json()) as { access_token: string };
  const out: LiveVendor[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 50; i++) {
    const url = new URL("https://api.vanta.com/v1/vendors");
    url.searchParams.set("pageSize", "100");
    if (cursor) url.searchParams.set("pageCursor", cursor);
    const r = await fetch(url, { headers: { Authorization: `Bearer ${access_token}`, Accept: "application/json" } });
    if (!r.ok) throw new Error(`Vanta vendors request failed [${r.status}]: ${await r.text()}`);
    const body = (await r.json()) as { results?: { data?: Raw[]; pageInfo?: { hasNextPage?: boolean; endCursor?: string } } };
    out.push(...(body.results?.data ?? []).map(mapVendor));
    const p = body.results?.pageInfo;
    if (!p?.hasNextPage || !p.endCursor) break;
    cursor = p.endCursor;
  }
  return out;
}
