import { createServerFn } from "@tanstack/react-start";

export const summarizeVendor = createServerFn({ method: "POST" })
  .validator((d: { vendorId: string }) => {
    if (typeof d?.vendorId !== "string" || d.vendorId.length > 100) throw new Error("Invalid vendor");
    return d;
  })
  .handler(async ({ data }) => {
    const { generateVendorSummary, SummaryError } = await import("./ai-summary.server");
    try {
      return { ok: true as const, ...(await generateVendorSummary(data.vendorId)) };
    } catch (e) {
      if (e instanceof SummaryError) return { ok: false as const, error: e.message };
      throw e;
    }
  });
