import { describe, expect, it } from "vitest";
import { vendors, evidence, triggers, links, reportPeriodEnd } from "./risk";

const byName = (n: string) => vendors.find((v) => v.name === n)!;

describe("risk rules", () => {
  it("loads all 13 vendors", () => expect(vendors).toHaveLength(13));
  it("reads SOC 2 period end from notes", () =>
    expect(reportPeriodEnd(byName("Kestrel Ledger Technologies").notes)?.toISOString().slice(0, 10)).toBe("2025-12-31"));
  it("flags Kestrel SOC 2 stale (>180 days) and Lumenrift fresh", () => {
    expect(evidence.find((e) => e.vendor === "Kestrel Ledger Technologies")!.stale).toBe(true);
    expect(evidence.find((e) => e.vendor === "Lumenrift Analytics")!.stale).toBe(false);
  });
  it("triggers renewal review for Kestrel (64 days out) but not Lumenrift", () => {
    expect(triggers.some((t) => t.vendor === "Kestrel Ledger Technologies" && t.kind === "Renewal approaching")).toBe(true);
    expect(triggers.some((t) => t.vendor === "Lumenrift Analytics" && t.kind === "Renewal approaching")).toBe(false);
  });
  it("flags critical cloud providers with no evidence", () =>
    expect(triggers.some((t) => t.vendor === "Amazon Web Services" && t.kind === "No assurance evidence")).toBe(true));
  it("connects AWS and GCP on production write access", () => {
    const l = links.find((x) => [x.a, x.b].sort().join() === ["amazon-web-services", "google-cloud-platform"].join())!;
    expect(l.reasons).toContain("Both write to production");
  });
});

import { exposureFactors, exposureLevel, MAX_EXPOSURE } from "./risk";
describe("exposure summary", () => {
  it("factor points add up to the exposure score", () => {
    for (const v of vendors) expect(exposureFactors(v).reduce((s, f) => s + f.points, 0)).toBe(v.exposure);
  });
  it("AWS is very high exposure (19 of 19)", () => {
    const aws = vendors.find((v) => v.name === "Amazon Web Services")!;
    expect(aws.exposure).toBe(MAX_EXPOSURE);
    expect(exposureLevel(aws.exposure)).toBe("Very high");
  });
});

import { recommendedActions } from "./risk";
describe("action items", () => {
  const kestrel = vendors.find((v) => v.name === "Kestrel Ledger Technologies")!;
  const acts = recommendedActions(kestrel, evidence.filter((e) => e.vendorId === kestrel.id), false);
  it("Kestrel: renewal, stale SOC 2 and owner actions", () => {
    expect(acts.some((a) => a.text.includes("renews in 64 days"))).toBe(true);
    expect(acts.some((a) => a.text.includes("bridge letter"))).toBe(true);
    expect(acts.some((a) => a.text.includes("security owner"))).toBe(true);
  });
  it("AWS (unassessed critical) gets a start-assessment action now", () => {
    const aws = vendors.find((v) => v.name === "Amazon Web Services")!;
    expect(recommendedActions(aws, [], true)[0]).toMatchObject({ priority: "Now" });
  });
});

import { lifecycleSteps } from "./risk";
describe("lifecycle", () => {
  it("Kestrel: assurance needs attention (stale), contract attention", () => {
    const k = vendors.find((v) => v.name === "Kestrel Ledger Technologies")!;
    const s = lifecycleSteps(k, evidence.filter((e) => e.vendorId === k.id));
    expect(s.find((x) => x.name === "Assurance")!.status).toBe("Attention");
    expect(s.find((x) => x.name === "Contract")!.status).toBe("Attention");
  });
  it("Lumenrift: assurance complete with current SOC 2", () => {
    const l = vendors.find((v) => v.name === "Lumenrift Analytics")!;
    expect(lifecycleSteps(l, evidence.filter((e) => e.vendorId === l.id)).find((x) => x.name === "Assurance")!.status).toBe("Complete");
  });
});
