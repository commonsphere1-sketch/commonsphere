/**
 * What the Compare page's chart puts side by side: every measure, in the
 * category it belongs to, each figure with its year and the body that
 * publishes it.
 *
 * Asked for on 30 December 2026 as "more categories that pertain to the
 * site's purpose" - showing the condition of the world. Nearly all of it was
 * already held in the site's own files and is read from them here, so that a
 * place's figure is the same on this chart as in its window; what was missing
 * is in countryCondition.ts. Nothing is worked out but the deaths in conflict,
 * which are three published counts added together, and says so.
 *
 * The chart loads this with itself, after the page: it is not in RankRow, as
 * the leaderboard under it draws a bar for each measure in that list.
 */
import { AIR_QUALITY, AIR_QUALITY_SOURCE } from "../data/airQuality";
import { AREA_SOURCES, COUNTRY_AREA } from "../data/countryArea";
import { countriesData } from "../data/countriesData";
import { COUNTRY_CONDITION, COUNTRY_CONDITION_SOURCES, type ConditionKey } from "../data/countryCondition";
import { COUNTRY_CRIME, CRIME_SOURCES } from "../data/countryCrime";
import { COUNTRY_ENERGY, ENERGY_SOURCE } from "../data/countryEnergy";
import { COUNTRY_INDEXES, INDEX_DEFS, type IndexId } from "../data/countryIndexes";
import { COUNTRY_INDICATORS, COUNTRY_INDICATOR_FALLBACKS } from "../data/countryIndicators";
import { COUNTRY_LABOUR, COUNTRY_LABOUR_SOURCES } from "../data/countryLabour";
import { COUNTRY_PANELS, PANEL_SOURCES, type PanelField } from "../data/countryPanels";
import { COUNTRY_REPORT_SOURCES, SAFETY } from "../data/countryReports";
import { COUNTRY_SLUMS, COUNTRY_SLUMS_SOURCE } from "../data/countrySlums";
import { LAND_USE, LAND_USE_SOURCE } from "../data/landUse";
import { MILITARY_MEASURED, MILITARY_SOURCES } from "../data/militarySpending";
import { PRISON_RATES, PRISON_SOURCES, UNSENTENCED, prisonSource } from "../data/prisonRates";
import { PUBLIC_SECURITY, PUBLIC_SECURITY_SOURCES } from "../data/publicSecurity";
import { PUBLIC_SERVICES, PUBLIC_SERVICE_SOURCES } from "../data/publicServices";
import { RIGHTS, RIGHTS_SOURCE } from "../data/rights";
import { STATE_ENERGY, STATE_ENERGY_SOURCE, STATE_ENERGY_YEAR } from "../data/stateEnergy";
import { STATE_HEALTH_SAFETY_SOURCES, STATE_HOMICIDE, STATE_LIFE_EXPECTANCY } from "../data/stateHealthSafety";
import { STATE_INDICATORS, STATE_SOURCES, STATE_TAX_SOURCES } from "../data/stateIndicators";
import { STATE_SCHOOLS, STATE_SCHOOLS_SOURCES } from "../data/stateSchools";
import { usStatesData } from "../data/statesData";
import type { RankRow } from "./rankRows";

type Source = { label: string; url: string };
/** A figure, the year it is for and who publishes it. */
export type Fig = { v: number; y?: string | number; s?: Source };

export type GroupId = "overview" | "economy" | "equality" | "health" | "education" | "safety" | "rights" | "environment" | "daily" | "people";

export interface Measure {
  id: string;
  group: Exclude<GroupId, "overview">;
  label: string;
  /** What it is, in a line: the tooltip of its name. */
  about: string;
  /** Which end is better: 1 the higher, -1 the lower, 0 neither. */
  good: 1 | -1 | 0;
  /**
   * Where the figures are not all on one footing, those that are: "kind" where
   * a country's and a US state's are counted differently, "states" where each
   * country has its own way and only the states share one. No best is marked,
   * and no rank given, across the difference.
   */
  alike?: "kind" | "states";
  show: (v: number) => string;
  read: (r: RankRow) => Fig | null;
  /**
   * The same measure from a publisher whose licence lets a commercial site use it, where that is not the one `read` gives.
   * The opened row under the chart shows this one (lib/openLicences.ts), with its own year.
   */
  open?: (r: RankRow) => Fig | null;
  /** Its own colour, where the Dashboard's chart gives it one; the category's otherwise. */
  color?: string;
}

/* ── Reading a place ── */

const COUNTRY = new Map(countriesData.map((c) => [`country-${c.id}`, c]));
const STATE = new Map(usStatesData.map((s) => [`state-${s.id}`, s]));
const country = (r: RankRow) => (r.type === "country" ? COUNTRY.get(r.id) : undefined);
const state = (r: RankRow) => (r.type === "state" ? STATE.get(r.id) : undefined);
/** The year of a figure whose date may read "2024", "2021-22" or "September 2026 (preliminary)". */
export const yearIn = (y: Fig["y"]) => Number(String(y ?? "").match(/\b(?:19|20)\d\d\b/)?.[0]) || undefined;
/** A figure from before this is left out, as the countries' panels leave it out, rather than set beside those of today. */
export const OLDEST = 2016;
const fig = (v: number | null | undefined, y?: string | number, s?: Source): Fig | null => (typeof v === "number" && isFinite(v) && (yearIn(y) ?? OLDEST) >= OLDEST ? { v, y, s } : null);

const WB = PANEL_SOURCES.wb;
/** A figure the page itself holds, with the year and the source it was given with. */
const held =
  (id: keyof RankRow, ofCountry: (code: string, countryId: string) => { y?: string; s?: Source } | undefined, ofState?: (stateId: string) => { y?: string; s?: Source } | undefined) =>
  (r: RankRow): Fig | null => {
    const c = country(r);
    const st = state(r);
    const from = c ? ofCountry(c.code, c.id) : st ? ofState?.(st.id) : undefined;
    return fig(r[id] as number, from?.y, from?.s);
  };
type IndicatorKey = Exclude<keyof (typeof COUNTRY_INDICATORS)[string], undefined>;
const indicator = (k: IndicatorKey) => (code: string) => {
  const f = COUNTRY_INDICATORS[code]?.[k] as { y: string; s?: keyof typeof COUNTRY_INDICATOR_FALLBACKS } | undefined;
  return f && { y: f.y, s: f.s ? COUNTRY_INDICATOR_FALLBACKS[f.s] : WB };
};
const panelOf = (k: PanelField) => (_: string, id: string) => {
  const f = COUNTRY_PANELS[id]?.[k];
  return f && { y: f.y, s: f.s ? PANEL_SOURCES[f.s] : WB };
};
const yearOf = (k: string, s: Source) => (id: string) => ({ y: STATE.get(`state-${id}`)?.figureYears?.[k], s });
const acs = (y: (i: (typeof STATE_INDICATORS)[string]) => string) => (id: string) => (STATE_INDICATORS[id] ? { y: y(STATE_INDICATORS[id]), s: STATE_SOURCES.acs } : undefined);
const none = () => undefined;

/** Country figures from the site's other files. */
const panel = (k: PanelField) => (r: RankRow) => {
  const c = country(r);
  const f = c && COUNTRY_PANELS[c.id]?.[k];
  return f ? fig(f.v, f.y, f.s ? PANEL_SOURCES[f.s] : WB) : null;
};
const index = (k: IndexId) => {
  const s = INDEX_DEFS.find((d) => d.id === k)?.source;
  return (r: RankRow) => {
    const f = COUNTRY_INDEXES[country(r)?.code ?? ""]?.[k];
    return f ? fig(f.v, f.y, s) : null;
  };
};
const condition = (k: ConditionKey) => (r: RankRow) => {
  const f = COUNTRY_CONDITION[country(r)?.code ?? ""]?.[k];
  return f ? fig(f[0], f[1], COUNTRY_CONDITION_SOURCES[k]) : null;
};
/** The files that write a figure as [year, value]. */
const dated = (of: (code: string) => unknown, s: Source) => (r: RankRow) => {
  const c = country(r);
  const f = c ? (of(c.code) as [number, number] | undefined) : undefined;
  return Array.isArray(f) ? fig(f[1], f[0], s) : null;
};
const safety = (k: "roadDeaths" | "suicide" | "airPollutionDeaths") => dated((c) => SAFETY[c]?.[k], COUNTRY_REPORT_SOURCES.worldBank);
const vdem = (k: "civil" | "expression" | "women") => dated((c) => RIGHTS[c]?.[k], RIGHTS_SOURCE);

/** The Census Bureau's state areas: every one of the site's 50 is its figure (checked 31 December 2026). An area has no year set beside it. */
const STATE_AREA_SOURCE: Source = { label: "US Census Bureau — State Area Measurements", url: "https://www.census.gov/geographies/reference-files/2010/geo/state-area.html" };
const areaOf = (r: RankRow): Fig | null => {
  const a = COUNTRY_AREA[country(r)?.code ?? ""];
  return a ? fig(a[0], undefined, AREA_SOURCES[a[1]]) : held("areaKm2", none, () => ({ s: STATE_AREA_SOURCE }))(r);
};

/* ── Writing a figure ── */

const usd = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;
const pct = (v: number) => `${v.toFixed(1)}%`;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const one = (v: number) => v.toFixed(1);
const years = (v: number) => `${v.toFixed(1)} yrs`;
const score = (v: number) => `${Math.round(v)}/100`;
/** Dollars held in billions: $30.8T, $816B, $4.2B, $310M. */
const billions = (v: number) => {
  const n = Math.abs(v);
  return n >= 1000 ? `$${(n / 1000).toFixed(1)}T` : n >= 10 ? `$${Math.round(n)}B` : n >= 1 ? `$${n.toFixed(1)}B` : `$${Math.round(n * 1000)}M`;
};
const people = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : whole(v));

/* ── The measures ── */

export const MEASURES: Measure[] = [
  // Economy
  { id: "gdpTotal", group: "economy", label: "GDP", about: "Everything produced in a year, in current US dollars.", good: 0, show: billions, color: "#6366f1", read: held("gdpTotal", indicator("gdp"), yearOf("gdp", STATE_SOURCES.bea)) },
  { id: "gdpPerCapita", group: "economy", label: "GDP / capita", about: "What is produced in a year for each person, in current US dollars.", good: 1, show: usd, color: "#8b5cf6", read: held("gdpPerCapita", indicator("gdpPerCapita"), yearOf("gdp", STATE_SOURCES.bea)) },
  { id: "gdpGrowth", group: "economy", label: "GDP growth", about: "How much more was produced than the year before, prices held still.", good: 1, show: pct, color: "#10b981", read: held("gdpGrowth", indicator("gdpGrowth")) },
  { id: "unemployment", group: "economy", label: "Unemployment", about: "Those looking for work and without it, of all who work or look for it.", good: -1, show: pct, color: "#f59e0b", read: held("unemployment", indicator("unemploymentRate"), yearOf("unemploymentRate", STATE_SOURCES.bls)) },
  { id: "inflation", group: "economy", label: "Inflation", about: "How much more the things people buy cost than the year before.", good: -1, show: pct, color: "#ef4444", read: held("inflation", indicator("inflationRate")) },
  { id: "tradeBalance", group: "economy", label: "Trade balance", about: "Goods and services sold abroad less those bought from abroad.", good: 1, show: (v) => `${v < 0 ? "-" : "+"}${billions(v)}`, color: "#14b8a6", read: held("tradeBalance", panelOf("tradeBalanceUSD")) },
  { id: "medianDailyIncome", group: "economy", label: "Median income a day", about: "What the person in the middle has to live on each day, in 2021 dollars of equal buying power.", good: 1, show: (v) => `$${v.toFixed(2)}`, read: held("medianDailyIncome", panelOf("medianDailyIncome")) },
  { id: "medianIncome", group: "economy", label: "Median household income", about: "What the household in the middle has in a year.", good: 1, show: usd, read: held("medianIncome", none, yearOf("medianIncome", STATE_SOURCES.acs)) },
  { id: "averageIncome", group: "economy", label: "Income per person", about: "Personal income in a year, shared equally.", good: 1, show: usd, read: held("averageIncome", none, yearOf("averageIncome", STATE_SOURCES.bea)) },
  { id: "minimumWageMonthlyUSD", group: "economy", label: "Minimum wage, monthly", about: "The least the law lets a full-time worker be paid in a month, in US dollars.", good: 1, show: usd, read: held("minimumWageMonthlyUSD", panelOf("minimumWageMonthlyUSD")) },
  { id: "minimumWage", group: "economy", label: "Minimum wage, hourly", about: "The least the law lets a worker be paid in an hour.", good: 1, show: (v) => (v === 0 ? "federal $7.25" : `$${v.toFixed(2)}/hr`), read: held("minimumWage", none, yearOf("minimumWage", STATE_SOURCES.dol)) },
  { id: "informal", group: "economy", label: "Informal employment", about: "Workers without the cover of a contract, social security or a registered business, of all workers.", good: -1, show: pct, read: dated((c) => COUNTRY_LABOUR[c]?.informal, COUNTRY_LABOUR_SOURCES.informal) },
  { id: "research", group: "economy", label: "Spent on research", about: "Research and development, public and private, as a share of GDP.", good: 1, show: (v) => `${v.toFixed(2)}% of GDP`, read: condition("research") },
  { id: "stateTaxRate", group: "economy", label: "Top state income tax", about: "The highest rate the state itself takes of income.", good: 0, show: (v) => (v > 0 ? pct(v) : "None"), read: held("stateTaxRate", none, (id) => ({ y: STATE.get(`state-${id}`)?.figureYears?.stateTaxRate, s: STATE_TAX_SOURCES[id]?.income })) },
  { id: "salesTaxRate", group: "economy", label: "State sales tax", about: "The state's own rate; what cities and counties add is not in it.", good: 0, show: (v) => (v > 0 ? `${v.toFixed(2)}%` : "None"), read: held("salesTaxRate", none, (id) => ({ y: STATE.get(`state-${id}`)?.figureYears?.salesTaxRate, s: STATE_TAX_SOURCES[id]?.sales })) },

  // Poverty and equality
  { id: "extremePoverty", group: "equality", label: "In extreme poverty", about: "People living on less than $3.00 a day, in 2021 dollars of equal buying power: one line for every country.", good: -1, show: pct, read: condition("extremePoverty") },
  { id: "povertyPct", group: "equality", label: "Below the national poverty line", about: "People below the line their own country draws. Lines differ from country to country, so countries are not ranked on it.", good: -1, alike: "states", show: pct, read: held("povertyPct", panelOf("povertyNationalPct"), acs((i) => i.poverty.y)) },
  { id: "hunger", group: "equality", label: "Undernourished", about: "People who do not get enough food for an active, healthy life. The FAO gives no figure under 2.5%.", good: -1, show: (v) => (v <= 2.5 ? "2.5% or less" : pct(v)), read: condition("hunger") },
  { id: "gini", group: "equality", label: "Income inequality (Gini)", about: "0 would be everyone with the same, 100 one person with everything.", good: -1, show: one, read: held("gini", panelOf("gini")) },
  { id: "gii", group: "equality", label: "Gender inequality", about: "The UN's index of what women lose to unequal health, schooling, seats and work: 0 is equal, 1 the furthest from it.", good: -1, show: (v) => v.toFixed(3), read: index("gii") },
  { id: "parliamentFemale", group: "equality", label: "Women in parliament", about: "Seats held by women, of all in the lower or only house.", good: 1, show: pct, read: held("parliamentFemale", panelOf("parliamentFemale")) },
  { id: "laborFemale", group: "equality", label: "Women in the workforce", about: "Women of 15 and over who work or look for work.", good: 1, show: pct, read: panel("laborFemale") },
  { id: "slums", group: "equality", label: "Living in slums", about: "Of those who live in towns and cities: homes short of space, water, sanitation or solid walls.", good: -1, show: pct, read: dated((c) => COUNTRY_SLUMS[c], COUNTRY_SLUMS_SOURCE) },
  { id: "rentBurdenPct", group: "equality", label: "Renters paying over 30%", about: "Renters who pay 30% or more of their income in rent.", good: -1, show: pct, read: held("rentBurdenPct", none, acs((i) => i.housing.y)) },

  // Health
  {
    id: "lifeExpectancy",
    group: "health",
    label: "Life expectancy",
    about: "How long a child born that year would live if nothing about death rates changed. A US state's is the CDC's of 2021, when COVID-19 had lowered it.",
    good: 1,
    alike: "kind",
    show: years,
    color: "#06b6d4",
    read: (r) => {
      const s = state(r);
      if (s) return fig(STATE_LIFE_EXPECTANCY[s.name], STATE_HEALTH_SAFETY_SOURCES.life.year, STATE_HEALTH_SAFETY_SOURCES.life);
      return held("lifeExpectancy", (code, id) => indicator("lifeExpectancy")(code) ?? panelOf("lifeExpectancy")(code, id))(r);
    },
  },
  { id: "childDeaths", group: "health", label: "Deaths before age five", about: "Of every 1,000 children born.", good: -1, show: (v) => `${one(v)} per 1,000`, read: condition("childDeaths") },
  { id: "maternalMortality", group: "health", label: "Deaths in childbirth", about: "Women who die of pregnancy or birth, for every 100,000 births.", good: -1, show: (v) => `${whole(v)} per 100k`, read: held("maternalMortality", panelOf("maternalMortality")) },
  { id: "physicians", group: "health", label: "Doctors", about: "For every 1,000 people.", good: 1, show: (v) => `${v.toFixed(1)} per 1,000`, read: held("physicians", panelOf("physicians")) },
  { id: "hospitalBeds", group: "health", label: "Hospital beds", about: "For every 1,000 people.", good: 1, show: (v) => `${v.toFixed(1)} per 1,000`, read: panel("hospitalBeds") },
  { id: "measles", group: "health", label: "Vaccinated for measles", about: "Children of one to two years who have had the vaccine.", good: 1, show: (v) => `${Math.round(v)}%`, read: condition("measles") },
  { id: "suicide", group: "health", label: "Suicide", about: "Deaths for every 100,000 people.", good: -1, show: (v) => `${one(v)} per 100k`, read: safety("suicide") },
  {
    id: "outOfPocket",
    group: "health",
    label: "Paid by patients",
    about: "The share of all spending on health that people pay themselves when they are treated.",
    good: -1,
    show: pct,
    read: (r) => {
      const f = PUBLIC_SERVICES[country(r)?.code ?? ""]?.outOfPocket;
      return f ? fig(f.pct, f.year, PUBLIC_SERVICE_SOURCES.pocket) : null;
    },
  },
  { id: "healthSpend", group: "health", label: "Spent on health", about: "Public and private together, as a share of GDP.", good: 0, show: (v) => `${one(v)}% of GDP`, read: condition("healthSpend") },

  // Education
  { id: "schoolingYears", group: "education", label: "Years of school", about: "What adults of 25 and over have had, on average.", good: 1, show: years, read: panel("schoolingYears") },
  { id: "literacy", group: "education", label: "Can read and write", about: "Of everyone aged 15 and over. Many rich countries no longer count it.", good: 1, show: pct, read: panel("literacy") },
  { id: "highSchoolPct", group: "education", label: "High school or higher", about: "Adults of 25 and over who finished upper secondary school, a high school in the United States.", good: 1, show: pct, read: held("highSchoolPct", panelOf("upperSecondaryPct"), acs((i) => i.education.y)) },
  { id: "bachelorsPct", group: "education", label: "Bachelor's or higher", about: "Adults of 25 and over with a degree.", good: 1, show: pct, read: held("bachelorsPct", panelOf("bachelorsPct"), acs((i) => i.education.y)) },
  { id: "neet", group: "education", label: "Young people left out", about: "Those of 15 to 24 neither at work, at school nor in training.", good: -1, show: pct, read: dated((c) => COUNTRY_LABOUR[c]?.neet, COUNTRY_LABOUR_SOURCES.neet) },
  {
    id: "freeSchool",
    group: "education",
    label: "Free school by law",
    about: "Years of primary and secondary school the law guarantees free of charge.",
    good: 1,
    show: (v) => `${whole(v)} yrs`,
    read: (r) => {
      const f = PUBLIC_SERVICES[country(r)?.code ?? ""]?.freeSchool;
      return f ? fig(f.years, f.year, PUBLIC_SERVICE_SOURCES.school) : null;
    },
  },
  { id: "schoolSpend", group: "education", label: "Spent on education", about: "By government at every level, as a share of GDP.", good: 0, show: (v) => `${one(v)}% of GDP`, read: condition("schoolSpend") },
  { id: "graduation", group: "education", label: "Graduate on time", about: "Public high school students who finish within four years.", good: 1, show: pct, read: (r) => fig(STATE_SCHOOLS[state(r)?.name ?? ""]?.grad, STATE_SCHOOLS_SOURCES.grad.year, STATE_SCHOOLS_SOURCES.grad) },
  { id: "perPupil", group: "education", label: "Spent on each pupil", about: "By public schools in a year.", good: 0, show: usd, read: (r) => fig(STATE_SCHOOLS[state(r)?.name ?? ""]?.spend, STATE_SCHOOLS_SOURCES.spend.year, STATE_SCHOOLS_SOURCES.spend) },

  // Safety and justice
  {
    id: "homicide",
    group: "safety",
    label: "Homicide",
    about: "For every 100,000 people. A country's is as its police or health service reported it to the UN; a US state's is from death certificates, by the CDC.",
    good: -1,
    show: (v) => `${one(v)} per 100k`,
    read: (r) => {
      const s = state(r);
      if (s) return fig(STATE_HOMICIDE[s.name], STATE_HEALTH_SAFETY_SOURCES.homicide.year, STATE_HEALTH_SAFETY_SOURCES.homicide);
      const f = COUNTRY_CRIME[(country(r)?.code ?? "").toLowerCase()]?.homicide;
      return f ? fig(f.v, f.y, CRIME_SOURCES[f.s]) : null;
    },
    open: (r) => {
      const s = state(r);
      return s ? fig(STATE_HOMICIDE[s.name], STATE_HEALTH_SAFETY_SOURCES.homicide.year, STATE_HEALTH_SAFETY_SOURCES.homicide) : condition("homicide")(r);
    },
  },
  { id: "roadDeaths", group: "safety", label: "Deaths on the roads", about: "For every 100,000 people.", good: -1, show: (v) => `${one(v)} per 100k`, read: safety("roadDeaths") },
  {
    id: "conflictDeaths",
    group: "safety",
    label: "Killed in armed conflict",
    about: "Deaths in the country in the year from war, fighting between groups and attacks on civilians: three published counts, added together here.",
    good: -1,
    show: whole,
    read: (r) => {
      const f = PUBLIC_SECURITY[country(r)?.code ?? ""]?.conflict;
      return f ? fig(f.stateBased + f.nonState + f.oneSided, f.y, PUBLIC_SECURITY_SOURCES.ucdp) : null;
    },
  },
  { id: "stability", group: "safety", label: "Political stability", about: "The World Bank's score for how unlikely political violence and terrorism are: 100 is the best.", good: 1, show: score, read: index("stability") },
  { id: "ruleOfLaw", group: "safety", label: "Rule of law", about: "The World Bank's score for how far people trust and keep to the law, the courts and the police: 100 is the best.", good: 1, show: score, read: index("ruleOfLaw") },
  { id: "incarceration", group: "safety", label: "In prison", about: "For every 100,000 people. A country's counts everyone held; a US state's only those sentenced to its prisons, not those in its jails. Held for Europe and the United States: no source the site may use gives the rest.", good: -1, alike: "kind", show: (v) => `${whole(v)} per 100k`, read: held("incarceration", (_, id) => (PRISON_RATES[id] ? { y: PRISON_RATES[id].y, s: prisonSource(PRISON_RATES[id]) } : undefined), yearOf("incarcerationRate", STATE_SOURCES.bjs)) },
  {
    id: "unsentenced",
    group: "safety",
    label: "Held without a sentence",
    about: "Of everyone in prison, those not yet sentenced. Held for the European Union's members: no source the site may use gives the rest.",
    good: -1,
    show: pct,
    read: (r) => {
      const f = UNSENTENCED[(country(r)?.code ?? "").toLowerCase()];
      return f ? fig(f[0], f[1], PRISON_SOURCES.unsentenced) : null;
    },
  },
  {
    id: "refugeesFrom",
    group: "safety",
    label: "Fled as refugees",
    about: "People from the country living as refugees in others.",
    good: -1,
    show: people,
    read: (r) => {
      const f = PUBLIC_SECURITY[country(r)?.code ?? ""]?.refugeesFrom;
      return f ? fig(f.v, f.y, PUBLIC_SECURITY_SOURCES.unhcr) : null;
    },
  },
  {
    id: "military",
    group: "safety",
    label: "Spent on the military",
    about: "As a share of GDP.",
    good: 0,
    show: (v) => `${one(v)}% of GDP`,
    read: (r) => {
      const f = MILITARY_MEASURED[(country(r)?.code ?? "").toLowerCase()]?.shareOfGDP;
      return f ? fig(f.v, f.y, MILITARY_SOURCES.spending) : null;
    },
  },

  // Rights and government
  { id: "civil", group: "rights", label: "Civil liberties", about: "V-Dem's index, 0 to 1: how far people are free from government violence, and free in their private and political lives.", good: 1, show: (v) => v.toFixed(2), read: vdem("civil") },
  { id: "expression", group: "rights", label: "Freedom of expression", about: "V-Dem's index, 0 to 1: how far people and the press may speak, and find out, without fear.", good: 1, show: (v) => v.toFixed(2), read: vdem("expression") },
  { id: "womenRights", group: "rights", label: "Women's civil liberties", about: "V-Dem's index, 0 to 1: how far women may move freely, own property, refuse forced work and go to law.", good: 1, show: (v) => v.toFixed(2), read: vdem("women") },
  { id: "voice", group: "rights", label: "Say in government", about: "The World Bank's score for how far people can choose their government, speak and join together: 100 is the best.", good: 1, show: score, read: index("voice") },
  { id: "cpiScore", group: "rights", label: "Freedom from corruption", about: "Transparency International's Corruption Perceptions Index: 0 is highly corrupt, 100 very clean.", good: 1, show: score, read: held("cpiScore", panelOf("cpiScore")) },
  { id: "effectiveness", group: "rights", label: "Government effectiveness", about: "The World Bank's score for public services, the civil service and how well policy is carried out: 100 is the best.", good: 1, show: score, read: index("effectiveness") },

  // Environment
  {
    id: "pm25",
    group: "environment",
    label: "Fine dust in the air",
    about: "The average a person breathes of particles under 2.5 microns, in micrograms a cubic metre. The WHO's guideline is 5.",
    good: -1,
    show: (v) => `${one(v)} µg/m³`,
    read: (r) => {
      const f = AIR_QUALITY[country(r)?.code ?? ""];
      return f ? fig(f.pm25, f.year, AIR_QUALITY_SOURCE) : null;
    },
  },
  { id: "airDeaths", group: "environment", label: "Deaths from dirty air", about: "Indoor and outdoor air pollution, for every 100,000 people, ages evened out.", good: -1, show: (v) => `${one(v)} per 100k`, read: safety("airPollutionDeaths") },
  { id: "co2", group: "environment", label: "Carbon dioxide a person", about: "Tonnes given off in a year by burning fuels and by industry; what forests and farmland take up or give off is not in it.", good: -1, show: (v) => `${one(v)} t`, read: condition("co2") },
  { id: "renewables", group: "environment", label: "Renewable energy", about: "Of all the energy used, wood and other burnt plants included.", good: 1, show: pct, read: condition("renewables") },
  {
    id: "forest",
    group: "environment",
    label: "Covered by forest",
    about: "Of all its land.",
    good: 0,
    show: pct,
    read: (r) => {
      const f = LAND_USE[(country(r)?.code ?? "").toLowerCase()];
      return f ? fig(f.forest, f.y, LAND_USE_SOURCE) : null;
    },
  },
  { id: "energyOutputTWh", group: "environment", label: "Energy produced", about: "In a year, from every source, in terawatt-hours.", good: 0, show: (v) => `${whole(v)} TWh`, read: held("energyOutputTWh", (c) => ({ y: COUNTRY_ENERGY[c.toLowerCase()]?.y, s: ENERGY_SOURCE }), () => ({ y: String(STATE_ENERGY_YEAR), s: STATE_ENERGY_SOURCE })) },
  { id: "energySelfSufficiency", group: "environment", label: "Energy it makes of what it uses", about: "Over 100% is more than it uses.", good: 0, show: (v) => `${Math.round(v).toLocaleString("en-US")}%`, read: held("energySelfSufficiency", (c) => ({ y: COUNTRY_ENERGY[c.toLowerCase()]?.y, s: ENERGY_SOURCE }), (id) => (STATE_ENERGY[id] ? { y: String(STATE_ENERGY_YEAR), s: STATE_ENERGY_SOURCE } : undefined)) },

  // Daily life
  { id: "electricityAccess", group: "daily", label: "Has electricity", about: "Of all people.", good: 1, show: pct, read: held("electricityAccess", panelOf("electricityAccess")) },
  { id: "safeWater", group: "daily", label: "Safe drinking water", about: "People with clean water at home, there when they need it.", good: 1, show: pct, read: panel("safeWater") },
  { id: "safeSanitation", group: "daily", label: "Safe sanitation", about: "People with a toilet of their own whose waste is safely dealt with.", good: 1, show: pct, read: panel("safeSanitation") },
  { id: "internetPct", group: "daily", label: "Uses the internet", about: "Of all people.", good: 1, show: pct, read: held("internetPct", panelOf("internetPct")) },
  { id: "broadband", group: "daily", label: "Fixed broadband lines", about: "For every 100 people.", good: 1, show: (v) => `${one(v)} per 100`, read: panel("broadbandPer100") },
  { id: "bankAccount", group: "daily", label: "Has a bank account", about: "People of 15 and over with an account at a bank or a mobile-money service.", good: 1, show: pct, read: condition("bankAccount") },
  { id: "homeOwnershipPct", group: "daily", label: "Own their home", about: "Households, outright or with a mortgage.", good: 1, show: pct, read: held("homeOwnershipPct", panelOf("homeOwnershipPct"), acs((i) => i.housing.y)) },
  { id: "medianHomeValue", group: "daily", label: "Median home value", about: "What the home in the middle is worth, by its owner's word.", good: 0, show: usd, read: held("medianHomeValue", none, acs((i) => i.housing.y)) },
  { id: "medianRent", group: "daily", label: "Median rent", about: "A month, with utilities.", good: 0, show: (v) => `${usd(v)}/mo`, read: held("medianRent", none, acs((i) => i.housing.y)) },
  { id: "meanCommuteMin", group: "daily", label: "Journey to work", about: "The average one way.", good: -1, show: (v) => `${one(v)} min`, read: held("meanCommuteMin", none, acs((i) => i.commute.y)) },
  { id: "transitPct", group: "daily", label: "Go by public transport", about: "Of all who work.", good: 0, show: pct, read: held("transitPct", none, acs((i) => i.commute.y)) },
  { id: "walkBikePct", group: "daily", label: "Walk or cycle to work", about: "Of all who work.", good: 0, show: pct, read: held("walkBikePct", none, acs((i) => i.commute.y)) },
  { id: "workFromHomePct", group: "daily", label: "Work from home", about: "Of all who work.", good: 0, show: pct, read: held("workFromHomePct", none, acs((i) => i.commute.y)) },
  { id: "vehiclePct", group: "daily", label: "Households with a vehicle", about: "One or more.", good: 0, show: pct, read: held("vehiclePct", none, acs((i) => i.commute.y)) },
  { id: "vacancyPct", group: "daily", label: "Homes standing empty", about: "Of all homes, second homes included.", good: 0, show: pct, read: held("vacancyPct", none, acs((i) => i.housing.y)) },

  // People
  { id: "population", group: "people", label: "Population", about: "Everyone who lives there.", good: 0, show: people, color: "#3b82f6", read: held("population", indicator("population"), yearOf("population", STATE_SOURCES.population)) },
  { id: "areaKm2", group: "people", label: "Area (km²)", about: "Land and inland water.", good: 0, show: (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : whole(v)), color: "#84cc16", read: areaOf },
  { id: "hdi", group: "people", label: "HDI", about: "The UN's Human Development Index, 0 to 1: health, schooling and income together.", good: 1, show: (v) => v.toFixed(3), color: "#a855f7", read: held("hdi", panelOf("hdi")) },
  { id: "medianAge", group: "people", label: "Median age", about: "Half the people are younger, half older.", good: 0, show: years, read: held("medianAge", panelOf("medianAge"), yearOf("medianAge", STATE_SOURCES.acs)) },
  { id: "age65Pct", group: "people", label: "Aged 65 and over", about: "Of all people.", good: 0, show: pct, read: held("age65Pct", panelOf("age65up"), yearOf("ageGroups", STATE_SOURCES.population)) },
  { id: "birthRate", group: "people", label: "Births", about: "In a year, for every 1,000 people.", good: 0, show: (v) => `${one(v)} per 1,000`, read: panel("birthRate") },
  { id: "urbanPct", group: "people", label: "Live in towns and cities", about: "Of all people.", good: 0, show: pct, read: held("urbanPct", panelOf("urbanPct")) },
  { id: "composite", group: "people", label: "This site's score", about: "The leaderboard's own score, 0 to 100, from the measures that place has: worked out here, not a published index.", good: 1, alike: "kind", show: (v) => v.toFixed(1), read: (r) => fig(r.composite) },
];

/** What the chart opens on: the Dashboard's ten, in its order, then the condition of each place at a glance. */
export const OVERVIEW = [
  "gdpTotal", "gdpPerCapita", "gdpGrowth", "population", "unemployment", "inflation", "lifeExpectancy", "hdi", "tradeBalance", "areaKm2",
  "extremePoverty", "gini", "childDeaths", "schoolingYears", "homicide", "civil", "cpiScore", "pm25", "co2",
];

/** With only US states pinned, which have few of those, these follow. */
export const OVERVIEW_STATES = ["medianIncome", "povertyPct", "highSchoolPct", "bachelorsPct", "incarceration", "rentBurdenPct", "homeOwnershipPct"];

/** The coloured cards at the chart's foot: the first four that can be told of the places pinned. */
export const STANDOUTS: Record<GroupId, [id: string, says: string][]> = {
  overview: [["gdpTotal", "Highest GDP"], ["gdpGrowth", "Fastest growing"], ["unemployment", "Lowest unemployment"], ["hdi", "Highest HDI"], ["lifeExpectancy", "Longest lives"], ["homicide", "Fewest homicides"], ["gdpPerCapita", "Highest GDP a person"]],
  economy: [["gdpPerCapita", "Highest GDP a person"], ["gdpGrowth", "Fastest growing"], ["unemployment", "Lowest unemployment"], ["inflation", "Lowest inflation"], ["medianIncome", "Highest household income"], ["averageIncome", "Highest income a person"]],
  equality: [["extremePoverty", "Least extreme poverty"], ["gini", "Most evenly shared income"], ["gii", "Closest to gender equality"], ["parliamentFemale", "Most women in parliament"], ["povertyPct", "Least poverty"], ["rentBurdenPct", "Fewest burdened by rent"]],
  health: [["lifeExpectancy", "Longest lives"], ["childDeaths", "Fewest child deaths"], ["maternalMortality", "Safest births"], ["physicians", "Most doctors"]],
  education: [["schoolingYears", "Most years of school"], ["bachelorsPct", "Most graduates"], ["neet", "Fewest young left out"], ["highSchoolPct", "Most finish school"], ["graduation", "Most graduate on time"]],
  safety: [["homicide", "Fewest homicides"], ["roadDeaths", "Safest roads"], ["stability", "Most stable"], ["ruleOfLaw", "Strongest rule of law"], ["incarceration", "Fewest in prison"]],
  rights: [["civil", "Strongest civil liberties"], ["expression", "Freest speech and press"], ["cpiScore", "Least corrupt"], ["effectiveness", "Most effective government"]],
  environment: [["pm25", "Cleanest air"], ["co2", "Least carbon a person"], ["renewables", "Most renewable energy"], ["airDeaths", "Fewest deaths from air"], ["energyOutputTWh", "Most energy produced"]],
  daily: [["safeWater", "Safest water"], ["safeSanitation", "Safest sanitation"], ["internetPct", "Most online"], ["broadband", "Most broadband"], ["homeOwnershipPct", "Most own their home"], ["meanCommuteMin", "Shortest journey to work"]],
  people: [["population", "Most people"], ["areaKm2", "Largest"], ["medianAge", "Oldest"], ["hdi", "Highest HDI"]],
};
