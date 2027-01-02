/**
 * Builds src/data/commodityPrices.ts — a published monthly price for each of
 * the twelve commodities on the Economies page, with ten years of history.
 *
 * What this replaces. The resource cards carried a price and a percentage
 * change typed into the page under the heading "Aug 2026": gold at $2,341 an
 * ounce, copper at $9,280 a tonne, silver at $29.4. Nothing recorded where
 * they came from, and against the published averages for that month they were
 * far out - gold was $4,411, copper $14,326, silver $65.4. They are gone; the
 * cards and the detail window now read from this file.
 *
 * Sources. Each price is a monthly average in nominal US dollars, exactly as
 * its publisher gives it - nothing is converted into another unit:
 *
 *   World Bank Commodity      crude oil (Brent), natural gas (Henry Hub),
 *     Price Data ("Pink       coal (Australian thermal), iron ore, copper,
 *     Sheet"), monthly        aluminum, gold, silver, wheat (US hard red
 *                             winter) - and, as further benchmarks for the
 *                             same commodity, WTI and Dubai crude, European
 *                             and Japanese gas, South African coal and soft
 *                             red winter wheat
 *   US Energy Information   uranium: what the owners of US reactors paid for
 *     Administration        what was delivered to them in the year (Uranium
 *                           Marketing Annual Report, table S1b)
 *   US Geological Survey    lithium and rare earths: the average price of the
 *                           year (Mineral Commodity Summaries, data release)
 *
 * The last three are not in the Pink Sheet and have no monthly price that a
 * commercial site may publish - the IMF's and the price agencies' are not
 * open - so they are the two US agencies' yearly ones, which are. Their
 * months are years: "2025" where the others have "2025-08".
 *
 * The Pink Sheet's download address changes with each year's edition, so the
 * World Bank's commodity page is read to find the current file. What each
 * price is a price OF comes from the publishers' own series descriptions and
 * is carried into the file, because "the price of coal" means nothing until
 * it says which coal, where, and on what terms.
 *
 * The changes the page shows - on the month before, on a year before - are
 * worked out on the page from two of these published figures, and say which
 * two.
 *
 *   node build-commodity-prices.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { readXlsx } = require("./xlsx-lite.cjs");

const OUT = path.join(__dirname, "src/data/commodityPrices.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-commodities");
fs.mkdirSync(CACHE, { recursive: true });
/** Months of history kept: ten years and the month they are measured from. */
const MONTHS = 121;

const WB_PAGE = "https://www.worldbank.org/en/research/commodity-markets";
const EIA_PAGE = "https://www.eia.gov/uranium/marketing/summarytable1b.php";
const USGS_ITEM = "https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7";
const USGS_FILE = "MCS2026_Commodities_Data.csv";
const USGS_PAGE = "https://doi.org/10.3133/mcs2026";

/**
 * The page's commodities and the series that prices each. `benchmark` is the
 * short name the card prints; `about` finds the publisher's description of the
 * series; `also` are other published benchmarks for the same commodity.
 */
const WB_SERIES = {
  "Crude Oil": { col: "Crude oil, Brent", benchmark: "Brent", about: /^Crude oil, UK Brent/, also: [["Crude oil, WTI", "West Texas Intermediate"], ["Crude oil, Dubai", "Dubai"]] },
  "Natural Gas": { col: "Natural gas, US", benchmark: "Henry Hub, United States", about: /^Natural Gas \(U\.S\.\)/, also: [["Natural gas, Europe", "Europe"], ["Liquefied natural gas, Japan", "Japan, liquefied"]] },
  Coal: { col: "Coal, Australian", benchmark: "Australian thermal, Newcastle", about: /^Coal \(Australia\)/, also: [["Coal, South African", "South African thermal, Richards Bay"]] },
  "Iron Ore": { col: "Iron ore, cfr spot", benchmark: "62% iron fines, delivered to China", about: /^Iron ore \(any origin\)/ },
  Copper: { col: "Copper", benchmark: "London Metal Exchange, grade A", about: /^Copper \(LME\)/ },
  Aluminum: { col: "Aluminum", benchmark: "London Metal Exchange, high grade", about: /^Aluminum \(LME\)/ },
  Gold: { col: "Gold", benchmark: "Spot", about: /^Gold, spot/ },
  Silver: { col: "Silver", benchmark: "London fixing", about: /^Silver \(UK\)/ },
  Wheat: { col: "Wheat, US HRW", benchmark: "US hard red winter, Gulf export", about: /^Wheat \(U\.S\.\), no\. 2 hard red winter/, also: [["Wheat, US SRW", "US soft red winter"]] },
};
/** The USGS's rows: the chapter and how its price line starts, and others of the chapter's prices beside it. */
const USGS_SERIES = {
  Lithium: { chapter: "LITHIUM", line: /^Price, annual average-real, battery-grade lithium carbonate/, benchmark: "Lithium carbonate, battery grade", unit: "$/tonne", of: "dollars per metric ton" },
  "Rare Earth": {
    chapter: "RARE EARTHS",
    line: /^Price, average, dollars per kilogram: Neodymium-praseodymium/,
    benchmark: "Neodymium-praseodymium oxide, 99%",
    unit: "$/kg",
    of: "dollars per kilogram",
    also: [[/: Dysprosium oxide/, "Dysprosium oxide"], [/: Terbium oxide/, "Terbium oxide"], [/: Cerium oxide/, "Cerium oxide"]],
  },
};
/** The Pink Sheet's units, as the page prints them. A unit not listed here stops the build. */
const WB_UNITS = { "($/bbl)": "$/bbl", "($/mmbtu)": "$/MMBtu", "($/mt)": "$/tonne", "($/dmtu)": "$/dmtu", "($/troy oz)": "$/troy oz" };
const ORDER = ["Crude Oil", "Natural Gas", "Gold", "Coal", "Iron Ore", "Copper", "Lithium", "Wheat", "Rare Earth", "Uranium", "Aluminum", "Silver"];

function fetchTo(url, at, headers = []) {
  if (fs.existsSync(at)) return;
  try {
    execFileSync("curl", ["-sSfL", "-m", "300", "-A", UA, ...headers.flatMap((h) => ["-H", h]), "-o", at, url], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (e) {
    fs.rmSync(at, { force: true });
    throw new Error(`${url}: ${String(e.stderr || e.message).trim().split("\n")[0]}`);
  }
}

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/\s*\*+$/, "").trim();
/** As published, less the noise of binary fractions: 135.19999999999999 is 135.2. */
const tidy = (v) => (v >= 1000 ? Math.round(v) : v >= 100 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);

function worldBank() {
  const pageAt = path.join(CACHE, "wb-commodity-markets.html");
  fetchTo(WB_PAGE, pageAt);
  const url = (fs.readFileSync(pageAt, "utf8").match(/https:\/\/thedocs\.worldbank\.org\/[^"']*CMO-Historical-Data-Monthly\.xlsx/) || [])[0];
  if (!url) throw new Error("World Bank: no link to the monthly file on " + WB_PAGE);
  const at = path.join(CACHE, "CMO-Historical-Data-Monthly.xlsx");
  fetchTo(url, at);

  let prices = null, about = null;
  for (const sheet of readXlsx(at).sheets) {
    const { rows } = readXlsx(at, sheet);
    const second = clean(rows[1]?.[0]);
    if (/^monthly prices in nominal US dollars/i.test(second)) prices = rows;
    if (clean(rows[1]?.[0]) === "Series Description") about = rows;
  }
  if (!prices || !about) throw new Error("World Bank: the prices or descriptions sheet was not found");
  const updated = clean(prices.find((r) => /^Updated on /.test(clean(r[0])))?.[0]).replace(/^Updated on /, "");
  const h = prices.findIndex((r) => clean(r[1]) === "Crude oil, average");
  if (h < 0 || !/^\d{4}M\d{2}$/.test(clean(prices[h + 2]?.[0]))) throw new Error("World Bank: the price sheet's layout changed");
  const names = prices[h].map(clean), units = prices[h + 1].map(clean);
  const column = (name) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`World Bank: no column "${name}"`);
    if (!WB_UNITS[units[i]]) throw new Error(`World Bank: "${name}" is in ${units[i]}, a unit this script does not know`);
    const series = [];
    for (const r of prices.slice(h + 2)) {
      const m = clean(r[0]).match(/^(\d{4})M(\d{2})$/);
      const v = Number(r[i]);
      if (m && r[i] !== "" && r[i] != null && Number.isFinite(v)) series.push([`${m[1]}-${m[2]}`, tidy(v)]);
    }
    return { unit: WB_UNITS[units[i]], series };
  };
  const described = about.map((r) => clean(r[1])).filter(Boolean);
  const out = {};
  for (const [name, spec] of Object.entries(WB_SERIES)) {
    const { unit, series } = column(spec.col);
    const text = described.find((d) => spec.about.test(d));
    if (!text) throw new Error(`World Bank: no description for ${spec.col}`);
    out[name] = {
      benchmark: spec.benchmark,
      about: text,
      unit,
      source: "wb",
      series: series.slice(-MONTHS),
      also: (spec.also || []).map(([col, label]) => {
        const a = column(col);
        const [month, price] = a.series[a.series.length - 1];
        return { label, unit: a.unit, month, price };
      }),
    };
  }
  return { out, url, updated };
}

/** What US reactors' owners paid for uranium, by year of delivery. */
function uranium() {
  const at = path.join(CACHE, "eia-s1b.html");
  fetchTo(EIA_PAGE, at);
  const rows = [...fs.readFileSync(at, "utf8").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => clean(c[1].replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " "))));
  const head = rows.find((r) => /^Delivery year/i.test(r[0] || ""));
  const col = (re) => {
    const i = head ? head.findIndex((h) => re.test(h)) : -1;
    if (i < 0) throw new Error("EIA: no column " + re);
    return i;
  };
  const [all, spot, long] = [col(/^Total purchased/), col(/^Spot contracts/), col(/^Long-term contracts/)];
  const years = rows.filter((r) => /^20\d\d$/.test(r[0] || ""));
  const series = years.map((r) => [r[0], Number(r[all])]).filter(([, v]) => v > 0).slice(-11);
  const last = years[years.length - 1];
  return {
    benchmark: "Paid by US reactors, all contracts",
    about: "Uranium bought by the owners and operators of US civilian nuclear power reactors, all purchases, weighted-average price by year of delivery, dollars per pound U3O8 equivalent.",
    unit: "$/lb",
    source: "eia",
    yearly: true,
    series,
    also: [[spot, "Spot contracts"], [long, "Long-term contracts"]].filter(([i]) => Number(last[i]) > 0).map(([i, label]) => ({ label, unit: "$/lb", month: last[0], price: Number(last[i]) })),
  };
}

function csv(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  const h = rows.shift().map((x) => x.trim());
  return rows.filter((r) => r.length === h.length).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i].trim()])));
}

/** The USGS's prices: five years, the last of them its own estimate. */
function usgs() {
  const itemAt = path.join(CACHE, "usgs-item.json");
  fetchTo(USGS_ITEM + "?format=json", itemAt);
  const file = (JSON.parse(fs.readFileSync(itemAt, "utf8")).files || []).find((f) => f.name === USGS_FILE);
  if (!file) throw new Error("USGS: no file named " + USGS_FILE);
  const at = path.join(CACHE, USGS_FILE);
  fetchTo(file.url, at);
  const rows = csv(fs.readFileSync(at, "latin1")).filter((r) => r.Statistics === "Price");
  const out = {};
  for (const [name, spec] of Object.entries(USGS_SERIES)) {
    const mine = rows.filter((r) => r["MCS chapter"].replace(/ \((Heavy|Light)\)$/, "") === spec.chapter && r.Unit === spec.of);
    const read = (re) => mine.filter((r) => re.test(r.Statistics_detail)).map((r) => [r.Year, Number(r.Value.replace(/,/g, "")), r]).filter(([, v]) => v > 0).sort((a, b) => a[0] - b[0]);
    const found = read(spec.line);
    const years = new Set(found.map(([y]) => y));
    if (found.length < 5 || years.size !== found.length) throw new Error("USGS " + name + ": " + found.length + " prices for " + years.size + " years");
    const [lastYear, , last] = found[found.length - 1];
    const notes = last.Notes.replace(/^Estimated\. -- /, "").replace(/Ltd\.$/, "Ltd");
    out[name] = {
      benchmark: spec.benchmark,
      about: last.Statistics_detail.replace(/^Price, /, "").replace(/^./, (c) => c.toUpperCase()) + ". " + notes.replace(/\.?$/, ".") + (/^Estimated/.test(last.Notes) ? " " + lastYear + " is the USGS's estimate." : ""),
      unit: spec.unit,
      source: "usgs",
      yearly: true,
      series: found.map(([y, v]) => [y, v]),
      also: (spec.also || []).flatMap(([re, label]) => {
        const s = read(re);
        const r = s[s.length - 1];
        return r && r[0] === lastYear ? [{ label, unit: spec.unit, month: r[0], price: r[1] }] : [];
      }),
    };
  }
  return out;
}

(() => {
  const wb = worldBank();
  const all = { ...wb.out, Uranium: uranium(), ...usgs() };

  // Checks: every commodity is here with a long enough run that ends recently,
  // and two figures everyone knows the size of are the size they should be.
  const newest = new Date();
  const monthsAgo = (m) => (newest.getFullYear() - +m.slice(0, 4)) * 12 + (newest.getMonth() + 1 - +m.slice(5));
  for (const name of ORDER) {
    const p = all[name];
    if (!p) throw new Error(`${name}: no price series`);
    if (p.series.length < (p.yearly ? 5 : 100)) throw new Error(`${name}: only ${p.series.length} months`);
    const [last] = p.series[p.series.length - 1];
    if (p.yearly ? newest.getFullYear() - Number(last) > 2 : monthsAgo(last) > 4) throw new Error(`${name}: the latest month is ${last}`);
    if (p.series.some(([, v]) => !(v > 0))) throw new Error(`${name}: a price that is not above zero`);
  }
  const lastOf = (n) => all[n].series[all[n].series.length - 1][1];
  if (lastOf("Crude Oil") < 10 || lastOf("Crude Oil") > 300) throw new Error(`Brent at ${lastOf("Crude Oil")}: wrong series?`);
  if (lastOf("Gold") < 500 || lastOf("Gold") > 20000) throw new Error(`gold at ${lastOf("Gold")}: wrong series?`);

  const today = new Date().toISOString().slice(0, 10);
  const entry = (name) => {
    const p = all[name];
    return `  ${JSON.stringify(name)}: {
    benchmark: ${JSON.stringify(p.benchmark)},
    about: ${JSON.stringify(p.about)},
    unit: ${JSON.stringify(p.unit)},
    source: "${p.source}",
${p.yearly ? "    yearly: true,\n" : ""}    also: ${JSON.stringify(p.also)},
    series: ${JSON.stringify(p.series)},
  },`;
  };
  fs.writeFileSync(
    OUT,
    `/**
 * A published price for each commodity on the Economies page, with its
 * history: monthly for ten years from the World Bank; once a year for uranium,
 * lithium and rare earths, which two US agencies price.
 *
 * GENERATED by build-commodity-prices.cjs on ${today} — do not edit by hand;
 * change the script and re-run it.
 *
 * Each price is an average of the month, or of the year where \`yearly\`, in
 * US dollars and in the unit its publisher uses - nothing is converted. \`about\` is the publisher's own
 * description of the series: which grade, where, on what terms.
 */
export const COMMODITY_PRICE_SOURCES = {
  wb: {
    label: "World Bank — Commodity Price Data (The Pink Sheet)",
    url: "${WB_PAGE}",
    file: "${wb.url}",
    updated: ${JSON.stringify(wb.updated)},
  },
  eia: {
    label: "US Energy Information Administration — Uranium Marketing Annual Report",
    url: "${EIA_PAGE}",
  },
  usgs: {
    label: "US Geological Survey — Mineral Commodity Summaries 2026",
    url: "${USGS_PAGE}",
  },
} as const;
export const COMMODITY_PRICES_RETRIEVED = "${today}";

export interface CommodityPrice {
  /** The short name of what is priced, as the card prints it. */
  benchmark: string;
  /** The publisher's own description of the series. */
  about: string;
  unit: string;
  source: keyof typeof COMMODITY_PRICE_SOURCES;
  /** Priced once a year: its months are years. */
  yearly?: boolean;
  /** Other published benchmarks for the same commodity, each at its latest month or year. */
  also: { label: string; unit: string; month: string; price: number }[];
  /** [month as YYYY-MM, or the year where \`yearly\`, average price], oldest first: ten years and the month before them where the publisher has them. */
  series: [month: string, price: number][];
}

export const COMMODITY_PRICES: Record<string, CommodityPrice> = {
${ORDER.map(entry).join("\n")}
};
`,
  );
  console.log(`wrote ${path.relative(__dirname, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB); World Bank file updated ${wb.updated}`);
  for (const name of ORDER) {
    const p = all[name], s = p.series;
    console.log(`  ${name.padEnd(12)} ${String(s[s.length - 1][1]).padStart(8)} ${p.unit.padEnd(10)} ${s[s.length - 1][0]}  (${s.length} months from ${s[0][0]})  ${p.benchmark}`);
  }
})();
