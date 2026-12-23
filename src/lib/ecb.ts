/**
 * The European Central Bank's euro reference rates, read from its data API as they are asked for: the Economies windows'
 * currency tab (components/EconomyCurrency.tsx) and the Current status of an economy (lib/placeStatus.ts) read them here.
 */
const ECB = "https://data-api.ecb.europa.eu/service/data/EXR";
export const ECB_SOURCE = {
  label: "European Central Bank — euro foreign exchange reference rates",
  url: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
};
/** A day or a month, and how many of the currency one euro bought. */
export type EcbPoint = [date: string, value: number];

/** The ECB's CSV, figures only: each currency's observations, oldest first. */
export async function ecb(query: string): Promise<Map<string, EcbPoint[]>> {
  const r = await fetch(`${ECB}/${query}${query.includes("?") ? "&" : "?"}format=csvdata&detail=dataonly`);
  if (!r.ok) throw new Error(`ECB ${r.status}`);
  const [head, ...rows] = (await r.text()).trim().split(/\r?\n/);
  const cols = head.split(",");
  const [iCur, iDate, iVal] = [cols.indexOf("CURRENCY"), cols.indexOf("TIME_PERIOD"), cols.indexOf("OBS_VALUE")];
  const out = new Map<string, EcbPoint[]>();
  for (const row of rows) {
    const f = row.split(",");
    const v = Number(f[iVal]);
    if (!f[iCur] || !f[iDate] || !Number.isFinite(v) || v <= 0) continue;
    if (!out.has(f[iCur])) out.set(f[iCur], []);
    out.get(f[iCur])!.push([f[iDate], v]);
  }
  for (const p of out.values()) p.sort((a, b) => a[0].localeCompare(b[0]));
  return out;
}
