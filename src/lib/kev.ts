/** CISA Known Exploited Vulnerabilities matching (adapted from RiskRelay). */
export const CISA_KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

export const KEV_ALIASES: Record<string, string[]> = {
  "Amazon Web Services": ["amazon", "aws"],
  DocuSign: ["docusign"],
  "Entra (Office 365)": ["microsoft"],
  "Google Cloud Platform": ["google"],
  Jira: ["atlassian"],
  "Microsoft Azure": ["microsoft"],
  Rippling: ["rippling"],
  Salesforce: ["salesforce"],
  Slack: ["slack"],
  Snowflake: ["snowflake"],
  Vanta: ["vanta"],
};

export interface KevItem { cve: string; name: string; product: string; added: string; url: string; ransomware: boolean }
export interface KevRaw { cveID?: unknown; vendorProject?: unknown; product?: unknown; vulnerabilityName?: unknown; dateAdded?: unknown; knownRansomwareCampaignUse?: unknown }

export function matchKev(vendor: string, items: KevRaw[], sinceDays = 365, today = new Date()): KevItem[] {
  const aliases = KEV_ALIASES[vendor] ?? [];
  const cutoff = today.getTime() - sinceDays * 86400000;
  return items
    .filter((i) => typeof i.vendorProject === "string" && aliases.includes(i.vendorProject.trim().toLowerCase()))
    .filter((i) => typeof i.cveID === "string" && /^CVE-\d{4}-\d{4,}$/.test(i.cveID))
    .filter((i) => typeof i.dateAdded === "string" && Date.parse(i.dateAdded) >= cutoff)
    .map((i) => ({
      cve: i.cveID as string,
      name: String(i.vulnerabilityName ?? ""),
      product: String(i.product ?? ""),
      added: i.dateAdded as string,
      url: `https://www.cve.org/CVERecord?id=${i.cveID}`,
      ransomware: i.knownRansomwareCampaignUse === "Known",
    }))
    .sort((a, b) => b.added.localeCompare(a.added));
}
