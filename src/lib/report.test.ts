import { describe, expect, it } from "vitest";
import { buildReport } from "./report";
describe("report", () => {
  it("counts all 13 vendors across bands", () => {
    const r = buildReport();
    expect(Object.values(r.bands).reduce((a, b) => a + b, 0)).toBe(13);
  });
  it("names AWS as single point of failure once listed links count", () => expect(buildReport().spof.vendor.name).toBe("Amazon Web Services"));
  it("reflects evidence added in the app", () => {
    const before = buildReport().issues.length;
    const after = buildReport({ "kestrel-ledger-technologies": { evidence: [{ type: "Bridge letter", document: "", periodEnd: "2026-09-30", addedAt: "2026-11-12T00:00:00Z", addedBy: "x" }] } }).issues.length;
    expect(after).toBe(before - 1);
  });
});
