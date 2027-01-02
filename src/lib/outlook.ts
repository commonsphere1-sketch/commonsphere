/**
 * The outlooks for the economy as the pages name them: whose figures each
 * series is, past and projected. The series are projections.ts's.
 */
import { PROJECTION_SOURCES as P, type CountryOutlook, type Outlook } from "../data/projections";

type Source = { label: string; url: string };

/** The first year that is a projection, and the last. */
export const OUTLOOK = P.outlook;
/** Behind the world's line, and the OECD members' and the rest's. */
export const WORLD_OUTLOOK_SOURCES: Source[] = [P.past, P.oecd];
export const WORLD_DEBT_SOURCES: Source[] = [P.debt, P.past];
/** Behind a list of every economy's. */
export const COUNTRY_OUTLOOK_SOURCES: Source[] = [P.past, P.debt, P.oecd, P.gep, P.mpo, P.taiwan, P.adb];
/** How the two are named in a heading. */
export const OUTLOOK_NAMES = "World Bank record, OECD and World Bank outlooks";

/** Who projects a measure for an economy; null where its series ends with the record. */
export const projectorOf = (c: CountryOutlook, key: keyof Outlook): Source | null => {
  const by = c.by[key];
  return by ? P[by] : null;
};

/** Behind what is shown for one economy, or a few: the record, and each outlook joined to it. */
export function outlookSources(cs: CountryOutlook[], keys: (keyof Outlook)[]): Source[] {
  const out = new Map<string, Source>();
  const put = (s: Source | null) => s && out.set(s.label, s);
  for (const c of cs) for (const k of keys) {
    if (!c[k]?.length) continue;
    put(k === "debt" ? P.debt : c.code === "TW" ? (k === "inflation" || k === "unemployment" ? P.adb : P.taiwan) : P.past);
    put(projectorOf(c, k));
  }
  return [...out.values()];
}
