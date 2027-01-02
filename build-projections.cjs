/**
 * Builds src/data/projections.ts — the published projections behind the
 * Trends & Projections page.
 *
 * What this replaces. The dashboard's Trends & Projections panel, and an
 * unrouted page behind its "Full Analysis" link, were written by hand: sector
 * "outlooks" with a "confidence" beside them, risk scenarios with a
 * probability each, country GDP for 2028. None named a source, and no body
 * publishes such figures. The page is built instead on projections that are
 * published, each by the body that makes it:
 *
 *   World Bank and OECD      GDP in current US dollars, real GDP growth,
 *                            inflation, government debt and unemployment, for
 *                            the world, the OECD's members and every other
 *                            economy together, and each country: the World
 *                            Bank's figures for past years, and what the OECD's
 *                            Economic Outlook or the World Bank's own outlooks
 *                            project, to the year they stop. How one is joined
 *                            to the other is in open-figures-lib.cjs, outlook().
 *                            They took the place of the IMF's World Economic
 *                            Outlook on 1 January 2027: the IMF asks to be
 *                            written to before commercial reuse.
 *   UN World Population      the medium variant for the world and its six
 *     Prospects              regions to 2100 - population, median age,
 *                            fertility and life expectancy - and the world's
 *                            population under the low and high variants: the
 *                            UN's own scenarios, half a child fewer or more
 *                            per woman than the medium.
 *
 * Worked out here: GDP in dollars from the OECD's figures in each country's
 * money and its exchange rate; inflation from the World Bank outlook's price
 * index; the rest of the world's GDP, the world's less the OECD members'; and
 * the three groups' debt, what governments owe added up over what their
 * economies make. A figure no publisher gives for a place is absent, not
 * filled in.
 *
 *   node build-projections.cjs              both halves
 *   node build-projections.cjs --economies  the economies alone
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const readline = require("readline");
const { execFileSync, execSync } = require("child_process");
const L = require("./open-figures-lib.cjs");

const OUT = path.join(__dirname, "src/data/projections.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-projections");
fs.mkdirSync(CACHE, { recursive: true });
const THIS_YEAR = new Date().getFullYear();

/** Years kept: far enough back to see the projection against its past. */
const GROUPS_FROM = 2010;
const COUNTRY_FROM = 2019;

const WPP_FIRST = 2024;
const wppFile = (rev, which) => `https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP${rev}_Demographic_Indicators_${which}.csv.gz`;
/** The world and the UN's six regions, by its location code. */
const REGIONS = { 900: "World", 903: "Africa", 935: "Asia", 908: "Europe", 904: "Latin America and the Caribbean", 905: "Northern America", 909: "Oceania" };

function fetchTo(url, at, headers = []) {
  if (fs.existsSync(at)) return true;
  try {
    execFileSync("curl", ["-sSfL", "-m", "900", "-A", UA, ...headers.flatMap((h) => ["-H", h]), "-o", at, url], { stdio: ["ignore", "ignore", "pipe"] });
    return true;
  } catch {
    fs.rmSync(at, { force: true });
    return false;
  }
}
const json = (url, name) => {
  const at = path.join(CACHE, name);
  if (!fetchTo(url, at)) throw new Error(`${url}: could not be fetched`);
  return JSON.parse(fs.readFileSync(at, "utf8"));
};
const round = (v, dp) => Number(Number(v).toFixed(dp));

/** The site's own countries, for the names it calls them by. */
function loadCountries() {
  const bundle = path.join(CACHE, "countriesData.cjs");
  execSync(`npx esbuild src/data/countriesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  delete require.cache[bundle];
  return require(bundle).countriesData;
}

/** RFC 4180 line: quoted fields, embedded commas, doubled quotes. */
function splitCsvLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** The rows of a gzipped CSV that `keep` wants, read as a stream so a file of hundreds of megabytes never sits in memory. */
function gzRows(file, keep) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let header = null;
    const rl = readline.createInterface({ input: fs.createReadStream(file).pipe(zlib.createGunzip()), crlfDelay: Infinity });
    rl.on("line", (line) => {
      if (!header) { header = splitCsvLine(line.replace(/^﻿/, "")); return; }
      if (!keep(line)) return;
      rows.push(splitCsvLine(line));
    });
    rl.on("close", () => resolve({ header, rows }));
    rl.on("error", reject);
  });
}

(async () => {
  // ── How economies stand, and what is projected ─────────────────────────
  const o = await L.outlook();
  const firstProjected = o.first;
  const tidy = (k, s, from) => s.filter(([y]) => y >= from).map(([y, v]) => [y, k === "gdp" ? round(v / 1e9, v >= 100e9 ? 0 : 2) : round(v, 1)]);
  const points = (s, scale = 1) => Object.entries(s ?? {}).map(([y, v]) => [Number(y), v * scale]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
  const past = (s) => points(s).filter(([y]) => y < firstProjected);
  const member = new Set(o.members);
  const world = o.wb.gdp.WLD;
  const rich = o.wb.gdp.OED;
  const rest = Object.fromEntries(Object.entries(world).filter(([y]) => rich[y]).map(([y, v]) => [y, v - rich[y]]));
  const groups = {
    world: { gdp: past(world), growth: points(o.eo.GDPV_ANNPCT.W), inflation: past(o.wb.prices.WLD), debt: o.debtTogether(() => true, (y) => world[y]) },
    oecd: { gdp: past(rich), growth: points(o.eo.GDPV_ANNPCT.OECD), inflation: points(o.eo.CPI_YTYPCT.OECD), debt: o.debtTogether((c) => member.has(c), (y) => rich[y]) },
    others: { gdp: past(rest), growth: points(o.eo.GDPV_ANNPCT.WXOECD), debt: o.debtTogether((c) => !member.has(c), (y) => rest[y]) },
  };
  for (const g of Object.values(groups)) for (const k of Object.keys(g)) {
    g[k] = tidy(k, g[k], GROUPS_FROM);
    if (g[k].length < 10) throw new Error(`a group has ${g[k].length} years of ${k}`);
  }
  const lastYear = groups.world.growth[groups.world.growth.length - 1][0];
  if (lastYear < firstProjected + 1) throw new Error(`the projections end in ${lastYear}`);

  // Countries: the World Bank's own list, and Taiwan, named as the rest of the site names them.
  const siteName = Object.fromEntries(loadCountries().map((c) => [c.code, c.name]));
  const countries = [];
  for (const { iso2, iso3, name } of [...(await L.economies()), { iso2: "TW", iso3: "TWN", name: "Taiwan" }]) {
    const e = { iso3, code: iso2, name: siteName[iso2] ?? name, by: {} };
    for (const k of ["gdp", "growth", "inflation", "debt", "unemployment"]) {
      const r = o.of(iso3, k);
      const s = r ? tidy(k, [...r.past, ...r.next], COUNTRY_FROM) : [];
      if (!s.length) continue;
      e[k] = s;
      if (r.by) e.by[k] = r.by;
    }
    if (e.gdp?.length) countries.push(e);
  }
  countries.sort((a, b) => a.name.localeCompare(b.name));
  if (countries.length < 150) throw new Error(`only ${countries.length} countries`);
  const us = countries.find((c) => c.iso3 === "USA");
  const usNow = us?.gdp.find(([y]) => y === firstProjected)?.[1];
  if (!usNow || usNow < 20000 || usNow > 60000) throw new Error(`US GDP ${usNow} - wrong series?`);

  // ── UN World Population Prospects ──────────────────────────────────────
  let revision = 0;
  let popFirstProjected;
  let variants;
  const regions = {};
  // The UN's files are large and new only every two years: --economies keeps what the file already has of them.
  if (process.argv.includes("--economies")) {
    const was = L.siteData("src/data/projections.ts");
    ({ revision, firstProjected: popFirstProjected } = was.PROJECTION_SOURCES.wpp);
    for (const [id, name] of Object.entries(REGIONS)) regions[id] = was.POPULATION_OUTLOOK.find((r) => r.name === name);
    variants = was.POPULATION_VARIANTS;
  } else {
  for (let rev = THIS_YEAR; rev >= WPP_FIRST && !revision; rev--) {
    if (fetchTo(wppFile(rev, "Medium"), path.join(CACHE, `WPP${rev}_Medium.csv.gz`))) revision = rev;
  }
  if (!revision) throw new Error("WPP: no revision's file could be read");
  const medium = await gzRows(path.join(CACHE, `WPP${revision}_Medium.csv.gz`), (l) => /^\d+,(900|903|935|908|904|905|909),/.test(l));
  const col = (h, k) => {
    const i = h.indexOf(k);
    if (i < 0) throw new Error(`WPP: no column ${k}`);
    return i;
  };
  const H = medium.header;
  const c = { loc: col(H, "LocID"), variant: col(H, "Variant"), year: col(H, "Time"), pop: col(H, "TPopulation1July"), age: col(H, "MedianAgePop"), tfr: col(H, "TFR"), lex: col(H, "LEx") };
  const people = (v) => Math.round(Number(v) * 1000);
  for (const r of medium.rows) {
    if (r[c.variant] !== "Medium") continue;
    const y = Number(r[c.year]);
    // The file's last row is 2101, with a population for 1 January only: the series end at 2100.
    if (y > 2100 || !(Number(r[c.pop]) > 0)) continue;
    const e = (regions[r[c.loc]] ||= { population: [], medianAge: [], fertility: [], lifeExpectancy: [] });
    // The world year by year from 1950; its regions and the slower measures every five years.
    const world = r[c.loc] === "900";
    if (y >= 1950 && (world || y % 5 === 0 || y === THIS_YEAR)) e.population.push([y, people(r[c.pop])]);
    if (y >= 1950 && (y % 5 === 0 || y === THIS_YEAR)) {
      e.medianAge.push([y, round(r[c.age], 1)]);
      e.fertility.push([y, round(r[c.tfr], 2)]);
      e.lifeExpectancy.push([y, round(r[c.lex], 1)]);
    }
  }
  for (const id of Object.keys(REGIONS)) {
    const e = regions[id];
    if (!e || !e.population.some(([y]) => y === 2100)) throw new Error(`WPP: ${REGIONS[id]} does not run to 2100`);
    for (const k of Object.keys(e)) e[k].sort((a, b) => a[0] - b[0]);
  }
  // The UN's estimates end the year before the revision; the rest is projection.
  popFirstProjected = revision;

  // The low and high variants, for the world: the UN's scenarios either side of the medium.
  const variantsAt = path.join(CACHE, `WPP${revision}_variants-world.json`);
  if (!fs.existsSync(variantsAt)) {
    const big = path.join(CACHE, `WPP${revision}_OtherVariants.csv.gz`);
    if (!fetchTo(wppFile(revision, "OtherVariants"), big)) throw new Error("WPP: the other variants' file could not be fetched");
    const other = await gzRows(big, (l) => /^\d+,900,/.test(l));
    const oc = { variant: col(other.header, "Variant"), year: col(other.header, "Time"), pop: col(other.header, "TPopulation1July") };
    const out = {};
    for (const r of other.rows) (out[r[oc.variant]] ||= []).push([Number(r[oc.year]), people(r[oc.pop])]);
    fs.writeFileSync(variantsAt, JSON.stringify(out));
    fs.rmSync(big, { force: true }); // 75 MB, and only the world's rows are wanted again
  }
  const allVariants = JSON.parse(fs.readFileSync(variantsAt, "utf8"));
  const variant = (name) => {
    const s = (allVariants[name] || []).filter(([y]) => y >= popFirstProjected && y <= 2100).sort((a, b) => a[0] - b[0]);
    if (!s.some(([y]) => y === 2100)) throw new Error(`WPP: no "${name}" variant to 2100 (have ${Object.keys(allVariants).join(", ")})`);
    return s;
  };
  variants = { low: variant("Low"), high: variant("High") };
  }
  const at2100 = (s) => s.find(([y]) => y === 2100)[1];
  const med2100 = at2100(regions[900].population);
  if (!(at2100(variants.low) < med2100 && med2100 < at2100(variants.high))) throw new Error("WPP: the medium variant is not between the low and the high in 2100");

  const today = new Date().toISOString().slice(0, 10);
  const J = JSON.stringify;
  fs.writeFileSync(
    OUT,
    `/**
 * Published projections, for the Trends & Projections page: the OECD's and the
 * World Bank's outlooks for economies, and the UN's World Population Prospects.
 *
 * GENERATED by build-projections.cjs on ${today} — do not edit by hand;
 * change the script and re-run it.
 *
 * In each series the years before \`firstProjected\` are what happened, as the
 * World Bank has it, and the years from it on are the projections of the
 * outlook named in the economy's \`by\`. An outlook is joined only where its own
 * figure for the last year on record is close to the World Bank's; where none
 * is, the series ends there. What is worked out is listed in the script.
 */
export type Point = [year: number, value: number];

export const PROJECTION_SOURCES = {
  /** What happened: every economy's and the world's. */
  past: ${J(o.sources.wdi)},
  debt: ${J(o.sources.fiscal)},
  /** What is projected, and by whom. */
  oecd: ${J(o.sources.oecd)},
  gep: ${J(o.sources.gep)},
  mpo: ${J(o.sources.mpo)},
  taiwan: ${J(o.sources.taiwan)},
  /** Taiwan's prices and jobs. */
  adb: ${J(o.sources.adb)},
  outlook: {
    /** The first year that is a projection, and the last. */
    firstProjected: ${firstProjected},
    lastYear: ${lastYear},
  },
  wpp: {
    label: "UN — World Population Prospects ${revision}",
    url: "https://population.un.org/wpp/",
    revision: ${revision},
    firstProjected: ${popFirstProjected},
  },
} as const;
export const PROJECTIONS_RETRIEVED = "${today}";

/** One economy's or group's outlook. GDP is in billions of current US dollars; the rest are percentages. */
export interface Outlook {
  gdp?: Point[];
  /** Real GDP growth, % a year. */
  growth?: Point[];
  /** Consumer price inflation, annual average, %. */
  inflation?: Point[];
  /** General government gross debt, % of GDP. */
  debt?: Point[];
  /** Unemployment, % of the labour force. For countries only, and not for all. */
  unemployment?: Point[];
}

/** Who projects: a key of PROJECTION_SOURCES. */
export type Outlooker = "oecd" | "gep" | "mpo" | "taiwan";

/** The world, the OECD's members together, and every other economy together. Growth and the OECD's inflation run on into its projections; the rest end with the record. */
export const OUTLOOK_GROUPS: Record<"world" | "oecd" | "others", Outlook> = {
  world: ${J(groups.world)},
  oecd: ${J(groups.oecd)},
  others: ${J(groups.others)},
};

export interface CountryOutlook extends Outlook {
  iso3: string;
  /** ISO 3166-1 alpha-2, for the flag; null where it has none. */
  code: string | null;
  name: string;
  gdp: Point[];
  /** Whose projection each measure runs on into; a measure not named ends with the record. */
  by: Partial<Record<keyof Outlook, Outlooker>>;
}

/** Every economy the World Bank covers, and Taiwan, by name. */
export const OUTLOOK_COUNTRIES: CountryOutlook[] = [
${countries.map((e) => `  ${J(e)},`).join("\n")}
];

export interface PopulationOutlook {
  name: string;
  /** People on 1 July. The world year by year; a region every five years and this year. */
  population: Point[];
  medianAge: Point[];
  /** Births per woman. */
  fertility: Point[];
  /** Life expectancy at birth, years. */
  lifeExpectancy: Point[];
}

/** The UN's medium variant: the world first, then its six regions. */
export const POPULATION_OUTLOOK: PopulationOutlook[] = [
${Object.entries(REGIONS).map(([id, name]) => `  ${J({ name, ...regions[id] })},`).join("\n")}
];

/**
 * The world's population under the UN's low and high variants: fertility half
 * a child lower or higher per woman than in the medium variant.
 */
export const POPULATION_VARIANTS: { low: Point[]; high: Point[] } = {
  low: ${J(variants.low)},
  high: ${J(variants.high)},
};
`,
  );
  const w = groups.world;
  const at = (s, y) => s.find(([yy]) => yy === y)?.[1];
  console.log(`wrote ${path.relative(__dirname, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
  const n = (k) => countries.filter((c) => c.by[k]).length;
  console.log(`  projections ${firstProjected}-${lastYear}: of ${countries.length} economies, GDP ${n("gdp")}, growth ${n("growth")}, inflation ${n("inflation")}, debt ${n("debt")}, unemployment ${n("unemployment")}`);
  console.log(`  world: GDP ${at(w.gdp, firstProjected - 1)}bn in ${firstProjected - 1}; growth ${at(w.growth, firstProjected)}% in ${firstProjected}; inflation ${at(w.inflation, firstProjected - 1)}%; debt ${at(w.debt, firstProjected - 1)}%`);
  const wp = regions[900].population;
  const peak = wp.reduce((a, b) => (b[1] > a[1] ? b : a));
  console.log(`  UN WPP ${revision}: world ${at(wp, THIS_YEAR)} in ${THIS_YEAR}, peak ${peak[1]} in ${peak[0]}, ${med2100} in 2100 (low ${at2100(variants.low)}, high ${at2100(variants.high)})`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
