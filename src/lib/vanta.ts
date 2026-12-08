import data from "@/data/vanta.json";

export interface VantaDetails {
  vantaId: string; state: string; contactName: string | null; contactEmail: string | null;
  trustCenterUrls: string[]; riskAttributes: { label: string; riskLevel: string }[];
}
/** When the bundled Vanta snapshot was pulled. */
export const VANTA_SYNCED_AT = new Date(data.syncedAt);
export const vantaDetails = (name: string): VantaDetails | undefined => (data.vendors as Record<string, VantaDetails>)[name];
