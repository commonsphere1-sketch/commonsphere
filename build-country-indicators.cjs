/**
 * Builds src/data/countryIndicators.ts — the measured figures on each country,
 * from the World Bank, each one carrying the year it is for.
 *
 * Why this exists. The figures in countriesData.ts were written by hand, and
 * audit-vintage.cjs showed they are very largely real: 186 of 200 populations
 * match a year the World Bank published to within 2%, 179 of 199 GDP figures
 * to within 6%. What they are not is one year. The best-fitting vintage runs
 * from 2018 to 2025 depending on the country, and nothing on the page says so,
 * which means a comparison between two countries can quietly be a comparison
 * between two different years. That is the defect this fixes: not invention,
 * but a table that looks like a snapshot and is not one.
 *
 * So every figure here is the most recent year the World Bank reports for that
 * country, and the year travels with the value rather than being dropped. Two
 * countries may still be on different years - the World Bank does not publish
 * every country at the same time - but now the page can say which, instead of
 * implying they match.
 *
 * Nothing is estimated. Where those series hold nothing, other publishers
 * whose terms let a commercial site show their figures are tried in turn, and
 * each figure records which one it came from:
 *
 *   World Bank, national        unemployment as a country itself measures it,
 *     estimates                 where the modelled series has none
 *   World Bank Macro Poverty    GDP, real growth and inflation of the few
 *     Outlook                   economies its main series have gaps for; the
 *                               last two are its index's yearly change
 *   Taiwan's DGBAS, and the     Taiwan, which the World Bank has no figures
 *     ADB Key Indicators        of; and the ADB's for the Pacific states and
 *                               the other members it covers
 *   UN World Population Prospects 2024 (via Our World in Data)
 *                               population, as the sum of the UN's five-year
 *                               age groups for its latest estimate year, and
 *                               life expectancy at birth.
 *   CIA World Factbook          GDP at the official exchange rate, real growth
 *                               and inflation, for the few places no
 *                               statistical agency covers (see FACTBOOK).
 *
 * Where none of them publishes a figure, there is no entry and
 * countriesData blanks the field rather than keep a hand-written number.
 *
 *   node build-country-indicators.cjs
 *   node build-country-indicators.cjs --gaps   keeps the World Bank's figures as the file has them, and fills its gaps anew
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const L = require("./open-figures-lib.cjs");
const ONLY_GAPS = process.argv.includes("--gaps");

const OUT = path.join(__dirname, "src/data/countryIndicators.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-indicators");
fs.mkdirSync(CACHE, { recursive: true });

/**
 * The site's field, and the World Bank series that measures the same thing.
 *
 * Area is deliberately absent. The World Bank's surface area includes inland
 * water and is not the total area the site lists - it puts Canada at 15.6m km2
 * against the standard 9,984,670 - so refreshing from it would replace correct
 * figures with ones that answer a different question.
 *
 * Human development index is absent too: it is UNDP's, not the World Bank's.
 */
const FIELDS = {
  population: { code: "SP.POP.TOTL", conv: (v) => Math.round(v) },
  gdp: { code: "NY.GDP.MKTP.CD", conv: (v) => round(v / 1e9) },
  gdpPerCapita: { code: "NY.GDP.PCAP.CD", conv: (v) => Math.round(v) },
  gdpGrowth: { code: "NY.GDP.MKTP.KD.ZG", conv: (v) => round(v) },
  lifeExpectancy: { code: "SP.DYN.LE00.IN", conv: (v) => round(v) },
  unemploymentRate: { code: "SL.UEM.TOTL.ZS", conv: (v) => round(v) },
  inflationRate: { code: "FP.CPI.TOTL.ZG", conv: (v) => round(v) },
  // People per km² of land area, the World Bank's own series (its population over its land area): the World Maps page's density layer.
  density: { code: "EN.POP.DNST", conv: (v) => round(v) },
};

/** The oldest year a filler's figure may be for: an older one is history, not how a place stands. */
const OLDEST = new Date().getFullYear() - 7;
/** The ADB's code for a place it covers that the World Bank leaves something out for. */
const UN_ACCOUNTS = { label: "UN Statistics Division — National Accounts Main Aggregates", url: "https://unstats.un.org/unsd/snaama/" };
const ADB_CODE = { TW: "TAP", CK: "COO", NU: "NIU", TV: "TUV", MH: "RMI", TM: "TKM", NP: "NEP" };
const ADB_SERIES = [
  ["gdp", "DF_NA_CURR_USD", "NY_GDP_MKTP_CD", 1e-9],
  ["gdpPerCapita", "DF_NA_CURR_USD", "NY_GDP_PCAP_CD", 1],
  ["gdpGrowth", "DF_NA_CONST", "NGDP_R_PTX_PS", 1],
  ["inflationRate", "DF_PRI", "PCPI_PC_PP_PT", 1],
  ["unemploymentRate", "DF_LFE", "LUR_PT", 1],
];

/** iso2 → { field → { v, year, s } }: the fillers in the order they are trusted in, the first to have a figure taken. */
async function openFillers(iso3, missing) {
  const first = new Date(Date.now() - 31 * 864e5).getFullYear();
  const [O, national, tw] = [await L.outlook(), await L.worldBank("SL.UEM.TOTL.NE.ZS", OLDEST), await L.taiwan()];
  const out = {};
  const keep = (iso2, field, series, s, times = 1) => {
    if (out[iso2]?.[field] || !missing(iso2, field)) return;
    const y = Object.keys(series ?? {}).map(Number).filter((y) => y < first && y >= OLDEST && Number.isFinite(series[y])).sort((a, b) => b - a)[0];
    if (y) (out[iso2] ??= {})[field] = { v: series[y] * times, year: String(y), s };
  };
  // The places whose economy the Economies page has from the UN Statistics Division, so that both pages give the same figure.
  // (The ADB's growth for the Cook Islands in 2024, -7.9%, goes against the UN's 7.2% and a rise of 14% in dollars.)
  const small = Object.values(L.siteData("src/data/economiesRemaining.ts")).find(Array.isArray);
  for (const e of small.filter((x) => x.dataSources?.[0].url === UN_ACCOUNTS.url))
    for (const [field, from, times] of [["gdp", "gdpTrillions", 1000], ["gdpPerCapita", "gdpPerCapita", 1], ["gdpGrowth", "gdpGrowthRate", 1]])
      if (Number.isFinite(e[from])) keep(e.iso2, field, { [e.figureYears[from]]: e[from] }, "un", times);
  for (const [iso2, i3] of Object.entries(iso3)) {
    keep(iso2, "unemploymentRate", national[i3], "national");
    keep(iso2, "gdp", O.mpo.gdp[i3], "mpo", 1e-9);
    keep(iso2, "gdpGrowth", O.mpo.growth[i3], "mpo");
    keep(iso2, "inflationRate", O.mpo.inflation[i3], "mpo");
  }
  const of = (k) => Object.fromEntries(Object.entries(tw).map(([y, r]) => [y, r[k]]));
  keep("TW", "gdp", of("gdp"), "taiwan", 1e-9);
  keep("TW", "gdpPerCapita", of("perPerson"), "taiwan");
  keep("TW", "gdpGrowth", of("growth"), "taiwan");
  for (const [iso2, code] of Object.entries(ADB_CODE))
    for (const [field, flow, id, times] of ADB_SERIES)
      if (!out[iso2]?.[field] && missing(iso2, field)) keep(iso2, field, (await L.adb(flow, code))[id], "adb", times);
  return { figures: out, sources: O.sources };
}

/** UN WPP 2024 total population, iso3 → { v, year }, summed from age groups. */
async function wppPopulation() {
  const at = path.join(CACHE, "wpp-age5.csv");
  if (!fs.existsSync(at)) {
    const res = await fetch("https://ourworldindata.org/grapher/population-by-five-year-age-group.csv?v=1&csvType=full&useColumnShortNames=true", { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error("OWID WPP: HTTP " + res.status);
    fs.writeFileSync(at, await res.text());
  }
  const lines = fs.readFileSync(at, "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  const head = lines[0];
  const ci = head.indexOf("code"), yi = head.indexOf("year");
  const cols = head.map((h, i) => [h, i]).filter(([h]) => /^population__sex_all__age_.*__variant_estimates$/.test(h)).map(([, i]) => i);
  if (cols.length !== 21) throw new Error(`WPP: expected 21 age groups, found ${cols.length}`);
  const out = {};
  for (const r of lines.slice(1)) {
    if (!r[ci] || r[ci].startsWith("OWID_") || cols.some((i) => r[i] === "")) continue;
    const v = cols.reduce((a, i) => a + Number(r[i]), 0);
    if (!out[r[ci]] || +r[yi] > +out[r[ci]].year) out[r[ci]] = { v, year: r[yi] };
  }
  return out;
}

/** UN WPP 2024 life expectancy at birth, both sexes, iso3 → { v, year }. */
async function wppLifeExpectancy() {
  const at = path.join(CACHE, "wpp-life.csv");
  if (!fs.existsSync(at)) {
    const res = await fetch("https://ourworldindata.org/grapher/life-expectancy.csv?v=1&csvType=full&useColumnShortNames=true", { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error("OWID life expectancy: HTTP " + res.status);
    fs.writeFileSync(at, await res.text());
  }
  const lines = fs.readFileSync(at, "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  const head = lines[0];
  const ci = head.indexOf("code"), yi = head.indexOf("year");
  const vi = head.findIndex((h) => /life_expectancy/.test(h));
  if (ci < 0 || yi < 0 || vi < 0) throw new Error("OWID life expectancy: unexpected columns " + head.join("|"));
  const out = {};
  for (const r of lines.slice(1)) {
    if (!r[ci] || r[ci].startsWith("OWID_") || r[vi] === "") continue;
    if (!out[r[ci]] || +r[yi] > +out[r[ci]].year) out[r[ci]] = { v: Number(r[vi]), year: r[yi] };
  }
  return out;
}

/**
 * The CIA World Factbook, for the few places no statistical agency covers.
 *
 * The Factbook is public domain and is already this site's source for
 * religions and languages. It is tried last, because its figures are
 * estimates rather than national accounts, and only for the fields where it
 * states a basis the site can use as-is: GDP at the official exchange rate
 * (not the PPP series, which is in 2015 dollars and would not compare with
 * the World Bank's current-dollar GDP for every other country), the real
 * growth rate, and consumer price inflation.
 *
 * Paths are the Factbook's own GEC codes, which are not ISO: Cook Islands is
 * "cw" and Cocos (Keeling) Islands is "ck". Each file is checked to name the
 * country expected before anything is taken from it.
 */
const FACTBOOK = {
  CK: { path: "australia-oceania/cw", name: "Cook Islands" },
  NU: { path: "australia-oceania/ne", name: "Niue" },
  KP: { path: "east-n-southeast-asia/kn", name: "North Korea" },
  // The World Bank reports Jersey and Guernsey only as one "Channel Islands".
  JE: { path: "europe/je", name: "Jersey" },
  GG: { path: "europe/gk", name: "Guernsey" },
  VA: { path: "europe/vt", name: "Holy See (Vatican City)" },
  // Territories the World Bank does not report. "none" is the Factbook's own
  // short form for Saint Helena, Ascension and Tristan da Cunha.
  AI: { path: "central-america-n-caribbean/av", name: "Anguilla" },
  MS: { path: "central-america-n-caribbean/mh", name: "Montserrat" },
  FK: { path: "south-america/fk", name: "Falkland Islands (Islas Malvinas)" },
  SH: { path: "africa/sh", name: "none" },
  PN: { path: "australia-oceania/pc", name: "Pitcairn Islands" },
  TK: { path: "australia-oceania/tl", name: "Tokelau" },
  WF: { path: "australia-oceania/wf", name: "Wallis and Futuna" },
  // And those the World Bank has most figures for, but not all.
  AD: { path: "europe/an", name: "Andorra" },
  ER: { path: "africa/er", name: "Eritrea" },
  LI: { path: "europe/ls", name: "Liechtenstein" },
  NC: { path: "australia-oceania/nc", name: "New Caledonia" },
  PF: { path: "australia-oceania/fp", name: "French Polynesia" },
  PR: { path: "central-america-n-caribbean/rq", name: "Puerto Rico" },
  CD: { path: "africa/cg", name: "DRC" },
  PM: { path: "north-america/sb", name: "Saint Pierre and Miquelon" },
  BL: { path: "central-america-n-caribbean/tb", name: "Saint Barthelemy" },
  SJ: { path: "europe/sv", name: "Svalbard (sometimes referred to as Spitsbergen, the largest island in the archipelago)" },
  NF: { path: "australia-oceania/nf", name: "Norfolk Island" },
  CX: { path: "australia-oceania/kt", name: "Christmas Island" },
  CC: { path: "australia-oceania/ck", name: "Cocos (Keeling) Islands" },
};

const money = (t) => {
  const m = /\$([\d.,]+)\s*(trillion|billion|million)?/i.exec(t);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const unit = (m[2] || "").toLowerCase();
  return unit === "trillion" ? n * 1000 : unit === "billion" ? n : unit === "million" ? n / 1000 : n / 1e9;
};
const pct = (t) => {
  const m = /(-?[\d.]+)\s*%/.exec(t);
  return m ? Number(m[1]) : null;
};
const yearOf = (t) => {
  const m = /\((\d{4})/.exec(t);
  return m ? m[1] : null;
};
/** The most recent "Field YYYY" sub-entry the Factbook lists. */
const latestSub = (node) => {
  if (!node) return null;
  if (node.text) return node.text;
  const keys = Object.keys(node).filter((k) => /\d{4}$/.test(k)).sort().reverse();
  return keys.length ? node[keys[0]].text : null;
};

async function factbookFigures() {
  const out = {};
  for (const [code, spec] of Object.entries(FACTBOOK)) {
    const at = path.join(CACHE, `factbook-${code}.json`);
    if (!fs.existsSync(at)) {
      const res = await fetch(`https://raw.githubusercontent.com/factbook/factbook.json/master/${spec.path}.json`, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`Factbook ${code}: HTTP ${res.status}`);
      fs.writeFileSync(at, await res.text());
    }
    const j = JSON.parse(fs.readFileSync(at, "utf8"));
    const got = j?.Government?.["Country name"]?.["conventional short form"]?.text;
    if (got !== spec.name) throw new Error(`Factbook ${code}: file names "${got}", expected "${spec.name}"`);
    const E = j.Economy || {};
    const take = (node, parse) => {
      /* A figure for more than this place - Jersey's and Guernsey's GDP
         entries are both the Channel Islands total, noted "entry includes
         Jersey and Guernsey" - is not this place's figure. */
      if (/entry includes/i.test(JSON.stringify(node?.note ?? ""))) return null;
      const text = latestSub(node);
      if (!text) return null;
      const v = parse(text), y = yearOf(text);
      // Growth and prices of years ago say nothing of now; a size, or a count of people, still does.
      if (parse === pct && Number(y) < OLDEST) return null;
      return v !== null && y ? { v, year: y } : null;
    };
    const P = j["People and Society"] || {};
    const people = (t) => {
      const m = /^\s*([\d,]+)/.exec(t);
      const n = m ? Number(m[1].replace(/,/g, "")) : NaN;
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const fig = {
      population: take(P.Population?.total ?? P.Population, people),
      gdp: take(E["GDP (official exchange rate)"], money),
      gdpGrowth: take(E["Real GDP growth rate"], pct),
      inflationRate: take(E["Inflation rate (consumer prices)"], pct),
    };
    out[code] = Object.fromEntries(Object.entries(fig).filter(([, v]) => v));
  }
  return out;
}

/**
 * Latest dated population Wikidata holds for each ISO code, { code: { v, year } }.
 * Only dated statements are used, so the year shown is the figure's own.
 */
async function wikidataPopulation(codes) {
  const at = path.join(CACHE, "wikidata-population.json");
  let rows;
  if (fs.existsSync(at)) rows = JSON.parse(fs.readFileSync(at, "utf8"));
  else {
    const q = `SELECT ?code ?pop ?date WHERE {
      VALUES ?code { ${codes.map((c) => `"${c}"`).join(" ")} }
      ?item wdt:P297 ?code; p:P1082 ?s. ?s ps:P1082 ?pop; pq:P585 ?date.
    }`;
    const res = await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), {
      headers: { "User-Agent": UA, Accept: "application/sparql-results+json" },
    });
    if (!res.ok) throw new Error("Wikidata: HTTP " + res.status);
    rows = (await res.json()).results.bindings.map((b) => [b.code.value, Number(b.pop.value), b.date.value.slice(0, 10)]);
    fs.writeFileSync(at, JSON.stringify(rows));
  }
  const out = {};
  for (const [code, v, date] of rows) {
    // An "unknown value" date comes back as a URL rather than a date.
    if (!(v > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!out[code] || date > out[code].date) out[code] = { v, date, year: date.slice(0, 4) };
  }
  return out;
}

/** Codes the World Bank's country list does not carry, as the UN writes them. */
const EXTRA_ISO3 = {
  TW: "TWN", EH: "ESH", CK: "COK", NU: "NIU", JE: "JEY", GG: "GGY", VA: "VAT",
  AI: "AIA", MS: "MSR", FK: "FLK", SH: "SHN", PN: "PCN", TK: "TKL", WF: "WLF", PM: "SPM", BL: "BLM",
  BQ: "BES", AX: "ALA", SJ: "SJM", NF: "NFK", CX: "CXR", CC: "CCK", GF: "GUF", GP: "GLP", MQ: "MTQ",
  RE: "REU", YT: "MYT", AQ: "ATA", BV: "BVT", HM: "HMD", GS: "SGS", TF: "ATF", IO: "IOT", UM: "UMI",
};

const round = (v) => {
  const a = Math.abs(v);
  if (a >= 100) return Math.round(v);
  if (a >= 10) return Number(v.toFixed(1));
  if (a >= 1) return Number(v.toFixed(2));
  return Number(v.toFixed(4));
};

function loadCountries() {
  const bundle = path.join(CACHE, "countriesData.cjs");
  execSync(
    `npx esbuild src/data/countriesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`,
    { cwd: __dirname, stdio: "inherit" },
  );
  delete require.cache[bundle];
  return require(bundle).countriesData;
}

async function latest(code) {
  const at = path.join(CACHE, code + ".json");
  if (fs.existsSync(at)) return JSON.parse(fs.readFileSync(at, "utf8"));
  const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&mrv=8&per_page=25000`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${code}: HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json) || !json[1]) throw new Error(`${code}: no rows`);
  const out = {};
  for (const row of json[1]) {
    if (row.value === null || !Number.isFinite(row.value)) continue;
    if (!/^\d{4}$/.test(String(row.date))) continue;
    const id = row.country.id;
    if (!out[id] || +row.date > +out[id].year) out[id] = { v: row.value, year: String(row.date) };
  }
  fs.writeFileSync(at, JSON.stringify(out));
  return out;
}

(async () => {
  const countries = loadCountries();
  const held = ONLY_GAPS ? L.siteData("src/data/countryIndicators.ts") : null;
  const series = {};
  for (const [field, spec] of Object.entries(FIELDS)) {
    series[field] = held ? {} : await latest(spec.code);
    // Kept as they are in the file: already in the site's units, and the World Bank's own where no other source is named.
    if (held) for (const [code, c] of Object.entries(held.COUNTRY_INDICATORS)) if (c[field] && !c[field].s) series[field][code] = { v: c[field].v, year: c[field].y, done: true };
  }
  const wpp = await wppPopulation();
  const wppLife = await wppLifeExpectancy();
  const factbook = await factbookFigures();
  const wikidataPop = await wikidataPopulation(Object.keys(EXTRA_ISO3));
  const iso3 = { ...EXTRA_ISO3 };
  {
    const at = path.join(CACHE, "wb-countries.json");
    if (!fs.existsSync(at)) {
      const res = await fetch("https://api.worldbank.org/v2/country?format=json&per_page=400", { headers: { "User-Agent": UA } });
      fs.writeFileSync(at, await res.text());
    }
    for (const c of JSON.parse(fs.readFileSync(at, "utf8"))[1]) iso3[c.iso2Code] = c.id;
  }
  const wanted = new Set(countries.map((c) => c.code));
  const open = await openFillers(Object.fromEntries(Object.entries(iso3).filter(([c]) => wanted.has(c))), (c, field) => !series[field][c]);
  const fallbacks = [];

  const rows = [];
  const yearTally = {};
  const coverage = {};
  let changed = 0, same = 0;
  const bigMoves = [];

  for (const c of [...countries].sort((a, b) => a.code.localeCompare(b.code))) {
    const parts = [];
    for (const [field, spec] of Object.entries(FIELDS)) {
      const hit = series[field][c.code];
      if (!hit) continue;
      const value = hit.done ? hit.v : spec.conv(hit.v);
      if (!Number.isFinite(value)) continue;
      parts.push(`${field}: { v: ${value}, y: "${hit.year}" }`);
      coverage[field] = (coverage[field] || 0) + 1;
      yearTally[hit.year] = (yearTally[hit.year] || 0) + 1;

      const before = c[field];
      if (typeof before === "number" && Number.isFinite(before)) {
        const rel = before === 0 ? (value === 0 ? 0 : 1) : Math.abs(value - before) / Math.abs(before);
        if (rel < 0.005) same++;
        else {
          changed++;
          if (rel > 0.5) bigMoves.push({ name: c.name, field, before, value, year: hit.year, rel });
        }
      }
    }
    // Fallbacks where the World Bank has nothing.
    const i3 = iso3[c.code];
    const has = (f) => parts.some((p) => p.startsWith(f + ":"));
    for (const [field, hit] of Object.entries(open.figures[c.code] || {})) {
      if (has(field)) continue;
      parts.push(`${field}: { v: ${round(hit.v)}, y: "${hit.year}", s: "${hit.s}" }`);
      fallbacks.push(`${c.code} ${field} ${hit.s} ${hit.year} = ${round(hit.v)}`);
    }
    if (i3) {
      if (!has("population") && wpp[i3]) {
        parts.push(`population: { v: ${Math.round(wpp[i3].v)}, y: "${wpp[i3].year}", s: "wpp" }`);
        fallbacks.push(`${c.code} population WPP ${wpp[i3].year}`);
      }
      if (!has("lifeExpectancy") && wppLife[i3]) {
        parts.push(`lifeExpectancy: { v: ${round(wppLife[i3].v)}, y: "${wppLife[i3].year}", s: "wpp" }`);
        fallbacks.push(`${c.code} lifeExpectancy WPP ${wppLife[i3].year}`);
      }
    }
    /* Last resort, and only for the handful in FACTBOOK. */
    for (const [field, hit] of Object.entries(factbook[c.code] || {})) {
      if (has(field)) continue;
      parts.push(`${field}: { v: ${round(hit.v)}, y: "${hit.year}", s: "factbook" }`);
      fallbacks.push(`${c.code} ${field} Factbook ${hit.year} = ${round(hit.v)}`);
    }
    /* Population only, for a place none of the above covers (Åland is part of
       Finland to the UN and has no Factbook entry): the latest dated figure
       Wikidata holds, which it takes from the statistics office it cites. */
    // Not for a place with no permanent population: what Wikidata holds there
    // is a count of research or military staff, not of residents.
    if (!has("population") && !c.uninhabited && wikidataPop[c.code]) {
      const hit = wikidataPop[c.code];
      parts.push(`population: { v: ${Math.round(hit.v)}, y: "${hit.year}", s: "wikidata" }`);
      fallbacks.push(`${c.code} population Wikidata ${hit.year}`);
    }
    if (parts.length) rows.push(`  ${c.code}: { ${parts.join(", ")} },`);
  }

  const years = Object.entries(yearTally).sort((a, b) => b[1] - a[1]);
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    OUT,
    `/**
 * Measured figures per country, from the World Bank, each with its own year.
 *
 * GENERATED by build-country-indicators.cjs on ${today} — do not edit by hand;
 * change the script and re-run it.
 *
 * Every value is the most recent year the World Bank reports for that country,
 * so the year is part of the value rather than an assumption. Countries are not
 * all on the same year - the World Bank does not publish them together - and
 * the page shows the year alongside the figure instead of implying they match.
 *
 * Series used:
${Object.entries(FIELDS)
  .map(([f, s]) => ` *   ${f.padEnd(18)} ${s.code}`)
  .join("\n")}
 *
 * Area is deliberately not here. The World Bank's surface area includes inland
 * water and answers a different question from the total area the site lists —
 * it puts Canada at 15.6m km² against the standard 9,984,670 — so refreshing
 * from it would replace correct figures with wrong ones. Human development
 * index is UNDP's, not the World Bank's, and is likewise left alone.
 *
 * Where the World Bank reports nothing, there is no entry and countriesData
 * keeps whatever it had.
 */
/** Where a figure has an "s" field, it came from here rather than the World Bank. */
export const COUNTRY_INDICATOR_FALLBACKS = {
  national: { label: "World Bank — World Development Indicators, unemployment, national estimate", url: "https://data.worldbank.org/indicator/SL.UEM.TOTL.NE.ZS" },
  mpo: ${JSON.stringify(open.sources.mpo)},
  taiwan: ${JSON.stringify(open.sources.taiwan)},
  wpp: { label: "UN — World Population Prospects 2024 (via Our World in Data)", url: "https://population.un.org/wpp/" },
  adb: ${JSON.stringify(open.sources.adb)},
  /** The UN's accounts, for the small places the World Bank has none for. */
  un: ${JSON.stringify(UN_ACCOUNTS)},
  factbook: { label: "CIA World Factbook, final edition (January 2026; public domain)", url: "https://github.com/factbook/factbook.json" },
  wikidata: { label: "Wikidata (CC0), from the statistics office it cites", url: "https://www.wikidata.org/" },
};

export const COUNTRY_INDICATORS_SOURCE = {
  label: "World Bank — World Development Indicators",
  url: "https://data.worldbank.org/",
  retrieved: "${held ? held.COUNTRY_INDICATORS_SOURCE.retrieved : today}",
};

/** A figure and the year it is for. */
export type Measured = { v: number; y: string; s?: "national" | "mpo" | "taiwan" | "wpp" | "un" | "adb" | "factbook" | "wikidata" };

export type CountryIndicators = Partial<{
${Object.keys(FIELDS)
  .map((f) => `  ${f}: Measured;`)
  .join("\n")}
}>;

export const COUNTRY_INDICATORS: Record<string, CountryIndicators> = {
${rows.join("\n")}
};
`,
  );

  console.log(`wrote ${path.relative(__dirname, OUT)}: ${rows.length} countries`);
  console.log("  coverage: " + Object.entries(coverage).map(([f, n]) => `${f} ${n}`).join(", "));
  console.log("  years across all figures: " + years.slice(0, 8).map(([y, n]) => `${y}=${n}`).join("  "));
  console.log(`  unchanged (within 0.5%): ${same}; refreshed: ${changed}`);
  console.log(`  filled where the World Bank has nothing (${fallbacks.length}):\n    ` + fallbacks.join("\n    "));
  if (bigMoves.length) {
    bigMoves.sort((a, b) => b.rel - a.rel);
    console.log(`\n  figures that move by more than half — worth an eye:`);
    for (const m of bigMoves.slice(0, 15)) {
      console.log(
        `    ${m.name.padEnd(24)} ${m.field.padEnd(17)} ${String(m.before).padStart(14)} -> ${String(m.value).padStart(14)} (${m.year})`,
      );
    }
    if (bigMoves.length > 15) console.log(`    ... and ${bigMoves.length - 15} more`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
