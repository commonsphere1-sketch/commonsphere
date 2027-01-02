/**
 * Builds src/data/economyDetails.ts — the three detail sections of an
 * economy's window: inflation, deficits and tariffs.
 *
 * The window had a figure for inflation and one for debt, a five-year chart,
 * and nothing on what a government borrows each year or what it charges at
 * its border. These are the published series behind each, with the
 * publisher's own description of what it measures:
 *
 *   World Bank, WDI          inflation (consumer prices) and the current
 *                            account balance as a share of GDP, from 1990
 *   World Bank, Cross-       general government's balance, its balance before
 *     Country Database of    interest and its gross debt, as a share of GDP,
 *     Fiscal Space           from 1990
 *   OECD Economic Outlook    what is projected from this year on, joined to
 *   World Bank Macro         the record only where the two agree for the
 *     Poverty Outlook        record's last year (open-figures-lib.cjs); and
 *                            the latest year's revenue and spending
 *   ADB Key Indicators       Taiwan's prices
 *   World Bank, World        tariff rates - applied and most-favoured-nation,
 *     Development            weighted and simple means, on manufactured and
 *     Indicators             on primary products - and customs duties as a
 *                            share of tax revenue, from 1990 (the Bank's
 *                            series, from UNCTAD's TRAINS and the WTO)
 *
 * Nothing is computed beyond rounding. A year a publisher gives no figure
 * for is null, not filled in. The tariff series end where the World Bank's
 * do, a year or more behind: tariffs raised or cut since are not in them,
 * and the page says so.
 *
 *   node build-economy-details.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const OUT = path.join(__dirname, "src/data/economyDetails.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-economy-details");
fs.mkdirSync(CACHE, { recursive: true });
const THIS_YEAR = new Date().getFullYear();
const FROM = 1990;

const L = require("./open-figures-lib.cjs");
/** The yearly series kept, by the name the page uses. */
const KEPT = ["inflation", "balance", "debt", "currentAccount"];
/** The World Bank's tariff series: the first is kept year by year, the rest for the latest year. */
const TARIFF_SERIES = "TM.TAX.MRCH.WM.AR.ZS";
const TARIFF_LATEST = {
  simple: "TM.TAX.MRCH.SM.AR.ZS",
  mfn: "TM.TAX.MRCH.WM.FN.ZS",
  manufactures: "TM.TAX.MANF.WM.AR.ZS",
  primary: "TM.TAX.TCOM.WM.AR.ZS",
  dutiesOfTax: "GC.TAX.IMPT.ZS",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url, name) {
  const at = path.join(CACHE, name);
  if (!fs.existsSync(at)) {
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        fs.writeFileSync(at, await res.text());
        break;
      } catch (e) {
        if (i === 4) throw new Error(`${url}: ${e.message}`);
        await sleep(2500 * (i + 1));
      }
    }
  }
  return JSON.parse(fs.readFileSync(at, "utf8"));
}
const round = (v, dp) => Number(Number(v).toFixed(dp));
const plain = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

function load(file, name) {
  const bundle = path.join(CACHE, name + ".cjs");
  execSync(`npx esbuild ${file} --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  delete require.cache[bundle];
  return require(bundle);
}

(async () => {
  const economies = load("src/data/economiesData.ts", "economiesData").economiesData;
  const ISO3 = load("src/data/resourceRents.ts", "resourceRents").ECONOMY_ISO3;
  // The World Bank gives Taiwan no code, so that list leaves it out; its prices are the ADB's (open-figures-lib.cjs).
  const iso3Of = (e) => e.iso3 ?? ISO3[e.id] ?? (e.id === "taiwan-eco" ? "TWN" : null);

  // ── The record and the outlooks ──
  const O = await L.outlook();
  const firstProjected = O.first;
  /** A measure from FROM as [first year, values], null where nothing is published; null if there are not three years of it. */
  const series = (k, iso) => {
    const r = O.of(iso, k);
    if (!r) return null;
    const s = Object.fromEntries([...r.past, ...r.next]);
    const years = Object.keys(s).map(Number).filter((y) => y >= FROM);
    if (years.length < 3) return null;
    const first = Math.min(...years), last = Math.max(...years);
    const out = [];
    for (let y = first; y <= last; y++) out.push(s[y] == null ? null : round(s[y], 1));
    return { s: [first, out], by: r.by };
  };

  // ── World Bank tariffs ──
  const wb = async (code) => {
    const j = await json(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&date=${FROM}:${THIS_YEAR}`, `wb-${code}.json`);
    if (j[0].pages !== 1) throw new Error(`World Bank ${code}: more than one page`);
    const by = {};
    for (const r of j[1]) if (r.value != null && r.countryiso3code) (by[r.countryiso3code] ||= {})[Number(r.date)] = r.value;
    return by;
  };
  const wbAbout = async (code) => {
    const j = await json(`https://api.worldbank.org/v2/indicator/${code}?format=json`, `wb-about-${code}.json`);
    const i = j[1]?.[0];
    if (!i?.sourceNote) throw new Error(`World Bank: no description for ${code}`);
    return { label: plain(i.name), text: plain(i.sourceNote), org: plain(i.sourceOrganization) };
  };
  const tariff = await wb(TARIFF_SERIES);
  const tariffLatest = {};
  for (const [k, code] of Object.entries(TARIFF_LATEST)) tariffLatest[k] = await wb(code);
  const wbSeries = (by, iso) => {
    const s = by[iso];
    if (!s) return null;
    const years = Object.keys(s).map(Number);
    if (years.length < 3) return null;
    const first = Math.min(...years), last = Math.max(...years);
    const out = [];
    for (let y = first; y <= last; y++) out.push(s[y] == null ? null : round(s[y], 2));
    return [first, out];
  };
  const wbLatest = (by, iso) => {
    const s = by[iso];
    if (!s) return null;
    const y = Math.max(...Object.keys(s).map(Number));
    return [y, round(s[y], 2)];
  };

  // ── Each economy ──
  const out = {};
  for (const e of economies) {
    const iso = iso3Of(e);
    if (!iso) continue;
    const d = {};
    const by = {};
    const put = (k, v) => {
      if (v) d[k] = v;
    };
    for (const k of KEPT) {
      const r = series(k, iso);
      if (!r) continue;
      d[k] = r.s;
      if (r.by) by[k] = r.by;
    }
    const f = O.finances(iso);
    for (const k of ["revenue", "expenditure", "primaryBalance"]) if (f[k]) d[k] = [f[k][0], round(f[k][1], 1)];
    if (f.by) by.finances = f.by;
    put("tariff", wbSeries(tariff, iso));
    for (const k of Object.keys(TARIFF_LATEST)) put(k === "dutiesOfTax" ? k : "tariff" + k[0].toUpperCase() + k.slice(1), wbLatest(tariffLatest[k], iso));
    if (Object.keys(d).length) out[e.id] = Object.keys(by).length ? { ...d, by } : d;
  }
  const n = (k) => Object.values(out).filter((d) => d[k]).length;
  if (n("inflation") < 150 || n("balance") < 150 || n("tariff") < 120) throw new Error(`only ${n("inflation")} economies with inflation, ${n("balance")} with a balance, ${n("tariff")} with tariffs`);

  // The World Bank publishes no world aggregate of the applied tariff, so the world is given for inflation alone.
  const world = { inflation: series("inflation", "WLD")?.s };
  if (!world.inflation) throw new Error("World Bank: no world series for inflation");
  const us = out["usa-eco"];
  const usInfl = us?.inflation?.[1][2022 - us.inflation[0]];
  if (!(usInfl > 5 && usInfl < 12)) throw new Error(`US inflation for 2022 reads ${usInfl} - wrong series?`);

  const today = new Date().toISOString().slice(0, 10);
  const q = (v) => JSON.stringify(v);
  const aboutOut = {
    inflation: await wbAbout("FP.CPI.TOTL.ZG"),
    // The fiscal database gives these two a title and no description: this is what the measure is, in plain words.
    balance: { label: "General government balance, % of GDP", text: "What all levels of government together take in, less what they spend, in a year, as a share of the size of the economy. Below zero the government spent more than it took in and borrowed the difference; above zero it had some left over.", own: true },
    debt: { label: "General government gross debt, % of GDP", text: "What all levels of government together owe at the end of the year, as a share of the size of the economy. What they own, and could sell to repay it, is not taken off.", own: true },
    currentAccount: await wbAbout("BN.CAB.XOKA.GD.ZS"),
    tariff: await wbAbout(TARIFF_SERIES),
    tariffMfn: await wbAbout(TARIFF_LATEST.mfn),
  };
  fs.writeFileSync(
    OUT,
    `/**
 * An economy's inflation, deficits and tariffs: the published series behind
 * the three detail sections of its window.
 *
 * GENERATED by build-economy-details.cjs on ${today} — do not edit by hand;
 * change the script and re-run it.
 *
 * To ${firstProjected - 1} inflation, the government's balance, its debt and the
 * current account are the World Bank's record (Taiwan's prices, the ADB's).
 * From ${firstProjected} they are the projections of whoever "by" names for that
 * measure, joined only where its figure and the record's agree for the
 * record's last year; where no one's does, the series ends with the record.
 * Revenue and spending are the OECD's, or the World Bank's outlook's amounts
 * over its GDP. The tariff rates are the World Bank's. A year with no
 * published figure is null.
 */
export const ECONOMY_DETAILS_SOURCES = {
  record: ${q(O.sources.wdi)},
  fiscal: ${q(O.sources.fiscal)},
  oecd: ${q(O.sources.oecd)},
  mpo: ${q(O.sources.mpo)},
  adb: ${q(O.sources.adb)},
  tariffs: { label: "World Bank — World Development Indicators, tariff rates (UNCTAD TRAINS and WTO)", url: "https://data.worldbank.org/indicator/${TARIFF_SERIES}" },
  /** The first year whose figures are projections. */
  firstProjected: ${firstProjected},
  retrieved: "${today}",
};

/** What each measure is, in its publisher's own words; "own" where the publisher gives none and the words are the site's. */
export const ECONOMY_DETAILS_ABOUT: Record<"inflation" | "balance" | "debt" | "currentAccount" | "tariff" | "tariffMfn", { label: string; text: string; own?: boolean; org?: string }> = ${JSON.stringify(aboutOut, null, 2)};

/** A yearly series: the year of its first value, then a value a year, null where none is published. */
export type YearSeries = [from: number, values: (number | null)[]];
/** A figure and the year it is for. */
export type Dated = [year: number, value: number];

/** Who projects a measure: a key of ECONOMY_DETAILS_SOURCES. */
export type DetailOutlooker = "oecd" | "mpo";

export interface EconomyDetail {
  /** Whose projections a series runs on into; and, as "finances", whose the revenue and spending are. */
  by?: Partial<Record<"inflation" | "balance" | "debt" | "currentAccount" | "finances", DetailOutlooker>>;
  /** Consumer-price inflation, % a year. */
  inflation?: YearSeries;
  /** General government net lending (+) or borrowing (-), % of GDP. */
  balance?: YearSeries;
  /** General government gross debt, % of GDP. */
  debt?: YearSeries;
  /** Current account balance, % of GDP. */
  currentAccount?: YearSeries;
  /** Government revenue, expenditure and primary balance, % of GDP: the latest year that is not a projection. */
  revenue?: Dated;
  expenditure?: Dated;
  primaryBalance?: Dated;
  /** Tariff rate, applied, weighted mean, all products, %. */
  tariff?: YearSeries;
  /** The latest year of: the simple mean; the most-favoured-nation weighted mean; the applied weighted mean on manufactured and on primary products, %. */
  tariffSimple?: Dated;
  tariffMfn?: Dated;
  tariffManufactures?: Dated;
  tariffPrimary?: Dated;
  /** Customs and other import duties, % of tax revenue. */
  dutiesOfTax?: Dated;
}

/** The world's inflation, for reference: the World Bank's, the middle one of its economies. The World Bank publishes no world aggregate of the applied tariff. */
export const WORLD_DETAIL: { inflation: YearSeries } = ${q(world)};

/** Keyed by the economy id used in economiesData.ts. */
export const ECONOMY_DETAILS: Record<string, EconomyDetail> = {
${Object.entries(out).map(([id, d]) => `  ${q(id)}: ${q(d)},`).join("\n")}
};
`,
  );
  console.log(`wrote ${path.relative(__dirname, OUT)} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
  console.log(`  projections from ${firstProjected}: ${KEPT.map((k) => `${k} ${Object.values(out).filter((d) => d.by?.[k]).length}`).join(", ")}`);
  for (const k of ["inflation", "balance", "debt", "currentAccount", "revenue", "expenditure", "primaryBalance", "tariff", "tariffSimple", "tariffMfn", "tariffManufactures", "tariffPrimary", "dutiesOfTax"]) console.log(`  ${k.padEnd(20)} ${n(k)} of ${economies.length} economies`);
  const jp = out["japan-eco"];
  console.log("  Japan:", q({ inflation: jp.inflation[1].slice(-8), balance: jp.balance[1].slice(-8), tariff: jp.tariff && [jp.tariff[0], jp.tariff[1].slice(-4)], mfn: jp.tariffMfn, primary: jp.primaryBalance, revenue: jp.revenue, duties: jp.dutiesOfTax }));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
