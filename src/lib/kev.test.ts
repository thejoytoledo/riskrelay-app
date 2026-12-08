import { describe, expect, it } from "vitest";
import { matchKev } from "./kev";
const today = new Date("2026-11-12");
const items = [
  { cveID: "CVE-2026-1111", vendorProject: "Microsoft", product: "Exchange", vulnerabilityName: "x", dateAdded: "2026-10-01" },
  { cveID: "CVE-2020-2222", vendorProject: "Microsoft", product: "Old", vulnerabilityName: "y", dateAdded: "2021-01-01" },
  { cveID: "bad", vendorProject: "Microsoft", dateAdded: "2026-10-01" },
  { cveID: "CVE-2026-3333", vendorProject: "Atlassian", product: "Confluence", vulnerabilityName: "z", dateAdded: "2026-09-01" },
];
describe("CISA KEV matching", () => {
  it("matches vendor aliases within the last year only", () => {
    expect(matchKev("Microsoft Azure", items, 365, today).map((i) => i.cve)).toEqual(["CVE-2026-1111"]);
    expect(matchKev("Jira", items, 365, today).map((i) => i.cve)).toEqual(["CVE-2026-3333"]);
  });
  it("vendors without aliases never match", () => expect(matchKev("Kestrel Ledger Technologies", items, 365, today)).toEqual([]));
});
