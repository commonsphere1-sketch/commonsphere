import { ChipRow } from "../components/ChipRow";
import { PageName } from "../components/PageName";
import React, { useState, useMemo, useCallback, useEffect, useRef, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { COUNTRY_LAW_HELD } from "../data/countryLaw";

/** How the pinned countries are governed, side by side: the Compare card's second view. Fetched country by country. */
const SystemsTable = lazy(() => import("../components/SystemsComparator").then((m) => ({ default: m.SystemsTable })));
/** The Dashboard's card of the ten highest and ten lowest countries, at the foot of the page, as asked. */
const CountryLeaders = lazy(() => import("../components/DashboardSignals").then((m) => ({ default: m.CountryLeaders })));
/** A country row's ISO code, by the row's id. */
const CODE_OF_ROW = new Map(countriesData.map((c) => [`country-${c.id}`, c.code]));
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { PRISON_RATES } from "../data/prisonRates";
import { STATE_INDICATORS as STATE_FIGURES } from "../data/stateIndicators";
import { COUNTRY_PANELS } from "../data/countryPanels";
import {
  Buildings,
  SortAscending,
  SortDescending,
  CaretDown,
  CaretUp,
  X,
  MagnifyingGlass,
  ChartDonut,
  NotePencil,
} from "@phosphor-icons/react";
import { FilterBar } from "../components/FilterBar";
import { useNotes } from "../contexts/NotesContext";
import { useTheme } from "../contexts/ThemeContext";
import { legible } from "../lib/legible";
import { comparisonNote } from "../lib/noteKinds";
import { FilterSelect } from "../components/FilterSelect";
import { STATE_ENERGY } from "../data/stateEnergy";
import { HeadlinesBanner, ALL_TOPICS, namesPlace, pickWhere } from "../components/HeadlinesBanner";

// ─── Metric definitions ──────────────────────────────────────────────────────

type MetricId =
  | "composite"
  | "hdi"
  | "gdpPerCapita"
  | "gdpGrowth"
  | "unemployment"
  | "lifeExpectancy"
  | "inflation"
  | "incarceration"
  | "homelessness"
  | "tradeBalance";

/**
 * Categories are restricted to metrics held for every entity, country and US
 * state alike, so no column can render N/A.
 *
 * Measured coverage over the 204 countries and 50 states:
 *   hdi, gdpPerCapita, unemployment                     — complete
 *   incarceration      — all states; 187 countries (World Prison Brief, dated,
 *                        nothing over ten years old; WPB publishes no UK or
 *                        Bosnia total)
 *   lifeExpectancy, gdpGrowth, inflation, tradeBalance — countries only
 *   educationRank, healthcareRank, crimeIndex, homelessness — none: these
 *     were unsourced state composites and are blanked in statesData, which
 *     retired the Housing and Education tabs; HDI likewise covers countries
 *     only (states used a "quality of living" score in its place)
 *
 * Homelessness was "complete" for countries only because a rate had been
 * written in for every one. There is no international series behind such a
 * table - national definitions differ too much to compare - so the country
 * figures were removed and Housing now ranks US states.
 *
 * easeOfBusiness was removed. It was the World Bank's Doing Business rank,
 * typed in by hand for 29 countries with no source or year, and wrong where it
 * could be checked: the United States at 55th when Doing Business 2020 put it
 * 6th, Egypt at 93rd against 114th. The World Bank discontinued the index in
 * September 2021 after an external review found data irregularities in the
 * 2018 and 2020 editions, so there is no current series to correct it from.
 * It carried no composite weight, so no score moved.
 *
 * That retired four tabs. Life Exp. and Transport ranked countries against
 * states on data only one of them has, and Transport's primary metric was
 * missing for 86% of countries; Education and Crime were US-state-only, which
 * is how their leaderboards came to list countries showing "N/A" as the best
 * in the world.
 */
type CategoryTab =
  | "economy"
  | "hdi"
  | "housing"
  | "justice"
  | "health"
  | "education"
  | "infrastructure";

/**
 * Which pool a category can rank.
 *
 * Life expectancy exists for all 204 countries and no state; education rank
 * exists for all 50 states and no country. Rather than drop those subjects or
 * show half a table as N/A, a category declares the pool it applies to and
 * selecting it switches the entity filter to match. Every column stays
 * populated, and the page says which pool is being ranked.
 */
type CategoryPool = "all" | "country" | "state";

interface CategoryMetric {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  higherIsBetter: boolean;
  format: (v: number) => string;
  color: string;
  accessor: (row: RankRow) => number;
}

interface MetricDef {
  id: MetricId;
  label: string;
  shortLabel: string;
  description: string;
  higherIsBetter: boolean;
  format: (v: number) => string;
  color: string;
  weight: number;
}

const CATEGORY_TABS: {
  id: CategoryTab;
  label: string;
  icon: string;
  pool: CategoryPool;
}[] = [
  { id: "economy", label: "Economy", icon: "💹", pool: "all" },
  { id: "hdi", label: "Development", icon: "🌐", pool: "country" },
  { id: "justice", label: "Justice", icon: "⚖️", pool: "all" },
  { id: "health", label: "Health", icon: "❤️", pool: "country" },
  // Countries and US states alike: both have EIA's energy figures.
  { id: "infrastructure", label: "Infrastructure", icon: "🏗️", pool: "all" },
];

const M_GDP_PER_CAPITA: CategoryMetric = {
  id: "gdpPerCapita",
  label: "GDP per Capita",
  shortLabel: "GDP/cap",
  description: "Gross domestic product per person (USD)",
  higherIsBetter: true,
  format: (v) =>
    v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v.toFixed(0)}`,
  color: "text-emerald-400",
  accessor: (r) => r.gdpPerCapita,
};

const M_UNEMPLOYMENT: CategoryMetric = {
  id: "unemployment",
  label: "Unemployment",
  shortLabel: "Unemploy.",
  description: "Share of the labour force out of work (%)",
  higherIsBetter: false,
  format: (v) => `${v.toFixed(1)}%`,
  color: "text-orange-400",
  accessor: (r) => r.unemployment,
};

const M_HDI: CategoryMetric = {
  id: "hdi",
  label: "HDI",
  shortLabel: "HDI",
  description: "UNDP composite of health, education and income (0–1)",
  higherIsBetter: true,
  format: (v) => v.toFixed(3),
  color: "text-violet-400",
  accessor: (r) => r.hdi,
};

const M_HOMELESSNESS: CategoryMetric = {
  id: "homelessness",
  label: "Homelessness Rate",
  shortLabel: "Homeless.",
  description: "Homeless persons per 100,000 residents",
  higherIsBetter: false,
  format: (v) => `${v.toFixed(0)}/100k`,
  color: "text-purple-400",
  accessor: (r) => r.homelessness,
};

const M_INCARCERATION: CategoryMetric = {
  id: "incarceration",
  label: "Incarceration Rate",
  shortLabel: "Incarcerat.",
  description: "Prison population per 100,000 residents",
  higherIsBetter: false,
  format: (v) => `${v.toFixed(0)}/100k`,
  color: "text-red-400",
  accessor: (r) => r.incarceration,
};

const M_SCORE: CategoryMetric = {
  id: "composite",
  label: "Score",
  shortLabel: "Score",
  description: "Overall composite score",
  higherIsBetter: true,
  format: (v) => v.toFixed(1),
  color: "text-yellow-400",
  accessor: (r) => r.composite,
};

/** Countries only — every country has it, no state does. */
const M_LIFE_EXPECTANCY: CategoryMetric = {
  id: "lifeExpectancy",
  label: "Life Expectancy",
  shortLabel: "Life Exp.",
  description: "Average years a newborn is expected to live",
  higherIsBetter: true,
  format: (v) => `${v.toFixed(1)} yrs`,
  color: "text-blue-400",
  accessor: (r) => r.lifeExpectancy,
};

/** US states only — a rank among the fifty, so it has no country analogue. */
const M_EDUCATION_RANK: CategoryMetric = {
  id: "educationRank",
  label: "Education Rank",
  shortLabel: "Edu. Rank",
  description: "Education quality rank among US states (lower = better)",
  higherIsBetter: false,
  format: (v) => `${Math.round(v)}`,
  color: "text-sky-400",
  accessor: (r) => r.educationRank,
};

/** US states only, on the same 1–50 scale as the education rank. */
const M_HEALTHCARE_RANK: CategoryMetric = {
  id: "healthcareRank",
  label: "Healthcare Rank",
  shortLabel: "Health Rank",
  description: "Healthcare system rank among US states (lower = better)",
  higherIsBetter: false,
  format: (v) => `${Math.round(v)}`,
  color: "text-rose-400",
  accessor: (r) => r.healthcareRank,
};

/**
 * Countries and US states, both from the US Energy Information
 * Administration - its international data for countries (build-energy.cjs),
 * its State Energy Data System for states (build-state-energy.cjs) - in TWh
 * at the same conversion, so the two compare. This is the dataset's one
 * infrastructure signal - there is no roads, rail, broadband or utilities
 * measure for either pool - so the category is built on energy production
 * and labelled as such rather than implying a broader infrastructure index.
 */
const M_ENERGY_OUTPUT: CategoryMetric = {
  id: "energyOutputTWh",
  label: "Energy Output",
  shortLabel: "Energy",
  description: "Annual primary energy production (TWh)",
  higherIsBetter: true,
  format: (v) =>
    v >= 1000 ? `${(v / 1000).toFixed(1)}k TWh` : `${v.toFixed(0)} TWh`,
  color: "text-yellow-400",
  accessor: (r) => r.energyOutputTWh,
};

const M_SELF_SUFFICIENCY: CategoryMetric = {
  id: "energySelfSufficiency",
  label: "Energy Self-Sufficiency",
  shortLabel: "Self-Suff.",
  description:
    "Production as a share of consumption — over 100% is a net exporter",
  higherIsBetter: true,
  format: (v) => `${v.toFixed(0)}%`,
  color: "text-teal-400",
  accessor: (r) => r.energySelfSufficiency,
};

const CATEGORY_METRICS: Record<CategoryTab, CategoryMetric[]> = {
  economy: [M_GDP_PER_CAPITA, M_UNEMPLOYMENT, M_SCORE],
  hdi: [M_HDI, M_GDP_PER_CAPITA, M_SCORE],
  housing: [M_HOMELESSNESS, M_UNEMPLOYMENT, M_GDP_PER_CAPITA, M_SCORE],
  justice: [M_INCARCERATION, M_SCORE],
  health: [M_LIFE_EXPECTANCY, M_HDI, M_GDP_PER_CAPITA, M_SCORE],
  education: [M_EDUCATION_RANK, M_HEALTHCARE_RANK, M_GDP_PER_CAPITA, M_SCORE],
  infrastructure: [
    M_ENERGY_OUTPUT,
    M_SELF_SUFFICIENCY,
    M_GDP_PER_CAPITA,
    M_SCORE,
  ],
};

const METRICS: MetricDef[] = [
  {
    id: "composite",
    label: "Composite Score",
    shortLabel: "Score",
    description: "Weighted composite of all 9 indexes",
    higherIsBetter: true,
    format: (v) => v.toFixed(1),
    color: "text-yellow-400",
    weight: 0,
  },
  {
    id: "hdi",
    label: "Human Development Index",
    shortLabel: "HDI",
    description:
      "UNDP composite of life expectancy, education, and income (0–1)",
    higherIsBetter: true,
    format: (v) => v.toFixed(3),
    color: "text-rose-400",
    weight: 3,
  },
  {
    id: "gdpPerCapita",
    label: "GDP per Capita",
    shortLabel: "GDP/cap",
    description: "Gross domestic product per person (USD)",
    higherIsBetter: true,
    format: (v) =>
      v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v.toFixed(0)}`,
    color: "text-emerald-400",
    weight: 2.5,
  },
  {
    id: "gdpGrowth",
    label: "GDP Growth Rate",
    shortLabel: "Growth",
    description: "Year-on-year real GDP growth (%)",
    higherIsBetter: true,
    format: (v) => `${v.toFixed(1)}%`,
    color: "text-teal-400",
    weight: 1.5,
  },
  {
    id: "unemployment",
    label: "Unemployment Rate",
    shortLabel: "Unemploy.",
    description: "Share of labor force unemployed (%)",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(1)}%`,
    color: "text-orange-400",
    weight: 1.5,
  },
  {
    id: "lifeExpectancy",
    label: "Life Expectancy",
    shortLabel: "Life Exp.",
    description: "Average years a newborn is expected to live",
    higherIsBetter: true,
    format: (v) => `${v.toFixed(1)} yrs`,
    color: "text-blue-400",
    weight: 2,
  },
  {
    id: "inflation",
    label: "Inflation Rate",
    shortLabel: "Inflation",
    description: "Annual consumer price index change (%)",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(1)}%`,
    color: "text-amber-400",
    weight: 1,
  },
  {
    id: "incarceration",
    label: "Incarceration Rate",
    shortLabel: "Incarcerat.",
    description: "Prison population per 100,000 residents",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(0)}/100k`,
    color: "text-red-400",
    weight: 1.5,
  },
  {
    id: "homelessness",
    label: "Homelessness Rate",
    shortLabel: "Homeless.",
    description: "Homeless persons per 100,000 residents",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(0)}/100k`,
    color: "text-purple-400",
    weight: 1,
  },
  {
    id: "tradeBalance",
    label: "Trade Balance",
    shortLabel: "Trade Bal.",
    description: "Exports minus imports (positive = surplus)",
    higherIsBetter: true,
    format: (v) => {
      const s = Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(0);
      return v >= 0 ? `+${s}` : s;
    },
    color: "text-cyan-400",
    weight: 1,
  },
];


interface RankRow {
  id: string;
  name: string;
  type: "country" | "state";
  flag: string;
  hdi: number;
  gdpPerCapita: number;
  gdpGrowth: number;
  unemployment: number;
  lifeExpectancy: number;
  inflation: number;
  incarceration: number;
  homelessness: number;
  tradeBalance: number;
  composite: number;
  educationRank: number;
  healthcareRank: number;
  crimeIndex: number;
  /**
   * The measures the dashboard's compare card carries that the ranking never
   * did. They are here to be compared, not ranked: none is in METRICS, so
   * none is a sort key, a category tab or a composite input. Size measures
   * especially — a country is not better for being large or populous, and
   * ranking on them would say it was.
   */
  population: number;
  /** Total GDP, billions USD. */
  gdpTotal: number;
  areaKm2: number;
  /**
   * Held for both kinds. Median age is the only one of these the two sides
   * publish on the same basis, so it compares directly.
   */
  medianAge: number;
  /**
   * Share of the population aged 65 and over, also held for both on the same
   * definition: the World Bank's SP.POP.65UP.TO.ZS for countries, the Census
   * Bureau's age groups for states.
   */
  age65Pct: number;
  /** Countries only, from countryPanels.ts (World Bank, UN, Transparency Intl). */
  urbanPct: number;
  internetPct: number;
  gini: number;
  cpiScore: number;
  physicians: number;
  maternalMortality: number;
  electricityAccess: number;
  parliamentFemale: number;
  /** US states only; countries have no equivalent series here. */
  medianIncome: number;
  povertyPct: number;
  medianHomeValue: number;
  medianRent: number;
  homeOwnershipPct: number;
  rentBurdenPct: number;
  meanCommuteMin: number;
  workFromHomePct: number;
  transitPct: number;
  walkBikePct: number;
  vehiclePct: number;
  vacancyPct: number;
  highSchoolPct: number;
  averageIncome: number;
  stateTaxRate: number;
  salesTaxRate: number;
  minimumWage: number;
  bachelorsPct: number;
  /** Annual primary energy production, TWh (EIA): countries and US states. */
  energyOutputTWh: number;
  /** Production as a share of consumption, %. Over 100 = net exporter. */
  energySelfSufficiency: number;
  /** World Bank PIP median income or consumption per person per day, 2021 PPP $. Countries only. */
  medianDailyIncome: number;
  /** ILO statutory monthly minimum wage, US$. Countries only. */
  minimumWageMonthlyUSD: number;
}

function buildCountryRows(): RankRow[] {
  // A place with no permanent population has no figure to rank.
  return countriesData.filter((c) => !c.uninhabited).map((c) => {
    const p = COUNTRY_PANELS[c.id];
    return {
      id: `country-${c.id}`,
      name: c.name,
      type: "country",
      flag: `https://flagcdn.com/w80/${c.code.toLowerCase()}.png`,
      hdi: c.humanDevelopmentIndex,
      gdpPerCapita: c.gdpPerCapita,
      gdpGrowth: c.gdpGrowth,
      unemployment: c.unemploymentRate,
      lifeExpectancy: c.lifeExpectancy,
      inflation: c.inflationRate,
      // World Prison Brief, dated; missing where WPB has no national rate.
      incarceration: PRISON_RATES[c.id]?.v ?? NaN,
      homelessness: NaN,
      tradeBalance: c.tradeBalance,
      // Not tracked per country in this dataset. These were 0, and because
      // education and crime rank ascending ("lower is better"), every country
      // tied at 0 and the Crime and Education leaderboards presented missing
      // data as the best in the world.
      educationRank: NaN,
      healthcareRank: NaN,
      crimeIndex: NaN,
      population: c.population,
      gdpTotal: c.gdp,
      areaKm2: c.areaKm2,
      // Already built and sourced in countryPanels.ts — World Bank indicators,
      // the UN's population prospects and Transparency International's CPI,
      // each figure carrying the year it is for. Nothing new is asserted here;
      // these were simply not being offered for comparison.
      medianAge: p?.medianAge?.v ?? NaN,
      age65Pct: p?.age65up?.v ?? NaN,
      urbanPct: p?.urbanPct?.v ?? NaN,
      internetPct: p?.internetPct?.v ?? NaN,
      gini: p?.gini?.v ?? NaN,
      cpiScore: p?.cpiScore?.v ?? NaN,
      physicians: p?.physicians?.v ?? NaN,
      maternalMortality: p?.maternalMortality?.v ?? NaN,
      electricityAccess: p?.electricityAccess?.v ?? NaN,
      parliamentFemale: p?.parliamentFemale?.v ?? NaN,
      // World Bank WDI, on the same basis as the state figures: the share
      // below the country's own national poverty line (a state's is the US
      // official line), and attainment of the population aged 25 and over
      // (upper secondary is the ISCED level of a US high-school diploma).
      povertyPct: p?.povertyNationalPct?.v ?? NaN,
      highSchoolPct: p?.upperSecondaryPct?.v ?? NaN,
      bachelorsPct: p?.bachelorsPct?.v ?? NaN,
      // State income, fiscal, housing and commute series with no
      // country-level equivalent on the same definition. Left unavailable
      // rather than approximated.
      medianIncome: NaN,
      medianHomeValue: NaN,
      medianRent: NaN,
      // OECD Affordable Housing Database: households owning their home,
      // outright or with a mortgage — the Census basis for the state figure.
      homeOwnershipPct: p?.homeOwnershipPct?.v ?? NaN,
      medianDailyIncome: p?.medianDailyIncome?.v ?? NaN,
      minimumWageMonthlyUSD: p?.minimumWageMonthlyUSD?.v ?? NaN,
      rentBurdenPct: NaN,
      meanCommuteMin: NaN,
      workFromHomePct: NaN,
      transitPct: NaN,
      walkBikePct: NaN,
      vehiclePct: NaN,
      vacancyPct: NaN,
      averageIncome: NaN,
      stateTaxRate: NaN,
      salesTaxRate: NaN,
      minimumWage: NaN,
      energyOutputTWh: c.energy?.totalProductionTWh ?? NaN,
      energySelfSufficiency:
        c.energy && c.energy.totalUseTWh > 0
          ? (c.energy.totalProductionTWh / c.energy.totalUseTWh) * 100
          : NaN,
    } as Omit<RankRow, "composite"> & { composite: 0 };
  }) as RankRow[];
}

function buildStateRows(): RankRow[] {
  return usStatesData.map((s) => {
    const gdpPerCap = s.gdp > 0 ? Math.round((s.gdp * 1e9) / s.population) : 0;
    const f = STATE_FIGURES[s.id];
    return {
      id: `state-${s.id}`,
      name: s.name,
      type: "state",
      // Each state's own flag. This was the US national flag for all fifty,
      // and was never rendered anyway — the table only drew an <img> for
      // countries. State ids are the lowercase two-letter codes flagcdn
      // expects, and all 50 were confirmed to resolve.
      flag: `https://flagcdn.com/w80/us-${s.id}.png`,
      // States have no HDI. This used an unsourced "quality of living" score
      // scaled to 0–1 as a stand-in, which ranked states against countries'
      // real UNDP figures on a different measure entirely.
      hdi: NaN,
      gdpPerCapita: gdpPerCap,
      // gdpGrowth, lifeExpectancy and inflation are not in statesData. They
      // were previously hardcoded to 2.4 / 78.5 / 3.2 for every state, which
      // put an identical invented number in the table for all fifty and fed
      // roughly a third of each state's composite. They are now marked
      // unavailable via UNAVAILABLE_METRICS and excluded from scoring.
      gdpGrowth: NaN,
      unemployment: s.unemploymentRate,
      lifeExpectancy: NaN,
      inflation: NaN,
      // BJS 2023 imprisonment rate (statesData, from build-states.cjs).
      incarceration: s.incarcerationRate,
      // HUD's counts could not be fetched; see build-states.cjs.
      homelessness: NaN,
      tradeBalance: NaN,
      educationRank: s.educationRank ?? NaN,
      healthcareRank: s.healthcareRank ?? NaN,
      crimeIndex: s.crimeIndex ?? NaN,
      population: s.population,
      gdpTotal: s.gdp,
      areaKm2: s.areaKm2,
      // From stateIndicators.ts (build-states.cjs): Census ACS for age,
      // income, poverty, housing, commuting and schooling.
      medianAge: f?.medianAge.v ?? NaN,
      age65Pct: f?.ageGroups.groups.find((g) => g.group === "65+")?.pct ?? NaN,
      // Countries have these from the World Bank; states do not, and the ACS
      // publishes nothing equivalent, so they stay unavailable.
      urbanPct: NaN,
      internetPct: NaN,
      gini: NaN,
      cpiScore: NaN,
      physicians: NaN,
      maternalMortality: NaN,
      electricityAccess: NaN,
      parliamentFemale: NaN,
      povertyPct:
        f?.poverty.groups.find((g) => g.label === "Below poverty line")?.pct ??
        NaN,
      medianHomeValue: f?.housing.medianHomeValue ?? NaN,
      medianRent: f?.housing.medianRent ?? NaN,
      homeOwnershipPct: f?.housing.homeOwnershipPct ?? NaN,
      rentBurdenPct: f?.housing.rentBurdenPct ?? NaN,
      meanCommuteMin: f?.commute.meanCommuteMin ?? NaN,
      workFromHomePct: f?.commute.workFromHomePct ?? NaN,
      transitPct: f?.commute.transitPct ?? NaN,
      walkBikePct: f?.commute.walkBikePct ?? NaN,
      vehiclePct: f?.commute.householdsWithVehiclePct ?? NaN,
      vacancyPct: f?.housing.vacancyPct ?? NaN,
      highSchoolPct: f?.education.highSchoolOrHigherPct ?? NaN,
      medianIncome: s.medianIncome,
      averageIncome: s.averageIncome,
      stateTaxRate: s.stateTaxRate,
      salesTaxRate: s.salesTaxRate,
      // 0 means the state follows the federal floor rather than setting one,
      // which is a real answer, not a gap.
      minimumWage: s.minimumWage,
      bachelorsPct: STATE_FIGURES[s.id]?.education.bachelorsOrHigherPct ?? NaN,
      // EIA's State Energy Data System, on the same basis as the countries'
      // EIA figures: primary production, and production over consumption.
      energyOutputTWh: STATE_ENERGY[s.id]?.totalProductionTWh ?? NaN,
      energySelfSufficiency:
        STATE_ENERGY[s.id] && STATE_ENERGY[s.id].totalUseTWh > 0
          ? (STATE_ENERGY[s.id].totalProductionTWh / STATE_ENERGY[s.id].totalUseTWh) * 100
          : NaN,
      // Country series (World Bank PIP, ILO); no state figures on that basis.
      medianDailyIncome: NaN,
      minimumWageMonthlyUSD: NaN,
    } as Omit<RankRow, "composite"> & { composite: 0 };
  }) as RankRow[];
}

/** A metric is unavailable for a row when its value is not a finite number. */
export function hasMetric(row: RankRow, id: keyof RankRow): boolean {
  const v = row[id];
  return typeof v === "number" && isFinite(v);
}

/**
 * Formats a metric value, rendering a missing one as N/A. Several of the
 * per-metric formatters call toFixed directly, which would print "NaN yrs".
 */
function fmtMetric(m: { format: (v: number) => string }, val: number): string {
  return isFinite(val) ? m.format(val) : "N/A";
}

function percentile(
  value: number,
  allValues: number[],
  higherIsBetter: boolean,
): number {
  const valid = allValues.filter((v) => isFinite(v));
  if (valid.length === 0 || !isFinite(value)) return 50;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  if (max === min) return 50;
  const raw = ((value - min) / (max - min)) * 100;
  return higherIsBetter ? raw : 100 - raw;
}

/**
 * Scores a row over the metrics it actually has data for, renormalising the
 * weights across those metrics.
 *
 * Previously every metric was scored for every row, and rows without data
 * carried placeholder numbers — states got a constant 2.4% growth, 78.5 year
 * life expectancy, 3.2% inflation and a zero trade balance. Together those
 * carry 5.5 of the 15 total weight, so more than a third of each state's
 * composite came from invented figures. Skipping them means a state is
 * measured only on what is known about it, and compared on the same scale.
 */
function computeComposite(row: RankRow, allRows: RankRow[]): number {
  const weightedMetrics = METRICS.filter(
    (m) => m.id !== "composite" && m.weight > 0 && hasMetric(row, m.id),
  );
  const totalWeight = weightedMetrics.reduce((s, m) => s + m.weight, 0);
  if (totalWeight === 0) return 0;
  let score = 0;
  for (const m of weightedMetrics) {
    const allVals = allRows.map((r) => r[m.id] as number);
    const pct = percentile(row[m.id] as number, allVals, m.higherIsBetter);
    score += (pct * m.weight) / totalWeight;
  }
  return Math.round(score * 10) / 10;
}

// The score bar under each figure in the table's columns (its placing among the places with the measure, a slim track) was
// taken off, as asked; the placing is still said when the figure is pointed at.

/**
 * Flag for a row, country or state alike.
 *
 * Every site here previously drew an <img> only when the row was a country and
 * a generic building glyph for a state, so no US state ever showed a flag.
 * flagcdn serves state flags as us-<code>, and all fifty were verified to
 * resolve; the glyph is kept as the fallback if a request fails.
 */
function EntityFlag({
  row,
  imgClassName,
  iconSize,
  iconClassName = "text-muted-foreground",
}: {
  row: RankRow;
  imgClassName: string;
  iconSize: number;
  iconClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <Buildings size={iconSize} weight="fill" className={iconClassName} />
    );
  }
  return (
    <img
      src={row.flag}
      alt=""
      className={imgClassName}
      onError={() => setFailed(true)}
    />
  );
}

// ─── Row Detail Panel ──────────────────────────────────────────────────────────
function RowDetailPanel({
  row,
  allValuesMap,
  rank,
  by,
  totalInPool,
  onClose,
  inCompare,
  compareFull,
  onToggleCompare,
}: {
  row: RankRow;
  allValuesMap: Partial<Record<string, number[]>>;
  /** Its place in the ranking; null where it does not publish the measure ranked by. */
  rank: number | null;
  /** The measure ranked by. */
  by: string;
  totalInPool: number;
  onClose: () => void;
  inCompare: boolean;
  compareFull: boolean;
  onToggleCompare: () => void;
}) {
  // The share of the other places it ranks ahead of. It read "Top 99th percentile", which is neither a top share nor a percentile.
  const aheadOf = rank !== null && totalInPool > 1 ? Math.round(((totalInPool - rank) / (totalInPool - 1)) * 100) : null;

  /* Its flag, name and rank; and its buttons. The strip sets them out with its bars, so that the details of a bar can
     stand under the buttons. */
  const head = (
    <div className="flex items-center gap-3 flex-wrap">
      <EntityFlag
        row={row}
        imgClassName="w-12 h-8 rounded-md object-cover border border-border shadow-sm"
        iconSize={12}
      />
      <div>
        <h3 className="text-sm font-bold text-foreground">{row.name}</h3>
        <p className="text-[11px] text-muted-foreground">
          {rank === null ? `Not ranked: no ${by} published` : `${ordinal(rank)} of ${totalInPool} by ${by}`}
          {aheadOf !== null ? (rank === 1 ? " · none ranks above it" : ` · ahead of ${aheadOf}% of the others`) : ""}
        </p>
      </div>
      <div className="px-2.5 py-1 bg-yellow-500/15 rounded-lg">
        <span className="text-xs font-bold text-yellow-400">
          {row.composite.toFixed(1)}
        </span>
        <span className="text-[10px] text-yellow-400/70 ml-1">
          composite
        </span>
      </div>
    </div>
  );
  const actions = (
    <div className="flex items-center gap-1.5 shrink-0">
      {/* Pinning from the row itself, so the comparison can be built while
          reading the table rather than only from the search at the top. */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleCompare();
        }}
        disabled={!inCompare && compareFull}
        title={
          !inCompare && compareFull
            ? `Remove one first — ${COMPARE_MAX} is the limit`
            : undefined
        }
        className={`px-2.5 py-1 rounded-lg text-[10px] font-sans border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          inCompare
            ? "border-border bg-muted text-foreground"
            : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
        }`}
      >
        {inCompare ? "In comparison" : "Compare"}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X size={14} />
      </button>
    </div>
  );

  return (
    <div className="animate-fade-in">
      {/* The same strip the collapsed row carries, opened out: the figure
          above each bar and the measure's name below. */}
      <ProfileStrip row={row} allValuesMap={allValuesMap} head={head} actions={actions} />
      <p className="text-[9px] text-muted-foreground mt-2">
        Bar height is where this entity places among all those with the
        measure, not the value itself — so a short bar is a low placing, whether
        the measure counts up or down. A bar's rank, given in the box when it is
        pointed at, is out of the places that publish that measure, which is why
        the totals differ.
      </p>
    </div>
  );
}

// ─── Mobile Card Row ───────────────────────────────────────────────────────────
// ─── Profile strip ───────────────────────────────────────────────────────────
/**
 * An entity's whole profile as one row of standing bars, each one's height the
 * placing on that measure. The policy page carries the same strip on its rows,
 * where it summarises eight policy scores at a glance.
 *
 * Two sizes off one component. `bare` is what a collapsed row gets: bars only,
 * no figures or names, small enough to sit between the entity's name and its
 * score. Expanded, the same bars carry the figure above and the measure's name
 * below.
 *
 * The bar is the placing, never the value — a short bar means a low placing
 * whether the measure counts up (life expectancy) or down (unemployment), so
 * the strip reads the same way across all of them.
 */
/** One colour per measure in the profile strip, from the Public Policy
 *  page's category palette. */
const PROFILE_BAR: Record<string, string> = {
  hdi: "bg-purple-400",
  gdpPerCapita: "bg-emerald-400",
  gdpGrowth: "bg-cyan-400",
  unemployment: "bg-orange-400",
  lifeExpectancy: "bg-pink-400",
  inflation: "bg-yellow-400",
  incarceration: "bg-red-400",
  homelessness: "bg-rose-400",
  tradeBalance: "bg-sky-400",
};

/** Palette for the Compare-only measures in the detail panel, in turn. */
const EXTRA_BARS = [
  "bg-indigo-400", "bg-teal-400", "bg-amber-400", "bg-fuchsia-400", "bg-lime-400",
  "bg-blue-400", "bg-violet-400", "bg-green-400", "bg-orange-300", "bg-sky-300",
];

/** Column labels for the Compare-only measures, as short as the ranked ones. */
const COMPARE_SHORT: Record<string, string> = {
  gdpTotal: "GDP", population: "Population", areaKm2: "Area", medianAge: "Median age", age65Pct: "Aged 65+",
  urbanPct: "Urban", internetPct: "Internet", gini: "Gini", cpiScore: "CPI", physicians: "Doctors",
  maternalMortality: "Maternal d.", electricityAccess: "Electricity", parliamentFemale: "Women MPs",
  medianIncome: "Med. income", averageIncome: "Inc./person", povertyPct: "Poverty", medianHomeValue: "Home value",
  medianRent: "Rent", homeOwnershipPct: "Ownership", rentBurdenPct: "Rent burden", meanCommuteMin: "Commute",
  workFromHomePct: "WFH", transitPct: "Transit", walkBikePct: "Walk/bike", vehiclePct: "Vehicle",
  vacancyPct: "Vacancy", highSchoolPct: "High sch.", medianDailyIncome: "Median/day", minimumWageMonthlyUSD: "Min. wage/mo",
  stateTaxRate: "Income tax", salesTaxRate: "State sales tax", minimumWage: "Min. wage/hr", bachelorsPct: "Bachelor's",
  energyOutputTWh: "Energy", energySelfSufficiency: "Energy self.",
};

/** 1st, 2nd, 3rd, 4th … */
const ordinal = (n: number) => {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
};

/**
 * Where a figure places among all those with the measure: its rank (1st is
 * the best, or the largest where neither direction is better), how many have
 * the measure, the share of the others it is ahead of or level with, and the
 * lowest, middle and highest of them.
 *
 * The strip's bars were captioned "where this entity places" and tipped as a
 * "percentile", but their height was the figure's distance between the lowest
 * and the highest - so Bermuda's $142k a head, 4th of 267, stood at "49th
 * percentile" because Monaco's is twice it. The height is the placing now.
 */
function placingOf(value: number, allValues: number[], higherIsBetter: boolean) {
  const valid = allValues.filter((v) => isFinite(v)).sort((a, b) => a - b);
  if (!valid.length || !isFinite(value)) return null;
  const better = valid.filter((v) => (higherIsBetter ? v > value : v < value)).length;
  const mid = valid.length >> 1;
  return {
    rank: better + 1,
    of: valid.length,
    // The share of the others that do not rank above it: places level on a figure share a rank, and so a height.
    ahead: valid.length > 1 ? ((valid.length - 1 - better) / (valid.length - 1)) * 100 : 100,
    min: valid[0],
    max: valid[valid.length - 1],
    median: valid.length % 2 ? valid[mid] : (valid[mid - 1] + valid[mid]) / 2,
  };
}

/** The card above a bar pointed at, as the Public Policy page's bars have it: its colour, its measure, its figure and rank. */
function BarTip({ x, y, dot, title, says }: { x: number; y: number; dot: string; title: string; says: string }) {
  return createPortal(
    <div
      role="tooltip"
      // Frosted, as asked: the site's drop-down glass (.dropdown-glass).
      className="fixed z-[60] pointer-events-none max-w-[16rem] rounded-lg border dropdown-glass px-2.5 py-1.5"
      style={{ left: Math.min(window.innerWidth - 140, Math.max(140, x)), top: y - 8, transform: "translate(-50%, -100%)" }}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} aria-hidden />
        {title}
      </p>
      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{says}</p>
    </div>,
    document.body,
  );
}

function ProfileStrip({
  row,
  allValuesMap,
  bare = false,
  head,
  actions,
}: {
  row: RankRow;
  allValuesMap: Partial<Record<string, number[]>>;
  bare?: boolean;
  /** The opened row's heading, over the bars. */
  head?: React.ReactNode;
  /** The opened row's buttons, at the top right: the details of a bar stand under them. */
  actions?: React.ReactNode;
}) {
  /* The bar whose details are open under the strip: the one pointed at, or the one last selected. */
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!tip) return;
    const off = () => setTip(null);
    window.addEventListener("scroll", off, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", off, { capture: true } as EventListenerOptions);
  }, [tip]);
  const tipAt = (id: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTip({ id, x: r.left + r.width / 2, y: r.top });
  };
  // Every measure the Compare table carries, for whichever this entity
  // publishes — in the list rows and the detail panel alike.
  const shown: { id: string; label: string; shortLabel: string; description?: string; higherIsBetter: boolean; neutral?: boolean; format: (v: number) => string }[] =
    COMPARE_ROWS.filter((m) => m.id !== "composite").map((m) => ({
          id: m.id as string,
          label: m.label,
          shortLabel: METRICS.find((x) => x.id === m.id)?.shortLabel ?? COMPARE_SHORT[m.id as string] ?? m.label,
          description: METRICS.find((x) => x.id === m.id)?.description,
          higherIsBetter: m.higherIsBetter,
          neutral: m.neutral,
          format: m.format,
        })).filter((m) => hasMetric(row, m.id as keyof RankRow));
  if (shown.length === 0) return null;
  const colorOf = (m: (typeof shown)[number]) => PROFILE_BAR[m.id] ?? EXTRA_BARS[shown.indexOf(m) % EXTRA_BARS.length];
  const placed = shown.flatMap((m) => {
    const val = row[m.id as keyof RankRow] as number;
    const p = placingOf(val, allValuesMap[m.id] ?? [], m.higherIsBetter);
    return p ? [{ m, val, p }] : [];
  });

  if (bare) {
    // The Public Policy page's category bars: 4px wide, 36px tall, on a
    // full-height track, one colour per measure. Height is the placing; the
    // tooltip gives the figure and its rank.
    return (
      // The Public Policy page's hover, as asked: each bar answers the pointer over a strip wider than itself, is ringed
      // while pointed at, and a card above it gives its measure, its figure and its rank.
      <div className="flex items-end h-9" onMouseLeave={() => setTip(null)}>
        {placed.map(({ m, val, p }) => (
          <div
            key={m.id}
            role="img"
            aria-label={`${m.label}: ${fmtMetric(m, val)}, ${ordinal(p.rank)} of ${p.of}`}
            className="flex flex-col items-center justify-end h-full px-[2px]"
            onMouseEnter={(e) => tipAt(m.id, e.currentTarget)}
          >
            <div
              className={`rounded-full bg-muted overflow-hidden flex items-end h-full transition-all ${tip?.id === m.id ? "ring-1 ring-foreground" : ""}`}
              style={{ width: "4px" }}
            >
              <div className={`w-full rounded-full ${colorOf(m)}`} style={{ height: `${Math.max(8, p.ahead)}%` }} />
            </div>
          </div>
        ))}
        {(() => {
          const at = tip && placed.find((x) => x.m.id === tip.id);
          return at && tip ? <BarTip x={tip.x} y={tip.y} dot={colorOf(at.m)} title={at.m.label} says={`${fmtMetric(at.m, at.val)} · ${ordinal(at.p.rank)} of ${at.p.of}`} /> : null;
        })()}
      </div>
    );
  }

  // A measure pressed is selected and stays, as asked: pointing at another shows it only while none is selected.
  const open = placed.find((x) => x.m.id === (picked ?? hovered)) ?? null;
  return (
    /* The heading and the buttons across the top; under them the bars, in one line across with no box round each, drawn
       as the row's Profile draws them, as asked - bars alone, every one in the width; and under the bars the details of
       the one pointed at or pressed: its figure, its name, its rank and the range. */
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3">
      <div className="min-w-0">{head}</div>
      <div className="flex justify-end">{actions}</div>
      <div
        className="col-span-2 flex flex-nowrap items-end pb-1"
        role="group"
        aria-label={`${row.name}: its placing on each measure`}
      >
        {placed.map(({ m, val, p }) => {
          const isOpen = open?.m.id === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPicked((cur) => (cur === m.id ? null : m.id));
              }}
              onMouseEnter={(e) => {
                setHovered(m.id);
                tipAt(m.id, e.currentTarget);
              }}
              onMouseLeave={() => {
                setHovered(null);
                setTip(null);
              }}
              onFocus={() => setHovered(m.id)}
              onBlur={() => setHovered(null)}
              aria-pressed={picked === m.id}
              aria-label={`${m.label}: ${fmtMetric(m, val)}, ${ordinal(p.rank)} of ${p.of}. Select for details.`}
              // The bar alone, as the row's Profile draws it, as asked - its figure, name and rank are in the box under
              // the line when it is pointed at or pressed. A column each, no wider than 2.5rem, so a place with few
              // measures does not stretch them across the panel; the one open stands at full strength, the rest dim.
              className="flex-1 min-w-0 max-w-[2.5rem] h-16 flex justify-center items-end cursor-pointer bg-transparent border-0 rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-secondary/50"
            >
              <span
                className={`h-full bg-muted rounded-full overflow-hidden flex items-end transition-opacity ${open && !isOpen ? "opacity-40" : ""} ${
                  picked === m.id ? "ring-1 ring-foreground/50 ring-offset-1 ring-offset-background" : tip?.id === m.id ? "ring-1 ring-foreground" : ""
                }`}
                style={{ width: "5px" }}
              >
                <span className={`w-full rounded-full ${colorOf(m)}`} style={{ height: `${Math.max(4, p.ahead)}%` }} />
              </span>
            </button>
          );
        })}
        {(() => {
          const at = tip && placed.find((x) => x.m.id === tip.id);
          return at && tip ? <BarTip x={tip.x} y={tip.y} dot={colorOf(at.m)} title={at.m.label} says={`${fmtMetric(at.m, at.val)} · ${ordinal(at.p.rank)} of ${at.p.of}`} /> : null;
        })()}
      </div>

      {/* The details of the bar pointed at or selected: what it measures, the figure, its rank, and the range it sits in. */}
      <div className="col-span-2 rounded-lg border border-border bg-background/40 px-3 py-3 min-h-[5.5rem]" aria-live="polite">
        {open ? (
          <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:gap-x-6">
            <div className="min-w-0">
              <p className="text-xs font-bold font-sans text-foreground flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-sm shrink-0 ${colorOf(open.m)}`} aria-hidden />
                {open.m.label}
              </p>
              {open.m.description && <p className="text-[11px] font-sans text-muted-foreground leading-snug mt-0.5">{open.m.description}</p>}
              <p className="text-[11px] font-sans text-foreground/90 leading-snug mt-1.5">
                {row.name}: <span className="font-mono font-bold">{fmtMetric(open.m, open.val)}</span> — {ordinal(open.p.rank)} of the {open.p.of} places with this
                measure{open.p.of > 1 ? (open.p.rank === 1 ? "; none ranks above it" : `, ahead of or level with ${Math.round(open.p.ahead)}% of the others`) : ""}.
              </p>
              <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-0.5">
                {open.m.neutral
                  ? "Neither direction is better on this measure: it is ranked largest first."
                  : open.m.higherIsBetter
                    ? "Ranked highest first: a higher figure places better."
                    : "Ranked lowest first: a lower figure places better."}
              </p>
              {picked && (
                <button type="button" onClick={() => setPicked(null)} className="mt-1.5 text-[10px] font-sans font-semibold text-foreground/80 underline hover:text-foreground cursor-pointer">
                  Selected - press it again, or here, to let it go
                </button>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">Where the figure falls, lowest to highest</p>
              {/* The figure itself on the scale from the lowest to the highest: the dot is this place, the tick the middle of them all. */}
              <div className="relative h-1.5 rounded-full bg-muted mx-1" role="img" aria-label={`From ${fmtMetric(open.m, open.p.min)} to ${fmtMetric(open.m, open.p.max)}; the middle is ${fmtMetric(open.m, open.p.median)}.`}>
                {open.p.max > open.p.min && (
                  <>
                    <span className="absolute -top-0.5 -bottom-0.5 w-0.5 -ml-px rounded-full bg-foreground opacity-60" style={{ left: `${((open.p.median - open.p.min) / (open.p.max - open.p.min)) * 100}%` }} />
                    <span
                      className={`absolute top-1/2 w-2.5 h-2.5 -mt-[5px] -ml-[5px] rounded-full ring-2 ring-background ${colorOf(open.m)}`}
                      style={{ left: `${((open.val - open.p.min) / (open.p.max - open.p.min)) * 100}%` }}
                    />
                  </>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {[
                  ["Lowest", open.p.min],
                  ["Middle", open.p.median],
                  ["Highest", open.p.max],
                ].map(([label, v], i) => (
                  <div key={label as string} className={i === 1 ? "text-center" : i === 2 ? "text-right" : ""}>
                    <p className="text-[9px] font-sans text-muted-foreground">{label}</p>
                    <p className="text-[10px] font-mono font-semibold text-foreground">{fmtMetric(open.m, v as number)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[11px] font-sans text-muted-foreground leading-snug">
            Point at a bar, or press it to select it, for what it measures, {row.name}'s rank on it, and the lowest, middle and highest figures among all the places
            that have it.
          </p>
        )}
      </div>
    </div>
  );
}

/** A place's score as a ring filled to it, out of 100, with the figure in the middle: green, amber or red by the third of all scores it is in. */
function ScoreRing({ score, thirds, size = 40 }: { score: number; thirds: readonly [number, number]; size?: number }) {
  const r = size / 2 - 2.5, round = 2 * Math.PI * r;
  const third = score >= thirds[1] ? ["top", "text-success"] : score >= thirds[0] ? ["middle", "text-amber-400"] : ["bottom", "text-destructive"];
  return (
    <span className="relative shrink-0 inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`Score ${score.toFixed(1)} of 100, in the ${third[0]} third`} title={`Score ${score.toFixed(1)} of 100 · ${third[0]} third`}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3.5} className="stroke-muted" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${(Math.min(100, Math.max(0, score)) / 100) * round} ${round}`} className={third[1]} />
      </svg>
      <span className="font-mono font-bold text-foreground tabular-nums" style={{ fontSize: size >= 52 ? 13 : 10.5 }}>
        {score.toFixed(size >= 52 ? 1 : 0)}
      </span>
    </span>
  );
}

/** One of the first three: its flag across the card, its rank, its name, the figure it is ranked by and its score. */
function PodiumCard({ row, rank, kind, measure, thirds, open, onClick }: { row: RankRow; rank: number | null; kind: string; measure: CategoryMetric; thirds: readonly [number, number]; open: boolean; onClick: () => void }) {
  const overall = measure.id === "composite";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`group text-left rounded-xl border overflow-hidden cursor-pointer transition-colors bg-background/40 hover:bg-muted/30 flex sm:flex-col ${open ? "border-foreground/50" : "border-border"}`}
    >
      {/* The whole flag, not a crop of it, and a file large enough for the size it is drawn at. */}
      <span className="relative flex items-center justify-center w-28 sm:w-full sm:h-28 shrink-0 bg-muted/60 p-3">
        <EntityFlag row={{ ...row, flag: row.flag.replace(/\/w\d+\//, "/w320/") }} imgClassName="max-w-full max-h-full sm:h-full rounded-[4px] border border-border shadow-md object-contain" iconSize={22} />
        <span className="absolute left-2 top-2 min-w-7 h-7 px-1.5 rounded-full bg-background text-foreground border border-border flex items-center justify-center font-mono text-[13px] font-bold">{rank ?? "–"}</span>
      </span>
      <span className="flex-1 min-w-0 flex items-center gap-3 p-3">
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-foreground leading-tight truncate">{row.name}</span>
          <span className="block text-[10px] text-muted-foreground leading-tight mt-0.5">{kind}</span>
          {!overall && <span className="block font-mono text-lg font-bold text-foreground leading-tight mt-1.5 tabular-nums">{fmtMetric(measure, measure.accessor(row))}</span>}
        </span>
        <ScoreRing score={row.composite} thirds={thirds} size={52} />
      </span>
    </button>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────
type EntityFilter = "all" | "country" | "state";
type ContinentFilter =
  | "all"
  | "North America"
  | "South America"
  | "Europe"
  | "Asia"
  | "Africa"
  | "Oceania";

// ─── Main page ────────────────────────────────────────────────────────────────
// ─── Comparison ──────────────────────────────────────────────────────────────
/**
 * The dashboard carries a compare card: pin up to four countries, or up to
 * four US states, and read their headline figures side by side. This is that
 * card's full form, and it does the three things the card cannot.
 *
 *  - Countries and states in one table. The card has a Countries tab and a
 *    States tab, so the two can never be set against each other; the ranking
 *    rows here are already one pool, so Norway and North Dakota line up in
 *    adjacent columns.
 *  - Every figure placed. The card marks whichever of the pinned few leads.
 *    Leading three pinned countries says nothing about whether that is a good
 *    figure, so each cell here carries its rank among all entities that
 *    publish the measure, and a bar for where it sits between the lowest and
 *    the highest.
 *  - The whole indicator set rather than the headline six, including the
 *    composite the rest of the page ranks on.
 *
 * Nothing is invented for a gap: an entity that does not publish a measure
 * gets "N/A" and no rank, and is skipped when the best of the set is marked.
 */
const COMPARE_MAX = 6;

/**
 * What the comparison shows, in reading order: the ranked indicators first,
 * then the measures the dashboard's compare card carries — size, income, tax,
 * schooling — which the ranking deliberately leaves alone.
 *
 * These extras are a separate list rather than additions to METRICS because
 * METRICS drives the sort menu, the category tabs and the composite. Ranking
 * on population or area would assert that bigger is better, and a state's tax
 * rate is not a score. They are worth putting side by side all the same, which
 * is what this page is for.
 */
interface CompareRow {
  id: keyof RankRow;
  label: string;
  higherIsBetter: boolean;
  format: (v: number) => string;
  /** No better or worse direction — nothing is marked best on these. */
  neutral?: boolean;
}

const usd0 = (v: number) => `$${Math.round(v).toLocaleString()}`;
const pct1 = (v: number) => `${v.toFixed(1)}%`;

const COMPARE_EXTRAS: CompareRow[] = [
  {
    id: "gdpTotal",
    label: "GDP, total",
    higherIsBetter: true,
    format: (v) =>
      v >= 1000 ? `${(v / 1000).toFixed(2)}T` : v >= 1 ? `${Math.round(v)}B` : `${Math.round(v * 1000)}M`,
    neutral: true,
  },
  {
    id: "population",
    label: "Population",
    higherIsBetter: true,
    format: (v) =>
      v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : `${(v / 1e3).toFixed(0)}k`,
    neutral: true,
  },
  {
    id: "areaKm2",
    label: "Area",
    higherIsBetter: true,
    format: (v) =>
      v >= 1e6 ? `${(v / 1e6).toFixed(2)}M km²` : `${Math.round(v).toLocaleString()} km²`,
    neutral: true,
  },
  // Held on both sides, on the same basis, so it compares directly.
  {
    id: "medianAge",
    label: "Median age",
    higherIsBetter: true,
    format: (v) => `${v.toFixed(1)} yrs`,
    neutral: true,
  },
  {
    id: "age65Pct",
    label: "Aged 65 and over",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },

  // Countries — from countryPanels.ts, each already sourced and dated.
  {
    id: "urbanPct",
    label: "Urban population",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },
  { id: "internetPct", label: "Internet use", higherIsBetter: true, format: pct1 },
  {
    id: "gini",
    label: "Income inequality (Gini)",
    higherIsBetter: false,
    format: (v) => v.toFixed(1),
  },
  {
    id: "cpiScore",
    label: "Corruption Perceptions Index",
    higherIsBetter: true,
    format: (v) => `${Math.round(v)}/100`,
  },
  {
    id: "physicians",
    label: "Physicians per 1,000",
    higherIsBetter: true,
    format: (v) => v.toFixed(2),
  },
  {
    id: "maternalMortality",
    label: "Maternal deaths per 100,000 births",
    higherIsBetter: false,
    format: (v) => Math.round(v).toLocaleString(),
  },
  {
    id: "electricityAccess",
    label: "Electricity access",
    higherIsBetter: true,
    format: pct1,
  },
  {
    id: "parliamentFemale",
    label: "Women in parliament",
    higherIsBetter: true,
    format: pct1,
  },

  // US states — from stateIndicators.ts, Census ACS unless noted.
  { id: "medianIncome", label: "Median household income", higherIsBetter: true, format: usd0 },
  { id: "averageIncome", label: "Income per person", higherIsBetter: true, format: usd0 },
  { id: "povertyPct", label: "Below the national poverty line", higherIsBetter: false, format: pct1 },
  {
    id: "medianHomeValue",
    label: "Median home value",
    higherIsBetter: true,
    format: usd0,
    neutral: true,
  },
  {
    id: "medianRent",
    label: "Median rent",
    higherIsBetter: false,
    format: (v) => `${usd0(v)}/mo`,
    neutral: true,
  },
  { id: "homeOwnershipPct", label: "Home ownership", higherIsBetter: true, format: pct1 },
  {
    id: "rentBurdenPct",
    label: "Renters paying over 30% of income",
    higherIsBetter: false,
    format: pct1,
  },
  {
    id: "meanCommuteMin",
    label: "Mean commute",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(1)} min`,
  },
  {
    id: "workFromHomePct",
    label: "Works from home",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },
  {
    id: "transitPct",
    label: "Commutes by public transit",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },
  {
    id: "walkBikePct",
    label: "Walks or cycles to work",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },
  {
    id: "vehiclePct",
    label: "Households with a vehicle",
    higherIsBetter: true,
    format: pct1,
    neutral: true,
  },
  {
    id: "vacancyPct",
    label: "Housing vacancy rate",
    higherIsBetter: false,
    format: pct1,
    neutral: true,
  },
  {
    id: "highSchoolPct",
    label: "High school or higher",
    higherIsBetter: true,
    format: pct1,
  },
  {
    id: "stateTaxRate",
    label: "Top state income tax",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(1)}%`,
    neutral: true,
  },
  {
    id: "salesTaxRate",
    label: "State sales tax",
    higherIsBetter: false,
    format: (v) => `${v.toFixed(2)}%`,
    neutral: true,
  },
  // Countries — the nearest official international series to the state
  // rows around them, under their own names, since they measure differently.
  {
    id: "medianDailyIncome",
    label: "Median income or consumption per person, per day (2021 PPP $)",
    higherIsBetter: true,
    format: (v) => `$${v.toFixed(2)}`,
  },
  {
    id: "minimumWageMonthlyUSD",
    label: "Minimum wage, monthly (US$, ILO)",
    higherIsBetter: true,
    format: usd0,
  },
  {
    id: "minimumWage",
    label: "Minimum wage, hourly",
    higherIsBetter: true,
    format: (v) => (v === 0 ? "federal $7.25" : `$${v.toFixed(2)}/hr`),
  },
  {
    id: "bachelorsPct",
    label: "Bachelor's degree or higher",
    higherIsBetter: true,
    format: (v) => `${v.toFixed(1)}%`,
  },
];

/** Every row the comparison table draws. */
const COMPARE_ROWS: CompareRow[] = [
  ...METRICS.map((m) => ({
    id: m.id as keyof RankRow,
    label: m.label,
    higherIsBetter: m.higherIsBetter,
    format: m.format,
  })),
  ...COMPARE_EXTRAS,
];


/** Rank of every entity on every metric, best = 1, over the rows that have it. */
function buildRankByMetric(rows: RankRow[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const m of COMPARE_ROWS) {
    const withData = rows.filter((r) => hasMetric(r, m.id));
    withData.sort((a, b) => {
      const av = a[m.id] as number;
      const bv = b[m.id] as number;
      return m.higherIsBetter ? bv - av : av - bv;
    });
    const ranks = new Map<string, number>();
    withData.forEach((r, i) => ranks.set(r.id, i + 1));
    out.set(m.id, ranks);
  }
  return out;
}

function ComparePicker({
  allRows,
  selectedIds,
  onAdd,
}: {
  allRows: RankRow[];
  selectedIds: string[];
  onAdd: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return allRows
      .filter(
        (r) =>
          r.name.toLowerCase().includes(needle) && !selectedIds.includes(r.id),
      )
      .slice(0, 8);
  }, [q, allRows, selectedIds]);

  const full = selectedIds.length >= COMPARE_MAX;

  return (
    <div className="relative" ref={ref}>
      {/* The dashed "add" pill of the Dashboard's compare card, with the search in it. */}
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-dashed border-border text-muted-foreground">
        <MagnifyingGlass size={11} weight="bold" className="shrink-0" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          disabled={full}
          placeholder={full ? `${COMPARE_MAX} is the limit` : "Add a country or state…"}
          className="bg-transparent text-[11px] font-sans text-foreground placeholder:text-muted-foreground focus:outline-none w-44 disabled:cursor-not-allowed"
        />
      </div>
      {open && matches.length > 0 && (
        <div className="search-dropdown-glass absolute z-40 mt-1 w-64 max-h-64 overflow-y-auto rounded-xl border border-border bg-card shadow-xl">
          {matches.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onAdd(r.id);
                setQ("");
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/40 transition-colors cursor-pointer"
            >
              <EntityFlag
                row={r}
                imgClassName="w-5 h-3.5 rounded-[2px] object-cover border border-border shrink-0"
                iconSize={9}
              />
              <span className="text-[11px] font-sans text-foreground truncate flex-1">
                {r.name}
              </span>
              <span className="text-[9px] font-mono text-muted-foreground uppercase shrink-0">
                {r.type}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The dot beside each indicator, and the colour its best figure takes, in the order the rows run - as the Dashboard's card colours its metrics. */
const COMPARE_COLORS = ["#6366f1", "#8b5cf6", "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#06b6d4", "#a855f7", "#84cc16", "#ec4899", "#14b8a6", "#f97316"];

/** Dollars held in billions, written in the unit that reads best: $30.8T, $816B, $4.2B, $310M. */
const billions = (v: number) => {
  const n = Math.abs(v);
  return n >= 1000 ? `$${(n / 1000).toFixed(1)}T` : n >= 10 ? `$${Math.round(n)}B` : n >= 1 ? `$${n.toFixed(1)}B` : `$${Math.round(n * 1000)}M`;
};
/** The ten measures the Dashboard's Compare chart carries, in its order, its colours and its short names: they head this one too. */
const LEAD: { id: keyof RankRow; color: string; label?: string; format?: (v: number) => string }[] = [
  { id: "gdpTotal", color: "#6366f1", label: "GDP", format: billions },
  { id: "gdpPerCapita", color: "#8b5cf6", label: "GDP / capita", format: usd0 },
  { id: "gdpGrowth", color: "#10b981", label: "GDP growth" },
  { id: "population", color: "#3b82f6" },
  { id: "unemployment", color: "#f59e0b", label: "Unemployment" },
  { id: "inflation", color: "#ef4444", label: "Inflation" },
  { id: "lifeExpectancy", color: "#06b6d4" },
  { id: "hdi", color: "#a855f7", label: "HDI" },
  { id: "tradeBalance", color: "#14b8a6", format: (v) => `${v < 0 ? "-" : "+"}${billions(v)}` },
  { id: "areaKm2", color: "#84cc16", label: "Area (km²)", format: (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : Math.round(v).toLocaleString("en-US")) },
];
/** The chart's rows in order: those ten, then every other measure the page holds. */
const CHART_ROWS = [
  ...LEAD.flatMap(({ id, color, label, format }) => COMPARE_ROWS.filter((m) => m.id === id).map((m) => ({ m: { ...m, label: label ?? m.label, format: format ?? m.format }, color }))),
  ...COMPARE_ROWS.filter((m) => !LEAD.some((l) => l.id === m.id)).map((m, i) => ({ m, color: COMPARE_COLORS[i % COMPARE_COLORS.length] })),
];
/** The coloured cards at the chart's foot: the first four that can be told of the places pinned. */
const STANDOUTS: { id: keyof RankRow; label: string; low?: boolean; color: string }[] = [
  { id: "gdpTotal", label: "Highest GDP", color: "#6366f1" },
  { id: "gdpGrowth", label: "Fastest growing", color: "#10b981" },
  { id: "unemployment", label: "Lowest unemployment", low: true, color: "#f59e0b" },
  { id: "hdi", label: "Highest HDI", color: "#a855f7" },
  { id: "lifeExpectancy", label: "Longest lives", color: "#06b6d4" },
  { id: "gdpPerCapita", label: "Highest GDP a person", color: "#8b5cf6" },
];
const CONTINENT_OF_ROW = new Map(countriesData.map((c) => [`country-${c.id}`, c.continent]));
/** A place's two letters, which stand large over its column. */
const lettersOf = (r: RankRow) => (r.type === "country" ? (CODE_OF_ROW.get(r.id) ?? "") : r.id.replace("state-", "")).toUpperCase();

/** The one place that leads the pinned ones on a measure, and the one behind them all; none where they tie, or where fewer than two publish it. */
function endsOf(places: RankRow[], id: keyof RankRow, high: boolean): { first?: string; last?: string } {
  const held = places.filter((r) => hasMetric(r, id)).sort((a, b) => ((b[id] as number) - (a[id] as number)) * (high ? 1 : -1));
  if (held.length < 2) return {};
  const at = (i: number) => held[i][id] as number;
  const n = held.length;
  return { first: at(0) !== at(1) ? held[0].id : undefined, last: at(n - 1) !== at(n - 2) ? held[n - 1].id : undefined };
}

/**
 * The comparison, drawn as the Dashboard's Compare chart is, as asked (30 Dec
 * 2026): no frame round it, each place's letters large over its column, one
 * plain figure to a line - the leading one in the measure's colour with a
 * mark, the one behind them all in grey - and four coloured cards at the
 * foot. It opens on the Dashboard's ten measures; the rest are a press away.
 * A figure's rank among all that publish it is in its tooltip, and in the
 * leaderboard below. The switch to the systems of government is as it was.
 */
function ComparisonPanel({
  selected,
  allRows,
  rankByMetric,
  selectedIds,
  onAdd,
  onRemove,
  onClear,
}: {
  selected: RankRow[];
  allRows: RankRow[];
  rankByMetric: Map<string, Map<string, number>>;
  selectedIds: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  /* A measure nobody in the pool publishes — homelessness, since HUD's counts
     could not be fetched and there is no comparable international series —
     would only ever be a row of N/A, so it is not drawn. Nor is one that none
     of the pinned entities publishes: pin only countries and the US-only
     state rows would be N/A all the way across. A metric keeps its colour
     whatever is pinned. */
  const rows = CHART_ROWS.filter(({ m }) => (rankByMetric.get(m.id)?.size ?? 0) > 0 && selected.some((r) => hasMetric(r, m.id)));
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, LEAD.length);
  const cols = `clamp(110px, 28%, 200px) repeat(${selected.length}, minmax(5.5rem, 1fr))`;
  const isLight = useTheme().theme === "light";
  const line = `1px solid ${isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)"}`;
  const standouts = STANDOUTS.flatMap((x) => {
    const id = endsOf(selected, x.id, !x.low).first;
    const place = id ? selected.find((r) => r.id === id) : undefined;
    return place ? [{ ...x, place }] : [];
  }).slice(0, 4);
  /** What the card compares its pinned places on: their figures, or how they are governed - kept in ?compareView= beside the places, so a note's link opens the same view. */
  const [view, setView] = useState<"figures" | "systems">(() => (new URLSearchParams(window.location.search).get("compareView") === "systems" ? "systems" : "figures"));
  useEffect(() => {
    const url = new URL(window.location.href);
    if (view === "systems") url.searchParams.set("compareView", "systems");
    else url.searchParams.delete("compareView");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [view]);
  /** A note on this comparison, as asked: kept in My Notes with the places' names and a link back to it. */
  const { openNote } = useNotes();
  /** The pinned countries the systems view holds an account of, by ISO code, and the pinned places it does not: US states, and a country with no account. */
  const governed = selected.flatMap((r) => (r.type === "country" && CODE_OF_ROW.has(r.id) && COUNTRY_LAW_HELD.has(CODE_OF_ROW.get(r.id)!) ? [CODE_OF_ROW.get(r.id)!] : []));
  const ungoverned = selected.filter((r) => !(r.type === "country" && CODE_OF_ROW.has(r.id) && COUNTRY_LAW_HELD.has(CODE_OF_ROW.get(r.id)!)));

  return (
    /* The card does not clip: the picker's list must spill out of it. */
    <div className="bg-card border border-border rounded-2xl">
      {/* Head: the icon, the name and what it holds, as on the Dashboard's card. */}
      <div className="px-5 py-3.5 border-b border-border">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-muted/60 text-foreground">
            <ChartDonut size={13} weight="fill" />
          </div>
          <span className="text-sm font-bold font-sans text-foreground">Compare</span>
          <span className="text-[10px] font-bold font-mono px-2.5 py-1 rounded-full border border-border text-foreground">
            Countries &amp; US States
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full tabular-nums border border-border text-muted-foreground">
            up to {COMPARE_MAX}
          </span>
          {/* The toggle between the card's two views: the same pinned places, on their figures or on how they are governed. */}
          <div className="ml-auto flex items-center gap-1 p-0.5 rounded-full border border-border" role="group" aria-label="What the pinned places are compared on">
            {(
              [
                ["figures", "Figures"],
                ["systems", "Systems of government"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setView(k)}
                aria-pressed={view === k}
                className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans transition-colors cursor-pointer ${view === k ? "chip-selected" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground font-sans mt-1.5">
          {view === "figures"
            ? `Countries and US states together, on the figures each publishes.`
            : "The pinned countries side by side on how each is governed: who governs and how they are chosen, who makes law and how they are elected, who judges, and who may vote."}
        </p>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Pinned entities */}
        <div className="flex flex-wrap items-center gap-2">
          {selected.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold font-sans text-foreground border border-border"
            >
              <span className="text-sm leading-none font-normal">{lettersOf(r)}</span>
              <span className="truncate max-w-[9rem]">{r.name}</span>
              <button type="button" onClick={() => onRemove(r.id)} aria-label={`Remove ${r.name}`} className="ml-0.5 text-muted-foreground hover:opacity-60 transition-opacity cursor-pointer">
                <X size={10} weight="bold" />
              </button>
            </div>
          ))}
          <ComparePicker allRows={allRows} selectedIds={selectedIds} onAdd={onAdd} />
          {selected.length > 0 && (
            <span className="ml-auto flex items-center gap-3">
              {selected.length >= 2 && (
                <button
                  type="button"
                  onClick={() => openNote(comparisonNote(selected.map((r) => r.name), selected.map((r) => r.id), view))}
                  className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  title="Take a note on this comparison: it is kept in My Notes with the places and a link back to it"
                >
                  <NotePencil size={11} weight="bold" aria-hidden /> Note
                </button>
              )}
              <button type="button" onClick={onClear} className="text-[10px] font-mono text-muted-foreground hover:opacity-60 transition-opacity cursor-pointer">
                Clear all
              </button>
            </span>
          )}
        </div>

        {view === "systems" ? (
          <Suspense fallback={<p className="text-xs font-sans text-muted-foreground">Loading how the pinned countries are governed…</p>}>
            {ungoverned.length > 0 && (
              <p className="text-[11px] font-sans text-muted-foreground leading-snug">
                Not in this view: {ungoverned.map((r) => r.name).join(", ")}. It holds an account of countries only - a US state's government is on its own page.
              </p>
            )}
            <SystemsTable codes={governed} empty="No country is pinned. Search above for one, or open any country's row in the table below and add it from there." />
          </Suspense>
        ) : selected.length === 0 ? (
          <div className="rounded-xl px-4 py-6 text-center border border-dashed border-border bg-muted/20">
            <p className="text-[12px] font-sans text-muted-foreground">Nothing pinned. Search above, or open any row in the table below and add it from there.</p>
          </div>
        ) : (
          <>
            {/* With every measure open the table scrolls in its own space, so that whose column is whose stays in sight. */}
            <div className={all ? "overflow-auto max-h-[70vh]" : "overflow-x-auto"} tabIndex={0} role="group" aria-label="The pinned places' figures">
              <div style={{ minWidth: `${110 + selected.length * 88}px` }}>
                <div className={`grid ${all ? "compare-head sticky top-0 z-10" : ""}`} style={{ gridTemplateColumns: cols, borderBottom: line }}>
                  <div className="px-3 py-2.5 flex items-center">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground">Metric</span>
                  </div>
                  {selected.map((r) => (
                    <div key={r.id} className="px-2 py-2.5 text-center flex flex-col items-center gap-0.5 min-w-0">
                      <span className="text-lg leading-none text-foreground">{lettersOf(r)}</span>
                      <p className="text-[10px] font-bold font-sans truncate w-full text-center text-foreground" title={r.name}>
                        {r.name}
                      </p>
                      <span className="text-[9px] font-mono text-muted-foreground">{r.type === "state" ? "US state" : (CONTINENT_OF_ROW.get(r.id) ?? "Country")}</span>
                    </div>
                  ))}
                </div>
                {shown.map(({ m, color }, ri) => {
                  const { first, last } = endsOf(selected, m.id, m.higherIsBetter);
                  const ranks = rankByMetric.get(m.id);
                  const pool = ranks?.size ?? 0;
                  return (
                    <div key={m.id} className="grid" style={{ gridTemplateColumns: cols, borderBottom: ri < shown.length - 1 ? line : "none" }}>
                      <div
                        className="px-3 py-2.5 flex items-center gap-2 min-w-0"
                        style={{ borderRight: line }}
                        title={`${m.neutral ? "Neither end is better" : m.higherIsBetter ? "Higher is better" : "Lower is better"} · ${pool} countries and states publish it`}
                      >
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} aria-hidden />
                        <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-muted-foreground leading-snug min-w-0">{m.label}</span>
                      </div>
                      {selected.map((r) => {
                        const present = hasMetric(r, m.id);
                        const rank = present ? ranks?.get(r.id) : undefined;
                        const leads = r.id === first;
                        return (
                          <div key={r.id} className="px-2 py-2 flex items-center justify-center min-w-0">
                            <span
                              className={`text-[12px] font-mono font-bold leading-tight text-center ${present && r.id !== last ? "text-foreground" : "text-muted-foreground"}`}
                              style={leads ? { color: legible(color, isLight) } : undefined}
                              title={rank ? `${rank.toLocaleString("en-US")} of ${pool} that publish it` : undefined}
                            >
                              {fmtMetric(m, r[m.id] as number)}
                              {leads && (
                                <span className="ml-0.5 text-[8px]" role="img" aria-label={m.neutral ? "highest of those pinned" : "best of those pinned"}>
                                  ▲
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {standouts.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {standouts.map((x) => (
                  <div key={x.id} className="rounded-xl px-3 py-2.5 flex items-center gap-2 min-w-0" style={{ background: x.color + "10", border: `1px solid ${x.color}20` }}>
                    <span className="text-xl leading-none shrink-0 text-foreground">{lettersOf(x.place)}</span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-mono uppercase tracking-wide" style={{ color: legible(x.color, isLight) }}>
                        {x.label}
                      </p>
                      <p className="text-[11px] font-bold font-sans truncate text-foreground" title={x.place.name}>
                        {x.place.name}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p className="text-[10px] font-sans text-muted-foreground leading-snug">
                {selected.length > 1 ? "▲ marks the best of those pinned or, where neither end is better, the highest; grey is the other end. " : ""}Point at a figure for its rank.
              </p>
              {rows.length > LEAD.length && (
                <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="text-[11px] font-semibold text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground cursor-pointer">
                  {all ? `Show the first ${LEAD.length}` : `Show all ${rows.length} measures`}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Headlines naming a country or US state: the places ranked here. */
const pickPlaced = pickWhere(namesPlace);

export function RankingsPage() {
  const [activeCategory, setActiveCategory] = useState<CategoryTab>("economy");
  const [entityFilter, setEntityFilter] = useState<EntityFilter>("all");
  const [continentFilter, setContinentFilter] =
    useState<ContinentFilter>("all");
  /** The measure the list is ranked by - the category's own until another is chosen - and whether it is read from the last up. */
  const [rankBy, setRankBy] = useState<string>("gdpPerCapita");
  const [fromLast, setFromLast] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  /**
   * The pinned comparison, mirrored in ?compare= so a set can be linked and so
   * the dashboard's compare card can hand its own pins over when you follow
   * "Full explorer".
   */
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    const raw = new URLSearchParams(window.location.search).get("compare");
    if (!raw) return [];
    return raw.split(",").filter(Boolean).slice(0, COMPARE_MAX);
  });
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  // Build all rows once
  const allRows = useMemo<RankRow[]>(() => {
    const countryRows = buildCountryRows();
    const stateRows = buildStateRows();
    const combined = [...countryRows, ...stateRows];
    return combined.map((r) => ({
      ...r,
      composite: computeComposite(r, combined),
    }));
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (compareIds.length) url.searchParams.set("compare", compareIds.join(","));
    else url.searchParams.delete("compare");
    window.history.replaceState(null, "", url.toString());
  }, [compareIds]);

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= COMPARE_MAX
          ? prev
          : [...prev, id],
    );
  }, []);

  // allValues per metric for percentile bars
  const allValuesMap = useMemo(() => {
    const map: Partial<Record<string, number[]>> = {};
    for (const m of METRICS) {
      if (m.id !== "composite") {
        map[m.id] = allRows.map((r) => r[m.id] as number);
      } else {
        map["composite"] = allRows.map((r) => r.composite);
      }
    }
    // also add category-specific fields
    map["educationRank"] = allRows.map((r) => r.educationRank);
    map["healthcareRank"] = allRows.map((r) => r.healthcareRank);
    map["crimeIndex"] = allRows.map((r) => r.crimeIndex);
    // And every Compare measure, for the detail panel's strip.
    for (const m of COMPARE_ROWS) map[m.id as string] ??= allRows.map((r) => r[m.id] as number);
    return map;
  }, [allRows]);

  const rankByMetric = useMemo(() => buildRankByMetric(allRows), [allRows]);

  /** The pinned rows, in the order they were pinned. */
  const compareRows = useMemo(
    () =>
      compareIds
        .map((id) => allRows.find((r) => r.id === id))
        .filter((r): r is RankRow => !!r),
    [compareIds, allRows],
  );

  /**
   * The ranking pool: entity and continent filters only.
   *
   * Those two are scope — they choose what an entity is ranked among. Search
   * is a lookup, so it must not change anyone's rank; it is applied after
   * ranking rather than before. Previously every rank was an index into the
   * post-search list, so searching "mexic" awarded Mexico a gold medal for
   * incarceration purely because it sorted first among the two matches.
   */
  const scopedRows = useMemo(() => {
    let rows = allRows;
    if (entityFilter !== "all")
      rows = rows.filter((r) => r.type === entityFilter);
    if (entityFilter !== "state" && continentFilter !== "all") {
      const countryMap: Record<string, string> = {};
      countriesData.forEach((c) => {
        countryMap[`country-${c.id}`] = c.continent;
      });
      rows = rows.filter(
        (r) => r.type === "state" || countryMap[r.id] === continentFilter,
      );
    }
    return rows;
  }, [allRows, entityFilter, continentFilter]);

  const searchTerm = searchQ.trim().toLowerCase();
  const matchesSearch = useCallback(
    (r: RankRow) => !searchTerm || r.name.toLowerCase().includes(searchTerm),
    [searchTerm],
  );

  /** The measures the pool can be ranked by: those at least two of its places publish. */
  const measures = useMemo(() => {
    const all: CategoryMetric[] = [
      M_SCORE,
      ...METRICS.filter((m) => m.id !== "composite").map((m) => ({ ...m, accessor: (r: RankRow) => r[m.id] as number })),
      M_ENERGY_OUTPUT,
      M_SELF_SUFFICIENCY,
    ];
    return all.filter((m) => scopedRows.filter((r) => isFinite(m.accessor(r))).length > 1);
  }, [scopedRows]);
  const measure = measures.find((m) => m.id === rankBy) ?? CATEGORY_METRICS[activeCategory][0];

  /**
   * The full ranking over the pool, before search, best first. Ranks are read from here, so a searched entity shows the
   * position it actually holds; places level on a figure share a rank, and one without the figure has none and comes last.
   * The list was ordered by the category's own measure whatever the sort menu said, and showed only the score, so Bermuda's
   * 58.5 stood above Ireland's 75.2: the menu orders it now, and the figure it is ordered by is the one shown.
   */
  const rankedAll = useMemo(() => {
    const up = measure.higherIsBetter ? -1 : 1;
    return [...scopedRows].sort((a, b) => {
      const x = measure.accessor(a), y = measure.accessor(b);
      if (isFinite(x) !== isFinite(y)) return isFinite(x) ? -1 : 1;
      return (isFinite(x) ? (x - y) * up : 0) || a.name.localeCompare(b.name);
    });
  }, [scopedRows, measure]);
  const rankById = useMemo(() => {
    const m = new Map<string, number>();
    let rank = 0, last = NaN;
    rankedAll.forEach((r, i) => {
      const v = measure.accessor(r);
      if (!isFinite(v)) return;
      if (v !== last) rank = i + 1;
      last = v;
      m.set(r.id, rank);
    });
    return m;
  }, [rankedAll, measure]);
  const ranked = rankById.size;

  // The rows shown keep the ranked order, or its reverse, and only drop what the search does not match.
  const listed = useMemo(() => {
    const rows = rankedAll.filter(matchesSearch);
    return fromLast ? [...rows.filter((r) => rankById.has(r.id)).reverse(), ...rows.filter((r) => !rankById.has(r.id))] : rows;
  }, [rankedAll, matchesSearch, fromLast, rankById]);
  /** The first three stand over the list while it is read from the top, and are not said again in it. */
  const podium = useMemo(() => (page === 0 && !fromLast && !searchTerm && ranked > 5 ? listed.slice(0, 3) : []), [page, fromLast, searchTerm, ranked, listed]);

  const totalPages = Math.ceil(listed.length / PAGE_SIZE);
  const pageRows = useMemo(() => listed.slice(page * PAGE_SIZE + podium.length, (page + 1) * PAGE_SIZE), [listed, page, podium]);

  /** Where the lower and the upper third of every place's score begin: what the rings' colours are told by. */
  const thirds = useMemo(() => {
    const v = allRows.map((r) => r.composite).filter((x) => x > 0).sort((a, b) => a - b);
    return [v[Math.floor(v.length / 3)] ?? 0, v[Math.floor((v.length * 2) / 3)] ?? 0] as const;
  }, [allRows]);
  const continentOf = useMemo(() => new Map(countriesData.map((c) => [`country-${c.id}`, c.continent as string])), []);
  /** What a place is, under its name. */
  const kindOf = (r: RankRow) => (r.type === "state" ? "US state" : (continentOf.get(r.id) ?? "Country"));

  function rankByMeasure(id: string) {
    setRankBy(id);
    setFromLast(false);
    setExpandedRowId(null);
    setPage(0);
  }

  function handleFilterChange(f: EntityFilter) {
    setEntityFilter(f);
    setContinentFilter("all");
    setPage(0);
  }

  /** The pool the active category can rank, or "all" if it is unrestricted. */
  const activePool: CategoryPool =
    CATEGORY_TABS.find((t) => t.id === activeCategory)?.pool ?? "all";

  /**
   * Selecting a pool-locked category moves the entity filter with it, so the
   * table is never asked to rank entities the category has no data for.
   */
  function selectCategory(id: CategoryTab) {
    const pool = CATEGORY_TABS.find((t) => t.id === id)?.pool ?? "all";
    setActiveCategory(id);
    setRankBy(CATEGORY_METRICS[id][0].id);
    setFromLast(false);
    if (pool !== "all") {
      setEntityFilter(pool);
      setContinentFilter("all");
    }
    setPage(0);
  }

  /** A place opened: its bars, its standing on each measure, and the button that pins it to the comparison. */
  const details = (row: RankRow) => (
    <RowDetailPanel
      row={row}
      allValuesMap={allValuesMap}
      rank={rankById.get(row.id) ?? null}
      by={measure.id === "composite" ? "overall score" : measure.label}
      totalInPool={ranked}
      onClose={() => setExpandedRowId(null)}
      inCompare={compareIds.includes(row.id)}
      compareFull={compareIds.length >= COMPARE_MAX}
      onToggleCompare={() => toggleCompare(row.id)}
    />
  );

  const CONTINENTS: ContinentFilter[] = [
    "all",
    "North America",
    "South America",
    "Europe",
    "Asia",
    "Africa",
    "Oceania",
  ];

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-full font-sans">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex-1 min-w-0 basis-80 [&_#page-about]:pr-0">
          <div className="mb-1">
            <PageName>Compare</PageName>
          </div>
        </div>
        <span className="text-xs text-muted-foreground font-mono bg-muted/50 border border-border rounded-lg px-2.5 py-1 shrink-0 self-start md:mr-10">
          {listed.length} entities
        </span>
      </div>

      {/* ── Comparison ──────────────────────────────────────────────────── */}
      <ComparisonPanel
        selected={compareRows}
        allRows={allRows}
        rankByMetric={rankByMetric}
        selectedIds={compareIds}
        onAdd={toggleCompare}
        onRemove={toggleCompare}
        onClear={() => setCompareIds([])}
      />

      {/* An index of the page's measures as one score (components/IndexBuilder) stood here and was taken off the page, as asked. The Human Rights page's index is still made with that component. */}

      {/* ── Filters ─────────────────────────────────────────────────────── */}
      {/* Search and filters: the same one-row sticky bar as the countries and
          states pages, pill filters ending in a bare sort select. */}
      <FilterBar
        label="Ranking filters"
        className="mb-5"
        search={{
          value: searchQ,
          onChange: (v) => {
            setSearchQ(v);
            setPage(0);
          },
          placeholder: "Search countries or states…",
        }}
      >
        {CATEGORY_TABS.map((tab) => (
          <button
                aria-pressed={activeCategory === tab.id}
            key={tab.id}
            onClick={() => selectCategory(tab.id)}
            title={
              tab.pool === "country"
                ? "Ranks countries — the underlying data is country-level"
                : tab.pool === "state"
                  ? "Ranks US states — the underlying data is state-level"
                  : undefined
            }
            className={`flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 ${
              activeCategory === tab.id
                ? "chip-selected"
                : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            {tab.label}
          </button>
        ))}

        <div className="w-px h-5 bg-border shrink-0" />

        {(["all", "country", "state"] as EntityFilter[]).map((f) => {
          // A pool-locked category fixes the entity filter, so offering the
          // other two here would be a control that silently does nothing.
          const locked = activePool !== "all";
          const disabled = locked && f !== activePool;
          return (
            <button
              key={f}
              aria-pressed={!disabled && entityFilter === f}
              onClick={() => !disabled && handleFilterChange(f)}
              disabled={disabled}
              title={
                disabled
                  ? `${CATEGORY_TABS.find((t) => t.id === activeCategory)?.label} is ranked over ${activePool === "country" ? "countries" : "US states"} only`
                  : undefined
              }
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors shrink-0 ${
                disabled
                  ? // opacity-40 rather than text-muted-foreground/40: the
                    // token is already declared with an alpha channel, so the
                    // slash modifier does not compose and the pill rendered
                    // at full brightness, looking enabled.
                    "bg-transparent border-border text-muted-foreground opacity-40 cursor-not-allowed"
                  : entityFilter === f
                    ? "chip-selected cursor-pointer"
                    : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              }`}
            >
              {f === "all"
                ? "All"
                : f === "country"
                  ? "Countries"
                  : "US States"}
            </button>
          );
        })}

        <div className="w-px h-5 bg-border shrink-0" />

        {/* The site's own list, as Countries and Economies sort theirs: named for a screen reader, and drawn in the site's glass, not the browser's. */}
        <FilterSelect
          label="Rank by"
          value={measure.id}
          onChange={rankByMeasure}
          options={measures.map((m) => ({ value: m.id, label: `Rank by: ${m.label}` }))}
        />
        <button
          onClick={() => {
            setFromLast((v) => !v);
            setPage(0);
          }}
          className="text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
          aria-label={fromLast ? "Read from the first" : "Read from the last"}
          title={fromLast ? "Read from the first" : "Read from the last"}
        >
          {fromLast ? <SortAscending size={13} /> : <SortDescending size={13} />}
        </button>
      </FilterBar>

      {/* Continent filter */}
      {entityFilter !== "state" && (
        <div className="flex items-center gap-2 flex-wrap -mt-1">
          <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wide shrink-0">
            Continent:
          </span>
          <ChipRow>
            {CONTINENTS.map((c) => (
              <button
                aria-pressed={continentFilter === c}
                key={c}
                onClick={() => {
                  setContinentFilter(c);
                  setPage(0);
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer ${
                  continentFilter === c
                    ? "chip-selected"
                    : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                {c === "all" ? "All" : c}
              </button>
            ))}
          </ChipRow>
        </div>
      )}

      {/* ── Country and state headlines ── */}
      <HeadlinesBanner
        label="Country and state headlines"
        topics={ALL_TOPICS}
        days={2}
        read={150}
        untagged
        pick={pickPlaced}
        note={(outlets) => (
          <>
            The last two days' headlines naming a country or US state - the places ranked here - from {outlets} (five at
            most from each), refreshed every half hour. The tag is the place, cyan for more than one. Each links to the
            outlet.
          </>
        )}
      />

      {/* ── The ranking ────────────────────────────────────────────────── */}
      {/* Drawn again as asked, in place of a table with a column for a bare score: what it is ranked by at its head, the
          first three on cards of their own, then a row a place, with the figure it is ranked by and its score as a ring. */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 px-4 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground leading-tight">{measure.id === "composite" ? "Overall score" : measure.label}</h2>
            <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
              {measure.id === "composite" ? "Every measure held for a place, weighed together, 0 to 100" : measure.description} ·{" "}
              {fromLast ? "from the last place up" : measure.higherIsBetter ? "highest first" : "lowest first"}
            </p>
          </div>
          <span className="text-[11px] text-muted-foreground font-mono">
            {ranked} ranked{scopedRows.length > ranked ? ` · ${scopedRows.length - ranked} without the figure` : ""}
          </span>
        </div>

        {podium.length > 0 && (
          <div className="px-4 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {podium.map((row) => (
                <PodiumCard
                  key={row.id}
                  row={row}
                  rank={rankById.get(row.id) ?? null}
                  kind={kindOf(row)}
                  measure={measure}
                  thirds={thirds}
                  open={expandedRowId === row.id}
                  onClick={() => setExpandedRowId((prev) => (prev === row.id ? null : row.id))}
                />
              ))}
            </div>
            {podium.map((row) => expandedRowId === row.id && <div key={row.id} className="mt-3 rounded-xl border border-border bg-muted/20 px-4 py-4">{details(row)}</div>)}
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-2 border-y border-border bg-muted/20 text-[10px] font-semibold text-muted-foreground" aria-hidden>
          <span className="w-7 sm:w-8 text-center">Rank</span>
          <span className="flex-1">Place</span>
          <span className="hidden sm:block w-[9.5rem]">Every measure</span>
          <span className="w-16 sm:w-24 text-right">{measure.id === "composite" ? "" : measure.shortLabel}</span>
          <span className="w-10 text-center">Score</span>
          <span className="w-3" />
        </div>
        <ol start={pageRows.length ? page * PAGE_SIZE + podium.length + 1 : undefined}>
          {pageRows.map((row) => {
            const isExpanded = expandedRowId === row.id;
            const rank = rankById.get(row.id) ?? null;
            const value = measure.accessor(row);
            return (
              <li key={row.id} className="border-b border-border/50 last:border-b-0">
                <div
                  onClick={() => setExpandedRowId((prev) => (prev === row.id ? null : row.id))}
                  className={`flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-2.5 cursor-pointer select-none transition-colors hover:bg-muted/30 ${isExpanded ? "bg-muted/30" : ""}`}
                >
                  <span className={`w-7 sm:w-8 shrink-0 text-center font-mono text-sm tabular-nums ${rank !== null && rank <= 3 ? "font-bold text-foreground" : "text-muted-foreground"}`}>{rank ?? "–"}</span>
                  <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3">
                    <div className="w-9 h-6 sm:w-12 sm:h-8 rounded-md overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center">
                      <EntityFlag row={row} imgClassName="w-full h-full object-cover" iconSize={10} />
                    </div>
                    <div className="min-w-0">
                      {/* The row opens on a click anywhere; for the keyboard and screen readers, on its name. */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedRowId((prev) => (prev === row.id ? null : row.id));
                        }}
                        aria-expanded={isExpanded}
                        className="block max-w-full break-words sm:truncate text-left text-[13px] font-semibold text-foreground leading-tight cursor-pointer"
                      >
                        {row.name}
                      </button>
                      <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">{kindOf(row)}</p>
                    </div>
                  </div>
                  {/* Every indicator this entity has, as a bar each, the way the policy rows carry theirs. Not on a phone, where the name needs the width. */}
                  <div className="hidden sm:block w-[9.5rem]">
                    <ProfileStrip row={row} allValuesMap={allValuesMap} bare />
                  </div>
                  <span className="w-16 sm:w-24 shrink-0 text-right font-mono text-xs sm:text-[13px] font-semibold text-foreground tabular-nums">
                    {measure.id === "composite" ? "" : isFinite(value) ? measure.format(value) : <span className="font-sans text-[10px] font-normal text-muted-foreground">Not published</span>}
                  </span>
                  <ScoreRing score={row.composite} thirds={thirds} />
                  <span className="w-3 text-muted-foreground shrink-0" aria-hidden>
                    {isExpanded ? <CaretUp size={11} /> : <CaretDown size={11} />}
                  </span>
                </div>
                {isExpanded && <div className="px-4 py-4 bg-muted/20 border-t border-border/50">{details(row)}</div>}
              </li>
            );
          })}
        </ol>
        {listed.length === 0 && <p className="px-4 py-6 text-[12px] text-muted-foreground">No place here by that name.</p>}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20 flex-wrap gap-2">
            <span className="text-[11px] text-muted-foreground">
              {page * PAGE_SIZE + 1}–
              {Math.min((page + 1) * PAGE_SIZE, listed.length)} of{" "}
              {listed.length}
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-2.5 py-1 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                ← Prev
              </button>
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                const pageNum =
                  totalPages <= 7
                    ? i
                    : page < 4
                      ? i
                      : page > totalPages - 4
                        ? totalPages - 7 + i
                        : page - 3 + i;
                return (
                  <button
                    key={pageNum}
                    aria-current={page === pageNum ? "page" : undefined}
                    aria-label={`Page ${pageNum + 1}`}
                    onClick={() => setPage(pageNum)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                      page === pageNum
                        ? "chip-selected"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {pageNum + 1}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page === totalPages - 1}
                className="px-2.5 py-1 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer note */}
      <p className="text-[11px] text-muted-foreground text-center pb-2 max-w-[90ch] mx-auto leading-relaxed">
        The score weighs every measure a place publishes, each as its standing among all the places that have it, from 0 to 100. A ring is{" "}
        <span className="text-success font-semibold">green</span> for a score in the top third of them, <span className="text-amber-400 font-semibold">amber</span> in the middle third and{" "}
        <span className="text-destructive font-semibold">red</span> in the bottom third. It is this site's own sum, not a published index.
      </p>

      <Suspense fallback={<div className="min-h-[34rem]" />}>
        <CountryLeaders onPage />
      </Suspense>
    </div>
  );
}
