/**
 * Readers shared by the builds whose figures were moved, on 1 January 2027, to
 * publishers that let a site with memberships and adverts use them. What was
 * replaced, and why:
 *
 *   SIPRI                 its terms ask sites that earn from adverts for a paid
 *                         licence (military spending)
 *   IMF                   asks to be written to before any commercial reuse
 *                         (outlooks, debt, spending by function, commodities)
 *   UNODC's own portal    the UN's general terms, for non-commercial use
 *   World Prison Brief,   no licence found that says yes plainly
 *   Pacific Community
 *
 * Crime, courts and prisons are read by open-crime-lib.cjs.
 *
 * What is read instead, and the licence each publisher states:
 *
 *   CIA World Factbook            public domain; the factbook.json mirror, in
 *                                 two editions: November 2020 and the last,
 *                                 January 2026
 *   World Bank                    CC BY 4.0: the Development Indicators, the
 *                                 Macro Poverty Outlook, Global Economic
 *                                 Prospects and the Cross-Country Database of
 *                                 Fiscal Space - each series' own record says so
 *   OECD Economic Outlook         free for any use, with credit
 *   Eurostat                      "commercial or non-commercial purposes",
 *                                 with the source acknowledged
 *   Taiwan's statistics office    Open Government Data License 1.0, "any
 *                                 purpose", with attribution
 *
 * Every response is kept in the system's temporary folder for the day, so the
 * builds that share a source read it once.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, execSync } = require("child_process");

const UA = "commonsphere-data-build/1.0 (+https://commonsphere.vercel.app)";
const TODAY = new Date().toISOString().slice(0, 10);
const CACHE = path.join(os.tmpdir(), "commonsphere-open", TODAY);
fs.mkdirSync(CACHE, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A response's text, from the day's copy when there is one. Three tries, then curl, then it gives up. */
async function get(url, name, { headers = {} } = {}) {
  const at = path.join(CACHE, name);
  if (fs.existsSync(at)) return fs.readFileSync(at, "utf8");
  let why = "";
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(2500 * i);
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, ...headers }, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      fs.writeFileSync(at, text);
      return text;
    } catch (e) {
      why = e.message;
    }
  }
  try {
    const text = execFileSync("curl", ["-sSfL", "-m", "90", "-A", UA, ...Object.entries(headers).flatMap(([k, v]) => ["-H", `${k}: ${v}`]), url], { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
    fs.writeFileSync(at, text);
    return text;
  } catch {
    throw new Error(`${url}: ${why}`);
  }
}

/** Work done a few at a time, in order. */
async function pool(items, n, job) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await job(items[k], k); } }));
  return out;
}

// ── The site's own places ─────────────────────────────────────────────────

/** A data file of the site's, bundled and read. */
function siteData(file) {
  const bundle = path.join(CACHE, path.basename(file).replace(/\.ts$/, `-${process.pid}.cjs`));
  execSync(`node node_modules/esbuild/bin/esbuild ${file} --bundle --format=cjs --platform=node --alias:@=./src --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  const m = require(bundle);
  fs.rmSync(bundle, { force: true });
  return m;
}

// ── World Bank ────────────────────────────────────────────────────────────

/** Every economy's yearly values of an indicator: ISO3 (or a group's code) → year → value. */
async function worldBank(code, from = 1990) {
  const j = JSON.parse(await get(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=32000&date=${from}:${new Date().getFullYear()}`, `wb-${code}-${from}.json`));
  if (!Array.isArray(j) || !j[1]) throw new Error(`World Bank ${code}: no data`);
  if (j[0].pages > 1) throw new Error(`World Bank ${code}: more than one page`);
  const out = {};
  for (const r of j[1]) if (r.value !== null && Number.isFinite(r.value) && r.countryiso3code) (out[r.countryiso3code] ??= {})[Number(r.date)] = r.value;
  return out;
}

/** The Bank's economies: ISO2, ISO3, its region and its income group. */
async function economies() {
  const list = JSON.parse(await get("https://api.worldbank.org/v2/country?format=json&per_page=400", "wb-countries.json"))[1];
  return list.filter((c) => c.region?.id && c.region.id !== "NA").map((c) => ({ iso2: c.iso2Code, iso3: c.id, name: c.name, region: c.region.id, income: c.incomeLevel?.id }));
}

/** A series of the World Bank's Data360, every page of it, with its rows as published. */
async function data360(db, indicator, query = "") {
  const one = async (skip) => JSON.parse(await get(`https://data360api.worldbank.org/data360/data?DATABASE_ID=${db}&INDICATOR=${indicator}${query}&skip=${skip}`, `d360-${db}-${indicator}-${query.replace(/[^A-Za-z0-9]+/g, "_")}-${skip}.json`));
  const first = await one(0);
  const size = first.value?.length || 0;
  if (!size) throw new Error(`Data360 ${db} ${indicator}: no rows`);
  const skips = [];
  for (let s = size; s < first.count; s += size) skips.push(s);
  const rest = await pool(skips, 6, one);
  const rows = [first, ...rest].flatMap((p) => p.value);
  if (rows.length !== first.count) throw new Error(`Data360 ${db} ${indicator}: ${rows.length} rows of ${first.count}`);
  return rows;
}

// ── CIA World Factbook ────────────────────────────────────────────────────

const EDITIONS = {
  2020: { sha: "24b4d8dbbd4072d90af2d10e15587f85d6165285", name: "November 2020" },
  2026: { sha: "master", name: "January 2026" },
};
/** Entries whose internet country code is not the site's code, or that share one. */
const FACTBOOK_PATH = { GB: "europe/uk", XK: "europe/kv", EH: "africa/wi" };
const FACTBOOK_SOURCE = { label: "CIA World Factbook, final edition (January 2026; public domain)", url: "https://github.com/factbook/factbook.json" };

/** One edition, by ISO 3166-1 alpha-2. */
async function factbook(edition) {
  const { sha } = EDITIONS[edition];
  const tree = JSON.parse(await get(`https://api.github.com/repos/factbook/factbook.json/git/trees/${sha}?recursive=1`, `fb-${edition}-tree.json`));
  const files = tree.tree.filter((x) => /^[a-z-]+\/[a-z]{2}\.json$/.test(x.path)).map((x) => x.path);
  const entries = await pool(files, 20, async (f) => [f.replace(/\.json$/, ""), JSON.parse(await get(`https://raw.githubusercontent.com/factbook/factbook.json/${sha}/${f}`, `fb-${edition}-${f.replace("/", "__")}`))]);
  const byPath = new Map(entries);
  const seen = {};
  for (const [p, j] of entries) {
    const m = /\.([a-z]{2})\b/.exec(j.Communications?.["Internet country code"]?.text ?? "");
    if (m) (seen[m[1].toUpperCase() === "UK" ? "GB" : m[1].toUpperCase()] ??= []).push(p);
  }
  const out = {};
  for (const [code, ps] of Object.entries(seen)) if (ps.length === 1) out[code] = byPath.get(ps[0]);
  for (const [code, p] of Object.entries(FACTBOOK_PATH)) if (byPath.has(p)) out[code] = byPath.get(p);
  return out;
}

const plain = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&mdash;/g, " - ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

/**
 * Yearly shares the Factbook writes as "3.2% of GDP (2024 est.)": year → value.
 * The 2020 edition runs its years together in one text; the last gives each its
 * own. A figure with no year, or one that is not a plain share, is not read.
 */
function factbookShares(entry) {
  const out = {};
  if (!entry) return out;
  for (const v of Object.values(entry)) {
    const text = plain(v?.text ?? v);
    for (const m of text.matchAll(/(\d+(?:\.\d+)?)% of GDP \((?:FY)?(\d{4})(?:\/\d+)?(?: est\.)?\)/g)) out[Number(m[2])] ??= Number(m[1]);
  }
  return out;
}

// ── OECD Economic Outlook ─────────────────────────────────────────────────

/** The newest Economic Outlook: measure → area (ISO3, or the OECD's own code for a group) → year → value, and its number. */
async function oecdOutlook(measures, from = 1990) {
  const flows = await get("https://sdmx.oecd.org/public/rest/dataflow/OECD.ECO.MAD/DSD_EO@DF_EO/latest", "oecd-eo-flow.xml");
  const number = /Economic Outlook No (\d+)/.exec(flows)?.[1];
  if (!number) throw new Error("OECD: no edition of the Economic Outlook");
  const csv = await get(
    `https://sdmx.oecd.org/public/rest/data/OECD.ECO.MAD,DSD_EO@DF_EO,/.${measures.join("+")}.A?startPeriod=${from}&dimensionAtObservation=AllDimensions`,
    `oecd-eo-${measures.join("-")}-${from}.csv`,
    { headers: { Accept: "application/vnd.sdmx.data+csv" } },
  );
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const at = Object.fromEntries(head.split(",").map((h, i) => [h, i]));
  const out = {};
  for (const l of lines) {
    const r = l.split(",");
    const v = Number(r[at.OBS_VALUE]);
    if (r[at.OBS_VALUE] === "" || !Number.isFinite(v)) continue;
    ((out[r[at.MEASURE]] ??= {})[r[at.REF_AREA]] ??= {})[Number(r[at.TIME_PERIOD])] = v;
  }
  for (const m of measures) if (!out[m]) throw new Error(`OECD: nothing for ${m}`);
  return { number: Number(number), data: out };
}

// ── Taiwan's statistics office ────────────────────────────────────────────

const TAIWAN_SOURCE = { label: "Taiwan DGBAS — National Accounts, principal figures", url: "https://eng.stat.gov.tw/cp.aspx?n=2334" };

/**
 * Taiwan's yearly principal figures as its statistics office publishes them:
 * people, growth, and GDP in US dollars, whole and per person. A year marked
 * "(f)" is its own forecast.
 */
async function taiwan() {
  const page = await get("https://eng.stat.gov.tw/cp.aspx?n=2334", "tw-page.html");
  const href = /href="(https:\/\/ws\.dgbas\.gov\.tw\/[^"]+\/table_eng\(\d+\)\.ods)"/.exec(page)?.[1];
  if (!href) throw new Error("DGBAS: the principal figures table is not on its page");
  const at = path.join(CACHE, "tw-principal.ods");
  if (!fs.existsSync(at)) execFileSync("curl", ["-sSfL", "-m", "60", "-A", UA, "-o", at, href]);
  const xml = execFileSync("unzip", ["-p", at, "content.xml"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = {};
  for (const row of xml.split(/<table:table-row\b/).slice(1)) {
    const cells = [];
    for (const m of row.matchAll(/<table:table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-cell>)/g)) cells.push(plain(m[2] ?? ""));
    const y = /^(\d{4})(?:\((r|f|p)\))?$/.exec(cells[0] ?? "");
    if (!y || cells.length < 8) continue;
    const n = (i) => Number(String(cells[i]).replace(/,/g, ""));
    out[y[1]] ??= { people: n(1), growth: n(3), gdp: n(5) * 1e6, perPerson: n(7), forecast: y[2] === "f" };
  }
  const z = out[2024];
  if (!z || z.people < 22e6 || z.people > 25e6 || z.gdp < 7e11 || z.gdp > 9e11 || z.perPerson < 30000 || z.perPerson > 40000) throw new Error(`DGBAS: 2024 reads ${JSON.stringify(z)}`);
  return out;
}

// ── How economies stand, and what is projected for them ───────────────────

/**
 * The Asian Development Bank's Key Indicators Database, which may be used commercially with this credit (kidb.adb.org/terms).
 * For Taiwan and the Pacific states the World Bank leaves something out for. It answers twenty requests a minute, so they are
 * sent one at a time, well apart. One economy's table as { INDICATOR: { year: value } }.
 */
const ADB_SOURCE = { label: `Asian Development Bank — Key Indicators Database Online, accessed ${new Date(TODAY + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`, url: "https://kidb.adb.org" };
let adbTurn = Promise.resolve();
function adb(flow, code) {
  const name = `adb-${flow}-${code}.xml`;
  const ask = async () => {
    const had = fs.existsSync(path.join(CACHE, name));
    const xml = await get(`https://kidb.adb.org/api/v5/sdmx/data/ADB,${flow}/A..${code}?startPeriod=2000`, name);
    if (!had) await sleep(3300);
    const out = {};
    for (const s of xml.matchAll(/<Series ([^>]*)>([\s\S]*?)<\/Series>/g)) {
      const at = (k) => new RegExp(`\\b${k}="([^"]*)"`).exec(s[1])?.[1];
      const times = 10 ** Number(at("UNIT_MULT") || 0);
      for (const o of s[2].matchAll(/<Obs ([^>]*?)\/?>/g)) {
        const y = Number(/TIME_PERIOD="(\d{4})"/.exec(o[1])?.[1]);
        const said = (/OBS_VALUE="([^"]*)"/.exec(o[1])?.[1] ?? "").trim();
        if (y && said !== "" && Number.isFinite(Number(said))) (out[at("INDICATOR")] ??= {})[y] = Number(said) * times;
      }
    }
    return out;
  };
  const answer = adbTurn.then(ask);
  adbTurn = answer.catch(() => {});
  return answer;
}

const OECD_MEMBERS = "AUS AUT BEL CAN CHE CHL COL CRI CZE DEU DNK ESP EST FIN FRA GBR GRC HUN IRL ISL ISR ITA JPN KOR LTU LUX LVA MEX NLD NOR NZL POL PRT SVK SVN SWE TUR USA".split(" ");

/** The newest edition of the World Bank's Macro Poverty Outlook: its code in the data, and its month. */
async function povertyOutlook() {
  const y = new Date().getFullYear();
  for (const [code, name] of [[`V_AM${y}`, `October ${y}`], [`V_SM${y}`, `April ${y}`], [`V_AM${y - 1}`, `October ${y - 1}`], [`V_SM${y - 1}`, `April ${y - 1}`]]) {
    const j = JSON.parse(await get(`https://data360api.worldbank.org/data360/data?DATABASE_ID=WB_MPO&INDICATOR=FPCPITOTLXN&VINTAGE=${code}&skip=0`, `mpo-edition-${code}.json`).catch(() => "{}"));
    if (j.count > 1000) return { code, name };
  }
  throw new Error("World Bank: no edition of the Macro Poverty Outlook");
}

/**
 * Every economy's output, growth, prices, public finances, current account and
 * unemployment: what happened, and what is projected.
 *
 * WHAT HAPPENED is the World Bank's for every economy, so that all stand on one
 * footing: its World Development Indicators, and for debt and the government's
 * balance its Cross-Country Database of Fiscal Space. Taiwan, which the Bank
 * leaves out, is from its own statistics office.
 *
 * WHAT IS PROJECTED is the OECD's Economic Outlook where it covers the economy,
 * else the World Bank's Macro Poverty Outlook and Global Economic Prospects. A
 * projection is joined to the record only where that outlook's figure for the
 * record's last year is close to it (CLOSE, below): where the two measure
 * differently - a debt counted at market prices, a year that ends in June - the
 * line would jump for no reason in the economy, so none is given.
 *
 * Returns { of(iso3, measure) -> { past, next, by } | null, sources, first, last }.
 */
const CLOSE = {
  gdp: (a, b) => Math.abs(a / b - 1) <= 0.03,
  growth: (a, b) => Math.abs(a - b) <= 1,
  inflation: (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.1),
  debt: (a, b) => Math.abs(a - b) <= 3,
  balance: (a, b) => Math.abs(a - b) <= 1,
  currentAccount: (a, b) => Math.abs(a - b) <= 1,
  unemployment: (a, b) => Math.abs(a - b) <= 1,
};

async function outlook() {
  const first = new Date(Date.now() - 31 * 864e5).getFullYear();
  const edition = await povertyOutlook();
  const V = `&VINTAGE=${edition.code}`;
  const [twPrices, twJobs] = [(await adb("DF_PRI", "TAP")).PCPI_PC_PP_PT, (await adb("DF_LFE", "TAP")).LUR_PT];
  const [gdp, growth, prices, ca, jobs, ccDebt, ccBalance, ccPrimary, eo, mGdp, mCpi, mDebt, mBal, mCa, mRev, mExp, gepText, tw] = await Promise.all([
    worldBank("NY.GDP.MKTP.CD"), worldBank("NY.GDP.MKTP.KD.ZG"), worldBank("FP.CPI.TOTL.ZG"), worldBank("BN.CAB.XOKA.GD.ZS"), worldBank("SL.UEM.TOTL.ZS"),
    data360("WB_CCDFS", "WB_CCDFS_GGDY"), data360("WB_CCDFS", "WB_CCDFS_FBY"), data360("WB_CCDFS", "WB_CCDFS_PBY"),
    oecdOutlook(["GDP", "EXCH", "GDPV_ANNPCT", "CPI_YTYPCT", "CPIH_YTYPCT", "GGFLQ", "NLGQ", "CBGDPR", "UNR", "YRGTQ", "YPGTQ"]),
    data360("WB_MPO", "NYGDPMKTP", `${V}&UNIT_MEASURE=USD`), data360("WB_MPO", "FPCPITOTLXN", V), data360("WB_MPO", "GGDBTTOTL", `${V}&UNIT_MEASURE=PT_GDP`),
    data360("WB_MPO", "GGBALOVRL", `${V}&UNIT_MEASURE=PT_GDP`), data360("WB_MPO", "BNCABFUND", `${V}&UNIT_MEASURE=PT_GDP`),
    data360("WB_MPO", "GGREVTOTL", `${V}&UNIT_MEASURE=USD`), data360("WB_MPO", "GGEXPTOTL", `${V}&UNIT_MEASURE=USD`),
    get("https://api.worldbank.org/v2/sources/27/country/all/series/NYGDPMKTPKDZ/time/all?format=json&per_page=5000", "gep.json"),
    taiwan(),
  ]);
  const table = (rows, keep = () => true, times = 1) => {
    const o = {};
    for (const r of rows) if (keep(r) && r.OBS_VALUE !== null && Number.isFinite(Number(r.OBS_VALUE))) (o[r.REF_AREA] ??= {})[Number(r.TIME_PERIOD)] = Number(r.OBS_VALUE) * times;
    return o;
  };
  // US dollars come in millions, at current and at constant prices: the current ones are wanted.
  const now = (r) => r.PRICE_BASIS === "C" || r.PRICE_BASIS === "V" || r.PRICE_BASIS === "_Z" || r.PRICE_BASIS == null;
  const usd = table(mGdp, (r) => r.PRICE_BASIS === "C", 1e6);
  const index = table(mCpi);
  const mInflation = {};
  for (const [c, s] of Object.entries(index)) for (const y of Object.keys(s).map(Number)) if (s[y - 1] > 0) (mInflation[c] ??= {})[y] = 100 * (s[y] / s[y - 1] - 1);
  const ofGdp = (t) => {
    const o = {};
    for (const [c, s] of Object.entries(t)) for (const [y, v] of Object.entries(s)) if (usd[c]?.[y]) (o[c] ??= {})[y] = (100 * v) / usd[c][y];
    return o;
  };
  const gepJson = JSON.parse(gepText);
  const gep = {};
  for (const r of gepJson.source.data) {
    const id = (k) => r.variable.find((v) => v.concept === k).id;
    if (r.value !== null) (gep[id("Country")] ??= {})[Number(id("Time"))] = r.value;
  }
  const gepMonth = new Date(`${gepJson.lastupdated}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const twOf = (k) => Object.fromEntries(Object.entries(tw).map(([y, r]) => [y, r[k]]).filter(([, v]) => Number.isFinite(v)));
  gdp.TWN = twOf("gdp");
  growth.TWN = twOf("growth");
  prices.TWN = twPrices;
  jobs.TWN = twJobs;
  const E = eo.data;
  // GDP in current US dollars: each economy's own money at the rate the OECD gives and assumes, in dollars a unit. (Its GDP_USD is
  // at the exchange rates of 2021 throughout, so it cannot follow a record in current dollars.)
  const oecdUsd = {};
  for (const [c, s] of Object.entries(E.GDP)) for (const [y, v] of Object.entries(s)) if (E.EXCH[c]?.[y]) (oecdUsd[c] ??= {})[y] = v * E.EXCH[c][y];
  const bank = { oecd: "oecd", mpo: "mpo", gep: "gep" };
  const M = {
    gdp: { past: gdp, next: [[bank.oecd, oecdUsd], [bank.mpo, usd]] },
    growth: { past: growth, next: [[bank.oecd, E.GDPV_ANNPCT], [bank.gep, gep]] },
    inflation: { past: prices, next: [[bank.oecd, E.CPI_YTYPCT], [bank.oecd, E.CPIH_YTYPCT], [bank.mpo, mInflation]] },
    debt: { past: table(ccDebt), next: [[bank.oecd, E.GGFLQ], [bank.mpo, table(mDebt)]] },
    balance: { past: table(ccBalance), next: [[bank.oecd, E.NLGQ], [bank.mpo, table(mBal)]] },
    currentAccount: { past: ca, next: [[bank.oecd, E.CBGDPR], [bank.mpo, table(mCa)]] },
    unemployment: { past: jobs, next: [[bank.oecd, E.UNR]] },
  };
  const pts = (s, from, to) => Object.entries(s ?? {}).map(([y, v]) => [Number(y), v]).filter(([y, v]) => y >= from && y <= to && Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
  const of = (iso3, k) => {
    const past = pts(M[k].past[iso3], 1990, first - 1);
    if (!past.length) return null;
    if (iso3 === "TWN") {
      const next = pts(M[k].past.TWN, first, first + 5);
      return { past, next, by: next.length ? "taiwan" : null };
    }
    const [y, v] = past[past.length - 1];
    if (y < first - 3) return { past, next: [], by: null };
    for (const [by, t] of M[k].next) {
      const s = t[iso3];
      if (s?.[y] === undefined || !CLOSE[k](s[y], v)) continue;
      const next = pts(s, y + 1, first + 5);
      if (next.some(([yy]) => yy >= first)) return { past, next, by };
    }
    return { past, next: [], by: null };
  };
  /** The latest year's revenue and spending of a government, % of GDP: the OECD's, else the World Bank's own amounts over its GDP. */
  const finances = (iso3) => {
    const lastOf = (s) => pts(s, first - 10, first - 1).pop();
    const primary = lastOf(table(ccPrimary)[iso3]);
    const o = E.YRGTQ[iso3] && E.YPGTQ[iso3] ? [lastOf(E.YRGTQ[iso3]), lastOf(E.YPGTQ[iso3]), "oecd"] : [lastOf(revenueOf[iso3]), lastOf(spendingOf[iso3]), "mpo"];
    return { revenue: o[0], expenditure: o[1], by: o[0] || o[1] ? o[2] : null, primaryBalance: primary };
  };
  const revenueOf = ofGdp(table(mRev, now, 1e6));
  const spendingOf = ofGdp(table(mExp, now, 1e6));
  /**
   * What governments owe together over what their economies make together: worked
   * out here, for the years in which those with both figures make up nine tenths
   * of the output of all asked about.
   */
  const debtTogether = (inIt, whole) => {
    const out = [];
    for (let y = 1990; y < first; y++) {
      let owed = 0, made = 0, n = 0;
      for (const [c, s] of Object.entries(M.debt.past)) {
        if (!inIt(c) || s[y] === undefined || !gdp[c]?.[y]) continue;
        owed += (s[y] * gdp[c][y]) / 100;
        made += gdp[c][y];
        n++;
      }
      const all = whole(y);
      if (all && made / all >= 0.9) out.push([y, (100 * owed) / made, n]);
    }
    return out;
  };
  const SOURCES = {
    wdi: { label: "World Bank — World Development Indicators", url: "https://data.worldbank.org/" },
    fiscal: { label: "World Bank — Cross-Country Database of Fiscal Space", url: "https://www.worldbank.org/en/research/brief/fiscal-space" },
    mpo: { label: `World Bank — Macro Poverty Outlook (${edition.name})`, url: "https://www.worldbank.org/en/publication/macro-poverty-outlook" },
    gep: { label: `World Bank — Global Economic Prospects (${gepMonth})`, url: "https://www.worldbank.org/en/publication/global-economic-prospects" },
    oecd: { label: `OECD — Economic Outlook ${eo.number}`, url: "https://www.oecd.org/en/publications/oecd-economic-outlook_16097408.html" },
    taiwan: TAIWAN_SOURCE,
    adb: ADB_SOURCE,
  };
  // The Macro Poverty Outlook's own figures for years gone, for the few economies the World Development Indicators leave a gap for.
  const real = table(mGdp, (r) => r.PRICE_BASIS === "K");
  const mGrowth = {};
  for (const [c, s] of Object.entries(real)) for (const y of Object.keys(s).map(Number)) if (s[y - 1] > 0) (mGrowth[c] ??= {})[y] = 100 * (s[y] / s[y - 1] - 1);
  return { mpo: { gdp: usd, growth: mGrowth, inflation: mInflation, debt: table(mDebt) }, debtOf: table(ccDebt), of, finances, debtTogether, eo: E, wb: { gdp, growth, prices }, sources: SOURCES, first, last: Math.max(...Object.keys(E.GDPV_ANNPCT.W).map(Number)), members: OECD_MEMBERS };
}

// ── Files the builds write into ───────────────────────────────────────────

/**
 * One entry of a generated file, replaced in place: the line `  "id": {…},`.
 * For figures whose source changed while the rest of the file did not; the
 * file's own build writes the same entry when it is next run. null takes the
 * entry out.
 */
function setEntry(file, id, value) {
  const at = path.join(__dirname, file);
  const t = fs.readFileSync(at, "utf8");
  const re = new RegExp(`^  "${id}": .*$\\r?\\n`, "m");
  if (!re.test(t)) {
    if (value === null) return false;
    throw new Error(`${file} has no "${id}"`);
  }
  fs.writeFileSync(at, t.replace(re, () => (value === null ? "" : `  ${JSON.stringify(id)}: ${JSON.stringify(value)},\n`)));
  return true;
}

/** One entry of a generated file as it stands: what a build that does not make that figure itself writes back unchanged. */
function entry(file, id) {
  const m = new RegExp(`^  "${id}": (\\{.*\\}),?\\r?$`, "m").exec(fs.readFileSync(path.join(__dirname, file), "utf8"));
  if (!m) throw new Error(`${file} has no "${id}"`);
  return JSON.parse(m[1]);
}

module.exports = { entry, outlook, CACHE, TODAY, UA, get, pool, siteData, worldBank, economies, data360, factbook, factbookShares, FACTBOOK_SOURCE, plain, oecdOutlook, taiwan, TAIWAN_SOURCE, adb, ADB_SOURCE, setEntry };
