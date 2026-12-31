/**
 * The published figures behind a Policy page card: for a country or a US
 * state and one of the page's thirteen policy areas, what its government spends
 * on that area, and the measures that go with it - each with the year it is
 * for and the source it is from.
 *
 * These take the place of the "allocated" amount, the share and the score
 * the cards used to carry, which a random-number function produced. Nothing
 * here is typed in or estimated: every figure is read from data the site
 * builds from its source.
 *
 *   Countries  government spending by function (IMF, COFOG), where the IMF
 *              has it; military spending (SIPRI); and World Bank, ILO, IEA,
 *              US EIA and UNDP measures from the country data, with UNODC's
 *              crime and justice counts, the World Prison Brief's rates, the
 *              UN's migrant stock and Eurostat's energy prices.
 *   US states  state government spending by function (Census Bureau, Annual
 *              Survey of State Government Finances); and Census, BEA, BLS,
 *              BJS, EIA and Department of Labor figures, and tax rates from
 *              each state's own revenue department or laws.
 *
 * A figure is the place's whole spending or measure for the area, not that
 * of the programme a card names; the page says so. Where no source has a
 * figure for an area there is none, and the card says that instead.
 */
import { countriesData, type Country, type DataSource, type ReferenceField } from "./countriesData";
import { usStatesData } from "./statesData";
import { BUDGET_SOURCE, COUNTRY_BUDGET, type BudgetDivision } from "./countryBudget";
import { COUNTRY_PANELS, panelSource, type PanelField } from "./countryPanels";
import { MILITARY_MEASURED, MILITARY_SOURCES, type MilitaryFigure } from "./militarySpending";
import { COUNTRY_ENERGY, ENERGY_SOURCE } from "./countryEnergy";
import { STATE_INDICATORS, STATE_SOURCES, STATE_TAX_SOURCES } from "./stateIndicators";
import { STATE_FINANCE, STATE_FINANCE_SOURCE, STATE_FINANCE_YEAR, type StateFinanceKey } from "./stateFinance";
import { STATE_TAXES, STATE_TAXES_SOURCE, STATE_TAXES_YEAR } from "./stateTaxes";
import { STATE_ENERGY, STATE_ENERGY_SOURCE, STATE_ENERGY_YEAR } from "./stateEnergy";
import { has } from "../lib/na";
import { usdFromBillions } from "../lib/money";
import { GDP_HISTORY, GDP_HISTORY_SOURCE } from "./gdpHistory";
import { COUNTRY_LABOUR, COUNTRY_LABOUR_SOURCES, type CountryLabour } from "./countryLabour";
import { COUNTRY_CRIME, CRIME_SOURCE } from "./countryCrime";
import { JUSTICE_SOURCES, JUSTICE_STAFF, LEGAL_SYSTEMS } from "./justice";
import { PRISON_RATES, PRISON_RATES_SOURCE } from "./prisonRates";
import { MIGRATION, MIGRATION_SOURCES } from "./migration";
import { EIA_ELECTRICITY, EIA_ELECTRICITY_PERIODS, ENERGY_PRICE_SOURCES, EUROSTAT_HOUSEHOLD } from "./energyPrices";
import type { POLICY_AREAS } from "./policyList";

export type PolicyArea = (typeof POLICY_AREAS)[number];

/** One figure in a card's details: what it is, its value, when it is for, and where it is from. */
export type PolicyFigure = { label: string; value: string; when: string; note?: string; source: DataSource };

export type PolicyFigures = {
  /**
   * The figure on the card's face: its value, what it is, and when. `share`
   * (0-100) is given where the value is a share, for the card's bar;
   * `spending` marks a share of what the government spends, the one kind
   * of share that can be set beside another area's.
   */
  head: { value: string; label: string; when: string; share?: number; spending?: boolean } | null;
  /** What the head figure covers, in its classification's own terms. */
  covers?: { text: string; source: DataSource };
  /** Why there is no head figure, where there is none. */
  none?: string;
  figures: PolicyFigure[];
};

const COFOG_MANUAL: DataSource = {
  label: "UN Statistics Division — Classification of the Functions of Government (COFOG)",
  url: "https://unstats.un.org/unsd/classifications/Family/Detail/4",
};
const CENSUS_MANUAL: DataSource = {
  label: "US Census Bureau — Government Finance and Employment Classification Manual",
  url: "https://www.census.gov/programs-surveys/gov-finances/technical-documentation/classification-manuals.html",
};

// ── Countries ───────────────────────────────────────────────────────────────

/** The function of government nearest each area, as the IMF's figures classify spending. */
const COFOG: Partial<Record<PolicyArea, { id: BudgetDivision; name: string; covers: string }>> = {
  Climate: { id: "GF05", name: "environmental protection", covers: "Waste and waste-water management, pollution abatement, and the protection of biodiversity and landscape." },
  Healthcare: { id: "GF07", name: "health", covers: "Medical products and equipment, outpatient and hospital services, and public health services." },
  Infrastructure: {
    id: "GF04",
    name: "economic affairs",
    covers: "Transport and communication, fuel and energy, agriculture, mining, manufacturing and construction, and general economic and labour affairs.",
  },
  Urban: { id: "GF06", name: "housing and community amenities", covers: "Housing and community development, water supply and street lighting." },
  Education: { id: "GF09", name: "education", covers: "Education from pre-primary to tertiary, and the services that support it." },
  "Criminal justice": { id: "GF03", name: "public order and safety", covers: "Police and fire services, law courts and prisons." },
  Defense: { id: "GF02", name: "defence", covers: "Military and civil defence, foreign military aid, and defence research." },
  Social: { id: "GF10", name: "social protection", covers: "Sickness and disability, old age, survivors, family and children, unemployment, housing and social exclusion." },
};

const COUNTRY_BY_CODE = new Map(countriesData.map((c) => [c.code.toLowerCase(), c]));
const yearOf = (s: DataSource | undefined) => /, (\d{4})$/.exec(s?.label ?? "")?.[1] ?? "";
const signed = (v: number, dp = 1) => `${v > 0 ? "+" : ""}${v.toFixed(dp)}`;
/** The newest of a series. */
const last = <T>(l: T[] | undefined): T | undefined => l?.[l.length - 1];
/** "2026-S1" as "first half of 2026". */
const half = (p: string) => p.replace(/^(\d{4})-S([12])$/, (_, y, h) => `${h === "1" ? "first" : "second"} half of ${y}`);
const count = (v: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);

/** The country behind a code, as the site's country data has it; undefined where it has none. */
export const policyCountry = (code: string): Country | undefined => COUNTRY_BY_CODE.get(code.toLowerCase());

/**
 * A country's government spending in US dollars, for the year of the IMF's figures: its spending as a share of GDP
 * times the World Bank's GDP for that same year - worked out here. Null where either is missing for that year.
 */
export function countrySpendingUsd(code: string): { billions: number; year: string; sources: DataSource[] } | null {
  const c = policyCountry(code);
  const b = c ? COUNTRY_BUDGET[c.code] : undefined;
  if (!c || !b || b.spendingPctGdp === undefined) return null;
  const g = GDP_HISTORY[c.code]?.find((r) => r.year === b.y);
  if (!g) return null;
  return {
    billions: (g.gdp * b.spendingPctGdp) / 100,
    year: b.y,
    sources: [
      { label: `${BUDGET_SOURCE.label}, ${b.y}`, url: BUDGET_SOURCE.url },
      { label: `${GDP_HISTORY_SOURCE.label}, ${b.y}`, url: GDP_HISTORY_SOURCE.url },
    ],
  };
}

/** A country's military spending in US dollars, as SIPRI publishes it, with its year. */
export function countryMilitaryUsd(code: string): { billions: number; when: string; source: DataSource } | null {
  const c = policyCountry(code);
  const m = c ? MILITARY_MEASURED[c.id]?.spendUSDm : null;
  return m ? { billions: m.v / 1000, when: m.y, source: MILITARY_SOURCES.sipri } : null;
}

export function countryPolicyFigures(code: string, area: PolicyArea): PolicyFigures {
  const c = policyCountry(code);
  if (!c) return { head: null, none: "No published figure is held for this country.", figures: [] };
  const p = COUNTRY_PANELS[c.id] ?? {};
  const b = COUNTRY_BUDGET[c.code];
  const figures: PolicyFigure[] = [];
  const out: PolicyFigures = { head: null, figures };
  const basis = b ? (b.basis === "general" ? "all levels of government" : "central government only") : "";
  const budgetSource: DataSource | null = b ? { label: `${BUDGET_SOURCE.label}, ${b.y}`, url: BUDGET_SOURCE.url } : null;

  /** A measure from the country panels, where one is published. */
  const panel = (field: PanelField, label: string, fmt: (v: number) => string, note?: string) => {
    const f = p[field];
    if (f) figures.push({ label, value: fmt(f.v), when: f.y, note, source: panelSource(f) });
  };
  /** A headline figure of the country itself, where it carries a source. */
  const own = (field: ReferenceField & keyof Country, label: string, fmt: (v: number) => string, note?: string) => {
    const src = c.sources?.[field];
    const v = c[field] as unknown as number;
    if (src && has(v)) figures.push({ label, value: fmt(v), when: yearOf(src), note, source: src });
  };

  // What the government spends on the area's function, where the IMF has it.
  const fn = COFOG[area];
  if (fn && b && budgetSource && b.shares[fn.id] > 0) {
    const share = b.shares[fn.id];
    out.head = { value: `${share.toFixed(1)}%`, label: `of government spending goes on ${fn.name}`, when: b.y, share, spending: true };
    out.covers = { text: fn.covers, source: COFOG_MANUAL };
    figures.push({ label: `Spending on ${fn.name}`, value: `${share.toFixed(1)}% of government spending`, when: b.y, note: basis, source: budgetSource });
    if (b.spendingPctGdp !== undefined)
      figures.push({
        label: `Spending on ${fn.name}, against the economy`,
        value: (share * b.spendingPctGdp) / 100 < 0.05 ? "Less than 0.1% of GDP" : `${((share * b.spendingPctGdp) / 100).toFixed(1)}% of GDP`,
        when: b.y,
        note: `its share of total spending, which was ${b.spendingPctGdp}% of GDP`,
        source: budgetSource,
      });
  }

  if (area === "Climate") {
    panel("evSalesShare", "Electric share of new car sales", (v) => `${v}%`);
  } else if (area === "Energy") {
    const e = COUNTRY_ENERGY[c.id];
    if (e) {
      const mix = [...e.mix].sort((x, y) => y.pct - x.pct);
      if (mix[0]) out.head = { value: `${mix[0].pct}%`, label: `of the energy it produces is ${mix[0].source.toLowerCase()}, its largest source`, when: e.y, share: mix[0].pct };
      for (const [i, m] of mix.slice(0, 3).entries()) figures.push({ label: ["Largest source of energy produced", "Second source", "Third source"][i], value: `${m.source}, ${m.pct}%`, when: e.y, source: ENERGY_SOURCE });
      figures.push({ label: "Energy produced", value: `${Math.round(e.totalProductionTWh).toLocaleString("en-US")} TWh`, when: e.y, source: ENERGY_SOURCE });
      figures.push({ label: "Energy used", value: `${Math.round(e.totalUseTWh).toLocaleString("en-US")} TWh`, when: e.y, source: ENERGY_SOURCE });
    }
    const power = EUROSTAT_HOUSEHOLD.electricity[c.code];
    if (power) figures.push({ label: "Household electricity", value: `€${power[1].toFixed(2)} a kWh`, when: half(power[0]), note: "with taxes", source: ENERGY_PRICE_SOURCES.eurostat[0] });
    const gas = EUROSTAT_HOUSEHOLD.gas[c.code];
    if (gas) figures.push({ label: "Household gas", value: `€${gas[1].toFixed(2)} a kWh`, when: half(gas[0]), note: "with taxes", source: ENERGY_PRICE_SOURCES.eurostat[1] });
    panel("electricityAccess", "People with electricity", (v) => `${v}%`);
  } else if (area === "Healthcare") {
    own("lifeExpectancy", "Life expectancy", (v) => `${v.toFixed(1)} years`);
    panel("physicians", "Physicians", (v) => `${v} per 1,000 people`);
    panel("hospitalBeds", "Hospital beds", (v) => `${v} per 1,000 people`);
    panel("maternalMortality", "Maternal deaths", (v) => `${v} per 100,000 live births`);
  } else if (area === "Infrastructure") {
    panel("electricityAccess", "People with electricity", (v) => `${v}%`);
    panel("logisticsIndex", "Logistics performance", (v) => `${v} of 5`);
    panel("railKm", "Railway lines", (v) => `${Math.round(v).toLocaleString("en-US")} km`);
    panel("broadbandPer100", "Fixed broadband", (v) => `${v} per 100 people`);
  } else if (area === "Urban") {
    panel("urbanPct", "People living in towns and cities", (v) => `${v}%`);
    panel("homeOwnershipPct", "Households that own their home", (v) => `${v}%`);
    panel("safeWater", "People with safely managed drinking water", (v) => `${v}%`);
    panel("safeSanitation", "People with safely managed sanitation", (v) => `${v}%`);
    const f = p.urbanPct;
    if (!out.head && f) out.head = { value: `${f.v}%`, label: "of people live in towns and cities", when: f.y, share: f.v };
  } else if (area === "Education") {
    panel("schoolingYears", "Years of schooling, adults", (v) => `${v}`);
    panel("literacy", "Adults who can read", (v) => `${v}%`);
    panel("upperSecondaryPct", "Finished upper secondary school", (v) => `${v}%`, "of adults 25 and over");
    panel("bachelorsPct", "Hold a bachelor's degree", (v) => `${v}%`, "of adults 25 and over");
  } else if (area === "Economy") {
    if (b && budgetSource && b.spendingPctGdp !== undefined) {
      out.head = { value: `${b.spendingPctGdp}%`, label: "of GDP is spent by government", when: b.y, share: b.spendingPctGdp };
      out.covers = { text: "All government outlays, on every function, against the size of the economy.", source: COFOG_MANUAL };
      figures.push({ label: "Government spending", value: `${b.spendingPctGdp}% of GDP`, when: b.y, note: basis, source: budgetSource });
    }
    own("gdp", "GDP", (v) => usdFromBillions(v));
    own("gdpGrowth", "Real growth", (v) => `${signed(v)}%`);
    own("inflationRate", "Inflation", (v) => `${v.toFixed(1)}%`, "consumer prices");
    own("unemploymentRate", "Unemployment", (v) => `${v.toFixed(1)}%`);
    if (!out.head) {
      const src = c.sources?.gdpGrowth;
      if (src && has(c.gdpGrowth)) out.head = { value: `${signed(c.gdpGrowth)}%`, label: "real growth of the economy", when: yearOf(src) };
    }
  } else if (area === "Labor") {
    const src = c.sources?.unemploymentRate;
    if (src && has(c.unemploymentRate)) out.head = { value: `${c.unemploymentRate.toFixed(1)}%`, label: "of the labour force is out of work", when: yearOf(src), share: c.unemploymentRate };
    own("unemploymentRate", "Unemployment", (v) => `${v.toFixed(1)}%`);
    const l = COUNTRY_LABOUR[c.code] ?? {};
    const ilo = (k: keyof CountryLabour, label: string, fmt: (v: number) => string, note?: string) => {
      const f = l[k];
      if (f) figures.push({ label, value: fmt(f[1]), when: String(f[0]), note, source: COUNTRY_LABOUR_SOURCES[k] });
    };
    panel("minimumWageMonthlyUSD", "Minimum wage", (v) => `$${v.toLocaleString("en-US")} a month`);
    ilo("neet", "Young people not in work or school", (v) => `${v}%`, "aged 15 to 24");
    ilo("informal", "Work that is informal", (v) => `${v}%`, "of all employment");
    ilo("hours", "Hours worked a week", (v) => `${v}`, "for each person in work");
    ilo("union", "Employees in a trade union", (v) => `${v}%`);
    ilo("bargaining", "Employees under a collective agreement", (v) => `${v}%`);
    panel("laborFemale", "Women in the labour force", (v) => `${v}%`, "aged 15 and over");
    panel("laborMale", "Men in the labour force", (v) => `${v}%`, "aged 15 and over");
  } else if (area === "Criminal justice") {
    const crime = COUNTRY_CRIME[c.id];
    const crimeSource: DataSource = { label: CRIME_SOURCE.label, url: CRIME_SOURCE.url };
    if (crime?.homicide) figures.push({ label: "Homicides", value: `${crime.homicide.v} per 100,000 people`, when: crime.homicide.y, source: crimeSource });
    const jail = PRISON_RATES[c.id];
    if (jail) figures.push({ label: "People in prison", value: `${jail.approx ? "about " : ""}${jail.v.toLocaleString("en-US")} per 100,000 people`, when: jail.y, source: { label: PRISON_RATES_SOURCE.label, url: PRISON_RATES_SOURCE.url } });
    const staff = JUSTICE_STAFF[c.id];
    for (const [k, label] of [["police", "Police officers"], ["judges", "Judges"]] as const) {
      const f = staff?.[k];
      if (f && f[2] !== null) figures.push({ label, value: `${f[2]} per 100,000 people`, when: String(f[1]), source: JUSTICE_SOURCES.unodc });
    }
    const legal = LEGAL_SYSTEMS[c.id];
    if (legal) figures.push({ label: "Its legal system", value: legal.text, when: "January 2026", source: JUSTICE_SOURCES.legal });
    if (!out.head && jail) out.head = { value: `${jail.approx ? "c. " : ""}${jail.v.toLocaleString("en-US")}`, label: "people in every 100,000 are in prison", when: jail.y };
  } else if (area === "Immigration") {
    const m = MIGRATION[c.code];
    const born = last(m?.stock);
    if (born && born[2] !== null) out.head = { value: `${born[2]}%`, label: "of its people were born abroad", when: String(born[0]), share: born[2] };
    if (born) figures.push({ label: "People born abroad", value: `${count(born[1])}${born[2] !== null ? `, ${born[2]}% of its people` : ""}`, when: String(born[0]), source: MIGRATION_SOURCES.stock });
    const net = last(m?.net);
    if (net) figures.push({ label: net[1] < 0 ? "More people left than came" : "More people came than left", value: count(Math.abs(net[1])), when: String(net[0]), note: "the UN's estimate", source: MIGRATION_SOURCES.net });
    const sent = last(m?.received);
    if (sent) figures.push({ label: "Sent home by its people abroad", value: usdFromBillions(sent[1] / 1e9), when: String(sent[0]), source: MIGRATION_SOURCES.remittances });
  } else if (area === "Defense") {
    const m = MILITARY_MEASURED[c.id];
    const when = (f: MilitaryFigure) => `${f.y}${f.flag === "estimate" ? ", SIPRI's estimate" : f.flag === "uncertain" ? ", highly uncertain" : ""}`;
    if (m?.shareOfGovt) {
      // SIPRI's measure covers twice the countries the IMF's does, so it leads where both exist.
      out.head = { value: `${m.shareOfGovt.v}%`, label: "of government spending goes on the military", when: when(m.shareOfGovt), share: m.shareOfGovt.v, spending: true };
      out.covers = { text: "All current and capital spending on the armed forces, defence ministries and paramilitary forces, as SIPRI counts it.", source: MILITARY_SOURCES.sipri };
      figures.unshift({ label: "Military spending", value: `${m.shareOfGovt.v}% of government spending`, when: when(m.shareOfGovt), source: MILITARY_SOURCES.sipri });
    }
    if (m?.shareOfGDP) figures.push({ label: "Military spending, against the economy", value: `${m.shareOfGDP.v}% of GDP`, when: when(m.shareOfGDP), source: MILITARY_SOURCES.sipri });
    if (m?.spendUSDm) figures.push({ label: "Military spending", value: usdFromBillions(m.spendUSDm.v / 1000), when: when(m.spendUSDm), source: MILITARY_SOURCES.sipri });
    if (m?.personnel) figures.push({ label: "Armed forces", value: count(m.personnel.v), when: m.personnel.y, note: "with paramilitary forces", source: MILITARY_SOURCES.personnel });
    if (!out.head && m?.shareOfGDP) out.head = { value: `${m.shareOfGDP.v}%`, label: "of GDP goes on the military", when: when(m.shareOfGDP) };
  } else if (area === "Technology") {
    const f = p.internetPct;
    if (f) out.head = { value: `${f.v}%`, label: "of people use the internet", when: f.y, share: f.v };
    panel("internetPct", "People using the internet", (v) => `${v}%`);
    panel("mobilePer100", "Mobile subscriptions", (v) => `${Math.round(v)} per 100 people`);
    panel("broadbandPer100", "Fixed broadband", (v) => `${v} per 100 people`);
  } else if (area === "Social") {
    panel("povertyNationalPct", "Below the national poverty line", (v) => `${v}%`);
    panel("gini", "Income inequality (Gini)", (v) => `${v}`, "0 is equal, 100 is one person with everything");
    panel("medianDailyIncome", "Median income or spending", (v) => `$${v.toFixed(2)} a person a day`, "2021 PPP");
  }

  if (!out.head) out.none = figures.length ? "No spending figure is published for this area; the measures that are published are in the details." : "No source the site uses publishes a figure for this area here.";
  return out;
}

// ── US states ───────────────────────────────────────────────────────────────

const STATE_BY_ID = new Map(usStatesData.map((s) => [s.id, s]));

/** The state finance functions, as the Census Bureau names them. */
const FUNCTION_NAME: Partial<Record<StateFinanceKey, string>> = {
  education: "Education",
  publicWelfare: "Public welfare",
  hospitals: "Hospitals",
  health: "Health",
  highways: "Highways",
  police: "Police protection",
  correction: "Correction",
  naturalResources: "Natural resources",
  parks: "Parks and recreation",
};

/** The functions nearest each area, what they are called together, and what they cover. */
const STATE_FUNCTIONS: Partial<Record<PolicyArea, { keys: StateFinanceKey[]; name: string; covers: string }>> = {
  Climate: {
    keys: ["naturalResources", "parks"],
    name: "natural resources and parks",
    covers: "Conserving and developing soil, water, forests, minerals and energy, with agriculture, fish and game; and parks and recreation.",
  },
  Healthcare: {
    keys: ["health", "hospitals"],
    name: "health and hospitals",
    covers: "Public health and outpatient services, and the state's own and supported hospitals. Medicaid is counted under public welfare, not here.",
  },
  Infrastructure: { keys: ["highways"], name: "highways", covers: "Building, maintaining and running highways, streets, bridges and tunnels, toll roads among them." },
  Education: { keys: ["education"], name: "education", covers: "State colleges and universities, aid to local school districts, and other education programmes." },
  "Criminal justice": {
    keys: ["police", "correction"],
    name: "police and correction",
    covers: "The state's own police, and its prisons, probation and parole. City and county police and jails are not counted here.",
  },
  Social: { keys: ["publicWelfare"], name: "public welfare", covers: "Support for people in need: Medicaid and other medical payments, cash assistance, and welfare institutions and services." },
};

/** Thousands of dollars, as the Census Bureau publishes them, as "$136.8B". */
const dollars = (thousands: number) => usdFromBillions(thousands / 1e6);

/**
 * What a state collected in taxes over the newest twelve months to June: the
 * newest year published of a state's money, two years on from the newest of
 * what the states spend. Raised, not spent.
 */
export function stateTaxes(id: string): { value: string; when: string; note: string } | null {
  const t = STATE_TAXES[id.toLowerCase()];
  if (!t) return null;
  const change = (100 * (t.now - t.before)) / t.before;
  const filled = t.imputed === 0 ? "" : t.imputed === 4 ? "; the Bureau filled in some of it in each quarter" : `; the Bureau filled in some of it in ${t.imputed} of the 4 quarters`;
  return {
    value: dollars(t.now),
    when: `year to June ${STATE_TAXES_YEAR}`,
    note: `${Math.abs(change) < 0.05 ? "the same as" : `${Math.abs(change).toFixed(1)}% ${change > 0 ? "more" : "less"} than`} the year before${filled}`,
  };
}

export function statePolicyFigures(id: string, area: PolicyArea): PolicyFigures {
  const s = STATE_BY_ID.get(id);
  const fin = STATE_FINANCE[id];
  const ind = STATE_INDICATORS[id];
  if (!s || !ind) return { head: null, none: "No published figure is held for this state.", figures: [] };
  const figures: PolicyFigure[] = [];
  const out: PolicyFigures = { head: null, figures };
  const fy = `fiscal ${STATE_FINANCE_YEAR}`;
  const years = s.figureYears ?? {};
  const general = fin?.generalExpenditure;
  const ofGeneral = (v: number) => (general ? `${((100 * v) / general).toFixed(1)}% of its general spending` : "");

  const fns = STATE_FUNCTIONS[area];
  if (fns && fin && general) {
    const parts = fns.keys.map((k) => [k, fin[k]] as const).filter((x): x is readonly [StateFinanceKey, number] => x[1] !== undefined);
    if (parts.length === fns.keys.length) {
      const total = parts.reduce((t, [, v]) => t + v, 0);
      const share = (100 * total) / general;
      out.head = { value: dollars(total), label: `spent by the state on ${fns.name}`, when: fy, share, spending: true };
      out.covers = { text: fns.covers, source: CENSUS_MANUAL };
      for (const [k, v] of parts) figures.push({ label: FUNCTION_NAME[k] ?? k, value: `${dollars(v)} · ${ofGeneral(v)}`, when: fy, note: "state government only", source: STATE_FINANCE_SOURCE });
    }
  }

  if (area === "Energy") {
    const mix = [...s.energyMix].filter((m) => m.pct > 0).sort((a, b) => b.pct - a.pct);
    if (mix[0]) out.head = { value: `${mix[0].pct}%`, label: `of the electricity made here is from ${mix[0].source.toLowerCase()}, its largest source`, when: years.energyMix ?? "", share: mix[0].pct };
    if (mix[0]) figures.push({ label: "Largest source of electricity", value: `${mix[0].source}, ${mix[0].pct}%`, when: years.energyMix ?? "", source: STATE_SOURCES.eia });
    if (mix[1]) figures.push({ label: "Second source of electricity", value: `${mix[1].source}, ${mix[1].pct}%`, when: years.energyMix ?? "", source: STATE_SOURCES.eia });
    const e = STATE_ENERGY[id];
    if (e) figures.push({ label: "Energy produced and used", value: `${e.totalProductionTWh.toLocaleString("en-US")} and ${e.totalUseTWh.toLocaleString("en-US")} TWh`, when: `${STATE_ENERGY_YEAR}`, source: STATE_ENERGY_SOURCE });
    const home = EIA_ELECTRICITY[id.toUpperCase()]?.month[0][0];
    if (home != null) figures.push({ label: "Household electricity", value: `${home.toFixed(1)}¢ a kWh`, when: EIA_ELECTRICITY_PERIODS.month[0], source: ENERGY_PRICE_SOURCES.eiaElectricity[0] });
  } else if (area === "Infrastructure") {
    figures.push(
      { label: "Mean journey to work", value: `${ind.commute.meanCommuteMin} minutes`, when: ind.commute.y, source: STATE_SOURCES.acs },
      { label: "Commute by public transport", value: `${ind.commute.transitPct}%`, when: ind.commute.y, source: STATE_SOURCES.acs },
      { label: "Households with a vehicle", value: `${ind.commute.householdsWithVehiclePct}%`, when: ind.commute.y, source: STATE_SOURCES.acs },
    );
  } else if (area === "Education") {
    figures.push(
      { label: "Finished high school or more", value: `${ind.education.highSchoolOrHigherPct}%`, when: ind.education.y, note: "of adults 25 and over", source: STATE_SOURCES.acs },
      { label: "Bachelor's degree or more", value: `${ind.education.bachelorsOrHigherPct}%`, when: ind.education.y, note: "of adults 25 and over", source: STATE_SOURCES.acs },
    );
  } else if (area === "Economy") {
    if (fin && general) {
      out.head = { value: dollars(general), label: "general spending by the state government", when: fy };
      out.covers = { text: "Everything the state government spends other than on its utilities, liquor stores and insurance trusts, aid to local governments included.", source: CENSUS_MANUAL };
      figures.push({ label: "General spending", value: dollars(general), when: fy, note: "state government only", source: STATE_FINANCE_SOURCE });
      const tax = stateTaxes(id);
      if (tax) figures.push({ label: "Taxes collected", value: tax.value, when: tax.when, note: tax.note, source: STATE_TAXES_SOURCE });
      if (fin.federalAndLocalGrants !== undefined) figures.push({ label: "Received from other governments", value: dollars(fin.federalAndLocalGrants), when: fy, note: "mostly federal grants", source: STATE_FINANCE_SOURCE });
      if (fin.debt !== undefined) figures.push({ label: "Debt at the end of the year", value: dollars(fin.debt), when: fy, source: STATE_FINANCE_SOURCE });
    }
    figures.push(
      { label: "GDP", value: usdFromBillions(s.gdp), when: years.gdp ?? "", source: STATE_SOURCES.bea },
      { label: "Unemployment", value: `${s.unemploymentRate}%`, when: years.unemploymentRate ?? "", source: STATE_SOURCES.bls },
      { label: "Median household income", value: `$${Math.round(s.medianIncome).toLocaleString("en-US")}`, when: years.medianIncome ?? "", source: STATE_SOURCES.acs },
      { label: "Top income tax rate", value: s.stateTaxRate > 0 ? `${s.stateTaxRate}%` : "None", when: years.stateTaxRate ?? "", note: ind.stateTaxRate.note, source: STATE_TAX_SOURCES[id].income },
      { label: "State sales tax", value: s.salesTaxRate > 0 ? `${s.salesTaxRate}%` : "None", when: years.salesTaxRate ?? "", note: ind.salesTaxRate.note ?? "local taxes not included", source: STATE_TAX_SOURCES[id].sales },
    );
  } else if (area === "Urban") {
    const h = ind.housing;
    out.head = { value: `${h.rentBurdenPct}%`, label: "of renters pay 30% or more of their income in rent", when: h.y, share: h.rentBurdenPct };
    figures.push(
      { label: "Renters paying 30% or more of income", value: `${h.rentBurdenPct}%`, when: h.y, source: STATE_SOURCES.acs },
      { label: "Median rent", value: `$${h.medianRent.toLocaleString("en-US")} a month`, when: h.y, source: STATE_SOURCES.acs },
      { label: "Median value of a home", value: `$${h.medianHomeValue.toLocaleString("en-US")}`, when: h.y, note: "lived in by its owner", source: STATE_SOURCES.acs },
      { label: "Homes lived in by their owners", value: `${h.homeOwnershipPct}%`, when: h.y, source: STATE_SOURCES.acs },
      { label: "Homes standing empty", value: `${h.vacancyPct}%`, when: h.y, source: STATE_SOURCES.acs },
    );
  } else if (area === "Labor") {
    out.head = { value: `${s.unemploymentRate}%`, label: "of the labor force is out of work", when: years.unemploymentRate ?? "", share: s.unemploymentRate };
    figures.push(
      { label: "Unemployment", value: `${s.unemploymentRate}%`, when: years.unemploymentRate ?? "", source: STATE_SOURCES.bls },
      { label: "Minimum wage", value: s.minimumWage > 0 ? `$${s.minimumWage.toFixed(2)} an hour` : "The federal rate", when: years.minimumWage ?? "", source: STATE_SOURCES.dol },
      { label: "Median household income", value: `$${Math.round(s.medianIncome).toLocaleString("en-US")}`, when: years.medianIncome ?? "", source: STATE_SOURCES.acs },
      { label: "Working from home", value: `${ind.commute.workFromHomePct}%`, when: ind.commute.y, note: "of workers", source: STATE_SOURCES.acs },
    );
  } else if (area === "Criminal justice") {
    figures.push({ label: "People in state prisons", value: `${s.incarcerationRate} per 100,000 residents`, when: years.incarcerationRate ?? "", source: STATE_SOURCES.bjs });
  } else if (area === "Technology") {
    figures.push({ label: "Working from home", value: `${ind.commute.workFromHomePct}%`, when: ind.commute.y, note: "of workers", source: STATE_SOURCES.acs });
    out.none = "The Census Bureau's functions of state spending have none for technology.";
  } else if (area === "Social") {
    const poor = s.wealthPoverty.find((g) => g.label === "Below poverty line");
    if (poor) figures.push({ label: "Below the poverty line", value: `${poor.pct}%`, when: years.wealthPoverty ?? "", source: STATE_SOURCES.acs });
  }

  if (!out.head && !out.none) out.none = "No published figure is held for this area here.";
  return out;
}
