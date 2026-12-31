#!/usr/bin/env node
/**
 * Builds static/history/governed.json and static/history/governed-states.json - how each place on the History page has
 * been governed, for the section under its events in order (components/HistoryGoverned), asked for on 30 December 2026
 * after the Dashboard's "How the world is governed".
 *
 * The world, its continents and its countries: V-Dem's Regimes of the World, as Our World in Data publishes it (CC BY),
 * each year from 1789. How many people and how many countries live under each kind are its own published totals, for the
 * world and six continents (the site's continents hold the same countries). Each country's kind, year by year, is kept as
 * stretches of years: [from, to, kind 0-3], with the name of the state it was then a part of where the record is that
 * state's. Our World in Data lists those cases; the changes of a ruling state are not counted as each of its lands' own.
 *   Check: with those left out, the countries of each kind counted here are compared with the published count, for every
 *   continent and year, and the build stops if any differs.
 *
 * The US states: V-Dem classes countries, not states. For a state it is told how it has voted for president, from the
 * National Archives' record of the Electoral College (public domain): the candidate with most of its electoral votes at
 * each election from 1804, the first at which electors voted for president apart from vice president. The party is the
 * one the Archives' page gives; it gives one to the winner and the main opponent only, so anyone else is named instead.
 * Where the Archives' table puts lesser candidates together as "Others", its footnotes say who each state's votes went to.
 *   Check: the votes by state must add up to the page's own totals, and the votes named in a footnote to the state's
 *   "Others"; the build stops if either fails.
 *
 *   node build-governed.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const DIR = path.join(os.tmpdir(), "commonsphere-regimes");
fs.mkdirSync(path.join(DIR, "nara"), { recursive: true });
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const DAY = 864e5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One of the site's own data files, as it is. */
function held(name) {
  const r = require("esbuild").buildSync({ entryPoints: [path.join(__dirname, `src/data/${name}.ts`)], bundle: true, write: false, format: "cjs", platform: "node", logLevel: "silent" });
  const m = { exports: {} };
  new Function("module", "exports", "require", r.outputFiles[0].text)(m, m.exports, require);
  return m.exports;
}

/** A page read once and kept: for a day, or for good where it is of an election long over. */
async function get(name, url, keep = DAY, pause = 0) {
  const file = path.join(DIR, name);
  if (fs.existsSync(file) && fs.statSync(file).size > 500 && Date.now() - fs.statSync(file).mtimeMs < keep) return fs.readFileSync(file, "utf8");
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const s = await r.text();
  fs.writeFileSync(file, s);
  if (pause) await sleep(pause);
  return s;
}
const owid = (g) => get(`${g}.csv`, `https://ourworldindata.org/grapher/${g}.csv?v=1&csvType=full&useColumnShortNames=true`);
const table = (csv) => csv.trim().split(/\r?\n/).slice(1).map((l) => { const m = l.match(/^("(?:[^"]|"")*"|[^,]*),(.*)$/); return [m[1].replace(/^"|"$/g, ""), ...m[2].split(",")]; });

const KINDS = ["Closed autocracy", "Electoral autocracy", "Electoral democracy", "Liberal democracy"];
const REGIONS = { World: "world", Africa: "africa", Asia: "asia", Europe: "europe", "North America": "north-america", "South America": "south-america", Oceania: "oceania" };
/** What V-Dem classes and the site holds no country for, by the continent it stands on. */
const APART = {
  africa: ["Somaliland", "Zanzibar"],
  asia: ["Democratic Republic of Vietnam", "Republic of Vietnam", "Palestine/Gaza", "Palestine/West Bank", "Yemen Arab Republic", "Yemen People's Republic"],
  europe: ["Baden", "Bavaria", "Brunswick", "Duchy of Nassau", "East Germany", "West Germany", "Hamburg", "Hanover", "Hesse Electoral", "Hesse Grand Ducal", "Mecklenburg Schwerin", "Modena", "Oldenburg", "Parma", "Piedmont-Sardinia", "Saxe-Weimar-Eisenach", "Saxony", "Tuscany", "Two Sicilies", "Vatican", "Wurttemberg"],
};

/** Years on that list for which V-Dem has a record of the land's own, and the published counts count it: found by comparing the two, year by year. */
const OWN = { Belgium: [[1789, 1790]], Serbia: [[1804, 1813], [1815, 1833]], Finland: [[1809, 1862]], Slovakia: [[1939, 1944]], Uzbekistan: [[1865, 1911]] };

/** The country of today each of those stood in, whose page tells of it too. */
const TODAY_IN = { DE: ["Baden", "Bavaria", "Brunswick", "Duchy of Nassau", "East Germany", "West Germany", "Hamburg", "Hanover", "Hesse Electoral", "Hesse Grand Ducal", "Mecklenburg Schwerin", "Oldenburg", "Saxe-Weimar-Eisenach", "Saxony", "Wurttemberg"], IT: ["Modena", "Parma", "Piedmont-Sardinia", "Tuscany", "Two Sicilies"], VN: ["Democratic Republic of Vietnam", "Republic of Vietnam"], YE: ["Yemen Arab Republic", "Yemen People's Republic"], PS: ["Palestine/Gaza", "Palestine/West Bank"], SO: ["Somaliland"], TZ: ["Zanzibar"] };

/** The years a country's record is another state's: [country, whose, from, to]. */
function borrowed(yml) {
  const out = [];
  for (const block of yml.split(/^- country:/m).slice(1)) {
    const own = block.split(/^#/m)[0];
    const of = own.match(/^\s*country_impute:\s*(.+?)\s*$/m)?.[1], lo = own.match(/year_min:\s*(\d+)/)?.[1], hi = own.match(/year_max:\s*(\d+)/)?.[1];
    if (!of || !lo || !hi) continue;
    const first = own.split("\n")[0].trim();
    const names = first ? [first] : [...own.split(/^\s*country_impute/m)[0].matchAll(/^\s+- (.+?)\s*$/gm)].map((m) => m[1]);
    for (const n of names) out.push([n.replace(/^["']|["']$/g, ""), of.replace(/^["']|["']$/g, ""), +lo, +hi]);
  }
  return out;
}

async function countries() {
  const site = new Map();
  for (const c of held("countriesData").countriesData) site.set(c.code, { name: c.name, region: c.continent.toLowerCase().replace(/[^a-z]+/g, "-") });
  if (site.size < 190) throw new Error(`only ${site.size} countries read`);
  const wb = JSON.parse(await get("wb-countries.json", "https://api.worldbank.org/v2/country?format=json&per_page=400", 30 * DAY))[1];
  const iso2 = new Map([...wb.map((c) => [c.id, c.iso2Code]), ["OWID_KOS", "XK"], ["TWN", "TW"]]);
  const [people, counts, each] = await Promise.all(["people-living-in-democracies-autocracies", "countries-democracies-autocracies-row", "political-regime"].map(owid));
  const yml = await get("impute.yml", "https://raw.githubusercontent.com/owid/etl/master/etl/steps/data/garden/democracy/2026-03-17/vdem/vdem.countries_impute.yml", 30 * DAY);
  const lent = borrowed(yml);
  const lender = (name, y) => (OWN[name]?.some(([lo, hi]) => y >= lo && y <= hi) ? undefined : lent.find(([n, , lo, hi]) => n === name && y >= lo && y <= hi)?.[1]);

  const regions = Object.fromEntries(Object.values(REGIONS).map((k) => [k, { people: [], countries: [] }]));
  let first = Infinity, last = 0;
  for (const [n, , y] of table(people)) if (REGIONS[n]) { first = Math.min(first, +y); last = Math.max(last, +y); }
  for (const [n, , y, none, ...of] of table(people)) if (REGIONS[n]) regions[REGIONS[n]].people[+y - first] = [...of, none].map((v) => Math.round(+(v || 0) / 1000));
  for (const [n, , y, ...of] of table(counts)) if (REGIONS[n]) regions[REGIONS[n]].countries[+y - first] = of.map((v) => +(v || 0));
  for (const [k, r] of Object.entries(regions)) for (let i = 0; i <= last - first; i++) if (!r.people[i] || !r.countries[i]) throw new Error(`${k}: nothing for ${first + i}`);

  const runs = {}, where = {}, tally = {};
  const rows = table(each).filter((r) => r[3]).sort((a, b) => a[0].localeCompare(b[0]) || a[2] - b[2]);
  for (const [name, code, year, v] of rows) {
    const y = +year, kind = KINDS.indexOf(v);
    if (kind < 0) throw new Error(`${name} ${y}: ${v}`);
    const cc = iso2.get(code);
    const key = site.has(cc) ? cc : name;
    const region = site.get(cc)?.region ?? Object.keys(APART).find((k) => APART[k].includes(name));
    if (!region) throw new Error(`${name}: no continent known`);
    if (!site.has(cc)) where[key] = [region, ...Object.keys(TODAY_IN).filter((c) => TODAY_IN[c].includes(name))];
    const by = lender(name, y);
    if (!by) for (const k of ["world", region]) (tally[`${k} ${y}`] ??= [0, 0, 0, 0])[kind]++;
    const list = (runs[key] ??= []), prev = list[list.length - 1];
    if (prev && prev[1] === y - 1 && prev[2] === kind && prev[3] === by) prev[1] = y;
    else list.push(by ? [y, y, kind, by] : [y, y, kind]);
  }
  let off = 0, all = 0;
  for (const [k, r] of Object.entries(regions)) r.countries.forEach((of, i) => {
    all++;
    const mine = tally[`${k} ${first + i}`] ?? [0, 0, 0, 0];
    if (mine.join() !== of.join()) { off++; console.log(`  differs: ${k} ${first + i}, published ${of.join("/")}, counted ${mine.join("/")}`); }
  });
  console.log(`countries of each kind: ${all - off} of ${all} continents and years are as published`);
  if (off) throw new Error("the countries counted are not the ones published");
  const file = path.join(__dirname, "static/history/governed.json");
  fs.writeFileSync(file, JSON.stringify({ from: first, to: last, regions, countries: runs, apart: where }));
  console.log(`wrote governed.json: ${first} to ${last}, ${Object.keys(runs).length} countries and former states, ${Math.round(fs.statSync(file).size / 1024)} KB`);
}

/** A cell's words; a footnote's number is kept as ^4, to be followed or dropped. */
const text = (s) => s.replace(/<sup[^>]*>/g, " ^").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&rsquo;|&#8217;/g, "'").replace(/\^\s*\*/g, "*").replace(/\s+/g, " ").trim();
const plain = (s) => s.replace(/\s*\^\s*\d*/g, "").replace(/\*+$/, "").trim();
const cells = (t) => [...t.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) => [...m[0].matchAll(/<t[hd]([^>]*)>([\s\S]*?)<\/t[hd]>/g)].map((c) => ({ t: text(c[2]), span: +(/colspan="?(\d+)/.exec(c[1])?.[1] ?? 1) })));
/** A candidate as the Archives head a column: "Grover Cleveland, of New York", or in the 1950s "Dwight D. Eisenhower of New York". */
const STOOD = /^(?!State|Electoral|Number)(\p{Lu}.*?),? of (?!Each)\p{Lu}/u;
const surname = (w) => w.replace(/,? (Jr|Sr)\.?$/, "").split(" ").pop().replace(/[^\p{L}]/gu, "");

/** Who a state's votes under "Others" went to for president, as its footnote says: "cast 5 votes for Crawford and 4 for Clay as President", "Hendricks received 8 electoral votes for President". */
function othersIn(words) {
  const note = words.replace(/vice president/gi, "Vice President").replace(/\bpresident\b/g, "President");
  const got = [];
  for (const [, said, vice] of note.matchAll(/([\s\S]*?) as (Vice )?President/g)) if (!vice) for (const m of said.matchAll(/(\d+)(?: electoral)?(?: votes?)? for ([A-Z][\p{L}. ]*?)(?= and |,|;|$)/gu)) got.push([m[2].trim(), +m[1]]);
  for (const m of note.matchAll(/([A-Z][\p{L}.]*(?: [A-Z][\p{L}.]*)*) received (\d+)(?: electoral)? votes? for President(?!, but these were not counted)/gu)) got.push([m[1].trim(), +m[2]]);
  return got;
}

async function states() {
  const names = new Map();
  for (const c of held("statesData").usStatesData) names.set(c.name.toLowerCase(), c.id.toUpperCase());
  if (names.size !== 50) throw new Error(`${names.size} states read`);
  // The Archives' letters. Its [D-P] of 1896 and 1900 is William J. Bryan, the Democrats' candidate, whom the Populists put up too.
  const PARTY = { D: "Democratic", "D-P": "Democratic", R: "Republican", F: "Federalist", W: "Whig", "D-R": "Democratic-Republican", "N-R": "National Republican", P: "Progressive" };
  // One man the page of the year gives no party and an earlier page does: William H. Taft, president, [R] in 1908, and put up again by the Republicans in 1912.
  const ALSO = { 1912: [["Taft", "Republican"]] };
  const out = {}, wrong = [];
  const YEARS = Array.from({ length: 56 }, (_, i) => 1804 + 4 * i).filter((y) => y < new Date().getFullYear());
  for (const y of YEARS) {
    const s = await get(`nara/${y}.html`, `https://www.archives.gov/electoral-college/${y}`, y < 2024 ? 3650 * DAY : 30 * DAY, 10000);
    const [head, votes] = [...s.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => cells(m[0]));
    const party = new Map(ALSO[y] ?? []);
    for (const r of head) if (/^President$|Opponent/i.test(plain(r[0]?.t ?? ""))) for (const m of r.slice(1).map((c) => c.t).join(" ; ").matchAll(/([A-Z][^;[\]()]*?)\s*(?:\(\d+\))?\s*\[([^\]]+)\]/g)) party.set(surname(m[1].trim()), PARTY[m[2].trim()] ?? m[2].trim());
    const at = votes.findIndex((r) => r.length > 1 && r.some((c) => STOOD.test(c.t)) && !r.some((c) => /^\d+$/.test(c.t)));
    const wide = votes.slice(0, Math.max(at, 0)).flat().find((c) => /^For President/i.test(c.t))?.span;
    if (at < 0 || !wide) { wrong.push(`${y}: headings not read`); continue; }
    // Every heading over the votes for president, the unnamed "Others" with them: to drop one would move the names along.
    const heads = votes[at].slice(votes[at].length > wide && /^State/i.test(votes[at][0].t) ? 2 : 0).slice(0, wide).map((c) => c.t);
    const who = heads.map((h) => (STOOD.test(h) ? plain(STOOD.exec(h)[1]) : /^Others?\b/i.test(h) ? null : undefined));
    if (who.length !== wide || who.includes(undefined)) { wrong.push(`${y}: a heading is no candidate: ${heads.join(" | ")}`); continue; }
    const notes = new Map();
    for (const c of votes.slice(at + 1).flat()) if (/\^ ?1 [A-Z]/.test(c.t) || /\^ ?\d+ .*\^ ?\d+ /.test(c.t)) for (const m of c.t.matchAll(/\^ ?(\d+) ([^^]+)/g)) notes.set(m[1], m[2].trim());
    const mark = /\^ ?(\d+)/.exec(heads[who.indexOf(null)] ?? "")?.[1];
    const full = (notes.get(mark) ?? "").split(";").map((w) => w.replace(/^\s*and /, "").replace(/, of .*$/, "").trim()).filter(Boolean);
    const sums = who.map(() => 0);
    let total = null;
    for (const row of votes.slice(at + 1)) {
      // 2012 prints each state's name and number twice over.
      const r = row.length > 4 && row[0].t === row[2].t && row[1].t === row[3].t ? row.slice(2) : row;
      const name = plain(r[0]?.t ?? "");
      const n = r.slice(2, 2 + wide).map((c) => +plain(c.t).replace(/[^\d]/g, "") || 0);
      if (/^Totals?\b/i.test(name)) { total = n; continue; }
      if (r.length < 2 + wide) continue;
      n.forEach((v, i) => (sums[i] += v));
      const st = names.get(name.toLowerCase());
      if (!st) { if (!/^(District of Columbia|D\.?\s?C\.?)$/i.test(name)) wrong.push(`${y}: "${name}" is not a state of today`); continue; }
      const cast = [], ahead = Math.max(0, ...n.filter((_, i) => who[i]));
      n.forEach((v, i) => {
        if (!v) return;
        if (who[i]) return cast.push([who[i], v]);
        const note = notes.get(/\^ ?(\d+)/.exec(r[0].t)?.[1]) ?? "";
        const got = othersIn(note).filter(([w]) => !who.some((k) => k && surname(k) === surname(w)));
        // Too few to have led the state, as with 2016's stray electors: who had them changes nothing told here.
        if (got.reduce((a, [, q]) => a + q, 0) !== v && v < ahead) return;
        if (got.reduce((a, [, q]) => a + q, 0) !== v) wrong.push(`${y} ${name}: ${v} for others, read ${JSON.stringify(got)} in "${note}"`);
        for (const [w, q] of got) cast.push([full.find((k) => k.endsWith(w)) ?? full.find((k) => surname(k) === surname(w)) ?? w, q]);
      });
      if (!cast.length) continue;
      const most = Math.max(...cast.map(([, v]) => v));
      const led = cast.filter(([, v]) => v === most).map(([w]) => w);
      (out[st] ??= []).push([y, led.length > 1 ? "Divided equally" : (party.get(surname(led[0])) ?? ""), led.join(" and ")]);
    }
    if (!total || total.join() !== sums.join()) wrong.push(`${y}: totals given ${total?.join("/")}, added up ${sums.join("/")} (${heads.join(", ")})`);
  }
  if (wrong.length) throw new Error(`the elections do not read cleanly:\n  ${wrong.join("\n  ")}`);
  const kinds = {};
  for (const l of Object.values(out)) for (const [y, p, w] of l) { const k = p && p !== "Divided equally" ? p : `${p || "no party given"}: ${w}, ${y}`; kinds[k] = (kinds[k] ?? 0) + 1; }
  console.log(kinds);
  const file = path.join(__dirname, "static/history/governed-states.json");
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`wrote governed-states.json: ${Object.keys(out).length} states, ${Object.values(out).flat().length} results, ${Math.round(fs.statSync(file).size / 1024)} KB`);
}

(async () => {
  if (process.argv[2] !== "states") await countries();
  if (process.argv[2] !== "countries") await states();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
