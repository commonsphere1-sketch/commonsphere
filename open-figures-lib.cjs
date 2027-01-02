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

module.exports = { entry, CACHE, TODAY, UA, get, pool, siteData, worldBank, economies, data360, factbook, factbookShares, FACTBOOK_SOURCE, plain, oecdOutlook, taiwan, TAIWAN_SOURCE, setEntry };
