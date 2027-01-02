#!/usr/bin/env node
/**
 * build-data-log.cjs
 *
 * The Dashboard's data log: which of the site's data files was read from
 * its sources when. Written to src/data/dataLog.ts.
 *
 * What this replaces. The Dashboard had an "Event Log" - five news events
 * typed by hand, the newest from July 2025, one of them wrong (a Federal
 * Reserve rate it did not hold that month). The site reads its headlines
 * live elsewhere; what it can keep a true log of is its own data.
 *
 * Each data file the site generates carries, in its header, the script that
 * built it and the day it was built - the day its sources were read. This
 * script reads that line from each file named below, so no date is typed
 * here; it stops if a file named has no such line. What each file holds,
 * who publishes it and which page shows it are described here, once, beside
 * the file's name, and a generated file missing from the list stops the run
 * too, so the log cannot quietly fall behind the data.
 *
 * Usage:  node build-data-log.cjs     (after any other build-*.cjs)
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DATA = path.join(__dirname, "src/data");
const OUT = path.join(DATA, "dataLog.ts");

/**
 * The site's generated data, by file: what it holds, whose figures they are,
 * and the page that shows them. Files that hold one subject between them are
 * one line of the log, dated by the newest.
 */
/* The publishers named are those each file itself cites in its sources; where a file cites more than fit, the line ends "and others". */
const SETS = [
  { files: ["eventHistoryIndex.ts"], what: "Each country's historic events of six kinds, past and present (with eventHistory/*.json)", from: "Wikidata, UCDP/PRIO, NOAA NCEI, GDACS, German National Library, US Geological Survey", page: "/dashboard/elections", where: "History" },
  { files: ["eventRegions.ts"], what: "How many of those events the world and each continent hold, and how many a second record confirms the date of (with static/accounts/*.json)", from: "The same, counted here", page: "/dashboard/elections", where: "History" },
  { files: ["newsHistory.ts", "newsCountryHistory.ts"], what: "Conflict deaths and disaster alerts by continent and by country, year by year", from: "UCDP (via Our World in Data), GDACS", page: "/dashboard/elections", where: "History" },
  { files: ["admin2Untiled.ts"], what: "Which countries' district boundaries do not fit together, measured", from: "geoBoundaries, Natural Earth", page: "/dashboard/maps", where: "World Maps" },
  { files: ["worldview.ts", "regionSeries.ts"], what: "The world's figures, year by year, and by region", from: "World Bank, V-Dem, UNDP, UCDP and others", page: "/dashboard/worldview", where: "Worldview" },
  { files: ["projections.ts"], what: "Projections: each economy for the years its forecasters give, people to 2100", from: "World Bank, OECD, Asian Development Bank, Taiwan DGBAS, UN World Population Prospects", page: "/dashboard/trends", where: "Trends" },
  { files: ["renewables.ts"], what: "Renewable power: generation, capacity, cost and investment", from: "IRENA, Ember, U.S. EIA, OECD", page: "/dashboard/trends", where: "Trends" },
  { files: ["technology.ts", "trendDetails.ts"], what: "Technology and the trends, by region, country and name", from: "World Bank, ITU, Epoch AI, OpenAlex and others", page: "/dashboard/trends", where: "Trends" },
  { files: ["commodityPrices.ts"], what: "Commodity prices, month by month, or year by year where no monthly price is open", from: "World Bank, US EIA, USGS", page: "/dashboard/economies?view=resources", where: "Resources" },
  { files: ["fxRates.ts"], what: "Exchange rates for the currency converter", from: "European Central Bank, US Treasury", page: "/dashboard/economies", where: "Economies" },
  { files: ["worldRankings.ts"], what: "The world's richest and poorest nations by output per person, and its largest manufacturers", from: "World Bank", page: "/dashboard", where: "Dashboard · The World" },
  { files: ["worldLand.ts"], what: "What the world's land is used for, and what covers it - grassland, shrubs, bare land, snow and ice, water, built-up land - as satellite maps class it", from: "FAO", page: "/dashboard", where: "Dashboard · The World" },
  { files: ["resourceProducers.ts", "energyProducers.ts", "otherProducers.ts", "criticalMinerals.ts"], what: "Who produces and holds each commodity", from: "USGS, U.S. EIA, OPEC, USDA and others", page: "/dashboard/economies?view=resources", where: "Resources" },
  { files: ["countryIndicators.ts", "gdpHistory.ts", "developmentStatus.ts"], what: "Each country's headline figures and GDP history", from: "World Bank, UN, Asian Development Bank, Taiwan DGBAS, CIA World Factbook", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryPanels.ts", "countryCondition.ts", "landUse.ts", "countryEnergy.ts", "militarySpending.ts"], what: "Each country's people, health, schooling, land, energy and forces", from: "World Bank, UN, UNDP, FAO, U.S. EIA, CIA World Factbook", page: "/dashboard/countries", where: "Countries" },
  { files: ["publicServices.ts"], what: "Free schooling, public health cover and what care costs", from: "UNESCO, OECD, WHO (via the World Bank)", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryGeography.ts", "countryReference.ts", "dependencies.ts"], what: "Geography, languages, religions, heritage sites and dependencies", from: "CIA World Factbook (final edition), Wikidata, UNESCO", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryBudget.ts"], what: "What governments spend, by function", from: "Eurostat, OECD, World Bank", page: "/dashboard/economies", where: "Economies" },
  { files: ["economyIndicators.ts", "economySectors.ts", "countrySectorsUn.ts", "economiesMore.ts", "economiesRemaining.ts"], what: "Every economy's figures and what it is made of", from: "World Bank, UN Statistics Division, Eurostat, Asian Development Bank and others", page: "/dashboard/economies", where: "Economies" },
  { files: ["countryCrime.ts", "prisonRates.ts"], what: "Recorded crime and prison populations", from: "World Bank, Eurostat, UNdata, US Bureau of Justice Statistics", page: "/dashboard/countries", where: "Countries" },
  { files: ["stateIndicators.ts", "stateFinance.ts", "stateTaxes.ts", "stateEnergy.ts"], what: "The fifty states: people, incomes, budgets and power", from: "US Census Bureau, BEA, BLS, BJS, U.S. EIA and others", page: "/dashboard/states", where: "US states" },
  { files: ["countryPolitics.ts"], what: "Each country's political parties and the seats they hold", from: "CIA World Factbook (final edition)", page: "/dashboard/countries", where: "Countries" },
  { files: ["economyDetails.ts"], what: "Each economy's inflation, deficits and tariffs, with its forecasters' projections", from: "World Bank, OECD, Asian Development Bank, Taiwan DGBAS", page: "/dashboard/economies", where: "Economies" },
  { files: ["countryReports.ts"], what: "Each country's sovereignty, and its death rates, disaster displacements and natural hazards", from: "CIA World Factbook (final edition), World Bank (WHO, IDMC)", page: "/dashboard/countries", where: "Countries" },
  { files: ["universities.ts"], what: "The universities and colleges of each city and country", from: "Wikidata", page: "/dashboard/cities", where: "Cities" },
  { files: ["stateUniversities.ts"], what: "What each university named in a state's window is, and the year it was founded", from: "Wikidata, Wikipedia", page: "/dashboard/states", where: "US states" },
  { files: ["flagColors.ts"], what: "One colour for each country, read off its flag", from: "flagcdn.com flag images", page: "/dashboard/countries", where: "Countries" },
  { files: ["militaryBases.ts"], what: "Which countries keep military bases abroad, and where", from: "Wikipedia (List of countries with overseas military bases)", page: "/dashboard/countries", where: "Countries" },
  { files: ["justice.ts"], what: "Legal systems, police and judges, and the people convicted of an offence and in prison for it", from: "CIA World Factbook (final edition), Eurostat, US Bureau of Labor Statistics, World Bank", page: "/dashboard/countries", where: "Countries" },
  { files: ["stateOffices.ts"], what: "When each state's senators', representatives' and governor's terms end", from: "congress-legislators, Wikipedia (citing the National Governors Association)", page: "/dashboard/states", where: "US states" },
  { files: ["placesIndex.ts"], what: "The towns and villages of every country: each place of more than 500 people and each seat of local government", from: "GeoNames", page: "/dashboard/maps", where: "World maps" },
  { files: ["representatives.ts"], what: "The heads of regions and municipalities that three records agree on, with where each place is", from: "Wikidata, Wikipedia", page: "/dashboard/maps", where: "World maps" },
  { files: ["regimes.ts"], what: "Each country's political regime: closed or electoral autocracy, electoral or liberal democracy", from: "V-Dem (Regimes of the World), via Our World in Data", page: "/dashboard/maps", where: "World maps" },
  { files: ["sanctions.ts"], what: "Sanctions: the people and companies on the US, UK and EU sanctions lists tied to each country, and the programmes they are listed under", from: "US Treasury (OFAC SDN list); UK FCDO (UK Sanctions List); European Commission (EU financial sanctions list)", page: "/dashboard/countries", where: "Countries · Government, defence & the world" },
  { files: ["foreignAid.ts"], what: "Foreign aid: what each donor gives and each country receives in official development assistance", from: "World Bank WDI (OECD Development Assistance Committee)", page: "/dashboard/countries", where: "Countries · Government, defence & the world" },
  { files: ["migration.ts"], what: "Migration: the people living in each country born abroad, net migration, and the money people working abroad send home", from: "World Bank WDI (UN Population Division's International Migrant Stock and World Population Prospects; IMF and World Bank remittances)", page: "/dashboard/countries", where: "Countries · People & society" },
  { files: ["housingMeta.ts"], what: "What homes rent and sell for: HUD's fair market rents in each county's rent area, and FHFA's house price index for each state and metro area (with static/housing/)", from: "US Department of Housing and Urban Development (Fair Market Rents FY2026); Federal Housing Finance Agency (House Price Index); US Census Bureau (metro delineations)", page: "/dashboard/states", where: "US States · Pay & prices; each county's window" },
  { files: ["houseVotesMeta.ts"], what: "How each member of the House voted: every recorded vote of the 119th Congress (with static/votes/house/)", from: "Clerk of the US House of Representatives (roll call votes)", page: "/dashboard/states", where: "US States · each representative's profile" },
  { files: ["energyPrices.ts"], what: "What electricity, gas and fuel cost: each US state's electricity by sector and pump prices week by week, and each European country's household energy and pump prices", from: "US Energy Information Administration; Eurostat; European Commission (Weekly Oil Bulletin)", page: "/dashboard/states", where: "US States · Pay & prices; Countries · Energy" },
  { files: ["priceLevels.ts"], what: "What things cost: each country's price level against the world's and the EU's average, and each US state's and metro area's against the nation's (with static/prices/)", from: "World Bank (International Comparison Program 2021); Eurostat; US Bureau of Economic Analysis (Regional Price Parities)", page: "/dashboard/countries", where: "Countries · Money & work; US States · Pay & prices" },
  { files: ["payMeta.ts"], what: "What each of 830 jobs pays, and how many hold it, in the nation, each state and each metro area (with static/pay/)", from: "US Bureau of Labor Statistics (Occupational Employment and Wage Statistics, May 2025)", page: "/dashboard/states", where: "US States · Jobs & pay" },
  { files: ["timeZones.ts"], what: "The time zone of every place with a window: the time there now, beside its name (with static/tz/)", from: "IANA Time Zone Database; timezone-boundary-builder (OpenStreetMap)", page: "/dashboard/countries", where: "Every place's window" },
  { files: ["conflictEventsMeta.ts"], what: "The armed conflicts of the latest month: each fatal event, where it happened, pinned on the world map, and on the Worldview map the counties, districts and provinces they were in shaded red (with static/geo/conflicts.json and conflict-areas.json)", from: "UCDP (Candidate Events; UCDP/PRIO Armed Conflict Dataset)", page: "/dashboard/maps", where: "World maps" },
  { files: ["officialProfiles.ts"], what: "Each elected official's education and career, a member of Congress's voting score, and the money the campaign reports", from: "Wikipedia, congress-legislators, Voteview, Federal Election Commission", page: "/dashboard/states", where: "US states" },
  { files: ["publicSecurity.ts"], what: "Public security: stability, conflict deaths, violence against civilians and displacement, by country", from: "World Bank (Worldwide Governance Indicators), UCDP, UNHCR, IDMC", page: "/dashboard/countries", where: "Countries" },
  { files: ["subnations.ts"], what: "The first-order divisions of every country - states, provinces, regions, departments - with each one's names, code, capital, area, borders and dated population", from: "Natural Earth, Wikidata", page: "/dashboard/subnations", where: "Municipalities" },
  { files: ["subnationFlagColors.ts"], what: "One colour for each division that has a flag, read off the flag", from: "Wikimedia Commons", page: "/dashboard", where: "Dashboard" },
  { files: ["subnationFlagFiles.ts"], what: "Which divisions' flags are saved with the site, and under what file name", from: "Wikimedia Commons", page: "/dashboard/subnations", where: "Municipalities" },
  { files: ["stateHealthSafety.ts"], what: "Each US state's life expectancy at birth and its deaths by homicide to 100,000 residents", from: "CDC (National Center for Health Statistics; National Center for Injury Prevention and Control)", page: "/dashboard/maps", where: "World maps" },
  { files: ["statePeople.ts"], what: "A state's people: the languages spoken at home, and how household income is shared", from: "US Census Bureau", page: "/dashboard/states", where: "US States" },
  { files: ["countryPeople.ts"], what: "A country's people: its languages, religions, peoples and ages, how its income is shared, and how many are poor", from: "CIA World Factbook, World Bank", page: "/dashboard/countries", where: "Countries" },
  { files: ["taxHistory.ts"], what: "Taxation over the years: corporate rates of central and sub-central government, the top income tax rate, and tax revenue", from: "OECD, World Bank", page: "/dashboard/economies", where: "Economies" },
  { files: ["countryLaw.ts"], what: "The law a place is under and how its country is governed: what is illegal and legal there, its legal system, constitution, courts, executive, legislature, citizenship and vote", from: "UK Foreign, Commonwealth & Development Office, CIA World Factbook", page: "/dashboard/cities", where: "Cities" },
  { files: ["policyList.ts"], what: "The laws, executive orders and programmes in each of thirteen policy areas, for each country and US state, each with its date, its record's own summary and its link, and the bills, proposals and draft rules still under consideration", from: "GovInfo, Federal Register, EUR-Lex, legislation.gov.uk, Climate Change Laws of the World, World Bank, OECD, Law Library of Congress, CIA World Factbook, US Department of Energy, US Department of Agriculture, Centers for Disease Control and Prevention, UK Parliament, Houses of the Oireachtas, UNESCO Institute for Statistics", page: "/dashboard/policy", where: "Policy" },
  { files: ["countryYear.ts"], what: "The year so far in each country: the dated events of Wikipedia's article for the year, each with the report it cites", from: "Wikipedia", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryStatus.ts"], what: "What is being warned of in each country now: travel advisories, outbreaks of disease and disaster alerts", from: "US Department of State, UK Foreign Office, US CDC, GDACS", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryUn.ts"], what: "Each country's place in the United Nations: its date of admission, its regional group, and its seat and past terms on the Security Council", from: "United Nations", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryTax.ts"], what: "Each country's tax revenue and what its government's revenue is made of, its statutory corporate and top personal income tax rates, and what its employees are paid", from: "World Bank (IMF Government Finance Statistics), OECD, ILO", page: "/dashboard/countries", where: "Countries" },
  { files: ["countryIndexes.ts"], what: "The composite indexes each country is scored on: human development and its adjusted forms, gender, inequality and poverty, the six governance scores, human capital, logistics and statistics", from: "UNDP (Human Development Report), World Bank", page: "/dashboard/subnations", where: "Municipalities" },
  { files: ["economyManufacturing.ts"], what: "Each economy's manufacturing: value added, share of GDP, growth, manufactures in trade, high-technology exports, jobs in industry", from: "World Bank", page: "/dashboard/economies", where: "Economies" },


  { files: ["unCities.ts"], what: "Every city the United Nations counts: where it is, its population in 1975, 2000 and 2025 and projected for 2050, its area and density", from: "United Nations", page: "/dashboard/cities", where: "Global cities" },
  { files: ["usCounties.ts"], what: "The counties of the United States: population by year, births, deaths and migration, land and water area", from: "US Census Bureau", page: "/dashboard/subnations", where: "Municipalities" },
  { files: ["cityKnownFor.ts"], what: "What each profiled city is and is known for, with its official website and Britannica entry", from: "Wikipedia, Wikidata", page: "/dashboard", where: "Dashboard" },
  { files: ["cityFigures.ts"], what: "Each city's population, land and built-up area, 1975 to 2050", from: "United Nations (World Urbanization Prospects), Wikidata", page: "/dashboard/cities", where: "Cities" },
  { files: ["airQuality.ts"], what: "The air people breathe: PM2.5 exposure by country", from: "World Bank", page: "/dashboard/maps", where: "World maps" },
  { files: ["economyMarkets.ts"], what: "Growth, prices and jobs, the stock market and the cost of borrowing, year by year, by country", from: "World Bank", page: "/dashboard/economies", where: "Economies" },
  { files: ["civicCalendar.ts"], what: "Elections by country and US state, and US city council meetings, for the calendar", from: "Wikidata (with the page each date cites); US Code, US Senate, National Governors Association; cities' Legistar calendars", page: "/dashboard", where: "Calendar" },
  { files: ["nextElections.ts"], what: "Each country's last and next national elections, for its legislature and its president", from: "Wikidata, Wikipedia", page: "/dashboard/countries", where: "Countries" },
  { files: ["frontiers2.ts"], what: "Satellites and probes working in space, by owner, class and use; government research budgets by objective; MRI, CT and PET scanners per million people", from: "GCAT; OECD GBARD; OECD Health Statistics", page: "/dashboard/trends", where: "Developments" },
  { files: ["frontiers.ts"], what: "The frontiers of invention: AI training compute, clean energy costs and capacity, electric cars, robots, supercomputers, nuclear arsenals, the Nobel Prizes in the sciences", from: "Epoch AI, IRENA, Ember, IEA, IFR, TOP500, FAS via Our World in Data; the Nobel Prize", page: "/dashboard/trends", where: "Developments" },
  { files: ["topExports.ts"], what: "What each country sells abroad: its largest goods exports by HS chapter, with their value", from: "UN Comtrade", page: "/dashboard/worldview", where: "Worldview" },
  { files: ["usCountyEcon.ts"], what: "How the people of every US county work and live: unemployment since 2000, median household income, poverty, schooling, rural or urban", from: "USDA Economic Research Service (BLS, Census Bureau)", page: "/dashboard/worldview", where: "Worldview" },
  { files: ["rights.ts"], what: "How far each kind of right is respected: civil, political and private liberties, expression, association, academic freedom, the rule of law, women's political empowerment", from: "V-Dem Institute, via Our World in Data", page: "/dashboard/worldview", where: "Worldview" },
  { files: ["innovation.ts"], what: "The space race, science and invention, and new medicines: orbital launches by year and by agency, objects launched, R&D spending, researchers, journal articles, patents, novel drug approvals", from: "GCAT; UNOOSA via Our World in Data; World Bank; US FDA", page: "/dashboard/trends", where: "Developments" },
  { files: ["surveillance.ts"], what: "How far each government watches and restricts its people online: social media monitoring, filtering, shutdowns, arrests, privacy law", from: "V-Dem Institute, Digital Society Project", page: "/dashboard/worldview", where: "Worldview" },
  { files: ["politicalTheories.ts"], what: "Political theories, forms of governance, philosophies and doctrines, each described and with works to read; where each began, its figures, history, countries and parties", from: "Wikidata, CIA World Factbook, Wikipedia; links to Britannica, the Stanford and Internet encyclopedias of philosophy", page: "/dashboard", where: "Dashboard" },
  { files: ["compassMoreIdeas.ts"], what: "The political ideas the compass places that the record of political ideas does not hold, each described, with the encyclopedia entries recorded for it", from: "Wikipedia, Wikidata; Encyclopaedia Britannica, Stanford Encyclopedia of Philosophy, Internet Encyclopedia of Philosophy", page: "/dashboard", where: "Dashboard · The political compass" },
  { files: ["countryLabour.ts"], what: "How each country's people work: informal employment, young people not in work, education or training, hours worked, trade union membership and collective bargaining", from: "International Labour Organization (ILOSTAT)", page: "/dashboard/worldview", where: "Worldview · the country picked" },
  { files: ["countryMeanIncome.ts"], what: "Each country's mean income or consumption per person a day, from household surveys", from: "World Bank Poverty and Inequality Platform", page: "/dashboard/maps", where: "World Maps" },
  { files: ["electionHistory.ts"], what: "Each country's history: its regime year by year, its national elections and their results, its changes of government and its heads of state and of government", from: "Wikidata, ParlGov, V-Dem via Our World in Data", page: "/dashboard/elections", where: "History" },
  { files: ["historyIndex.ts"], what: "The line of history: the states, leaders, elections, ideologies, laws, rights, people, economy, science, building, culture, religion, migrations, sport, parks, wars and disasters each country, continent and US state is told by, from the first societies to today; and how each has been governed since 1789, or, for a state, how it has voted for president", from: "US National Archives, Office of the Historian, Nobel Prize, German National Library, NOAA NCEI, UCDP, Wikidata, ParlGov, CIA World Factbook, United Nations, V-Dem (Regimes of the World, via Our World in Data), Wikipedia", page: "/dashboard/elections", where: "History" },
  { files: ["humanitarianPlans.ts"], what: "The humanitarian crises the United Nations is appealing for now: each country's response plan and the flash appeals, with the money each asks for", from: "UN OCHA, Humanitarian Programme Cycle", page: "/dashboard/worldview", where: "Worldview · Critical zones" },
  { files: ["stateSchools.ts"], what: "Each US state's public schools: their graduation rate and spending per pupil", from: "National Center for Education Statistics, Digest of Education Statistics", page: "/dashboard/states", where: "US States" },
  { files: ["topCompanies.ts"], what: "The largest companies based in each country, as the world's, each region's and each country's Fortune Global 500 rankings by revenue name them, each of its own year", from: "Wikipedia", page: "/dashboard/economies", where: "Economies" },
  { files: ["endangeredSpecies.ts"], what: "Endangered and critically endangered mammals and birds, with about how many of each are left", from: "Wikipedia, Wikidata", page: "/dashboard/planetary-boundaries", where: "Climate" },
  { files: ["newSpecies.ts"], what: "Species described in the last three years, with what is known of each and where it was found", from: "Wikipedia, Wikidata", page: "/dashboard/planetary-boundaries", where: "Climate" },
  { files: ["commute.ts"], what: "The journey to work: how long it takes, and how people make it", from: "Eurostat, US Census Bureau", page: "/dashboard/cities", where: "Cities" },
  { files: ["earthStatus.ts"], what: "The state of the world's fresh water, forests, wildfires and coral reefs", from: "World Bank, Global Forest Watch, GWIS, NOAA", page: "/dashboard/planetary-boundaries", where: "Climate" },
  { files: ["climateWatch.ts"], what: "El Niño and La Niña, the records in the measured series, disasters by country, erosion, and projected warming by country", from: "NOAA, NASA GISS, NSIDC, IDMC, GDACS, World Bank", page: "/dashboard/planetary-boundaries", where: "Climate" },
  { files: ["climateIndicators.ts"], what: "The measured state of the climate", from: "NOAA, NASA GISS, NSIDC", page: "/dashboard/planetary-boundaries", where: "Climate" },
];
/** Generated files that are indexes of the site's own content - names, places, feeds - not readings of figures. */
// wealthyFamilies.ts is held and no page draws it: the Richest Families tab was taken off the World Leaders page, and the log lists what the site shows.
// countrySlums.ts is held and no page draws it either. modernSlavery.ts and unrest.ts were the Crime page's, which is gone.
const NOT_DATA = new Set(["dataLog.ts", "leaderIndex.ts", "newsSources.ts", "wikiArticles.ts", "admin1Sources.ts", "cityPlaces.ts", "placeIndex.ts", "wealthyFamilies.ts", "countrySlums.ts", "modernSlavery.ts", "unrest.ts"]);

const builtOn = (file) => {
  const head = fs.readFileSync(path.join(DATA, file), "utf8").slice(0, 2500);
  return /GENERATED by ([\w.-]+) on (\d{4}-\d{2}-\d{2})/.exec(head);
};

function main() {
  const listed = new Set(SETS.flatMap((s) => s.files));
  // Only the files that are the site's: one that git does not keep is someone's work in progress and on no page.
  const kept = execFileSync("git", ["ls-files", "--", "src/data"], { cwd: __dirname, encoding: "utf8" }).split("\n").map((f) => path.basename(f));
  for (const file of fs.readdirSync(DATA).filter((f) => f.endsWith(".ts") && kept.includes(f))) {
    if (listed.has(file) || NOT_DATA.has(file)) continue;
    if (builtOn(file)) throw new Error(`${file} is generated from a source and is not in the log: add it to SETS`);
  }
  const log = SETS.map((s) => {
    const builds = s.files.map((file) => {
      const m = builtOn(file);
      if (!m) throw new Error(`${file}: no "GENERATED by … on …" line in its header`);
      return { file, script: m[1], on: m[2] };
    });
    const newest = builds.reduce((a, b) => (b.on > a.on ? b : a));
    return { what: s.what, from: s.from, page: s.page, where: s.where, read: newest.on, files: builds.length };
  }).sort((a, b) => b.read.localeCompare(a.read) || a.what.localeCompare(b.what));

  fs.writeFileSync(
    OUT,
    `/**
 * The site's data log: when each of its data sets was last read from its
 * sources, newest first.
 *
 * GENERATED by build-data-log.cjs — do not edit by hand; run it after any
 * other build script. Each date is read from the header of the data file
 * itself; nothing here is typed in.
 */
export interface DataLogEntry {
  /** What the data set holds. */
  what: string;
  /** Whose figures they are. */
  from: string;
  /** The page that shows them, and its name. */
  page: string;
  where: string;
  /** The day its sources were last read, ISO. */
  read: string;
  /** How many of the site's data files it is. */
  files: number;
}

export const DATA_LOG: DataLogEntry[] = ${JSON.stringify(log, null, 2)};

/** How many data files the log covers. */
export const DATA_LOG_FILES = ${log.reduce((n, e) => n + e.files, 0)};
`,
  );
  console.log(`Wrote src/data/dataLog.ts: ${log.length} data sets from ${log.reduce((n, e) => n + e.files, 0)} files.`);
  for (const e of log) console.log(`  ${e.read}  ${e.what}  [${e.where}]`);
}

main();
