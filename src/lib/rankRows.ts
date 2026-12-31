/**
 * Every country and every US state as one row of figures: what the Compare page ranks and sets side by side, what its chart's
 * measures read (lib/compareMeasures), and what the Dashboard's questions are made of (lib/worldGuess).
 */
import { countriesData } from "../data/countriesData";
import { COUNTRY_PANELS } from "../data/countryPanels";
import { PRISON_RATES } from "../data/prisonRates";
import { STATE_ENERGY } from "../data/stateEnergy";
import { STATE_INDICATORS as STATE_FIGURES } from "../data/stateIndicators";
import { usStatesData } from "../data/statesData";

export interface RankRow {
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

export function buildCountryRows(): RankRow[] {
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

export function buildStateRows(): RankRow[] {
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
