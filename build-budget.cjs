/**
 * build-budget.cjs
 *
 * Where each country's government spends its money: the share of total
 * government spending that goes to each of the ten functions of the UN's
 * Classification of the Functions of Government (COFOG) — defence, public
 * order and safety, education, health, social protection, economic affairs
 * (which includes transport and infrastructure), housing, environment,
 * culture, and general public services — plus total spending as a share of GDP.
 *
 * Sources.
 *   - Eurostat, "General government expenditure by function" (gov_10a_exp):
 *     each function as a percent of total spending, and total spending as a
 *     percent of GDP, for the European Union, Iceland, Norway and Switzerland;
 *   - OECD, "Government expenditure by function" (national accounts, table 11):
 *     the same in each country's own money, for the members outside Europe and
 *     those it follows. The shares of the total are taken here, and the total
 *     over the World Bank's GDP in the same money.
 * Both may be used by a commercial site with credit.
 *
 * Which government. General government (S13) - central, state and local
 * together - because it is the only basis that compares across federal and
 * unitary countries: in the US most education spending is state and local, and
 * a central-government pie would all but leave it out.
 *
 * Which year. The latest year with all ten functions reported, and nothing
 * older than ten years, as elsewhere in these builds. Where the functions do
 * not add to 100% of outlays - spending the country did not classify - the
 * remainder is kept as its own slice rather than spread across the others.
 *
 * Everywhere else. No body publishes a full breakdown a commercial site may
 * show. What the World Bank publishes of it is kept by itself: education and
 * health as a share of all government spending, each with its own year, and the
 * world's for reference; and what its government spends in all, as a share of
 * GDP, from the OECD's or the World Bank's outlook.
 *
 *   node build-budget.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const OUT = path.join(__dirname, "src/data/countryBudget.ts");
const L = require("./open-figures-lib.cjs");

const EUROSTAT_PAGE = "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table";
const OECD_PAGE = "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_NASEC10%40DF_TABLE11&df[ag]=OECD.SDD.NAD";
const DIVISIONS = ["GF01", "GF02", "GF03", "GF04", "GF05", "GF06", "GF07", "GF08", "GF09", "GF10"];
const OLDEST = new Date().getFullYear() - 10;

/** Eurostat's letters for two countries are its own. */
const EUROSTAT_ISO2 = { EL: "GR", UK: "GB" };

/** iso2 -> year -> { GF01…GF10, TOTAL } from Eurostat, in the unit asked for. */
async function eurostat(unit, functions) {
  const text = await L.get(
    `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?format=JSON&lang=EN&unit=${unit}&sector=S13&na_item=TE${functions.map((f) => `&cofog99=${f}`).join("")}&sinceTimePeriod=${OLDEST}`,
    `eurostat-cofog-${unit}.json`,
  );
  const j = JSON.parse(text);
  const at = (dim) => Object.entries(j.dimension[dim].category.index).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  const axes = j.id.map((d) => at(d));
  const out = {};
  for (const [i, v] of Object.entries(j.value)) {
    let n = Number(i);
    const key = {};
    for (let d = j.id.length - 1; d >= 0; d--) {
      key[j.id[d]] = axes[d][n % j.size[d]];
      n = Math.floor(n / j.size[d]);
    }
    if (!/^[A-Z]{2}$/.test(key.geo) || key.geo === "EU") continue;
    ((out[EUROSTAT_ISO2[key.geo] ?? key.geo] ??= {})[key.time] ??= {})[key.cofog99] = v;
  }
  return out;
}

/** iso3 -> year -> { GF01…GF10, TOTAL }, in the country's own money, from the OECD. */
async function oecd() {
  const text = await L.get(
    `https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NASEC10@DF_TABLE11,/A..S13...OTE..${DIVISIONS.join("+")}+_T.....?startPeriod=${OLDEST}&dimensionAtObservation=AllDimensions`,
    "oecd-cofog.csv",
    { headers: { Accept: "application/vnd.sdmx.data+csv; charset=utf-8" } },
  );
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const ci = (n) => head.indexOf(n);
  const col = { area: ci("REF_AREA"), year: ci("TIME_PERIOD"), f: ci("EXPENDITURE"), v: ci("OBS_VALUE"), unit: ci("UNIT_MEASURE"), price: ci("PRICE_BASE"), mult: ci("UNIT_MULT"), t: ci("TRANSFORMATION") };
  if (Object.entries(col).some(([k, v]) => v < 0 && k !== "t")) throw new Error("OECD: unexpected columns " + head.join("|"));
  const out = {};
  for (const l of lines.slice(1)) {
    const r = l.split(",");
    if (!/^[A-Z]{3}$/.test(r[col.area]) || !/^\d{4}$/.test(r[col.year]) || r[col.v] === "" || (r[col.price] && r[col.price] !== "V" && r[col.price] !== "_Z")) continue;
    if (col.t >= 0 && r[col.t] && r[col.t] !== "N") continue;
    const row = ((out[r[col.area]] ??= {})[r[col.year]] ??= {});
    const f = r[col.f] === "_T" ? "TOTAL" : r[col.f];
    if (row[f] !== undefined && Math.abs(row[f] - Number(r[col.v]) * 10 ** Number(r[col.mult] || 0)) > 1) throw new Error(`OECD: two figures for ${r[col.area]} ${r[col.year]} ${f}`);
    row[f] = Number(r[col.v]) * 10 ** Number(r[col.mult] || 0);
  }
  return out;
}

(async () => {
  const [O, list, shares, ofGdp, own, money, education, health] = await Promise.all([
    L.outlook(),
    L.economies(),
    eurostat("PC_TOT", DIVISIONS),
    eurostat("PC_GDP", ["TOTAL"]),
    oecd(),
    L.worldBank("NY.GDP.MKTP.CN", OLDEST),
    L.worldBank("SE.XPD.TOTL.GB.ZS", OLDEST),
    L.worldBank("SH.XPD.GHED.GE.ZS", OLDEST),
  ]);
  const iso2 = {}, iso3 = {};
  for (const c of list) [iso2[c.iso3], iso3[c.iso2]] = [c.iso2, c.iso3];
  const r1 = (v) => Math.round(v * 10) / 10;
  const whole = (row) => DIVISIONS.every((d) => Number.isFinite(row?.[d]));
  const latest = (years) => Object.keys(years ?? {}).filter((y) => whole(years[y])).sort().pop();
  const out = {};
  const put = (code, y, row, pctGdp, by) => {
    if (!iso3[code] || (out[code] && Number(out[code].y) >= Number(y))) return;
    const left = r1(100 - DIVISIONS.reduce((a, d) => a + row[d], 0));
    if (left < -1.5) throw new Error(`${code} ${y}: the functions come to ${100 - left}%`);
    out[code] = {
      iso3: iso3[code],
      y,
      basis: "general",
      by,
      shares: Object.fromEntries(DIVISIONS.map((d) => [d, r1(row[d])])),
      // Only kept when it is a real remainder, not rounding.
      ...(left > 1 ? { unclassified: left } : {}),
      ...(Number.isFinite(pctGdp) ? { spendingPctGdp: r1(pctGdp) } : {}),
    };
  };
  for (const [code, years] of Object.entries(shares)) {
    const y = latest(years);
    if (y) put(code, y, years[y], ofGdp[code]?.[y]?.TOTAL, "eurostat");
  }
  for (const [c, years] of Object.entries(own)) {
    const y = Object.keys(years).filter((yy) => whole(years[yy]) && years[yy].TOTAL > 0).sort().pop();
    if (!y || !iso2[c]) continue;
    const row = years[y];
    put(iso2[c], y, Object.fromEntries(DIVISIONS.map((d) => [d, (100 * row[d]) / row.TOTAL])), money[c]?.[y] ? (100 * row.TOTAL) / money[c][y] : undefined, "oecd");
  }
  const n = Object.keys(out).length;
  if (n < 38) throw new Error(`only ${n} countries - has an API changed?`);

  // Education and health, for every country the World Bank has them for.
  const lastOf = (s) => {
    const y = Object.keys(s ?? {}).map(Number).filter((yy) => yy >= OLDEST && Number.isFinite(s[yy])).sort((a, b) => b - a)[0];
    return y ? { v: r1(s[y]), y: String(y) } : undefined;
  };
  const parts = {};
  for (const c of list) {
    const p = { education: lastOf(education[c.iso3]), health: lastOf(health[c.iso3]) };
    const all = O.finances(c.iso3);
    if (all.expenditure) p.total = { v: r1(all.expenditure[1]), y: String(all.expenditure[0]), by: all.by };
    if (p.education || p.health || p.total) parts[c.iso2] = { iso3: c.iso3, ...p };
  }
  const world = { education: lastOf(education.WLD), health: lastOf(health.WLD) };
  if (Object.keys(parts).length < 170) throw new Error(`education and health for only ${Object.keys(parts).length}`);

  const retrieved = new Date().toISOString().slice(0, 10);
  const body = `/**
 * Government spending by function (COFOG), per country, keyed by ISO2 code.
 *
 * GENERATED by build-budget.cjs on ${retrieved} — do not edit by hand; change
 * the script and re-run it. See that script for the source and method.
 */

export type BudgetDivision =
  | "GF01" | "GF02" | "GF03" | "GF04" | "GF05"
  | "GF06" | "GF07" | "GF08" | "GF09" | "GF10";

/** The ten COFOG functions, in the order the classification numbers them. */
export const BUDGET_DIVISIONS: { id: BudgetDivision; label: string }[] = [
  { id: "GF01", label: "General public services" },
  { id: "GF02", label: "Defence" },
  { id: "GF03", label: "Public order & safety" },
  { id: "GF04", label: "Economic affairs & infrastructure" },
  { id: "GF05", label: "Environmental protection" },
  { id: "GF06", label: "Housing & community" },
  { id: "GF07", label: "Health" },
  { id: "GF08", label: "Recreation, culture & religion" },
  { id: "GF09", label: "Education" },
  { id: "GF10", label: "Social protection" },
];

export interface CountryBudget {
  /** ISO 3166 alpha-3. */
  iso3: string;
  y: string;
  /** Central, state and local government together. */
  basis: "general";
  /** Whose figures: a key of BUDGET_SOURCES. */
  by: "eurostat" | "oecd";
  /** Each function as a percent of total government outlays. */
  shares: Record<BudgetDivision, number>;
  /** Outlays not classified by function, in percent, where material. */
  unclassified?: number;
  /** Total government outlays as a percent of GDP, same year and basis. */
  spendingPctGdp?: number;
}

export const BUDGET_SOURCES = {
  eurostat: { label: "Eurostat — general government expenditure by function (COFOG)", url: ${JSON.stringify(EUROSTAT_PAGE)} },
  oecd: { label: "OECD — government expenditure by function (COFOG)", url: ${JSON.stringify(OECD_PAGE)} },
  education: { label: "World Bank — government spending on education, % of all its spending (UNESCO)", url: "https://data.worldbank.org/indicator/SE.XPD.TOTL.GB.ZS" },
  health: { label: "World Bank — government spending on health, % of all its spending (WHO)", url: "https://data.worldbank.org/indicator/SH.XPD.GHED.GE.ZS" },
  /** What a government spends in all, where no breakdown of it is held. */
  totalOecd: ${JSON.stringify(O.sources.oecd)},
  totalMpo: ${JSON.stringify(O.sources.mpo)},
};
/** Behind one country's breakdown. */
export const budgetSource = (b: CountryBudget) => BUDGET_SOURCES[b.by];
export const BUDGET_RETRIEVED = ${JSON.stringify(retrieved)};

export const COUNTRY_BUDGET: Record<string, CountryBudget> = ${JSON.stringify(out, null, 2)};

/** The same, keyed by ISO alpha-3 — for pages, like Economies, that key by it. */
export const COUNTRY_BUDGET_BY_ISO3: Record<string, CountryBudget> = Object.fromEntries(
  Object.values(COUNTRY_BUDGET).map((b) => [b.iso3, b]),
);

/** What the World Bank publishes of where the money goes, for every country it has it for: a share of all government spending, and its year. */
export interface SpendingParts {
  iso3: string;
  education?: { v: number; y: string };
  health?: { v: number; y: string };
  /** All its spending, % of GDP: the OECD's, or the World Bank's amount over its own GDP. */
  total?: { v: number; y: string; by: "oecd" | "mpo" };
}
export const WORLD_SPENDING_PARTS: Omit<SpendingParts, "iso3"> = ${JSON.stringify(world)};
export const SPENDING_PARTS: Record<string, SpendingParts> = {
${Object.entries(parts).map(([c, p]) => `  ${c}: ${JSON.stringify(p)},`).join("\n")}
};
export const SPENDING_PARTS_BY_ISO3: Record<string, SpendingParts> = Object.fromEntries(Object.values(SPENDING_PARTS).map((p) => [p.iso3, p]));

/** What a government spends in all, % of GDP, its year and whose figure it is: with its breakdown where one is held. */
export function spendingInAll(code: string): { v: number; y: string; source: { label: string; url: string } } | null {
  const b = COUNTRY_BUDGET[code];
  if (b?.spendingPctGdp !== undefined) return { v: b.spendingPctGdp, y: b.y, source: budgetSource(b) };
  const t = SPENDING_PARTS[code]?.total;
  return t ? { v: t.v, y: t.y, source: t.by === "oecd" ? BUDGET_SOURCES.totalOecd : BUDGET_SOURCES.totalMpo } : null;
}
`;
  fs.writeFileSync(OUT, body);
  console.log(`wrote ${OUT}: ${n} countries (${Object.values(out).filter((o) => o.by === "oecd").map((o) => `${o.iso3} ${o.y}`).join(", ")} from the OECD); education or health for ${Object.keys(parts).length}; world ${JSON.stringify(world)}`);
  for (const c of ["US", "DE", "GB", "JP", "FR", "AU"]) {
    const o = out[c];
    if (o) console.log(`  ${c} ${o.y} ${o.basis}: defence ${o.shares.GF02}%, health ${o.shares.GF07}%, education ${o.shares.GF09}%, social ${o.shares.GF10}%, spending ${o.spendingPctGdp ?? "?"}% of GDP`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
