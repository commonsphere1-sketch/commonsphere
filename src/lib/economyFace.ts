/**
 * What an economy's face card says beside its figures: its flag and code, its currency, its rating's colour, the degree of
 * inflation it is at, and what its GDP bar is measured against. Shared by the Economies page - its cards, its window and its
 * currency tool - and the cards a reader places on the Dashboard.
 */
import { countriesData } from "../data/countriesData";
import { ECONOMY_FIGURE_SOURCES, economiesData, type Economy } from "../data/economiesData";
import { WORLD } from "../data/worldview";
import { TONE } from "./chipTone";
import { economyStatus } from "./economyStatus";
import { usdFromBillions } from "./money";
import { has } from "./na";

/** World GDP and its year: the World Bank's aggregate, as the Worldview page has it (data/worldview.ts). It was written in here, and fell behind the Bank's own revision. */
const [worldYear, worldUsd] = WORLD.gdp.series[WORLD.gdp.series.length - 1];
export const WORLD_GDP_T = worldUsd / 1e12;
export const WORLD_GDP_YEAR = worldYear;

/**
 * A dollar amount given in billions, scaled so it always reads as a real
 * figure: $30.77T, $259B, $66M, $420K. The smaller economies are tens of
 * millions of dollars, which in trillions to two places would read "$0.00T".
 */
export const fmtUsdB = (b: number) => usdFromBillions(b);
export const fmtUsdT = (t: number) => fmtUsdB(t * 1000);
/** Whether an economy is a group of countries - a region or a bloc - and not one place. */
export const isGroup = (e: Economy) => e.entityType === "Region" || e.entityType === "Bloc";
/** The largest GDP among single places, and among groups of them: what a card's GDP bar is measured against, each kind beside its own. */
const largestGdp = (group: boolean) => economiesData.filter((e) => isGroup(e) === group && Number.isFinite(e.gdpTrillions)).reduce((top, e) => (e.gdpTrillions > top.gdpTrillions ? e : top));
export const LARGEST_GDP = { place: largestGdp(false), group: largestGdp(true) };
/** The flag an economy's card carries behind it: its country's, by its own code or by its name; the European Union's own; none for a region of several countries. */
const FLAG_CODE_BY_NAME = new Map(countriesData.map((c) => [c.name, c.code]));
/** An economy's ISO code, where it is a country (or the European Union, which has a flag of its own). Three go by a name the list of countries does not use for them. */
export const economyCode = (e: Economy) => e.iso2 ?? ({ "European Union": "EU", Turkey: "TR", Czechia: "CZ" } as Record<string, string>)[e.name] ?? FLAG_CODE_BY_NAME.get(e.name);
export const economyFlag = (e: Economy) => {
  const code = economyCode(e);
  return code ? `https://flagcdn.com/w640/${code.toLowerCase()}.png` : null;
};

/** Most cards carry a central-bank policy rate; the generated ones the World Bank lending rate. */
export const rateLabel = (e: Economy) =>
  e.interestRateBasis === "lending" ? "Lending Rate" : "Interest Rate";

/** Below this GDP ($10 billion) a generated economy is called small on its card. */
export const SMALL_ECONOMY_T = 0.01;

/**
 * What the card calls an economy built only from published figures. The
 * entity-type chip already says "Territory", so a territory needs only the
 * data note.
 */
export function limitedLabel(e: Economy): string {
  if (e.noFiguresReason) return "No published figures";
  if (e.entityType !== "Territory" && has(e.gdpTrillions) && e.gdpTrillions < SMALL_ECONOMY_T)
    return "Small economy · limited data";
  return "Limited data";
}

/** The degree of inflation an economy is at, with the year that figure is for: from the source it is cited to, or the card's own record. */
export function statusOf(economy: Economy) {
  const year = (ECONOMY_FIGURE_SOURCES[economy.id] as Record<string, { year: string } | undefined> | undefined)?.inflationRate?.year ?? economy.figureYears?.inflationRate;
  return economyStatus(economy.inflationRate, year);
}

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CNY: "¥",
  INR: "₹",
  BRL: "R$",
  CAD: "CA$",
  AUD: "A$",
  KRW: "₩",
  RUB: "₽",
  MXN: "MX$",
  IDR: "Rp",
  CHF: "Fr",
  ARS: "$",
  AED: "د.إ",
  SAR: "﷼",
  TRY: "₺",
  PLN: "zł",
  SEK: "kr",
  DKK: "kr",
  NOK: "kr",
  SGD: "S$",
  MYR: "RM",
  ILS: "₪",
  EGP: "£",
  ZAR: "R",
  THB: "฿",
  NGN: "₦",
  PKR: "₨",
  VND: "₫",
  CLP: "$",
  PHP: "₱",
  BDT: "৳",
  NZD: "NZ$",
  HUF: "Ft",
  CZK: "Kč",
  RON: "lei",
  BGN: "лв",
  HRK: "€",
  UAH: "₴",
  RSD: "дин",
  KWD: "د.ك",
  QAR: "﷼",
  ETB: "Br",
  KES: "KSh",
  GHS: "₵",
  TZS: "TSh",
  AOA: "Kz",
  MAD: "د.م.",
  MZN: "MT",
  PEN: "S/.",
  VES: "Bs.S",
  TWD: "NT$",
  HKD: "HK$",
  UZS: "so'm",
  KZT: "₸",
  MMK: "K",
  KHR: "៛",
  LKR: "Rs",
  ISK: "kr",
  NPR: "Rs",
  IRR: "﷼",
  IQD: "ع.د",
  COP: "$",
};

export const getCurrencyDisplay = (code: string, name: string) => {
  const sym = CURRENCY_SYMBOLS[code];
  return sym ? `${sym} ${code} · ${name}` : `${code} · ${name}`;
};

export const ratingColor = (r: string) => {
  if (r.startsWith("AAA")) return TONE.green;
  if (r.startsWith("AA")) return TONE.teal;
  if (r.startsWith("A")) return TONE.yellow;
  return TONE.orange;
};
