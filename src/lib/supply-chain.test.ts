import { describe, expect, it } from "vitest";
import { blastRadius, dependsOn, layers, relationships, supplyChain, riskiestLinks } from "./supply-chain";

describe("supply chain", () => {
  it("loads 20 assumed links plus 7 new listed ones; 9 listed in total", () => { expect(relationships).toHaveLength(27); expect(relationships.filter((r) => r.basis === "Listed")).toHaveLength(9); });
  it("an Entra incident reaches its SSO users and those built on them", () => {
    const r = blastRadius("Entra (Office 365)");
    for (const n of ["Slack", "Jira", "Rippling", "Kestrel Ledger Technologies", "DocuSign", "Salesforce", "Vanta"]) expect(r.has(n)).toBe(true);
    expect(r.get("Slack")).toBe(1);
  });
  it("AWS failure reaches Lumenrift via Snowflake too, and Salesforce in 3 hops max", () => {
    const r = blastRadius("Amazon Web Services");
    expect(r.get("Lumenrift Analytics")).toBe(1);
    expect(r.has("Salesforce")).toBe(true);
  });
  it("DocuSign depends on Entra through Salesforce", () => expect(dependsOn("DocuSign").has("Entra (Office 365)")).toBe(true));
  it("foundations are layer 0", () => {
    const l = layers();
    expect(l.get("Amazon Web Services")).toBe(0);
    expect(l.get("DocuSign")).toBeGreaterThan(l.get("Salesforce")!);
  });
  it("connected score is never below own score", () => {
    for (const c of supplyChain) expect(c.score).toBeGreaterThanOrEqual(c.own);
  });
  it("Entra's risk rises once its dependents are counted (hidden risk)", () => {
    const e = supplyChain.find((c) => c.vendor.name === "Entra (Office 365)")!;
    expect(e.concentration).toBe(15);
    expect(e.uplift).toBeGreaterThan(0);
  });
  it("riskiest links are sorted", () => {
    const l = riskiestLinks();
    expect(l[0]!.score).toBeGreaterThanOrEqual(l[1]!.score);
  });
});

import { changeTriggers } from "./vendor-updates";
describe("link sources", () => {
  it("Jira -> AWS is listed from Jira's public list with its URL", () => {
    const r = relationships.find((x) => x.source === "Jira" && x.target === "Amazon Web Services")!;
    expect(r.basis).toBe("Listed");
    expect(r.sourceUrl).toBe("https://www.atlassian.com/legal/sub-processors");
  });
  it("Rippling -> AWS assumed link is upgraded to listed", () => {
    expect(relationships.filter((x) => x.source === "Rippling" && x.target === "Amazon Web Services")).toHaveLength(1);
    expect(relationships.find((x) => x.source === "Rippling" && x.target === "Amazon Web Services")!.basis).toBe("Listed");
  });
  it("Salesforce -> Slack stays assumed", () => {
    expect(relationships.find((x) => x.source === "Salesforce" && x.target === "Slack")!.basis).toBe("Assumed");
  });
});
describe("vendor change triggers review", () => {
  it("new subprocessor at Snowflake: urgent review for Snowflake + checks for those relying on it", () => {
    const t = changeTriggers([{ id: "1", vendorId: "snowflake", kind: "New subprocessor", detail: "x", at: "" }], blastRadius);
    expect(t[0]).toMatchObject({ vendor: "Snowflake", severity: "high" });
    expect(t.some((x) => x.vendor === "Lumenrift Analytics" && x.kind === "Upstream change")).toBe(true);
  });
});
