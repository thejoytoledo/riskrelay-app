import { createServerFn } from "@tanstack/react-start";

export const refreshFromVanta = createServerFn({ method: "POST" }).handler(async () => {
  const id = process.env["VANTA_CLIENT_ID"];
  const secret = process.env["VANTA_CLIENT_SECRET"];
  if (!id || !secret) return { ok: false as const, error: "Vanta isn't connected yet — its API key hasn't been added." };
  try {
    const { fetchVantaVendors } = await import("./vanta-sync.server");
    const vendors = await fetchVantaVendors(id, secret);
    return { ok: true as const, pulledAt: new Date().toISOString(), vendors };
  } catch (e) {
    console.error(e);
    return { ok: false as const, error: "Vanta didn't accept the request. Check the API key has read access." };
  }
});
