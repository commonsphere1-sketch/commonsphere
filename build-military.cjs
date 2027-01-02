/**
 * Builds src/data/militarySpending.ts — what each country spends on its armed
 * forces and how many serve in them — and the world's, the regions' and the
 * largest spenders' figures on the Worldview and Trends pages.
 *
 * What this replaces. Until 1 January 2027 the spending was SIPRI's. SIPRI's
 * terms ask a site that earns from adverts for a paid licence, and the World
 * Bank passes its figures on under those same terms, so neither may be shown
 * here. Gone with them, because nobody else publishes them openly: military
 * spending as a share of all government spending, and the volume of arms sold
 * across borders.
 *
 * SPENDING. CIA World Factbook, "Military expenditures", in the public domain:
 * each country's as a percentage of its GDP, five years at a time. Two editions
 * are read - November 2020 and the last, January 2026 - and the later one is
 * kept where both have a year. The shares are the Factbook's own, to the
 * decimal it gives.
 *
 * IN DOLLARS, worked out here: that share of the World Bank's GDP for the same
 * year (Taiwan's from its own statistics office, which the World Bank leaves
 * out). A share given to one decimal can only carry about two figures of a
 * dollar amount, so the page writes "about" and two figures, and gives none
 * where the share is under half a per cent of GDP and rounding alone could move
 * it by a tenth.
 *
 * THE WORLD, its regions and income groups, worked out here: the spending of
 * the countries with a share for a year, added up, over those same countries'
 * GDP. A year is given only where they make up nine tenths of the group's
 * output; 2020 and 2025 fall short, because the Factbook's rounds end and begin
 * there, and are left out rather than filled.
 *
 * A figure more than ten years old is left out.
 *
 * PERSONNEL. World Bank MS.MIL.TOTL.P1 (CC BY 4.0), the IISS Military Balance's
 * count of active forces, with paramilitary forces trained and equipped like
 * them. The World Bank has not taken it past 2020, so the year is shown.
 *
 *   node build-military.cjs
 */
const fs = require("fs");
const path = require("path");
const L = require("./open-figures-lib.cjs");

const OUT = path.join(__dirname, "src/data/militarySpending.ts");
const THIS_YEAR = new Date().getFullYear();
const OLDEST = THIS_YEAR - 10;
/** How much of a group's output must have a figure for the group to be given one. */
const COVER = 0.9;

const SPEND_SOURCE = { label: "CIA World Factbook — military expenditures, editions of 2020 and 2026 (public domain)", url: L.FACTBOOK_SOURCE.url };
const WORKED = { label: "CIA World Factbook's shares and World Bank GDP, added up here", url: L.FACTBOOK_SOURCE.url };
const REGIONS = [
  ["EAS", "East Asia and Pacific"],
  ["ECS", "Europe and Central Asia"],
  ["LCN", "Latin America and Caribbean"],
  ["MEA", "Middle East, North Africa, Afghanistan and Pakistan"],
  ["NAC", "North America"],
  ["SAS", "South Asia"],
  ["SSF", "Sub-Saharan Africa"],
];
const INCOMES = [["HIC", "High income"], ["UMC", "Upper middle income"], ["LMC", "Lower middle income"], ["LIC", "Low income"]];

const r = (v, dp) => Number(v.toFixed(dp));

(async () => {
  const [old, now, gdpOf, people, pop, eco, tw] = await Promise.all([
    L.factbook(2020), L.factbook(2026),
    L.worldBank("NY.GDP.MKTP.CD", 2014), L.worldBank("MS.MIL.TOTL.P1", 2010), L.worldBank("SP.POP.TOTL", 2020),
    L.economies(), L.taiwan(),
  ]);
  const { countriesData } = L.siteData("src/data/countriesData.ts");
  const E = Object.fromEntries(eco.map((e) => [e.iso2, e]));

  // ── Each country ──
  const share = {};
  const notes = {};
  for (const c of countriesData) {
    const at = (e) => e[c.code]?.["Military and Security"]?.["Military expenditures"];
    const all = { ...L.factbookShares(at(old)), ...L.factbookShares(at(now)) };
    const kept = Object.entries(all).map(([y, v]) => [Number(y), v]).filter(([y]) => y >= OLDEST - 2).sort((a, b) => a[0] - b[0]);
    if (kept.length) share[c.code] = Object.fromEntries(kept);
    const note = L.plain(at(now)?.note).replace(/^note( 1)?:\s*/i, "");
    // A note that says the share has changed since matters as much as the share; the others are about funds and budgets.
    if (/since|more than|off-budget/i.test(note) && kept.length) notes[c.code] = note.charAt(0).toUpperCase() + note.slice(1);
  }
  const gdp = (code, y) => (code === "TW" ? (tw[y] && !tw[y].forecast ? tw[y].gdp : undefined) : gdpOf[E[code]?.iso3]?.[y]);

  const us = share.US?.[2024];
  if (!us || us < 2.5 || us > 4.5) throw new Error(`the United States in 2024 reads ${us}% of GDP`);

  const rows = [];
  const years = {};
  let dollars = 0;
  const missing = [];
  for (const c of [...countriesData].sort((a, b) => a.id.localeCompare(b.id))) {
    const s = share[c.code];
    const y = s ? Math.max(...Object.keys(s).map(Number)) : null;
    const of = y && y >= OLDEST ? { v: s[y], y: String(y) } : null;
    const g = of ? gdp(c.code, y) : undefined;
    const spend = g ? { v: Math.round((g * of.v) / 100 / 1e6), y: of.y } : null;
    const p = people[E[c.code]?.iso3];
    const py = p ? Math.max(...Object.keys(p).map(Number)) : null;
    const pers = py && py >= OLDEST ? { v: Math.round(p[py]), y: String(py) } : null;
    if (!of && !pers) { missing.push(c.name); continue; }
    if (of) years[of.y] = (years[of.y] || 0) + 1;
    if (spend) dollars++;
    const series = of ? Object.entries(s).map(([yy, v]) => [Number(yy), v]) : [];
    rows.push(`  ${JSON.stringify(c.id)}: ${JSON.stringify({ shareOfGDP: of, spendUSDm: spend, personnel: pers, ...(series.length > 1 ? { series } : {}), ...(of && notes[c.code] ? { note: notes[c.code] } : {}) })},`);
  }
  if (Object.values(years).reduce((a, b) => a + b, 0) < 150) throw new Error("fewer than 150 countries have a share");

  // ── The world, its regions and its income groups ──
  const places = countriesData.filter((c) => share[c.code] && !c.territory).map((c) => c.code);
  const Y = [];
  for (let y = 2015; y < THIS_YEAR; y++) Y.push(y);
  /** A group's spending and share for a year, where nine tenths of its output is covered. */
  const group = (inIt, y, whole) => {
    let spend = 0, out = 0, n = 0;
    for (const code of places) {
      if (!inIt(code)) continue;
      const g = gdp(code, y);
      if (share[code][y] === undefined || !g) continue;
      spend += (g * share[code][y]) / 100;
      out += g;
      n++;
    }
    return whole && out / whole >= COVER ? { spend, share: (100 * spend) / out, n, cover: out / whole } : null;
  };
  const sumGdp = (test, y) => eco.filter(test).reduce((a, e) => a + (gdpOf[e.iso3]?.[y] ?? 0), 0);
  const world = Y.map((y) => [y, group(() => true, y, gdpOf.WLD?.[y])]).filter(([, g]) => g);
  if (world.length < 8) throw new Error(`the world has only ${world.length} years`);
  const [last, latest] = world[world.length - 1];
  const first = world[0][0];
  const split = (list, key) => list.map(([code, name]) => ({ code, name, by: Y.map((y) => [y, group((c) => E[c]?.[key] === code, y, sumGdp((e) => e[key] === code, y))]).filter(([, g]) => g) }));
  const regions = split(REGIONS, "region");
  const incomes = split(INCOMES, "income");

  const skipped = Y.filter((y) => !world.some(([w]) => w === y));
  const how = `Worked out here: each country's share of GDP in the CIA World Factbook times its GDP in the World Bank's figures (Taiwan's from its statistics office), added up. ${latest.n} countries with ${Math.round(latest.cover * 100)}% of the world's output in ${last}. ${skipped.join(" and ")} are left out: too few countries had a figure. Ukraine's wartime spending is not in it: the Factbook's last figure for it is for 2021.`;
  L.setEntry("src/data/worldview.ts", "militaryGdp", { id: "militaryGdp", label: "Military spending", unit: "% of world GDP", format: "pct", dp: 2, upIsGood: null, series: world.map(([y, g]) => [y, r(g.share, 2)]), source: WORKED, note: how });
  // Two figures of a dollar amount are all the shares support for one country; over 150 of them the roundings cancel, and three hold.
  const round3 = (v) => Number(v.toPrecision(3));
  L.setEntry("src/data/worldview.ts", "militaryUsd", { id: "militaryUsd", label: "Military spending", unit: "US$", format: "usd", dp: 0, upIsGood: null, series: world.map(([y, g]) => [y, round3(g.spend)]), source: WORKED, note: how });
  for (const id of ["militaryShare", "armsTransfers"]) {
    L.setEntry("src/data/worldview.ts", id, null);
    L.setEntry("src/data/trendDetails.ts", id, null);
  }
  const lines = regions.filter((g) => g.by.length >= 5);
  L.setEntry("src/data/regionSeries.ts", "militaryGdp", { regions: lines.map((g) => ({ code: g.code, name: g.name, series: g.by.map(([y, v]) => [y, r(v.share, 2)]) })), source: WORKED });

  // The Trends page's tables, in the shape its own build writes (build-trend-details.cjs).
  const at = (g, y) => g.by.find(([x]) => x === y)?.[1];
  const table = (key, title, what, groups, of, extra = {}) => ({
    key, title, kicker: `${what} · ${last}`, kind: "rate", as: "figure",
    rows: groups.filter((g) => at(g, last)).map((g) => ({ n: g.name, v: of(at(g, last)), ...(at(g, first) ? { was: [first, of(at(g, first))] } : {}) })).sort((a, b) => b.v - a.v),
    source: WORKED, ...extra,
  });
  const named = Object.fromEntries(countriesData.map((c) => [c.code, c.name]));
  const had = places.filter((c) => share[c][last] !== undefined);
  const usd = (g) => round3(g.spend);
  const pct = (g) => r(g.share, 2);
  const total = round3(latest.spend);
  const part = (rows) => (rows.length && rows.reduce((a, x) => a + x.v, 0) >= 0.97 * total ? { kind: "share", total } : {});
  const big = had.filter((c) => gdp(c, last) && share[c][last] >= 0.5).map((c) => ({ n: named[c], c, v: Number(((gdp(c, last) * share[c][last]) / 100).toPrecision(2)) })).sort((a, b) => b.v - a.v).slice(0, 8);
  const regUsd = table("regions", "By region", "The World Bank's regions", regions, usd);
  const incUsd = table("incomes", "By income group", "Countries grouped by income per person", incomes, usd);
  L.setEntry("src/data/trendDetails.ts", "militaryUsd", {
    tables: [
      { ...regUsd, ...(regUsd.rows.length === REGIONS.length ? part(regUsd.rows) : {}) },
      { ...incUsd, ...(incUsd.rows.length === INCOMES.length ? part(incUsd.rows) : {}) },
      { key: "countries", title: "The largest", kicker: `Countries, to two figures · ${last}`, kind: "share", as: "figure", rows: big, source: WORKED, total },
    ].filter((t) => t.rows.length),
    facts: [], notes: [],
  });
  const peopleOf = (c) => { const p = pop[E[c]?.iso3]; return p ? p[Math.max(...Object.keys(p).map(Number))] : c === "TW" ? tw[last]?.people ?? 0 : 0; };
  const populous = countriesData.filter((c) => !c.territory).map((c) => c.code).sort((a, b) => peopleOf(b) - peopleOf(a)).slice(0, 12).filter((c) => share[c]?.[last] !== undefined).slice(0, 10);
  const sized = had.filter((c) => peopleOf(c) >= 1e6).sort((a, b) => share[b][last] - share[a][last]);
  const ends = (label, c) => {
    const v = share[c][last];
    const tied = sized.filter((x) => share[x][last] === v);
    return { label, v, as: "figure", sub: `${tied.length > 1 ? `${tied.length} countries` : named[c]} · ${last}` };
  };
  L.setEntry("src/data/trendDetails.ts", "militaryGdp", {
    tables: [
      table("regions", "By region", "The World Bank's regions", regions, pct),
      table("incomes", "By income group", "Countries grouped by income per person", incomes, pct),
      { key: "countries", title: "In the most populous countries", kicker: `The countries with the most people, where the Factbook has ${last}`, kind: "rate", as: "figure", rows: populous.map((c) => ({ n: named[c], c, v: share[c][last] })).sort((a, b) => b.v - a.v), source: SPEND_SOURCE },
    ].filter((t) => t.rows.length),
    facts: [ends("Highest country", sized[0]), ends("Lowest country", sized[sized.length - 1]), { label: "Countries with a figure", v: had.length, as: "count", sub: `${last}` }],
    notes: ["The highest and lowest are among countries of a million people or more. Ukraine's last figure in the Factbook is for 2021, before the full invasion, so it is not among them."],
  });

  fs.writeFileSync(
    OUT,
    `/**
 * Military spending and armed forces personnel per country, each with the
 * year it is for.
 *
 * GENERATED by build-military.cjs on ${L.TODAY} — do not edit by hand; change the
 * script and re-run it.
 *
 * shareOfGDP: the CIA World Factbook's, in the public domain, from its
 * editions of November 2020 and January 2026. spendUSDm: worked out here, that
 * share of the same year's GDP (World Bank; Taiwan's from its statistics
 * office), in millions of US$ - write it with militaryUsdText, which gives no
 * more figures than the share supports. personnel: World Bank MS.MIL.TOTL.P1,
 * from the IISS Military Balance, not extended past 2020.
 */
export const MILITARY_SOURCES = {
  spending: ${JSON.stringify(SPEND_SOURCE)},
  gdp: { label: "World Bank — GDP, current US$", url: "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD" },
  personnel: { label: "World Bank — armed forces personnel, from the IISS Military Balance", url: "https://data.worldbank.org/indicator/MS.MIL.TOTL.P1" },
  retrieved: "${L.TODAY}",
};

export type MilitaryFigure = { v: number; y: string };

export interface MilitaryMeasured {
  /** Military spending as % of GDP, as the Factbook gives it. */
  shareOfGDP: MilitaryFigure | null;
  /** That share of the year's GDP, US$ millions: worked out here. */
  spendUSDm: MilitaryFigure | null;
  /** Armed forces personnel, including paramilitary. */
  personnel: MilitaryFigure | null;
  /** The share of GDP in every year the Factbook gives. */
  series?: [year: number, pct: number][];
  /** The Factbook's own note, where it says the share has changed since or leaves something out. */
  note?: string;
}

/**
 * What a country spends, in dollars, to the two figures its share supports:
 * "$980 billion". Null under half a per cent of GDP, where the share's own
 * rounding could move the amount by a tenth or more.
 */
export function militaryUsd(m: MilitaryMeasured | null | undefined): { usd: number; y: string } | null {
  if (!m?.spendUSDm || !m.shareOfGDP || m.shareOfGDP.v < 0.5) return null;
  return { usd: Number((m.spendUSDm.v * 1e6).toPrecision(2)), y: m.spendUSDm.y };
}

export const MILITARY_MEASURED: Record<string, MilitaryMeasured> = {
${rows.join("\n")}
};
`,
  );
  console.log(`wrote militarySpending.ts: ${rows.length} places; ${Object.values(years).reduce((a, b) => a + b, 0)} with a share, ${dollars} with a dollar figure`);
  console.log("  latest year: " + Object.entries(years).map(([y, n]) => `${y}=${n}`).join("  "));
  console.log(`  the world: ${world.map(([y, g]) => `${y} ${g.share.toFixed(2)}% $${(g.spend / 1e12).toFixed(2)}T (${g.n})`).join(" | ")}`);
  for (const g of [...regions, ...incomes]) console.log(`  ${g.name}: ${g.by.map(([y, v]) => `${y} ${v.share.toFixed(2)}`).join(" ") || "never nine tenths covered"}`);
  console.log(`  notes kept: ${Object.entries(notes).map(([c, n]) => `${c}: ${n}`).join(" | ")}`);
  console.log(`  no figure: ${missing.join(", ")}`);
})().catch((e) => { console.error(e); process.exit(1); });
