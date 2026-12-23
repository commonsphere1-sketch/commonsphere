/**
 * What a country's face card says beside its figures: its capital, its continent's colour, and the note for a place less
 * is published about. Shared by the Countries page - its cards and its window - and the cards a reader places on the Dashboard.
 */
import { countriesData, type Country } from "../data/countriesData";
import { COUNTRY_PANELS, type PanelField } from "../data/countryPanels";
import { TONE } from "./chipTone";
import { hdiTone } from "./hdiTier";
import { has } from "./na";

/**
 * The per-country figures the overview, demographics and sociology panels
 * show, from countryPanels.ts (build-country-panels.cjs), with each one's
 * year. This replaced COUNTRY_EXTENDED, a hand-written table that also held
 * credit ratings, stock-index levels, bond yields and exchange rates frozen
 * at whatever day they were typed - the S&P 500 at 5,320 - none of which
 * was shown, and none of which can be right for long.
 */
export function countryExt(id: string) {
  const p = COUNTRY_PANELS[id];
  if (!p) return undefined;
  const v = (f: PanelField) => p[f]?.v;
  const y: Partial<Record<PanelField, string>> = {};
  for (const [k, f] of Object.entries(p)) if (f) y[k as PanelField] = f.y;
  return {
    medianAge: v("medianAge"),
    urbanPct: v("urbanPct"),
    birthRate: v("birthRate"),
    deathRate: v("deathRate"),
    internetPct: v("internetPct"),
    gini: v("gini"),
    cpiScore: v("cpiScore"),
    y,
  };
}

/** The headline figures a card shows; how many are unpublished decides the note. */
const HEADLINE_FIELDS = [
  "population",
  "gdp",
  "gdpGrowth",
  "lifeExpectancy",
  "unemploymentRate",
  "inflationRate",
  "humanDevelopmentIndex",
] as const;

export const unpublishedCount = (c: Country) =>
  HEADLINE_FIELDS.filter((f) => !has(c[f])).length;

/** "None" alone reads as a missing value; say what it means. */
export const capitalLabel = (c: Country) => (c.capital === "None" ? "No capital" : c.capital);

/** A place's name from its ISO code, for the administering state. */
export const nameOfCode = (code: string) => countriesData.find((c) => c.code === code)?.name ?? code;

/**
 * The badge for a place the site can say less about: one with no permanent
 * population, a territory, one with several headline figures no source
 * publishes, or a combination. Null for the rest.
 */
export function coverageLabel(c: Country): string | null {
  if (c.uninhabited) return c.sovereign ? "Uninhabited · territory" : "Uninhabited";
  const limited = unpublishedCount(c) >= 3;
  if (c.territory) return limited ? "Territory · limited data" : "Territory";
  return limited ? "Limited data" : null;
}

/* One hue per continent and per HDI band, from the shared chip palette
   (src/lib/chipTone.ts), which pairs each for light and dark mode. */
export const continentColors: Record<string, string> = {
  "North America": TONE.blue,
  Asia: TONE.amber,
  Europe: TONE.violet,
  "South America": TONE.emerald,
  Africa: TONE.orange,
  Oceania: TONE.teal,
  Antarctica: TONE.sky,
};

/* The HDI chip's colour is the UNDP's tier for the index (lib/hdiTier.ts): it was set by cut-offs of the page's own. */
export const hdiBadge = (hdi: number) => hdiTone(hdi);
