/**
 * Builds src/data/countryCondition.ts - measures of the condition a country is
 * in that the site did not hold: children's deaths, hunger, extreme poverty,
 * carbon, renewable energy, vaccination, and what is spent on health, schools
 * and research.
 *
 * What this is for. The Compare page's chart puts countries side by side, and
 * was asked (30 Dec 2026) for more of what pertains to the site's purpose: the
 * quality and condition of the world. Most of what it now shows was already
 * held, with its sources, in the site's other files; these are the rest.
 *
 * Source: the World Bank's World Development Indicators (CC BY 4.0), which
 * carry each measure from the body that makes it, named in MEASURES below.
 * Nothing is worked out: each figure is the newest the Bank gives for that
 * country, rounded, with its year. One from before 2016 is left out, as in
 * build-country-panels.cjs, rather than shown beside figures of today.
 *
 * A figure no country could have is left out and named when the script runs:
 * Zimbabwe's spending on schools, 60.4% of GDP in 2020, the year its currency
 * was losing its worth. Its older years are not put in its place.
 *
 * So is carbon dioxide of nothing at all, which EDGAR gives for places it does
 * not count apart (Guam).
 *
 * Homicide is held already from the UNODC's own portal, and is newer there; but
 * that portal is under the UN's general terms, which are for non-commercial use.
 * The Bank gives the same series, a release behind, under CC BY 4.0 (31 Dec 2026),
 * and it is the same to the decimal wherever the year is the same.
 *
 * Its surface areas (AG.SRF.TOTL.K2) were tried that day and are not used: they
 * gave Canada 15.6 million square kilometres, Monaco 75 and Greenland 410,449.
 *
 * Undernourishment is published as 2.5 for every country at 2.5% or under: the
 * page writes it so.
 *
 *   node build-country-condition.cjs
 */
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "src/data/countryCondition.ts");
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const OLDEST = 2016;

/** key: [World Bank series, who makes it, decimals kept, the least and most a figure can be]. */
const MEASURES = {
  childDeaths: ["SH.DYN.MORT", "UN Inter-agency Group for Child Mortality Estimation", 1, 0, 300],
  hunger: ["SN.ITK.DEFC.ZS", "FAO", 1, 0, 100],
  extremePoverty: ["SI.POV.DDAY", "World Bank Poverty and Inequality Platform", 1, 0, 100],
  co2: ["EN.GHG.CO2.PC.CE.AR5", "EDGAR, European Commission", 2, 0.01, 100],
  renewables: ["EG.FEC.RNEW.ZS", "IEA, IRENA, UN Statistics Division, World Bank and WHO", 1, 0, 100],
  measles: ["SH.IMM.MEAS", "WHO and UNICEF", 0, 0, 100],
  healthSpend: ["SH.XPD.CHEX.GD.ZS", "WHO Global Health Expenditure Database", 1, 0, 60],
  schoolSpend: ["SE.XPD.TOTL.GD.ZS", "UNESCO Institute for Statistics", 1, 0, 25],
  research: ["GB.XPD.RSDV.GD.ZS", "UNESCO Institute for Statistics", 2, 0, 20],
  bankAccount: ["FX.OWN.TOTL.ZS", "World Bank Global Findex", 1, 0, 100],
  homicide: ["VC.IHR.PSRC.P5", "UNODC", 1, 0, 200],
};

async function series(id) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&per_page=20000&date=${OLDEST}:2030`;
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(String(r.status));
      const [head, rows] = await r.json();
      if (!rows?.length) throw new Error("no rows");
      if (head.pages > 1) throw new Error(`${head.pages} pages`);
      return { rows, updated: head.lastupdated, day: new Date(r.headers.get("date")).toISOString().slice(0, 10) };
    } catch (e) {
      if (i === 2) throw new Error(`${id}: ${e.message}`);
    }
  }
}

(async () => {
  const codes = new Set([...fs.readFileSync(path.join(__dirname, "src/data/countriesData.ts"), "utf8").matchAll(/^\s+code: "([A-Z]{2})"/gm)].map((m) => m[1]));
  if (codes.size < 200) throw new Error(`only ${codes.size} countries read`);
  const keys = Object.keys(MEASURES);
  // Four at a time: asked for all of them at once, the Bank lets some time out.
  const got = [];
  for (let i = 0; i < keys.length; i += 4) got.push(...(await Promise.all(keys.slice(i, i + 4).map((k) => series(MEASURES[k][0])))));
  const out = {};
  keys.forEach((k, i) => {
    const [, , places, lo, hi] = MEASURES[k];
    const newest = new Map();
    for (const x of got[i].rows) {
      const cc = x.country.id;
      if (x.value == null || !codes.has(cc)) continue;
      if (!newest.has(cc) || newest.get(cc)[1] < Number(x.date)) newest.set(cc, [Number(x.value.toFixed(places)), Number(x.date)]);
    }
    // The newest is what is shown, so it is what is checked: a year of war can stand far outside the rest (the Central African Republic's child deaths in 2022).
    for (const [cc, v] of newest) {
      if (v[0] < lo || v[0] > hi) {
        console.log(`left out: ${k} of ${cc}, ${v[0]} in ${v[1]}`);
        newest.delete(cc);
        continue;
      }
      (out[cc] ??= {})[k] = v;
    }
    const years = [...newest.values()].map((v) => v[1]).sort();
    const top = [...newest].sort((a, b) => b[1][0] - a[1][0]).slice(0, 3).map(([cc, v]) => `${cc} ${v[0]}`).join(", ");
    console.log(`${k.padEnd(15)} ${String(newest.size).padStart(3)} countries, ${years[0]} to ${years[years.length - 1]}, half of them ${years[years.length >> 1]} or newer; highest ${top}`);
  });
  const list = Object.keys(out).sort();
  fs.writeFileSync(
    OUT,
    `/**
 * Measures of the condition a country is in, from the World Bank's World
 * Development Indicators: [the figure, its year], by ISO 3166 alpha-2 code.
 *
 * GENERATED by build-country-condition.cjs on ${got[0].day} - do not edit by
 * hand; change the script and re-run it. See that script for each series.
 */
export type ConditionKey = ${keys.map((k) => `"${k}"`).join(" | ")};

export const COUNTRY_CONDITION_RETRIEVED = "${got[0].day}";
export const COUNTRY_CONDITION_SOURCES: Record<ConditionKey, { label: string; url: string }> = {
${keys.map((k) => `  ${k}: { label: ${JSON.stringify(`World Bank — World Development Indicators, ${MEASURES[k][0]} (${MEASURES[k][1]})`)}, url: "https://data.worldbank.org/indicator/${MEASURES[k][0]}" },`).join("\n")}
};

export const COUNTRY_CONDITION: Record<string, Partial<Record<ConditionKey, [value: number, year: number]>>> = {
${list.map((cc) => `  ${cc}: ${JSON.stringify(out[cc])},`).join("\n")}
};
`,
  );
  console.log(`${list.length} countries written; the Bank's file of ${got[0].updated}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
