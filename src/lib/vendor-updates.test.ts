import { describe, expect, it } from "vitest";
import { evidenceIssues } from "./vendor-updates";

describe("stale evidence list", () => {
  const issues = evidenceIssues();
  it("lists Kestrel as stale and not Lumenrift", () => {
    expect(issues.find((i) => i.vendor.name === "Kestrel Ledger Technologies")?.kind).toBe("Stale");
    expect(issues.some((i) => i.vendor.name === "Lumenrift Analytics")).toBe(false);
  });
  it("lists high/critical vendors with no report as missing", () => {
    expect(issues.find((i) => i.vendor.name === "Amazon Web Services")?.kind).toBe("Missing");
    expect(issues.some((i) => i.vendor.name === "Slack")).toBe(false);
  });
  it("a current report added in the app clears Kestrel", () => {
    const after = evidenceIssues({ "kestrel-ledger-technologies": { evidence: [{ type: "Bridge letter", document: "", periodEnd: "2026-09-30", addedAt: "2026-11-12T00:00:00Z", addedBy: "Joy" }] } });
    expect(after.some((i) => i.vendor.name === "Kestrel Ledger Technologies")).toBe(false);
  });
  it("an added report older than 180 days is still stale", () => {
    const after = evidenceIssues({ "amazon-web-services": { evidence: [{ type: "SOC 2 Type II", document: "", periodEnd: "Jan 1, 2026", addedAt: "2026-11-12T00:00:00Z", addedBy: "Joy" }] } });
    expect(after.find((i) => i.vendor.name === "Amazon Web Services")?.kind).toBe("Stale");
  });
});
