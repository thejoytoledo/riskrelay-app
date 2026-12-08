import { describe, expect, it } from "vitest";
import { buildFourthParty } from "./fourth";
import { vendors } from "./risk";

const fp = buildFourthParty(undefined, vendors.map((v) => v.name));
const get = (n: string) => fp.vendors.find((v) => v.vendor === n)!;

describe("fourth parties", () => {
  it("covers 13 vendors", () => expect(fp.vendors).toHaveLength(13));
  it("keeps Vanta data for the 5 vendors that have it", () => {
    for (const n of ["Amazon Web Services", "Google Cloud Platform", "Salesforce", "Snowflake", "Vanta"]) expect(get(n).source).toBe("vanta");
  });
  it("fills Jira, DocuSign, Entra, Slack and Rippling from the web", () => {
    for (const n of ["Jira", "DocuSign", "Entra (Office 365)", "Slack", "Rippling"]) {
      expect(get(n).source).toBe("web");
      expect(get(n).hasData).toBe(true);
    }
  });
  it("shows Azure, Kestrel and Lumenrift as no subprocessor data", () => {
    expect(fp.vendors.filter((v) => !v.hasData).map((v) => v.vendor).sort()).toEqual(
      ["Kestrel Ledger Technologies", "Lumenrift Analytics", "Microsoft Azure"]);
  });
  it("marks Entra and Slack as partial", () => {
    expect(get("Entra (Office 365)").partial).toBe(true);
    expect(get("Slack").partial).toBe(true);
    expect(get("Jira").partial).toBe(false);
  });
  it("Cloudflare and OpenAI are shared by Vanta and Salesforce", () => {
    for (const k of ["cloudflare", "openai"]) {
      const s = fp.shared.find((x) => x.key === k)!;
      expect(s.vendors).toEqual(expect.arrayContaining(["Vanta", "Salesforce"]));
    }
  });
});
