/**
 * Builds src/data/economyIndicators.ts — the headline figures on each economy,
 * from the World Bank, each carrying the year it is for.
 *
 * The same problem as countriesData, in milder form: audit-economies.cjs
 * matched 72 of 76 GDP figures and 75 of 76 growth rates to a year one of
 * these bodies published, so the numbers were real but spread across 2018 to
 * 2025 with nothing saying which.
 *
 * Debt comes from the IMF, not the World Bank. General government gross debt
 * as a share of GDP is the IMF's series; the World Bank's central-government
 * debt is a narrower measure, and mixing the two would put a definitional
 * difference on the page as though it were a change in the figure.
 *
 * Taiwan is in neither, so it keeps what it had and is reported at the end.
 *
 *   node build-economy-indicators.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const L = require("./open-figures-lib.cjs");

const OUT = path.join(__dirname, "src/data/economyIndicators.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-econ-indicators");
fs.mkdirSync(CACHE, { recursive: true });

/** Where the site's name differs from the World Bank's. null = not covered. */
const ALIAS = {
  "United States": "USA", "South Korea": "KOR", Russia: "RUS", Turkey: "TUR",
  Egypt: "EGY", Iran: "IRN", Venezuela: "VEN", Vietnam: "VNM", Slovakia: "SVK",
  "Hong Kong": "HKG", "European Union": "EUU", Czechia: "CZE", Taiwan: "TWN",
};

const WB = {
  // Four significant figures rather than three decimals of a trillion: the
  // smallest economies (Tuvalu, Nauru) are tens of millions of dollars, which
  // three decimals would round to zero.
  gdpTrillions: { code: "NY.GDP.MKTP.CD", conv: (v) => Number((v / 1e12).toPrecision(4)) },
  gdpPerCapita: { code: "NY.GDP.PCAP.CD", conv: (v) => Math.round(v) },
  gdpGrowthRate: { code: "NY.GDP.MKTP.KD.ZG", conv: (v) => round(v, 1) },
  inflationRate: { code: "FP.CPI.TOTL.ZG", conv: (v) => round(v, 1) },
  unemploymentRate: { code: "SL.UEM.TOTL.ZS", conv: (v) => round(v, 1) },
  // FDI net inflows, in billions to three significant figures (a micro-state's
  // is hundreds of thousands). Replaces hand-written figures, three of which
  // were placeholder zeros.
  fdiInflowBillions: { code: "BX.KLT.DINV.CD.WD", conv: (v) => Number((v / 1e9).toPrecision(3)) },
};

const round = (v, dp) => Number(v.toFixed(dp));

function loadEconomies() {
  const bundle = path.join(CACHE, "economiesData.cjs");
  execSync(
    `npx esbuild src/data/economiesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`,
    { cwd: __dirname, stdio: "inherit" },
  );
  delete require.cache[bundle];
  return require(bundle).economiesData;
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
    const id = row.countryiso3code || row.country.id;
    if (!id) continue;
    if (!out[id] || +row.date > +out[id].year) out[id] = { v: row.value, year: String(row.date) };
  }
  fs.writeFileSync(at, JSON.stringify(out));
  return out;
}

/** The World Bank's general government gross debt, percent of GDP, and Taiwan's own figures, which the Bank has none of. */
async function others() {
  const O = await L.outlook();
  const debt = {};
  for (const iso of Object.keys(O.debtOf)) {
    const p = O.of(iso, "debt")?.past.filter(([y]) => y >= O.first - 8).pop();
    if (p) debt[iso] = { v: round(p[1], 1), year: String(p[0]) };
  }
  const tw = await L.taiwan();
  const y = O.first - 1;
  const last = (k) => O.of("TWN", k).past.filter(([yy]) => yy <= y).pop();
  const taiwan = {
    gdpTrillions: { v: round(tw[y].gdp / 1e12, 3), year: String(y), s: "taiwan" },
    gdpPerCapita: { v: Math.round(tw[y].perPerson), year: String(y), s: "taiwan" },
    gdpGrowthRate: { v: round(tw[y].growth, 1), year: String(y), s: "taiwan" },
    inflationRate: { v: round(last("inflation")[1], 1), year: String(last("inflation")[0]), s: "adb" },
    unemploymentRate: { v: round(last("unemployment")[1], 1), year: String(last("unemployment")[0]), s: "adb" },
  };
  const trend = [y - 3, y - 2, y - 1, y].map((yy) => ({ year: String(yy), gdp: round(tw[yy].gdp / 1e12, 3), growth: round(tw[yy].growth, 1), inflation: round(Object.fromEntries(O.of("TWN", "inflation").past)[yy], 1) }));
  return { debt, taiwan, trend, sources: O.sources };
}
/** --debt keeps the World Bank's headline figures as the file has them and brings in only its debt and Taiwan's. */
const ONLY_DEBT = process.argv.includes("--debt");

(async () => {
  const economies = loadEconomies();
  const cRes = await fetch("https://api.worldbank.org/v2/country?format=json&per_page=500", { headers: { "User-Agent": UA } });
  const cJson = await cRes.json();
  const byName = new Map();
  for (const c of cJson[1] || []) byName.set(c.name.toLowerCase(), c.id);

  const series = {};
  const held = ONLY_DEBT ? L.siteData("src/data/economyIndicators.ts") : null;
  if (!held) for (const [f, spec] of Object.entries(WB)) series[f] = await latest(spec.code);
  const { debt, taiwan, trend, sources } = await others();

  const rows = [];
  const yearTally = {};
  const uncovered = [];
  let fields = 0, moved = 0;
  const bigMoves = [];

  for (const e of economies) {
    // Generated economies (economiesMore.ts) carry their own iso3.
    const code = e.iso3 ?? (ALIAS[e.name] !== undefined ? ALIAS[e.name] : byName.get(e.name.toLowerCase()));
    if (!code) { uncovered.push(e.name); continue; }
    const parts = [];
    const add = (field, hit) => {
      if (!hit || !Number.isFinite(hit.v)) return;
      parts.push(`${field}: { v: ${hit.v}, y: "${hit.year}"${hit.s ? `, s: "${hit.s}"` : ""} }`);
      yearTally[hit.year] = (yearTally[hit.year] || 0) + 1;
      fields++;
      const before = e[field];
      if (typeof before === "number" && Number.isFinite(before) && before !== 0) {
        const rel = Math.abs(hit.v - before) / Math.abs(before);
        if (rel >= 0.005) {
          moved++;
          if (rel > 0.5) bigMoves.push({ name: e.name, field, before, after: hit.v, year: hit.year, rel });
        }
      }
    };
    for (const [f, spec] of Object.entries(WB)) {
      if (e.id === "taiwan-eco") { add(f, taiwan[f]); continue; }
      if (held) {
        const was = held.ECONOMY_INDICATORS[e.id]?.[f];
        add(f, was ? { v: was.v, year: was.y } : null);
        continue;
      }
      const hit = series[f][code];
      add(f, hit ? { v: spec.conv(hit.v), year: hit.year } : null);
    }
    add("debtToGDPRatio", debt[code] && { ...debt[code], s: "debt" });
    if (parts.length) rows.push(`  "${e.id}": { ${parts.join(", ")} },`);
  }

  const years = Object.entries(yearTally).sort((a, b) => b[1] - a[1]);
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    OUT,
    `/**
 * Headline figures per economy, each with the year it is for.
 *
 * GENERATED by build-economy-indicators.cjs on ${today} — do not edit by hand;
 * change the script and re-run it.
 *
 * GDP, GDP per capita, growth, inflation and unemployment are the World Bank's
 * most recent year for that economy, except Taiwan's, which the Bank has no
 * figures of: its own statistics office's, and the ADB's for prices and jobs.
 * Debt is general government gross debt as a share of GDP, from the World
 * Bank's Cross-Country Database of Fiscal Space: every level of government,
 * so wider than a central government's alone.
 *
 * Keyed by the economy id used in economiesData.ts. An economy neither body
 * covers has no entry and keeps the figure it had.
 */
export const ECONOMY_INDICATORS_SOURCE = {
  worldBank: { label: "World Bank — World Development Indicators", url: "https://data.worldbank.org/" },
  debt: ${JSON.stringify(sources.fiscal)},
  taiwan: ${JSON.stringify(sources.taiwan)},
  adb: ${JSON.stringify(sources.adb)},
  retrieved: "${held ? held.ECONOMY_INDICATORS_SOURCE.retrieved : today}",
};

/** Taiwan's last four years, GDP in trillions of US dollars: its statistics office's, and the ADB's for inflation. */
export const TAIWAN_TREND: { year: string; gdp: number; growth: number; inflation: number }[] = ${JSON.stringify(trend)};

/** A figure and the year it is for. */
export type MeasuredEconomy = { v: number; y: string; /** Whose it is, where it is not the World Bank's indicators. */ s?: "debt" | "taiwan" | "adb" };

export type EconomyIndicators = Partial<{
${[...Object.keys(WB), "debtToGDPRatio"].map((f) => `  ${f}: MeasuredEconomy;`).join("\n")}
}>;

export const ECONOMY_INDICATORS: Record<string, EconomyIndicators> = {
${rows.join("\n")}
};
`,
  );

  console.log(`wrote ${path.relative(__dirname, OUT)}: ${rows.length} economies, ${fields} figures`);
  console.log("  years: " + years.slice(0, 8).map(([y, n]) => `${y}=${n}`).join("  "));
  console.log(`  figures that moved by 0.5% or more: ${moved}`);
  if (uncovered.length) console.log(`  not covered by either body (keeping their own figures): ${uncovered.join(", ")}`);
  if (bigMoves.length) {
    bigMoves.sort((a, b) => b.rel - a.rel);
    console.log("\n  largest moves — worth an eye:");
    for (const m of bigMoves.slice(0, 12))
      console.log(`    ${m.name.padEnd(20)} ${m.field.padEnd(18)} ${String(m.before).padStart(10)} -> ${String(m.after).padStart(10)} (${m.year})`);
    if (bigMoves.length > 12) console.log(`    ... and ${bigMoves.length - 12} more`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
