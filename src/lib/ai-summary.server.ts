import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { vendors, evidence, triggers } from "@/lib/risk";
import { buildFourthParty } from "@/lib/fourth";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";
const RUN_ID = "X-Lovable-AIG-Run-ID";

function runIdFetch() {
  let runId: string | undefined;
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (runId && !headers.has(RUN_ID)) headers.set(RUN_ID, runId);
    const res = await fetch(input, { ...init, headers });
    runId ??= res.headers.get(RUN_ID)?.trim() || undefined;
    return res;
  };
}

export class SummaryError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "not recorded");

export function vendorContext(vendorId: string) {
  const v = vendors.find((x) => x.id === vendorId);
  if (!v) return null;
  const fp = buildFourthParty(undefined, vendors.map((x) => x.name)).vendors.find((x) => x.vendor === v.name);
  const ev = evidence.filter((e) => e.vendorId === v.id);
  const tr = triggers.filter((t) => t.vendorId === v.id);
  return [
    `Vendor: ${v.name} (${v.category})`,
    v.services ? `Services: ${v.services}` : null,
    `Inherent risk: ${v.inherent}; residual risk: ${v.residual}`,
    `Assessment status: ${v.status}`,
    `Security owner: ${v.securityOwner ?? "none assigned"}; business owner: ${v.businessOwner ?? "none assigned"}`,
    `Integration access: ${v.access}`,
    `Business criticality: ${v.criticality}`,
    `Data processed: ${v.dataTypes.join(", ") || "not recorded"}`,
    `Contract: start ${fmt(v.contractStart)}, renewal ${fmt(v.renewal)}${v.amount ? `, USD ${v.amount}` : ""}`,
    `Evidence on file: ${ev.length ? ev.map((e) => `${e.type}, report period ended ${fmt(e.periodEnd)} (${e.ageDays} days ago, ${e.stale ? "stale" : "current"})`).join("; ") : "none"}`,
    `Subprocessors: ${fp?.hasData ? `${fp.subs.length} listed (source ${fp.source}${fp.partial ? ", partial list" : ""}): ${fp.subs.slice(0, 25).join(", ")}${fp.subs.length > 25 ? ", ..." : ""}` : "no subprocessor data available (unknown, not none)"}`,
    `Open review triggers: ${tr.length ? tr.map((t) => `${t.kind} — ${t.detail}`).join("; ") : "none"}`,
    v.notes ? `Notes: ${v.notes}` : null,
    `Today is 2026-11-12.`,
  ].filter(Boolean).join("\n");
}

export async function generateVendorSummary(vendorId: string) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new SummaryError(500, "AI is not configured for this app.");
  const context = vendorContext(vendorId);
  if (!context) throw new SummaryError(404, "Vendor not found.");
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch(),
  });
  let failure: unknown;
  const result = streamText({
    model: provider.responses(MODEL),
    instructions:
      "You are a third-party risk analyst writing for a non-technical reader. Use only the facts given; do not invent details. Reply in exactly this format:\nSummary: <2-3 plain sentences on the main risk and what is missing or overdue>\nAdvice:\n- <action to lower or mitigate the risk>\n- <action>\n- <action>\nGive 2-4 advice bullets, most important first, each under 20 words.",
    messages: [{ role: "user", content: context }],
    onError: ({ error }) => { failure = error; },
    providerOptions: {
      openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] },
    },
  });
  const text = (await result.text).trim();
  if (failure || !text) {
    const status = (failure as { statusCode?: number })?.statusCode ?? 502;
    const msg =
      status === 402 ? "Out of AI credits. Add credits in Settings → Plans & credits." :
      status === 429 ? "Too many requests right now. Please try again in a minute." :
      status === 403 ? "AI access is blocked for this workspace." :
      "The AI summary couldn't be generated.";
    throw new SummaryError(status, msg);
  }
  return { summary: text, generatedAt: new Date().toISOString() };
}
