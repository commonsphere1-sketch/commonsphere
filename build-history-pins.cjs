#!/usr/bin/env node
/**
 * build-history-pins.cjs
 *
 * What stands on the History page's line, from the first societies to today: for the world, each continent, each
 * country and each US state, the events of fifteen strands -
 *
 *   rule      its former states, kingdoms and empires, its independence, its changes of regime, its place in the United Nations
 *   law       its constitution of today, and its earlier ones, codes, statutes, treaties and cases
 *   culture   its archaeological cultures and sites, monuments, writing, books, art, universities and inventions
 *   war       its wars, revolutions, coups and unrest  } from the site's own record of events
 *   disaster  its disasters and epidemics              } (build-event-history.cjs)
 *   rights    its movements, and the laws and cases on rights, equality, slavery and the vote
 *   people    those of its people, no longer living, who are most widely known: told at the year of their birth
 *   vote      its leaders and its elections, from the site's own record of them (static/elections/history and
 *             static/predecessors, whose builds say how each is checked)
 *   econ      its currencies, central bank and stock exchange, its companies, its trade and its crises
 *   science   its inventions, academies, observatories, space flights and scientific works
 *   faith     its religions and orders, councils, scriptures and houses of worship
 *   move      its expeditions, migrations and deportations
 *   build     its railways, canals, dams, bridges, airports, power stations and tall buildings
 *   nature    its national parks, reserves, botanical gardens and zoos
 *   sport     its Games and championships, clubs, stadiums and governing bodies
 *
 * Records read:
 *   Wikidata (CC0)          each item's dates, its country, its place, its Encyclopaedia Britannica article, its
 *                           UNESCO World Heritage number and its English Wikipedia article.
 *   CIA World Factbook      each country's independence and constitution, in the Factbook's words (US public domain).
 *   V-Dem                   each country's regime, year by year since 1789 (static/elections/history): a change is told
 *                           where the new regime lasted ten years, or stands now.
 *   United Nations          each member's day of admission (data/countryUn.ts).
 *   Wikipedia (CC BY-SA)    the first sentences on each item shown, credited where they are read.
 *
 * Which are shown: in each strand and each age, those with an article in the most languages of Wikipedia - a measure
 * of how widely a thing is known, not of how much it mattered, and the page says so. No more than half of them are of
 * one sort (sites, books, universities...), where there are others.
 *
 * Dates are the record's, at the precision it gives. Where it gives more than one: if they lie within a tenth of its
 * age of each other the earliest and the latest are shown; if they are further apart the item is left out, as its date
 * is not settled in the record. A date must also agree with the opening of the item's own article, wherever that opening
 * gives any date: an item whose two records disagree is left out, and one whose records differ on the day only is shown by
 * its year.
 *
 * A treaty, or a war of several lands, is listed for a country only where the opening of its article names that country.
 *
 * Where: the present-day country an item's record names; failing that, the one its point lies in, by the site's own
 * outlines; failing that, the one the capital of the former state it belonged to lies in. A former state stands in
 * each present-day country its record names or one of its capitals lies in - so an empire is not listed in every
 * land it held, and the page says that too.
 *
 * Writes static/history/<CC>.json, US-<ST>.json, world.json and one file for each continent; and
 * src/data/historyIndex.ts, which says how many events each place has and how far back they go.
 *
 *   node build-history-pins.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const official = require("./history-official.cjs");

const TODAY = new Date().toISOString().slice(0, 10);
const CACHE = path.join(os.tmpdir(), "commonsphere-history-pins");
fs.mkdirSync(CACHE, { recursive: true });
const OUT = path.join(__dirname, "static/history");
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (s) => crypto.createHash("md5").update(s).digest("hex").slice(0, 16);

/** Whether an answer is still kept from an earlier run. */
const held = (name, days = 90) => { const at = path.join(CACHE, name); return fs.existsSync(at) && Date.now() - fs.statSync(at).mtimeMs < days * 864e5; };
async function get(name, url, init, days, ok = (t) => t) {
  const at = path.join(CACHE, name);
  if (fs.existsSync(at) && Date.now() - fs.statSync(at).mtimeMs < days * 864e5) return ok(fs.readFileSync(at, "utf8"));
  let last;
  for (let a = 1; a <= 5; a++) {
    try {
      const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(75000) });
      if (r.ok) {
        const t = await r.text();
        const v = ok(t); // an answer cut short is not kept
        fs.writeFileSync(at, t);
        return v;
      }
      last = new Error(`HTTP ${r.status}`);
      if (r.status === 429) await sleep(Math.min(60, +(r.headers.get("retry-after") ?? 10)) * 1000);
      if (r.status === 404) break;
    } catch (e) {
      last = e;
    }
    await sleep(2000 * a);
  }
  throw new Error(`${name}: ${last.message}`);
}
/** Runs the jobs a few at a time. */
async function each(list, n, fn) {
  const todo = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (todo.length) await fn(todo.shift()); }));
}
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX hint: <http://www.bigdata.com/queryHints#> `;
/** A query of Wikidata; its rows as plain objects, item addresses cut to their ids. */
const sparql = (q) =>
  get(`q-${md5(q)}.json`, "https://query.wikidata.org/sparql", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" }, body: "query=" + encodeURIComponent(PREFIX + q) }, 20, (t) =>
    JSON.parse(t).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace("http://www.wikidata.org/entity/", "")]))),
  );

// ── The site's places ────────────────────────────────────────────────────────
const countriesText = fs.readFileSync(path.join(__dirname, "src/data/countriesData.ts"), "utf8");
const SITE = new Map(); // code -> { name, continent }
for (const m of countriesText.matchAll(/\bname:\s*"([^"]+)"[^}]*?\bcode:\s*"([A-Z]{2})"[^}]*?\bcontinent:\s*"([^"]+)"/gs)) if (!SITE.has(m[2])) SITE.set(m[2], { name: m[1], continent: m[3] });
if (SITE.size < 200) throw new Error(`countriesData.ts: only ${SITE.size} countries read`);

let countryAt = () => null;
let stateAt = () => null;
async function outlines() {
  const { geoContains, geoBounds } = await import("d3-geo");
  const { feature } = require("topojson-client");
  const join = fs.readFileSync(path.join(__dirname, "src/data/mapJoin.ts"), "utf8");
  const aliases = Object.fromEntries([...join.matchAll(/^\s*(?:"([^"]+)"|([A-Za-z]+)):\s*"([^"]+)",$/gm)].map((m) => [m[1] ?? m[2], m[3]]));
  const norm = (s) => s.toLowerCase().replace(/[‘’']/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  const byName = new Map([...SITE].map(([c, v]) => [norm(v.name), c]));
  const finder = (shapes) => {
    const inside = (lon, lat) => {
      for (const s of shapes) {
        const [[x0, y0], [x1, y1]] = s.b;
        if (lat < y0 || lat > y1) continue;
        if (x0 <= x1 ? lon < x0 || lon > x1 : lon < x0 && lon > x1) continue;
        if (geoContains(s.f, [lon, lat])) return s.code;
      }
      return null;
    };
    // A point just off an outline is in the one place within about ten kilometres of it, where only one is that near.
    return (lon, lat) => {
      const c = inside(lon, lat);
      if (c) return c;
      const near = new Set();
      const k = 1 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      for (const r of [0.04, 0.09]) for (let a = 0; a < 12; a++) {
        const h = inside(lon + r * k * Math.cos((a * Math.PI) / 6), lat + r * Math.sin((a * Math.PI) / 6));
        if (h) near.add(h);
      }
      return near.size === 1 ? [...near][0] : null;
    };
  };
  const world = require("world-atlas/countries-50m.json");
  countryAt = finder(
    feature(world, world.objects.countries).features.flatMap((f) => {
      const code = byName.get(norm(aliases[f.properties.name] ?? f.properties.name)) ?? { Somaliland: "SO", "N. Cyprus": "CY" }[f.properties.name];
      return code ? [{ code, f, b: geoBounds(f) }] : [];
    }),
  );
  const us = require("us-atlas/states-10m.json");
  const FIPS = { "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", 10: "DE", 11: "DC", 12: "FL", 13: "GA", 15: "HI", 16: "ID", 17: "IL", 18: "IN", 19: "IA", 20: "KS", 21: "KY", 22: "LA", 23: "ME", 24: "MD", 25: "MA", 26: "MI", 27: "MN", 28: "MS", 29: "MO", 30: "MT", 31: "NE", 32: "NV", 33: "NH", 34: "NJ", 35: "NM", 36: "NY", 37: "NC", 38: "ND", 39: "OH", 40: "OK", 41: "OR", 42: "PA", 44: "RI", 45: "SC", 46: "SD", 47: "TN", 48: "TX", 49: "UT", 50: "VT", 51: "VA", 53: "WA", 54: "WV", 55: "WI", 56: "WY" };
  stateAt = finder(feature(us, us.objects.states).features.flatMap((f) => (FIPS[f.id] ? [{ code: FIPS[f.id], f, b: geoBounds(f) }] : [])));
}
const point = (s) => /^Point\((-?[\d.eE+-]+) (-?[\d.eE+-]+)\)$/.exec(s ?? "")?.slice(1).map(Number);

// ── Dates: as build-event-history.cjs reads them ─────────────────────────────
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const JULIAN = "Q1985786";
/** A proleptic Gregorian date as a Julian calendar date - the inverse of what Wikidata's export did. */
function toJulian(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  const c = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045 + 32082;
  const dd = Math.floor((4 * c + 3) / 1461), e = c - Math.floor((1461 * dd) / 4), m2 = Math.floor((5 * e + 2) / 153);
  return [dd - 4800 + Math.floor(m2 / 10), m2 + 3 - 12 * Math.floor(m2 / 10), e - Math.floor((153 * m2 + 2) / 5) + 1];
}
/** [year (astronomical: 0 is 1 BC), month, day, precision], in the calendar the date was kept in. */
function timeParts(value, precision, calendar) {
  const m = /^(-?)(\d+)-(\d\d)-(\d\d)/.exec(value);
  if (!m) return null;
  let y = (m[1] ? -1 : 1) * +m[2], mo = +m[3] || 1, d = +m[4] || 1, p = Math.min(11, +precision);
  if (calendar === JULIAN && p >= 10) [y, mo, d] = toJulian(y, mo, d);
  // A year alone is given as its first of January, in its own calendar; where it was turned into the other, it falls in the last days of the year before.
  else if (p === 9 && mo === 12 && d > 20) y += 1;
  // The first of January, given as a day, is how many records write a year alone.
  if (p >= 10 && mo === 1 && d === 1) p = 9;
  return [y, mo, d, p];
}
const yearWords = (y) => (y <= 0 ? `${1 - y} BC` : `${y}`);
const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
function words([y, mo, d, p]) {
  if (p >= 11) return `${d} ${MONTHS[mo - 1]} ${yearWords(y)}`;
  if (p === 10) return `${MONTHS[mo - 1]} ${yearWords(y)}`;
  if (p === 9) return yearWords(y);
  if (p === 8) return y > 0 ? `${Math.floor(y / 10) * 10}s` : `about ${yearWords(y)}`;
  if (p === 7) return y > 0 ? `${ord(Math.floor((y - 1) / 100) + 1)} century` : `${ord(Math.floor(-y / 100) + 1)} century BC`;
  return y > 0 ? `${ord(Math.floor((y - 1) / 1000) + 1)} millennium` : `${ord(Math.floor(-y / 1000) + 1)} millennium BC`;
}
/** The year a date stands at on the line: its own, or the middle of the decade, century or millennium it names. */
function lineYear([y, , , p]) {
  if (p >= 9) return y;
  if (p === 8) return y > 0 ? Math.floor(y / 10) * 10 + 5 : y;
  if (p === 7) return y > 0 ? Math.floor((y - 1) / 100) * 100 + 50 : -Math.floor(-y / 100) * 100 - 50;
  return y > 0 ? Math.floor((y - 1) / 1000) * 1000 + 500 : -Math.floor(-y / 1000) * 1000 - 500;
}
const THIS_YEAR = +TODAY.slice(0, 4);
/** One date from those a record gives: null where they are too far apart to be one. */
function settle(list) {
  const ok = list.filter(Boolean);
  if (!ok.length) return null;
  const finest = Math.max(...ok.map((t) => Math.min(9, t[3])));
  const at = ok.filter((t) => Math.min(9, t[3]) === finest).sort((a, b) => a[0] - b[0] || b[3] - a[3]);
  const [lo, hi] = [at[0], at.at(-1)];
  if (lo[0] === hi[0]) {
    // One year: said to the day or month only where they agree on it.
    const day = at.filter((t) => t[3] >= 10);
    const one = day.length ? day[0] : lo;
    const same = day.every((t) => t[1] === one[1] && (t[3] < 11 || one[3] < 11 || t[2] === one[2]));
    return { y: lineYear(one), w: words(same ? one : [one[0], 1, 1, 9]) };
  }
  const apart = Math.abs(lineYear(hi) - lineYear(lo));
  if (apart > Math.max(3, (THIS_YEAR - lineYear(lo)) * 0.1)) return null;
  return { y: lineYear(lo), w: `${words([lo[0], 1, 1, Math.min(9, lo[3])])} to ${words([hi[0], 1, 1, Math.min(9, hi[3])])}`, more: 1 };
}

// ── The strands and their records ────────────────────────────────────────────
const under = (root, min) => `SELECT DISTINCT ?i ?n WHERE { ?k wdt:P279* wd:${root} . ?i wdt:P31 ?k ; wikibase:sitelinks ?n . FILTER(?n >= ${min}) }`;
const direct = (kinds, min) => `SELECT DISTINCT ?i ?n WHERE { VALUES ?k { ${kinds.map((k) => "wd:" + k).join(" ")} } ?i wdt:P31 ?k ; wikibase:sitelinks ?n . FILTER(?n >= ${min}) }`;
/** The same, read from the most-told items down: for kinds with a million members (paintings), which the plain query cannot get through in time. */
const ranged = (kinds, min) => `SELECT DISTINCT ?i ?n WHERE { hint:Query hint:optimizer "None" . ?i wikibase:sitelinks ?n . hint:Prior hint:rangeSafe true . FILTER(?n >= ${min}) ?i wdt:P31 ?k . VALUES ?k { ${kinds.map((k) => "wd:" + k).join(" ")} } }`;
/** People no longer living, from the most told down, a band at a time. */
const folk = (from, to) => `SELECT ?i ?n WHERE { hint:Query hint:optimizer "None" . ?i wikibase:sitelinks ?n . hint:Prior hint:rangeSafe true . FILTER(?n >= ${from} && ?n < ${to}) ?i wdt:P31 wd:Q5 . FILTER EXISTS { ?i wdt:P570 ?d } }`;
/** [strand, sort, query, which dates it is told by, first to last]. An item is in the first of these that finds it. */
const PICK = [
  ["rule", "declaration", direct(["Q1464916"], 5), ["585", "577", "571"]],
  ["law", "treaty", under("Q131569", 8), ["585", "577", "571", "7588"]],
  ["law", "case", under("Q2334719", 6), ["577", "585"]],
  ["law", "case", direct(["Q19692072", "Q1265353"], 6), ["585", "577", "580"]],
  // Codes, statutes, charters, acts and declarations: the last are Hammurabi's, Magna Carta's and the Universal Declaration's own classes.
  ["law", "law", under("Q846882", 5), ["585", "577", "571", "580", "7588"]],
  ["law", "law", under("Q820655", 6), ["585", "571", "577", "580", "7588"]],
  ["law", "law", direct(["Q922203", "Q19705", "Q1923776", "Q116889157", "Q727002", "Q191296", "Q62662439", "Q2620826", "Q476068", "Q2534790", "Q18009587", "Q105774620", "Q94993180"], 6), ["585", "571", "577", "580", "7588"]],
  ["move", "expedition", under("Q2401485", 3), ["580", "585", "571"]],
  ["move", "migration", under("Q177626", 3), ["580", "585", "571"]],
  ["move", "migration", direct(["Q187668", "Q6784066", "Q3533809"], 5), ["580", "585", "571"]],
  ["move", "migration", under("Q15589476", 3), ["580", "585", "571"]],
  ["move", "migration", under("Q379693", 3), ["580", "585", "571"]],
  // The site's record of events has no class for these.
  ["war", "massacre", under("Q3199915", 8), ["585", "580"]],
  ["rule", "state", under("Q3024240", 5), ["571", "580"]],
  ["rule", "state", under("Q133156", 5), ["571", "580"]],
  ["rule", "state", under("Q164142", 5), ["571", "580"]],
  ["rule", "state", direct(["Q19953632", "Q1352230", "Q12759805", "Q17259945", "Q20203507", "Q2216973", "Q133442"], 5), ["571", "580"]],
  ["science", "space", under("Q2133344", 10), ["619", "580", "585", "571"]],
  ["science", "space", under("Q752783", 12), ["619", "580", "585"]],
  ["science", "space", under("Q26529", 15), ["619", "571"]],
  ["science", "space", under("Q26540", 6), ["619", "571"]],
  ["science", "space", direct(["Q17505024", "Q210112"], 5), ["585", "571"]],
  ["science", "institution", under("Q414147", 5), ["571", "580"]],
  ["science", "institution", under("Q62832", 8), ["571", "1619"]],
  ["science", "institution", under("Q31855", 12), ["571"]],
  ["science", "institution", under("Q955824", 15), ["571"]],
  ["econ", "money", under("Q66344", 4), ["571", "580"]],
  ["econ", "money", under("Q8142", 8), ["571", "580"]],
  ["econ", "market", under("Q11691", 4), ["571"]],
  ["econ", "crisis", under("Q290178", 4), ["580", "585"]],
  ["econ", "crisis", under("Q114380", 4), ["580", "585"]],
  ["econ", "crisis", under("Q176494", 4), ["580", "585"]],
  ["econ", "crisis", under("Q1020018", 3), ["580", "585"]],
  ["econ", "trade", under("Q1129645", 8), ["571", "580"]],
  ["econ", "trade", under("Q405155", 5), ["571", "580"]],
  ["econ", "trade", under("Q162157", 5), ["571", "580"]],
  ["econ", "policy", direct(["Q546113", "Q582577", "Q1371819"], 12), ["580", "571", "585"]],
  ["econ", "company", direct(["Q46970", "Q22687", "Q783794"], 15), ["571", "580"]],
  ["econ", "company", ranged(["Q4830453", "Q6881511", "Q891723", "Q786820"], 30), ["571", "580"]],
  ["faith", "council", under("Q51645", 5), ["585", "580"]],
  ["faith", "council", under("Q111161", 6), ["585", "580"]],
  ["faith", "council", under("Q41521", 4), ["585", "580"]],
  ["faith", "belief", direct(["Q6957341", "Q9174"], 15), ["571", "580"]],
  ["faith", "belief", under("Q13414953", 8), ["571", "580"]],
  ["faith", "belief", under("Q1826286", 8), ["571", "580"]],
  ["faith", "belief", under("Q2061186", 10), ["571", "580"]],
  ["faith", "scripture", under("Q179461", 15), ["571", "1249", "577"]],
  ["faith", "worship", direct(["Q16970", "Q2977", "Q32815", "Q44539", "Q5393308", "Q842402", "Q34627", "Q44613", "Q160742", "Q163687", "Q317557", "Q120560", "Q199451"], 10), ["571", "580", "1619"]],
  ["rights", "movement", under("Q49773", 5), ["580", "571", "585"]],
  ["rights", "movement", under("Q1920810", 10), ["571"]],
  ["sport", "games", under("Q167170", 8), ["580", "585"]],
  ["sport", "games", under("Q5389", 15), ["580", "585"]],
  ["sport", "games", direct(["Q19317", "Q27020041", "Q135976384", "Q260858"], 35), ["580", "585"]],
  ["sport", "club", direct(["Q476028", "Q103229495"], 35), ["571"]],
  ["sport", "ground", direct(["Q483110", "Q1154710", "Q1076486"], 18), ["1619", "571"]],
  ["sport", "body", direct(["Q1478443", "Q2485448", "Q623109"], 8), ["571"]],
  ["nature", "park", under("Q46169", 3), ["571", "580"]],
  ["nature", "park", under("Q179049", 5), ["571", "580"]],
  ["nature", "park", under("Q158454", 5), ["571", "580"]],
  ["nature", "garden", under("Q167346", 8), ["571", "1619"]],
  ["nature", "garden", under("Q43501", 10), ["571", "1619"]],
  ["build", "rail", under("Q728937", 6), ["1619", "571", "580"]],
  ["build", "rail", under("Q5503", 8), ["1619", "571", "580"]],
  ["build", "water", under("Q12284", 8), ["1619", "571", "580"]],
  ["build", "water", direct(["Q12323", "Q1244922", "Q3497167", "Q15911738"], 6), ["1619", "571", "580"]],
  ["build", "air", under("Q1248784", 10), ["1619", "571", "580"]],
  ["build", "bridge", direct(["Q12280", "Q12570", "Q158438", "Q537127", "Q12042110", "Q44377", "Q1311958", "Q1317590", "Q2354973"], 8), ["1619", "571", "580"]],
  ["build", "power", under("Q159719", 8), ["1619", "571", "580"]],
  ["build", "tall", under("Q11303", 12), ["1619", "571", "580"]],
  ["build", "port", under("Q39715", 8), ["1619", "571", "580"]],
  ["culture", "culture", under("Q465299", 5), ["580", "571"]],
  ["culture", "period", under("Q11514315", 12), ["580", "571"]],
  ["culture", "site", under("Q839954", 10), ["571", "580"]],
  ["culture", "work", direct(["Q7725634", "Q35760", "Q37484", "Q116476516"], 20), ["571", "1249", "577"]],
  ["culture", "building", direct(["Q16560", "Q23413", "Q57821", "Q4989906", "Q162875", "Q12518", "Q1440476", "Q153562", "Q24354", "Q207694", "Q7075"], 15), ["571", "580", "1619"]],
  ["culture", "movement", under("Q968159", 8), ["580", "571"]],
  ["culture", "writing", under("Q8192", 20), ["571", "580"]],
  ["culture", "university", under("Q3918", 25), ["571", "580"]],
  ["culture", "art", ranged(["Q3305213", "Q860861", "Q11424", "Q1344", "Q93184", "Q22669139", "Q868557"], 50), ["571", "577"]],
  ["science", "work", ranged(["Q47461344", "Q10383930"], 45), ["577", "571"]],
  ["science", "invention", `SELECT DISTINCT ?i ?n WHERE { ?i wdt:P575 ?d ; wikibase:sitelinks ?n . FILTER(?n >= 40) FILTER NOT EXISTS { ?i wdt:P625 ?c } FILTER NOT EXISTS { ?i wdt:P571 ?f } }`, ["575"]],
  ["culture", "site", `SELECT DISTINCT ?i ?n WHERE { ?i wdt:P1435 wd:Q9259 ; wikibase:sitelinks ?n . FILTER(?n >= 6) }`, ["571", "580"]],
  // For the states: the landmarks the United States lists as its nation's.
  ["culture", "landmark", `SELECT DISTINCT ?i ?n WHERE { ?h wdt:P17 wd:Q30 . ?i wdt:P1435 ?h ; wikibase:sitelinks ?n . FILTER(?n >= 10) }`, ["571", "580", "1619"]],
  ["people", "person", folk(55, 9999), ["569"]],
  ["people", "person", folk(40, 55), ["569"]],
  ["people", "person", folk(30, 40), ["569"]],
  ["people", "person", folk(22, 30), ["569"]],
  ["culture", "landmark", `SELECT DISTINCT ?i ?n WHERE { ?i wdt:P1435 wd:Q624232 ; wikibase:sitelinks ?n . FILTER(?n >= 3) }`, ["571", "580", "1619"]],
];
/** Not a thing of history, by what its record calls it: a body in space, an element, a species, an illness; a resolution, a list; a place that stands today. */
const NOT_ONE = /\b(asteroid|minor planet|moon of|natural satellite|dwarf planet|planet|galaxy|nebula|star\b|star cluster|comet|trans-neptunian|chemical (element|compound)|mineral|species|genus|extinct|dinosaur|isotope|disease|virus|syndrome|infection|Security Council resolution|list article|Wikimedia|fictional|video game|television|TV series|episode|municipality|commune|comune|village|urban area|national park|nature reserve|protected area|lake|mountain|volcano|river|cave system|waterfall|reef|archipelago|atoll)\b/i;
/** A town, city or land of today, unless the record says it is an ancient or former one. */
const TODAY_PLACE = /\b(capital|city|town|country|sovereign state|island|islands|province|region|continent|county|district|neighbou?rhood|unincorporated|census)\b/i;
const ONCE = /\b(ancient|archaeolog\w*|ruins?|ruined|former|historic(al)?|prehistoric|medieval|old|abandoned|pre-columbian|neolithic|bronze age|iron age|defunct|dynasty|empire|kingdom)\b/i;
/** What is a law, a treaty or a judgment, by its name or by what its record calls it; and what is not, whatever class it is put in. */
const LAWISH = /\b(constitution\w*|laws?|code|codex|act|acts|statutes?|edicts?|decrees?|treat(y|ies)|conventions?|agreements?|charter|declaration|proclamation|pacts?|accords?|amendments?|ordinances?|court (case|decision)|legal case|supreme court (case|decision)|judge?ment|ruling|trials?|protocol|bill of rights|reforms?|peace of|bull|concordat|armistice|purchase|abolition|capitulations?|cession|surrender|covenant|order|instrument|referendum|legal (text|code)|prohibition|emancipation|rights)\b/i;
const NOT_LAW = /\b(murders?|killings?|killed|attack|massacre|hostage|rebellion|mutiny|title|office|position|head of|official|parliament|legislature|legislative (body|chamber)|chamber|lower house|upper house|congress of|affair|arrests?|lockdown|crucifixion|circumcision|practice|custom|school of|currency|company|organi[sz]ation|agency|prison|concentration camp|book|film|novel|serial|scandal|impeachment|crisis|disappearance|death of|shooting|kidnapping|robbery|assassination|clothing|hairstyle|binding|incident|standard|licen[cs]e|software)\b/i;
/** What is not history whatever its class: a list, a thing made up. */
const NOT_REAL = /\b(list article|Wikimedia|fictional|fictitious|legendary|mythical|mythological|video game|TV series|television series|episode|proposed|planned|cancell?ed|hoax|hashtag)\b/i;
/** A law, a case or an age that is about rights, and one that is about trade. */
const RIGHTS = /\b(suffrage|right to vote|voting rights|civil rights|human rights|rights of|bill of rights|equality|equal (rights|pay|protection)|slave\w*|emancipation|servitude|apartheid|segregation|discriminat\w*|women|gender|marriages?|abortion|homosexual\w*|same-sex|LGBT\w*|indigenous|native title|labou?r (law|rights)|child labou?r|freedom of|habeas corpus|disabilit\w*|death penalty|capital punishment|torture)\b/i;
const TRADE = /\b(industrial|econom\w*|trade|mercantil\w*|gold rush)\b/i;
/** A written work that is one of learning. */
const LEARNED = /\b(scien\w*|theor\w*|treatise|biolog\w*|physic\w*|mathemat\w*|astronom\w*|medic\w*|anatom\w*|chemi\w*|geograph\w*|botan\w*|encyclop\w*|econom\w*|natural history)\b/i;
/** Armies and fighting; people on the move; the arts; belief; a cause; politics: what a record's own words say an item is, where its class is too wide. */
const FIGHT = /\b(wars?|battles?|military|armed|army|corps|troops|regiment|invasion|siege|raids?|revolts?|rebellion|uprising|insurrection|mutiny|massacres?|genocide|campaign|crusade|attack|armada|guerrill\w*|paramilitary|militia|insurgen\w*|punitive)\b/i;
const MOVED = /\b(explor\w*|voyages?|circumnavigat\w*|scientific|survey\w*|mountaineering|climb\w*|ascent|antarctic\w*|arctic|polar|migrat\w*|emigrat\w*|immigrat\w*|deport\w*|expuls\w*|expell\w*|exiles?|exodus|refugees?|fle(?:e|d|eing)|displace\w*|relocat\w*|resettle\w*|settlers?|coloni[sz]\w*|colonists|diaspora|removal|evictions?|repatriat\w*|population transfer|airlift|boatlift|journey|trek|aliyah|depopulat\w*|pilgrimage)\b/i;
const ARTS = /\b(arts?|artistic|artists?|architect\w*|paint\w*|sculpt\w*|liter\w*|poet\w*|novels?|music\w*|heavy metal|punk|hip[- ]hop|genre|films?|cinema\w*|theat(?:re|er)|design|fashion|aesthetic\w*|styles?|philosoph\w*|thought|subculture|dance|photograph\w*|print\w*|comics|intellectual|cultural|languages?|humanis\w*|renaissance)\b/i;
const BELIEF = /\b(religi\w*|church\w*|christian\w*|catholic\w*|protestant\w*|islam\w*|muslims?|jewish|judais\w*|buddhis\w*|hindu\w*|sect|theolog\w*|spirit\w*|mission\w*|denomination|evangelical)\b/i;
const CAUSE = /\b(rights|suffrag\w*|feminis\w*|women\w*|abolition\w*|slave\w*|labou?r|workers?|unions?|peasants?|farmers?|landless|independence|self-determination|liberation|freedom|protests?|demonstrations?|strikes?|equality|inequality|indigenous|aborigin\w*|black (?:people|power|lives|nationalis\w*|liberation|consciousness)|racial|racism|apartheid|LGBT\w*|gay|transgender|peace|pacifis\w*|non-?violen\w*|disobedience|environmental\w*|climate|students?|youth|democracy|pro-democracy|resistance|social justice|disabilit\w*|temperance|social movement|grassroots|activis\w*|advocacy)\b/i;
const POLITIC = /\b(politic\w*|ideolog\w*|nationalis\w*|party|islamist|militant|unification|monarchis\w*|republican\w*|socialis\w*|communis\w*|fascis\w*)\b/i;
/** Where an item is told: its strand and its sort, or null where it is not what its class says. */
function sift(v, called, d) {
  const is = (strand, sort = v.sort) => ({ strand, sort });
  // Fighting it is about, not a war it only fell in the years of.
  const fought = FIGHT.test(called.replace(/\b(?:(?:first|second) world war|world war (?:i+|one|two)|cold war)\b/gi, ""));
  if (v.strand === "move") {
    if (/\b(space|spaceflight|ISS|Soyuz)\b/i.test(called)) return is("science", "space");
    if (MOVED.test(called)) return is("move");
    if (fought || /\bconflict\b/i.test(called)) return is("war");
    return /\bexpedition\b/i.test(called) && !/^Expedition of /.test(called) ? is("move") : null;
  }
  if (v.strand === "rights" && v.sort === "movement") {
    if (/\b(militants?|separatist|partisans|revolutionary organi[sz]ation|terrorist)\b/i.test(called)) return /\b(political|party|government)\b/i.test(d) ? is("rule") : is("war");
    if (fought && !/\b(rights|suffrag\w*|non-?violen\w*|protests?|peace|abolition\w*)\b/i.test(called)) return is("war");
    if (ARTS.test(called) && !/\b(rights|suffrag\w*|labou?r|protests?|independence|liberation|resistance|abolition\w*|slave\w*)\b/i.test(called)) return is("culture");
    if (BELIEF.test(called) && !CAUSE.test(called)) return is("faith", "belief");
    if (CAUSE.test(called)) return is("rights");
    if (POLITIC.test(called)) return is("rule");
    return /\b(movement|satyagraha)\b/i.test(called) ? is("rights") : null;
  }
  if (v.strand === "faith" && /\b(chivalry|decoration|honou?rs?|award|medal|order of merit)\b/i.test(called)) return null;
  if (v.strand === "faith" && v.sort === "belief" && /\b(militant|political party|paramilitary|armed|political organi[sz]ation|terrorist|islamist)\b/i.test(called)) return is("rule", "movement");
  if (v.strand === "econ") {
    if (/\b(football|sports?|basketball|baseball|cricket|hockey) (?:club|team|franchise)\b|\bF\.?C\.?\b/i.test(called)) return is("sport", "club");
    if (v.sort === "trade" && !/\b(trad(?:e|ing)|merchants?|commerc\w*|compan\w*|bloc|union|market|economic|customs)\b/i.test(called)) return /\b(causeway|trackway|road|route)\b/i.test(called) ? is("build", "road") : null;
  }
  if (v.sort === "space" && /\b(agency|organi[sz]ation|administration|cent(?:re|er)|laboratory|institute)\b/i.test(called)) return is("science", "institution");
  if (v.strand === "science" && v.sort === "institution") {
    if (/\b(gardens?|arboretum)\b/i.test(called)) return is("nature", "garden");
    if (/\b(universit\w*|college|polytechnic|school|(?:military|naval|police) academy)\b/i.test(called)) return is("culture", "university");
    if (/\b(languages?|literature|letters|fine arts|arts|music)\b/i.test(called) && !/\bscien/i.test(called)) return is("culture", "institution");
    if (/\b(census|statistic\w*|villas?|palace|fortress)\b/i.test(called) || !/\b(research|scien\w*|observator\w*|astronom\w*|laborator\w*|learned|space|medic\w*|physic\w*|mathemat\w*|chemi\w*|technolog\w*|engineer\w*|geograph\w*|geolog\w*|botan\w*|academy|telescope)\b/i.test(called)) return null;
  }
  if (v.sort === "invention") {
    if (/\b(sports?|games?|martial art)\b/i.test(d)) return is("sport", "sport");
    if (/\bmusic\w*|\binstruments? (?:played|family)|keyboard instrument/i.test(called)) return is("culture");
  }
  if (v.strand === "nature" && /\b(technology|science|business|theme|amusement|industrial|office) park\b/i.test(called)) return null;
  if (v.strand === "nature" && /\b(country house|house|cemetery|castle|palace|museum|memorial|battlefield)\b/i.test(called) && !/\b(national park|nature reserve|zoo\w*|botanic\w*)\b/i.test(called)) return null;
  return is(v.strand);
}
/** The strands whose classes say by themselves what their items are. */
const PLAIN = new Set(["rights", "people", "econ", "faith", "move", "build", "nature", "sport"]);
/** An invention: what its record calls it says it is one. */
const INVENTION = /\b(invent\w*|technolog\w*|device|machine|vehicle|aircraft|sport|game|telecommunication\w*|communication|system|instrument|engine|antibiotic|drug|vaccine|medication|tool|weapon|computer|software|internet|web|musical instrument|printing|material|explosive|lamp|battery|camera|clock|theorem|theory|law of)\b/i;

const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

// ── The site's own record of wars, upheavals and disasters ───────────────────
const TURNING = new Set([...eval(/const TURNING = new Set\((\[[^\]]+\])\)/.exec(fs.readFileSync(path.join(__dirname, "src/components/ElectionsPlaced.tsx"), "utf8"))[1]), "World war", "Genocide", "Armed conflict", "Insurgency", "Proxy war", "Cold war"]);
/** Of these, what one state's own history is told by, where a country's is told by the war it was part of. */
const LOCAL = new Set(["Massacre", "Skirmish", "Battle", "Siege", "Naval battle", "Military campaign", "Range war", "Military raid"]);
const [TERROR, REVOLT, UNREST, EPIDEMIC, DISASTER, WAR] = [0, 1, 2, 3, 4, 5];
function record() {
  const dir = path.join(__dirname, "src/data/eventHistory");
  const out = new Map(); // qid -> { t, s, l, c, kind, codes }
  const loose = new Map(); // NOAA's or UCDP's address -> { t, w, y, p, d, s, l, c, kind, codes }
  for (const f of fs.readdirSync(dir)) {
    const cc = f.slice(0, 2);
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const e of j.events) {
      if (typeof e.y !== "number" || e.y > THIS_YEAR) continue;
      const kind = j.kinds[e.k];
      const alone = !(e.l ?? []).some((l) => /wikidata\.org\/wiki\/Q/.test(l[1])) && (e.l ?? []).find((x) => /^(?:NOAA NCEI|UCDP)$/.test(x[0]));
      if (alone) {
        if (!e.f) (loose.get(alone[1]) ?? loose.set(alone[1], { ...e, kind, codes: new Set() }).get(alone[1])).codes.add(cc);
        continue;
      }
      const local = e.c === WAR && !TURNING.has(kind);
      if (local && !(cc === "US" && LOCAL.has(kind))) continue;
      // Part of another listed for the country: that one is told instead - but not for a battle, which only its state lists.
      if (e.u !== undefined && !local) continue;
      const q = (e.l ?? []).map((l) => /wikidata\.org\/wiki\/(Q\d+)/.exec(l[1])?.[1]).find(Boolean);
      if (!q) continue;
      if (!out.has(q)) out.set(q, { t: e.t, s: e.s, l: e.l, c: e.c, kind, local, codes: new Map() });
      out.get(q).codes.set(cc, !!e.f);
    }
  }
  return { war: out, loose: [...loose.values()] };
}

// ── The ages of the line ─────────────────────────────────────────────────────
const AGES = [-Infinity, -3000, -1000, 1, 500, 1000, 1500, 1700, 1800, 1850, 1900, 1945, 1990];
const ageOf = (y) => AGES.findLastIndex((a) => y >= a);

(async () => {
  await outlines();

  // 1. What there is, strand by strand.
  const items = new Map(); // qid -> { strand, sort, n, by }
  const found = new Array(PICK.length);
  await each([...PICK.keys()], 4, async (i) => { found[i] = await sparql(PICK[i][2]); });
  PICK.forEach(([strand, sort, , by], i) => {
    for (const r of found[i]) if (!items.has(r.i)) items.set(r.i, { strand, sort, n: +r.n, by });
    console.log(`  ${strand}/${sort}: ${found[i].length}`);
  });
  const { war, loose } = record();
  for (const q of war.keys()) items.delete(q);
  console.log(`  war: ${war.size}`);

  // 2. Their dates, places and words.
  const ids = [...items.keys()].filter((q) => items.get(q).sort !== "person");
  const folks = [...items.keys()].filter((q) => items.get(q).sort === "person");
  const all = [...ids, ...war.keys()];
  const born = new Map(); // person -> where they were born
  const dates = new Map(), places = new Map(), text = new Map(), at = new Map(), count = new Map();
  const push = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]));
  const V = (l) => `VALUES ?i { ${l.map((x) => "wd:" + x).join(" ")} }`;
  const jobs = [];
  // Each thing asked is kept item by item for ten days, so that a class added above asks only for its own items.
  const stores = new Map();
  const ask = (name, ids, query, use) => {
    const at = path.join(CACHE, `i-${name}.json`);
    if (!stores.has(name)) stores.set(name, fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : { asked: {}, rows: {} });
    const kept = stores.get(name);
    const now = Date.now();
    const todo = [];
    for (const q of ids) {
      if (now - (kept.asked[q] ?? 0) < 10 * 864e5) for (const r of kept.rows[q] ?? []) use({ i: q, ...r });
      else todo.push(q);
    }
    for (const c of chunks(todo, 1500))
      jobs.push(async () => {
        const rows = await sparql(query(`VALUES ?i { ${c.map((x) => "wd:" + x).join(" ")} }`));
        for (const q of c) { kept.asked[q] = now; delete kept.rows[q]; }
        for (const { i, ...r } of rows) { (kept.rows[i] ??= []).push(r); use({ i, ...r }); }
      });
  };
  const DATES = ["571", "577", "580", "585", "1249", "1619", "575", "7588", "576", "582", "619"];
  const WHEN = (p) => (v) => `SELECT ?i ?t ?pc ?cal WHERE { ${v} ?i p:P${p} ?s . ?s a wikibase:BestRank ; psv:P${p} ?v . ?v wikibase:timeValue ?t ; wikibase:timePrecision ?pc ; wikibase:timeCalendarModel ?cal }`;
  const dated = (p, ids) => ask(`P${p}`, ids, WHEN(p), (r) => push(dates, `${r.i}|${p}`, timeParts(r.t, r.pc, r.cal)));
  const article = (r) => r.a && decodeURIComponent(r.a.split("/wiki/")[1]).replace(/_/g, " ");
  for (const p of ["580", "582", "585"]) dated(p, [...war.keys()]);
  for (const p of DATES) dated(p, ids);
  ask("places", ids, (v) => `SELECT ?i ?p ?x WHERE { ${v} VALUES ?p { wdt:P17 wdt:P495 wdt:P1001 wdt:P36 } ?i ?p ?x }`, (r) => push(places, `${r.i}|${r.p.split("/P")[1]}`, r.x));
  ask("point", all, (v) => `SELECT ?i ?c WHERE { ${v} ?i wdt:P625 ?c }`, (r) => { if (!at.has(r.i)) at.set(r.i, point(r.c)); });
  ask("text", all, (v) => `SELECT ?i ?n ?l ?d ?a ?b ?u WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i rdfs:label ?l . FILTER(LANG(?l) = "en") } OPTIONAL { ?i schema:description ?d . FILTER(LANG(?d) = "en") } OPTIONAL { ?a schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { ?i wdt:P1417 ?b } OPTIONAL { ?i wdt:P757 ?u } }`, (r) => {
    if (!text.has(r.i)) text.set(r.i, { l: r.l, d: r.d, a: article(r), b: r.b, u: r.u });
    count.set(r.i, +r.n);
  });
  // A person: when they were born and died, whose citizen they were, and where they were born.
  for (const p of ["569", "570"]) dated(p, folks);
  ask("citizen", folks, (v) => `SELECT ?i ?x WHERE { ${v} ?i wdt:P27 ?x }`, (r) => push(places, `${r.i}|27`, r.x));
  ask("born", folks, (v) => `SELECT ?i ?c WHERE { ${v} ?i wdt:P19 ?b . ?b wdt:P625 ?c }`, (r) => { if (!born.has(r.i)) born.set(r.i, point(r.c)); });
  ask("person", folks, (v) => `SELECT ?i ?n ?l ?d ?a ?b WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i rdfs:label ?l . FILTER(LANG(?l) = "en") } OPTIONAL { ?i schema:description ?d . FILTER(LANG(?d) = "en") } OPTIONAL { ?a schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { ?i wdt:P1417 ?b } }`, (r) => { if (!text.has(r.i)) text.set(r.i, { l: r.l, d: r.d, a: article(r), b: r.b }); });
  // Its number in each official register and national library.
  const listed = new Map(); // item -> { property: number }
  const REGISTERED = [...official.REGISTERS.map((r) => r[0]), "P227"];
  const registers = (l) => ask("registers", l, (v) => `SELECT ?i ?p ?x WHERE { ${v} VALUES ?p { ${REGISTERED.map((p) => `wdt:${p}`).join(" ")} } ?i ?p ?x }`, (r) => {
    const p = r.p.split("/").pop(), at = listed.get(r.i) ?? listed.set(r.i, {}).get(r.i);
    if (!at[p] || r.x < at[p]) at[p] = r.x;
  });
  registers([...all, ...folks]);
  const answer = async () => {
    const todo = jobs.splice(0);
    let done = 0;
    try {
      await each(todo, 4, async (j) => { await j(); if (++done % 25 === 0) console.log(`  read ${done} of ${todo.length}`); });
    } finally {
      for (const [name, kept] of stores) fs.writeFileSync(path.join(CACHE, `i-${name}.json`), JSON.stringify(kept));
    }
  };
  await answer();

  // 3. Countries and states by their Wikidata items; and where each former state's capitals stand.
  const present = new Map((await sparql(`SELECT ?i ?c WHERE { ?i wdt:P297 ?c }`)).filter((r) => SITE.has(r.c)).map((r) => [r.i, r.c]));
  const stateItem = new Map((await sparql(`SELECT ?i ?c WHERE { ?i wdt:P300 ?c . FILTER(STRSTARTS(?c, "US-")) }`)).map((r) => [r.i, r.c.slice(3)]));
  const former = new Set();
  for (const [k, l] of places) if (!k.endsWith("|36")) for (const x of l) if (/^Q\d+$/.test(x) && !present.has(x)) former.add(x);
  for (const [q, v] of items) if (v.sort === "state") former.add(q);
  const capitals = new Map(), capitalStates = new Map();
  await each(chunks([...former], 1500), 3, async (c) => {
    for (const r of await sparql(`SELECT ?i ?x ?c WHERE { ${V(c)} ?i wdt:P36 ?x . ?x wdt:P625 ?c }`)) { const p = point(r.c); const cc = p && countryAt(...p); if (cc) push(capitals, r.i, cc); if (cc === "US") { const st = stateAt(...p); if (st) push(capitalStates, r.i, st); } }
  });

  // 4. Each item, placed, with the dates its record gives, the finest first.
  const events = [];
  const left = { undated: 0, unsettled: 0, unplaced: 0, unnamed: 0, other: 0 };
  /** A name as the encyclopaedia titles it: more settled than the record's label; its bracketed word dropped, unless it is a year. */
  const named = (x, label, whole) => {
    const t = (x?.a ? whole ? x.a : x.a.replace(/ \((?![^)]*\d)[^)]*\)$/, "") : label) ?? "";
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const whensOf = (q, props) => {
    const given = props.map((p) => (dates.get(`${q}|${p}`) ?? []).filter(Boolean)).filter((l) => l.length);
    const fine = (l) => Math.max(...l.map((t) => Math.min(9, t[3])));
    return { any: given.length > 0, whens: given.map((l, i) => [l, fine(l), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([l]) => settle(l)).filter((w) => w && w.y <= THIS_YEAR) };
  };
  const nobel = new Map(); // laureate -> their page
  const inRegisters = (q) => {
    const at = listed.get(q) ?? {};
    const l = official.REGISTERS.filter(([p]) => at[p]).map(([p, label, to]) => [label, to(at[p])]);
    // One national library is enough, and three registers.
    return l.filter((r, i) => !(r[0] === "National Library of France" && l.some((o) => o[0] === "Library of Congress"))).slice(0, 3);
  };
  const linksOf = (q, x) => [
    ...(nobel.has(q) ? [["Nobel Prize", nobel.get(q)]] : []),
    ...(x?.u ? [["UNESCO World Heritage", `https://whc.unesco.org/en/list/${x.u.replace(/[a-z]+$/i, "").split("-")[0]}`]] : []),
    ...inRegisters(q),
    ...(x?.b ? [["Britannica", `https://www.britannica.com/${x.b}`]] : []),
    ["Wikidata", `https://www.wikidata.org/wiki/${q}`],
    ...(x?.a ? [["Wikipedia", `https://en.wikipedia.org/wiki/${encodeURIComponent(x.a.replace(/ /g, "_"))}`]] : []),
  ];
  const prizes = await official.laureates({ get });
  for (const p of prizes) nobel.set(p.q, p.u);
  for (const [q, v] of items) {
    const x = text.get(q);
    if (!x?.l || !x.a) { left.unnamed++; continue; }
    const d = x.d ?? "";
    const called = `${x.a} ${d}`;
    if (/^(list of|lists of|timeline of|outline of)/i.test(x.a) || NOT_REAL.test(d) || (!PLAIN.has(v.strand) && v.sort !== "space" && NOT_ONE.test(d))) { left.other++; continue; }
    // A park or a reserve is one by what its record calls it: the class holds towns and lakes too.
    if (v.strand === "nature" && !/\b(parks?|reserves?|gardens?|arboretum|zoo\w*|sanctuary|protected|conserv\w*|biosphere|monument|refuge|aquarium|menagerie)\b/i.test(called)) { left.other++; continue; }
    if (v.strand === "science" && v.sort === "work" && !LEARNED.test(d)) { left.other++; continue; }
    if (v.sort === "period") v.strand = /\b(slave\w*|apartheid|suffrage|civil rights)\b/i.test(called) ? "rights" : TRADE.test(called) ? "econ" : "culture";
    const told = sift(v, called, d);
    if (!told) { left.other++; continue; }
    Object.assign(v, told);
    if (v.strand === "law" && (!LAWISH.test(called) || NOT_LAW.test(called))) { left.other++; continue; }
    if (v.strand === "law" && /^(National )?Order of |\b(honou?rs?|award|medal|decoration|chivalry|order of merit)\b/i.test(called)) { left.other++; continue; }
    if (v.strand === "law" && RIGHTS.test(called)) v.strand = "rights";
    // A ward or a county that was: not a state.
    if (v.sort === "state" && /\b(ward|district|municipality|borough|parish|commune|arrondissement|county|constituency|canton|electorate)\b/i.test(d)) { left.other++; continue; }
    if (v.sort === "invention" && (!INVENTION.test(d) || /\b(concept|idea|model of the universe)\b/i.test(d))) { left.other++; continue; }
    if ((v.strand === "culture" || v.sort === "state") && TODAY_PLACE.test(d) && !ONCE.test(d) && !["culture", "building", "work", "landmark", "university", "art", "writing"].includes(v.sort)) { left.other++; continue; }
    if (/^(?:the |a |an )?(?:largest |capital |historic |spa |coastal |port |county |principal )*(?:city|town|capital)\b/i.test(d) && !ONCE.test(d)) { left.other++; continue; }
    // A camp or a battlefield kept as a site is told among the wars, not the culture.
    if (v.strand === "culture" && /\b(concentration|extermination|internment|death) camp|\bbattlefield\b/i.test(d)) v.strand = "war";
    if (v.sort === "person") {
      // The years alone: a life is told from its birth to its death.
      const given = (p) => (dates.get(`${q}|${p}`) ?? []).filter(Boolean);
      const years = (p) => settle(given(p).map((t) => [t[0], 1, 1, Math.min(9, t[3])]));
      // Known only to the thousand years: told where the Encyclopaedia Britannica tells of them too.
      if (!x.b && ["569", "570"].some((p) => given(p).some((t) => t[3] < 7))) { left.undated++; continue; }
      const from = years("569"), to = years("570");
      if (!from || !to || from.more || to.more || to.y < from.y || to.y - from.y > 122) { left[from && to ? "unsettled" : "undated"]++; continue; }
      // Before about 800 BC no year of birth is known, only reckoned.
      if (from.y < -800 && /^\d+ BC$/.test(from.w)) from.w = `about ${from.w}`;
      const codes = new Set((places.get(`${q}|27`) ?? []).filter((c) => present.has(c)).map((c) => present.get(c)));
      const xy = born.get(q);
      const home = xy && countryAt(...xy);
      if (home) codes.add(home);
      if (!codes.size) for (const h of places.get(`${q}|27`) ?? []) for (const c of capitals.get(h) ?? []) codes.add(c);
      if (!codes.size) left.unplaced++;
      const st = home === "US" ? stateAt(...xy) : null;
      events.push({ q, strand: "people", sort: "person", n: v.n, t: named(x, x.l), whens: [from], end: to, s: x.d, a: x.a, codes, states: new Set(st ? [st] : []), l: linksOf(q, x) });
      continue;
    }
    const { any, whens } = whensOf(q, v.by);
    // The line begins with the first settled peoples: what is older is the earth's history, or a guess.
    for (let i = whens.length - 1; i >= 0; i--) if (whens[i].y < -14000) whens.splice(i, 1);
    if (!whens.length) { left[any ? "unsettled" : "undated"]++; continue; }
    const here = (p) => (places.get(`${q}|${p}`) ?? []).filter((c) => present.has(c)).map((c) => present.get(c));
    const xy = at.get(q);
    let codes = new Set();
    // A former state stands where its capitals do; failing that, in the lands its record names.
    if (v.sort === "state") for (const c of capitals.get(q) ?? []) codes.add(c);
    if (!codes.size) codes = new Set([...here("17"), ...(v.sort === "state" ? [] : [...here("495"), ...here("1001")])]);
    if (!codes.size && xy) { const c = countryAt(...xy); if (c) codes.add(c); }
    if (!codes.size) for (const p of ["17", "495", "1001"]) for (const h of places.get(`${q}|${p}`) ?? []) if (!present.has(h) && !codes.size) for (const c of capitals.get(h) ?? []) codes.add(c);
    if (!codes.size) left.unplaced++;
    const states = new Set();
    if (codes.has("US") || (v.sort === "state" && xy)) {
      for (const p of ["17", "1001", "495"]) for (const h of places.get(`${q}|${p}`) ?? []) if (stateItem.has(h)) states.add(stateItem.get(h));
      for (const c of capitalStates.get(q) ?? []) states.add(c);
      if (!states.size && xy && v.sort !== "treaty") { const s = stateAt(...xy); if (s) states.add(s); }
    }
    const end = ["state", "culture", "movement", "period", "expedition", "migration"].includes(v.sort) || (PLAIN.has(v.strand) && v.strand !== "build" && v.sort !== "money") ? settle(["576", "582"].map((p) => (dates.get(`${q}|${p}`) ?? []).filter(Boolean)).find((l) => l.length) ?? []) : null;
    // A film or a book first shown here and later there is told by its first year.
    if (v.sort === "art" || v.sort === "work") for (const w of whens) if (w.more) w.w = w.w.split(" to ")[0];
    events.push({ q, strand: v.strand, sort: v.sort, n: v.n, t: named(x, x.l, v.sort === "landmark"), whens, end, s: x.d, a: x.a, codes, states, l: linksOf(q, x) });
  }
  for (const [q, v] of war) {
    const x = text.get(q);
    if (!x?.a || /^(Murder|Killing|Disappearance|Kidnapping) of\b/.test(x.a) || /\b(mafia|gang|mob|fiction\w*|sports?|football|legend\w*|myth\w*)\b/i.test(x.d ?? "")) { left.unnamed++; continue; }
    const start = whensOf(q, ["580"]).whens[0], once = whensOf(q, ["585"]).whens[0], end = settle((dates.get(`${q}|582`) ?? []).filter(Boolean));
    const when = start ?? once;
    if (!when || when.y < -14000) { left.undated++; continue; }
    const states = new Set();
    const xy = at.get(q);
    if (v.codes.has("US") && !v.codes.get("US") && xy) { const s = stateAt(...xy); if (s) states.add(s); }
    const strand = v.c === EPIDEMIC || v.c === DISASTER ? "disaster" : "war";
    events.push({ q, strand, sort: String(v.c), kind: v.kind, n: count.get(q) ?? 0, t: named(x, v.t), whens: [when], end: start && end && end.w !== start.w ? end : null, s: x.d ?? v.s, a: x.a, codes: new Set(v.codes.keys()), away: v.codes, local: v.local, states, l: [...(v.l ?? []).filter((l) => /^(?:NOAA|UCDP|GDACS)/.test(l[0])).slice(0, 2), ...linksOf(q, x)] });
  }
  console.log(`  events ${events.length} - left out: ${JSON.stringify(left)}`);

  // 5. What the Factbook, the United Nations and the site's list of states add.
  const own = new Map(); // place -> events
  const called = new Map([...SITE].map(([c, v]) => [c, new Set([v.name])])); // the names a text may give a country
  {
    const REPO = "https://raw.githubusercontent.com/factbook/factbook.json/master";
    const tree = await get("fb-tree.json", "https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1", {}, 60);
    const paths = JSON.parse(tree).tree.map((x) => x.path).filter((p) => /^[a-z-]+\/[a-z]{2}\.json$/.test(p));
    const nameKey = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?\)|,.*$/g, "").replace(/^the /, "").replace(/[^a-z]+/g, " ").trim();
    const codeOf = new Map([...SITE].map(([c, v]) => [nameKey(v.name), c]));
    const ALSO = { burma: "MM", "turkey turkiye": "TR", turkiye: "TR", czechia: "CZ", "cote d ivoire": "CI", "cabo verde": "CV", "timor leste": "TL", bahamas: "BS", gambia: "GM", micronesia: "FM", eswatini: "SZ" };
    let n = 0;
    const held = { constitution: 0, regime: 0 };
    await each(paths, 8, async (p) => {
      const j = await get(`fb-${p.replace("/", "-")}`, `${REPO}/${p}`, {}, 60, JSON.parse);
      const g = j.Government ?? {};
      const names = [g["Country name"]?.["conventional short form"]?.text, g["Country name"]?.["conventional long form"]?.text].filter(Boolean).map((s) => s.replace(/<[^>]+>/g, "").trim());
      let c = null;
      for (const s of names) c ??= codeOf.get(nameKey(s)) ?? ALSO[nameKey(s)] ?? null;
      const long = names[1] ?? "";
      if (/^Democratic Republic of the Congo/i.test(long)) c = "CD";
      else if (/^Republic of the Congo/i.test(long)) c = "CG";
      else if (/^Republic of Korea/i.test(long)) c = "KR";
      else if (/^Democratic People/i.test(long)) c = "KP";
      if (!c) return;
      for (const s of names) if (s.length > 3) called.get(c).add(s.replace(/^the /i, ""));
      for (const a of (j["People and Society"]?.Nationality?.adjective?.text ?? "").replace(/<[^>]+>/g, "").replace(/\(.*?\)/g, "").split(/,|;| or /)) if (a.trim().length > 3) called.get(c).add(a.trim());
      const lawAt = path.join(__dirname, `static/law/${c}.json`);
      const law = fs.existsSync(lawAt) ? (JSON.parse(fs.readFileSync(lawAt, "utf8")).constitution?.history ?? "") : "";
      // What it says of the latest; or, of a country with one, the day it says that one came into force.
      const bare = law.replace(/\s*\([^)]*\)/g, "");
      const latest = /(?:^|;\s*|,\s*)((?:latest|current|present)\b.*)$/is.exec(bare)?.[1] ?? ((bare.match(/effective|in(?:to)? force/gi) ?? []).length === 1 && /(?:effective|in(?:to)? force) (?:on )?(?:\d|[A-Z])/.test(bare) ? bare : null);
      if (latest) {
        const D = "(?:(\\d{1,2}) )?(?:(" + MONTHS.join("|") + ") )?(\\d{4})";
        const dated = [...latest.matchAll(new RegExp(D, "g"))].filter((m) => +m[3] <= THIS_YEAR);
        const force = [...latest.matchAll(new RegExp("(?:effective|in force|entered into force|came into force|went into effect)(?: on| in| since)? " + D, "gi"))].filter((m) => +m[3] <= THIS_YEAR).pop();
        const m = force ?? dated[dated.length - 1];
        // Where it says more after its date - amended, suspended - the sentence says so too: it is given whole.
        if (m && m[3]) { push(own, c, { q: `constitution-${c}`, strand: "law", sort: "constitution", n: 1e6, t: `${SITE.get(c).name}: the constitution of today`, y: +m[3], w: [m[1], m[2], m[3]].filter(Boolean).join(" "), s: force ? "In force, as the CIA World Factbook gives its history" : "As the CIA World Factbook gives its history", x: law.length > 420 ? "" : law.charAt(0).toUpperCase() + law.slice(1), l: [["CIA World Factbook", `https://github.com/factbook/factbook.json/blob/master/${p}`]] }); held.constitution++; }
      }
      const said = (g.Independence?.text ?? "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      if (!said || /^none|^n\/a/i.test(said)) return;
      // The date it opens with: "12 December 1963 (from the UK)". One that opens otherwise is left to its words elsewhere.
      const m = /^(?:(?:formal(?:ly)?|traditional|official|approximately|about|ca\.?)\s+)?(?:(\d{1,2}) ([A-Z][a-z]+) (\d{3,4})|([A-Z][a-z]+) (\d{3,4})|(\d{3,4}))(?: ?(B\.?C\.?))?/.exec(said);
      if (!m || (m[2] && !MONTHS.includes(m[2])) || (m[4] && !MONTHS.includes(m[4]))) return;
      const y = +(m[3] ?? m[5] ?? m[6]);
      push(own, c, { q: `independence-${c}`, strand: "rule", sort: "independence", n: 1e6, t: `${SITE.get(c).name}: ${/\bfrom (?:the )?[A-Z]|\bindependen(?:ce|t)\b/.test(said) ? "independence" : "the date given for its independence"}`, y: m[7] ? 1 - y : y, w: m[0].trim(), s: "As the CIA World Factbook gives it", x: said.length > 420 ? "" : said.charAt(0).toUpperCase() + said.slice(1), l: [["CIA World Factbook", `https://github.com/factbook/factbook.json/blob/master/${p}`]] });
      n++;
    });
    const un = fs.readFileSync(path.join(__dirname, "src/data/countryUn.ts"), "utf8");
    let u = 0;
    for (const m of un.matchAll(/^\s*"?([A-Z]{2})"?:\s*\{[^\n]*?admitted:\s*"(\d{4})-(\d\d)-(\d\d)"/gm)) {
      if (!SITE.has(m[1])) continue;
      push(own, m[1], { q: `un-${m[1]}`, strand: "rule", sort: "un", n: 1e6, t: "Admitted to the United Nations", y: +m[2], w: `${+m[4]} ${MONTHS[+m[3] - 1]} ${m[2]}`, l: [["United Nations", "https://www.un.org/en/about-us/member-states"]] });
      u++;
    }
    // V-Dem's classes: a change of regime that lasted, or that stands now.
    const TYPES = ["closed autocracy", "electoral autocracy", "electoral democracy", "liberal democracy"];
    const an = (w) => (/^e/.test(w) ? "an " : "a ") + w;
    const ISO3 = new Map((await sparql(`SELECT ?c ?d WHERE { ?i wdt:P297 ?c ; wdt:P298 ?d }`)).map((r) => [r.c, r.d]));
    const SAID = [...fs.readFileSync(path.join(__dirname, "src/data/regimes.ts"), "utf8").matchAll(/said: "([^"]+)"/g)].map((m) => m[1]);
    for (const c of SITE.keys()) {
      const at = path.join(__dirname, `static/elections/history/${c}.json`);
      if (!fs.existsSync(at)) continue;
      const R = JSON.parse(fs.readFileSync(at, "utf8")).regimes ?? [];
      R.forEach(([from, to, type], i) => {
        const was = R[i - 1];
        if (!was || was[1] !== from - 1 || to - from + 1 < (i === R.length - 1 ? 3 : 10)) return;
        push(own, c, { q: `regime-${c}-${from}`, strand: "rule", sort: "regime", n: to - from, t: `From ${an(TYPES[was[2]])} to ${an(TYPES[type])}`, y: from, w: String(from), s: "As V-Dem classes its regime, year by year", x: `${SAID[type]}. V-Dem classes the country so from ${from} ${i === R.length - 1 ? "on" : `to ${to}`}.`, l: [["V-Dem, via Our World in Data", `https://ourworldindata.org/grapher/political-regime?tab=line&country=${ISO3.get(c) ?? ""}`]] });
        held.regime++;
      });
    }
    // A state's admission: told where Wikidata's day for it falls in the year the site's own list has.
    const list = fs.readFileSync(path.join(__dirname, "src/data/statesData.ts"), "utf8");
    const year = new Map([...list.matchAll(/^\s{4}id:\s*"([a-z]{2})"[\s\S]*?^\s{4}statehood:\s*(\d{4})/gm)].map((m) => [m[1].toUpperCase(), +m[2]]));
    let st = 0;
    for (const r of await sparql(`SELECT ?i ?c ?l ?t ?pc ?cal WHERE { ?i wdt:P300 ?c ; wdt:P31 wd:Q35657 ; rdfs:label ?l ; p:P571 ?s . FILTER(LANG(?l) = "en") ?s psv:P571 ?v . ?v wikibase:timeValue ?t ; wikibase:timePrecision ?pc ; wikibase:timeCalendarModel ?cal }`)) {
      const code = r.c.slice(3), t = timeParts(r.t, r.pc, r.cal);
      if (!t || t[3] < 11 || t[0] !== year.get(code) || (own.get(`US-${code}`) ?? []).length) continue;
      push(own, `US-${code}`, { q: `statehood-${code}`, strand: "rule", sort: "statehood", n: 1e6, t: `${r.l} becomes a US state`, y: t[0], w: words(t), l: [["Wikidata", `https://www.wikidata.org/wiki/${r.i}`]] });
      st++;
    }
    console.log(`  independence ${n} - United Nations ${u} - statehood ${st} - constitutions of today ${held.constitution} - changes of regime ${held.regime}`);
  }
  // The leaders and elections of the site's own record: of each country and age the most told, by the same measure.
  {
    const dir = path.join(__dirname, "static/elections/history"), was = path.join(__dirname, "static/predecessors");
    const votes = [], held = []; // [country, election] and [country, person, office, from, to, now]
    const ROLE = { government: "Head of government", state: "Head of state", pope: "Pope" };
    for (const c of SITE.keys()) {
      const before = fs.existsSync(path.join(was, `${c}.json`)) ? JSON.parse(fs.readFileSync(path.join(was, `${c}.json`), "utf8")).offices : [];
      const mine = [];
      for (const o of before) for (const h of o.holders) mine.push([c, h, o.office, h.from, h.to, false]);
      if (fs.existsSync(path.join(dir, `${c}.json`))) {
        const j = JSON.parse(fs.readFileSync(path.join(dir, `${c}.json`), "utf8"));
        for (const e of j.elections) if (e.id && e.date && e.date <= TODAY) votes.push([c, e]);
        for (const l of j.leaders) {
          if (!l.id || !l.from) continue;
          const same = mine.find((m) => m[1].id === l.id && Math.abs(+m[3].slice(0, 4) - +l.from.slice(0, 4)) <= 1);
          if (same) { if (l.now) same[5] = true; continue; }
          mine.push([c, l, before.find((o) => o.roles.includes(l.role))?.office ?? ROLE[l.role] ?? "Leader", l.from, l.to, !!l.now]);
        }
      }
      held.push(...mine);
    }
    const told = new Map();
    await each(chunks([...new Set([...votes.map((v) => v[1].id), ...held.map((h) => h[1].id)])].sort(), 1500), 3, async (c) => {
      for (const r of await sparql(`SELECT ?i ?n ?a ?b ?d WHERE { ${V(c)} ?i wikibase:sitelinks ?n . OPTIONAL { ?i schema:description ?d . FILTER(LANG(?d) = "en") } OPTIONAL { ?a schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { ?i wdt:P1417 ?b } }`)) told.set(r.i, { n: +r.n, d: r.d ?? "", a: r.a && decodeURIComponent(r.a.split("/wiki/")[1]).replace(/_/g, " "), b: r.b });
    });
    registers([...told.keys()]);
    await answer();
    const RESULTS = "https://www.archives.gov/electoral-college";
    const college = new Set([...(await get("nara-college.html", `${RESULTS}/results`, {}, 90)).matchAll(/electoral-college\/(\d{4})/g)].map((m) => m[1]));
    const counted = (c, e) => [
      ...(c === "US" && e.kind === "Presidential" && college.has(e.date.slice(0, 4)) ? [["US National Archives", `${RESULTS}/${e.date.slice(0, 4)}`]] : []),
      ...(e.results ? [["ParlGov", "https://doi.org/10.7910/DVN/2VZ5ZC"]] : []),
    ];
    const day = (d) => { const [y, m, dd] = d.split("-"); return [dd && +dd, m && MONTHS[+m - 1], +y].filter(Boolean).join(" "); };
    const KIND = { General: "General election", Presidential: "Presidential election", Legislative: "Legislative election", Referendum: "Referendum", Conclave: "Papal conclave" };
    for (const [c, e] of votes) {
      const x = told.get(e.id);
      if (!x?.a) continue;
      const won = e.kind !== "Referendum" && e.winners?.length && e.winners.length <= 2 ? `, won by ${e.winners.join(" and ")}` : "";
      events.push({ q: e.id, strand: "vote", sort: "election", n: x.n, t: x.a.charAt(0).toUpperCase() + x.a.slice(1), whens: [{ y: +e.date.slice(0, 4), w: day(e.date) }], end: null, s: `${KIND[e.kind] ?? "Election"}${won}`, a: x.a, codes: new Set([c]), states: new Set(), l: [...counted(c, e), ...linksOf(e.id, x)] });
    }
    const PER = 4;
    const add = (place, rows, wide) => {
      // A sovereign of several countries is told, in the world's, by the one their description names.
      const of = (h) => { const d = told.get(h[1].id)?.d ?? ""; return [...SITE.values()].filter((v) => d.includes(v.name)).map((v) => v.name); };
      if (wide) rows = rows.filter((h) => { const l = of(h); return !l.length || l.includes(SITE.get(h[0]).name); });
      const by = new Map();
      // The world's from the first presidents on: before them the record of terms holds only a few old monarchies.
      for (const h of rows) if (!wide || +h[3].slice(0, 4) >= 1789) push(by, ageOf(+h[3].slice(0, 4)), h);
      for (const l of by.values()) {
        const seen = new Set(), lands = new Set();
        for (const [c, p, office, from, to, now] of l.sort((a, b) => (told.get(b[1].id)?.n ?? 0) - (told.get(a[1].id)?.n ?? 0) || (a[3] < b[3] ? -1 : 1))) {
          if (seen.size >= PER) break;
          if (seen.has(p.id) || (wide && lands.has(c))) continue;
          lands.add(c);
          seen.add(p.id);
          const x = told.get(p.id);
          const where = wide && !new RegExp(SITE.get(c).name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(office) ? `, ${SITE.get(c).name}` : "";
          push(own, place, { q: `leader-${p.id}-${from}`, strand: "vote", sort: "leader", n: x?.n ?? 0, t: `${p.name}: ${office}`, y: +from.slice(0, 4), w: now ? `Since ${day(from)}` : to ? `${day(from)} to ${day(to)}` : `From ${day(from)}`, ...(to ? { ends: +to.slice(0, 4) } : {}), s: `${office}${where}`, a: x?.a, l: linksOf(p.id, x) });
        }
      }
    };
    for (const c of SITE.keys()) add(c, held.filter((h) => h[0] === c));
    for (const k of new Set([...SITE.values()].map((v) => v.continent))) add(k.toLowerCase().replace(/[^a-z]+/g, "-"), held.filter((h) => SITE.get(h[0]).continent === k), true);
    add("world", held, true);
    console.log(`  elections ${votes.length} - leaders' terms ${held.length}`);
  }
  // The official records' own events. UCDP's conflicts are not among them: the wars are here under the names they are known by, and are linked to it below. Each is told in its record's words, with a page of it to open.
  {
    const fame = new Map();
    ask("fame", [...new Set(prizes.map((p) => p.q))], (v) => `SELECT ?i ?n ?b WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P1417 ?b } }`, (r) => fame.set(r.i, r));
    await answer();
    const STRAND = { Physics: "science", Chemistry: "science", "Physiology or Medicine": "science", "Economic Sciences": "econ", Literature: "culture" };
    let n = 0;
    for (const p of prizes) {
      const codes = new Set(p.places.map((q) => present.get(q)).filter(Boolean));
      if (!codes.size) continue;
      const strand = STRAND[p.category] ?? (RIGHTS.test(p.reason) || CAUSE.test(p.reason) ? "rights" : "rule");
      const b = fame.get(p.q)?.b;
      events.push({ q: `nobel-${p.id}-${p.y}`, strand, sort: "nobel", n: +(fame.get(p.q)?.n ?? 0), t: `${p.prize}: ${p.name}`, y: p.y, w: p.w, whens: [{ y: p.y, w: p.w }], end: null, s: "The Nobel committee's award", x: p.x, by: "Nobel Prize", codes, states: new Set(), l: [["Nobel Prize", p.u], ...(b ? [["Britannica", `https://www.britannica.com/${b}`]] : []), ["Wikidata", `https://www.wikidata.org/wiki/${p.q}`]] });
      n++;
    }
    const nameKey = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^the /, "").replace(/&/g, "and").replace(/[^a-z]+/g, " ").trim();
    const codeOf = new Map([...SITE].map(([c, v]) => [nameKey(v.name), c]));
    const ALSO = { burma: "MM", turkey: "TR", "czech republic": "CZ", "cote d ivoire ivory coast": "CI", "cote d ivoire": "CI", "ivory coast": "CI", "cabo verde": "CV", "cape verde": "CV", "timor leste": "TL", "east timor": "TL", "bahamas the": "BS", "gambia the": "GM", micronesia: "FM", swaziland: "SZ", macedonia: "MK", "north macedonia": "MK", "congo democratic republic of the": "CD", "democratic republic of the congo": "CD", "congo republic of the": "CG", "republic of the congo": "CG", "korea": "KR", "south korea": "KR", "holy see": "VA", "saint kitts and nevis": "KN", "saint lucia": "LC", "saint vincent and the grenadines": "VC", palestine: "PS", kosovo: "XK" };
    const known = await official.recognitions({ get, each, codeFor: (s) => codeOf.get(nameKey(s)) ?? ALSO[nameKey(s)] });
    for (const [c, r] of known) push(own, c, { q: `recognised-${c}`, strand: "rule", sort: "recognition", n: 1e6, t: r.t.split(" ").length > 2 ? r.t : `${r.t}: ${SITE.get(c).name} and the United States`, y: r.y, w: r.w, s: "As the US State Department's historians tell it", x: r.x, by: "US Office of the Historian", l: [["US Office of the Historian", r.u]] });
    // The hundred milestone documents: told in the archives' words where the line has the thing already, and beside the rest where it has not.
    let matched = 0;
    const papers = await official.milestoneDocuments({ get, held, sleep });
    for (const d of papers) {
      const had = events.find((e) => e.codes.has("US") && !["people", "vote", "sport"].includes(e.strand) && e.sort !== "nobel" && Math.abs(e.whens[0].y - d.y) <= 1 && official.same(e.t, d.t));
      if (had) {
        if (process.env.SHOW) console.log(`  the archives' ${d.t} (${d.y}) = ${had.t} (${had.whens[0].w})`);
        // A paper of another year has its own story: the link alone.
        if (had.whens[0].y === d.y || had.end?.y === d.y) { had.x = d.x; had.by = "US National Archives"; }
        had.l = [["US National Archives", d.u], ...had.l.filter((l) => l[0] !== "US National Archives")];
        matched++;
        continue;
      }
      const strand = RIGHTS.test(d.t) ? "rights" : /\bpatent|telegraph\b/i.test(d.t) ? "science" : LAWISH.test(d.t) || /\b(amendment|ordinance|resolution|order|doctrine|plan)\b| v\. /i.test(d.t) ? "law" : FIGHT.test(d.t) ? "war" : "rule";
      events.push({ q: `paper-${d.u}`, strand, sort: "paper", n: 25, t: d.t, y: d.y, w: d.w, whens: [{ y: d.y, w: d.w }], end: null, s: "One of the National Archives' milestone documents", x: d.x, by: "US National Archives", codes: new Set(["US"]), states: new Set(), l: [["US National Archives", d.u]] });
    }
    // What NOAA holds and Wikidata has no item for: beside the rest where an age has room.
    const SHAKE = /earthquake|tsunami|erupt|volcan/i;
    const month = (w) => new RegExp(MONTHS.join("|")).exec(w ?? "")?.[0];
    let nature = 0;
    for (const e of loose) {
      const codes = e.codes, y = e.y;
      const where = [...codes].map((c) => SITE.get(c)?.name).filter(Boolean);
      if (!where.length || !e.w) continue;
      if (e.c === DISASTER) {
        const dead = +(/^([\d,]+)$/.exec(e.d ?? "")?.[1] ?? "").replace(/,/g, "");
        if (!(dead >= 100)) continue;
        // One that Wikidata has too, of the same country and month, is told already; and before 1900, when the records can be a year apart, one of the year beside.
        if (events.some((o) => o.strand === "disaster" && Math.abs(o.whens[0].y - y) <= (o.sort === "record" ? 0 : 1) && SHAKE.test(`${o.kind} ${o.t}`) && [...codes].some((c) => o.codes.has(c)) && ((y < 1900 && o.sort !== "record") || !month(o.whens[0].w) || !month(e.w) || month(o.whens[0].w) === month(e.w)))) continue;
        const part = (e.p ?? "").split(";")[0].split(":").map((s) => s.trim()).filter(Boolean).slice(1).reverse().join(", ");
        const [kind, size] = e.t.split(", ");
        const at = (part || where[0]).replace(/,(?=\S)/g, ", ");
        events.push({ q: e.l[0][1], strand: "disaster", sort: "record", n: dead / 1e6, t: /^Eruption/.test(kind) ? kind : `${kind} ${part ? "at" : "in"} ${at}`, y, w: e.w, whens: [{ y, w: e.w }], end: null, s: [where.join(", "), size, `${e.d} deaths`].filter(Boolean).join(" · "), x: `NOAA's National Centers for Environmental Information record ${size ? `its ${size}` : "it"}${size ? ", and" : " with"} ${e.d} deaths.${e.s ? ` ${e.s}` : ""}`, by: "NOAA NCEI", codes: new Set(codes), states: new Set(), l: e.l.slice(0, 2) });
        nature++;
      }
    }
    console.log(`  official records: ${n} Nobel prizes - ${known.size} recognitions - ${papers.length} milestone documents, ${matched} of them of things already here - ${nature} disasters of NOAA's`);
  }
  const MORE = { TR: ["Ottoman", "Turks"], RU: ["Soviet", "Russia"], DE: ["Prussia", "Prussian", "Holy Roman Empire"], GB: ["Britain", "British", "England", "English", "Scotland", "Scottish", "Welsh"], IR: ["Persia", "Persian", "Safavid", "Sasanian", "Parthian", "Achaemenid"], IT: ["Rome", "Roman", "Venice", "Venetian", "Sardinia", "Genoa", "Papal"], GR: ["Athens", "Sparta", "Macedon", "Byzantine"], AT: ["Habsburg", "Austria-Hungary"], MN: ["Mongol"], IQ: ["Babylonia", "Babylonian", "Assyria", "Assyrian", "Mesopotamia", "Baghdad"], ES: ["Castile", "Aragon"], FR: ["Franks", "Frankish", "Gaul"], CN: ["Qing", "Ming", "Tang"], EG: ["Ptolemaic", "Fatimid", "Mamluk", "Ayyubid"], US: ["U.S.", "US", "Union", "Confederate"], NL: ["Netherlands", "Dutch"], KR: ["Korea", "Korean"], KP: ["Korea", "Korean"], VN: ["Viet"], IL: ["Israel", "Judah", "Jerusalem"], PS: ["Palestinian", "Gaza"], TN: ["Carthage", "Carthaginian"], IN: ["Maratha", "Mughal", "Delhi"], PL: ["Polish", "Poland–Lithuania"], MM: ["Burma", "Burmese"] };
  const nameRe = new Map([...called].map(([c, set]) => [c, new RegExp(`(?<![\\p{L}])(${[...set, ...(MORE[c] ?? [])].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}])`, "u")]));

  // 6. What each place shows, checked against each item's own article as it is chosen.
  const story = new Map(); // article -> its opening, "" where it could not be read
  const KEPT = path.join(CACHE, "openings.json");
  const kept = fs.existsSync(KEPT) ? JSON.parse(fs.readFileSync(KEPT, "utf8")) : {}; // article -> [when read, its opening]
  /** The years an opening gives, each as the span it may mean. */
  const yearsIn = (t) => {
    const out = [];
    let s = ` ${t.replace(/(\d),(\d{3})/g, "$1$2")} `;
    const take = (re, f) => { s = s.replace(re, (...m) => { const r = f(...m); if (r) out.push(...r); return " · "; }); };
    const O = "(\\d{1,2})(?:st|nd|rd|th)";
    take(new RegExp(`${O}(?:\\s*(?:–|-|to|or|and)\\s*${O})?[ -]century\\s*(BCE?)?`, "gi"), (_, a, b, bc) => { const c = (n) => (bc ? [1 - +n * 100, 100 - +n * 100] : [(+n - 1) * 100, +n * 100]); return b ? [c(a), c(b)] : [c(a)]; });
    take(new RegExp(`${O}(?:\\s*(?:–|-|to|or|and)\\s*${O})?[ -]millennium\\s*(BCE?)?`, "gi"), (_, a, b, bc) => { const c = (n) => (bc ? [1 - +n * 1000, 1000 - +n * 1000] : [(+n - 1) * 1000, +n * 1000]); return b ? [c(a), c(b)] : [c(a)]; });
    take(/(\d{1,5})\s*(?:BCE?)?\s*(?:–|-|to|and|or|\/)\s*(?:c\.\s*)?(\d{1,5})\s*BCE?\b/g, (_, a, b) => [[1 - +a, 1 - +a], [1 - +b, 1 - +b]]);
    take(/(\d{1,5})\s*BCE?\b/g, (_, a) => [[1 - +a, 1 - +a]]);
    take(/\b(\d{3,4})s\b/g, (_, a) => [[+a, +a + 9]]);
    take(/\b(?:AD\s*)?(\d{4})\b(?!\s*(?:km|m\b|ft|feet|metres|meters|miles|people|kg|tons|tonnes|years|soldiers|men\b))/g, (_, a) => (+a <= THIS_YEAR + 5 ? [[+a, +a]] : null));
    take(/(?:\b(?:in|from|since|by|around|circa|until|between|and|to|about|year|AD|–)\s|c\.\s?|–)(\d{2,3})\b(?!\s*(?:km|m\b|ft|feet|metres|meters|miles|people|kg|tons|tonnes|years|soldiers|men\b|%|per))/g, (_, a) => [[+a, +a]]);
    return out;
  };
  const off = (w) => { const p = /millennium/.test(w.w) ? 1500 : /century/.test(w.w) ? 60 : /0s\b|^about/.test(w.w) ? 12 : 1; if (p === 1 && w.y >= 1500) return w.y >= 1700 ? 0 : 1; return Math.max(p, (THIS_YEAR - w.y) * 0.012); };
  /** An event's date, if its article's opening agrees with it or gives none; null if it gives others only. */
  const settled = (e) => {
    const said = yearsIn(story.get(e.a) ?? "");
    if (e.sort === "scripture" && !said.length) return e.whens.find((w) => w.y < 1500) ?? null;
    const ok = e.whens.find((w) => said.some(([a, b]) => a === b && a === w.y)) ?? e.whens.find((w) => !said.length || said.some(([a, b]) => b >= w.y - off(w) && a <= w.y + off(w)));
    return ok ?? null;
  };
  /**
   * The date as shown: a day only where the opening of its article does not speak against it. Where that gives other days
   * of the year and not this one, or says of a war or a disaster with one day that it began on another (the record then
   * often holds its last day), the year alone is shown.
   */
  const MN = MONTHS.join("|"), TO = "\\s*(?:–|-|/|to|and|or)\\s*";
  const daysIn = (t) => {
    const out = [];
    for (const m of t.matchAll(new RegExp(`(?<![\\d,])(\\d{1,2})(?:st|nd|rd|th)?(?:${TO}(\\d{1,2})(?:st|nd|rd|th)?)? (?:of )?(${MN})\\b(?:,? (\\d{3,4})\\b)?`, "g"))) out.push([+m[1], +(m[2] ?? m[1]), m[3], m[4]]);
    for (const m of t.matchAll(new RegExp(`\\b(${MN}) (\\d{1,2})(?!\\d)(?:${TO}(\\d{1,2})(?!\\d))?(?:,? (\\d{3,4})\\b)?`, "g"))) out.push([+m[2], +(m[3] ?? m[2]), m[1], m[4]]);
    return out;
  };
  const shown = (e, w) => {
    const m = new RegExp(`^(\\d{1,2}) (${MN}) (\\d{3,4})$`).exec(w.w);
    const text = story.get(e.a) ?? "";
    const days = m ? daysIn(text) : [];
    if (!days.length) return w.w;
    const is = ([a, b, mo, y]) => mo === m[2] && a <= +m[1] && +m[1] <= b && (!y || Math.abs(+y - +m[3]) <= 1);
    const began = !e.end && ["war", "disaster"].includes(e.strand) ? [...text.matchAll(/\b(?:began|started|commenced|broke out|erupted|from)(?: on| in the \w+ of)? (.{4,24})/g)].map((x) => daysIn(x[1])[0]).filter((d) => d && (!d[3] || d[3] === m[3])) : [];
    return (!days.some(is) && days.some((d) => !d[3] || d[3] === m[3])) || (began.length && !began.some(is)) ? m[3] : w.w;
  };
  let dayless = 0;
  const fits = (e, key) => {
    if (e.y === undefined) return false;
    // A former state whose capitals stood in several of today's lands, or a person of several, is told in those its article's opening names, where it names any.
    if ((e.sort === "state" || e.sort === "person") && /^[A-Z]{2}$/.test(key) && e.codes.size > 1) {
      const said = [...e.codes].filter((c) => nameRe.get(c).test(story.get(e.a) ?? ""));
      return !said.length || said.includes(key);
    }
    // What its record places in several lands is told in those the opening of its article names; in none, where it names none of many.
    if (/^[A-Z]{2}$/.test(key) && e.codes.size > 1 && !e.kind && (PLAIN.has(e.strand) || e.strand === "science")) {
      const said = [...e.codes].filter((c) => nameRe.get(c).test(story.get(e.a) ?? ""));
      return said.length ? said.includes(key) : e.codes.size <= 3;
    }
    if (!/^[A-Z]{2}$/.test(key) || e.kind === "World war" || !["treaty", "0", "1", "2", "3", "4", "5"].includes(e.sort)) return true;
    // A treaty, or an event of several lands, must name this one in its opening.
    if (e.sort !== "treaty" && e.codes.size < 2) return true;
    return nameRe.get(key).test(story.get(e.a) ?? "");
  };
  // Of these the best known of each sort comes first - an invention, an institution, a space flight, a work - then the next best of any.
  const MIXED = new Set(["econ", "science", "faith", "build", "rights"]);
  const CAP = new Set(["culture", "law", "rights", "econ", "science", "faith", "move", "build", "nature", "sport"]);
  // Those born since 1945 are one age: they are told once they have died, and most of the later-born have not.
  const ageFor = (e, y) => (e.sort === "person" ? Math.min(ageOf(y), AGES.indexOf(1945)) : ageOf(y));
  // The most widely known first; what the Encyclopaedia Britannica, a national library, an archive or a register holds too counts double.
  const rank = (e) => (e.whens && (e.l ?? []).some((l) => !/^Wiki/.test(l[0])) ? e.n * 2 : e.n);
  const choose = (list, k0, key) => {
    const isWide = !/^[A-Z]{2}(-|$)/.test(key);
    const most = (strand) => (["rule", "law", "culture", "people", "vote"].includes(strand) ? 4 : 3) + k0;
    const groups = new Map();
    for (const e of list) if (e.whens) push(groups, `${e.strand}|${ageFor(e, e.y ?? e.whens[0].y)}`, e);
    // What the Factbook, the United Nations and V-Dem say of a place is told beside these, not in place of one.
    const out = list.filter((e) => !e.whens);
    for (const l of groups.values()) {
      l.sort((a, b) => rank(b) - rank(a) || a.t.localeCompare(b.t));
      const lands = new Set();
      const k = most(l[0].strand);
      const half = Math.ceil(k / 2), of = new Map(), first = [], rest = [];
      for (const e of l) {
        if (first.length >= k) break;
        // Not yet read: chosen for now, and judged once its article has been.
        if (e.a && story.has(e.a) && e.whens && (e.bad || !fits(e, key))) continue;
        // The world's and a continent's elections: one of a country in an age.
        if (isWide && e.strand === "vote") { const c = [...e.codes][0]; if (lands.has(c)) continue; lands.add(c); }
        // A film, a painting or a book: two an age at most, since the counts are of fame.
        const sort = e.sort === "art" || e.sort === "work" ? "art" : e.sort;
        const c = of.get(sort) ?? 0;
        if (sort === "art" && c >= 2 && (e.y ?? e.whens[0].y) >= 1900) continue;
        (e.sort === "nobel" ? c >= 1 : CAP.has(e.strand) && c >= (MIXED.has(e.strand) ? 1 : half) ? true : false) ? rest.push(e) : first.push(e);
        of.set(sort, c + 1);
      }
      out.push(...first, ...rest.slice(0, Math.max(0, k - first.length)));
    }
    return out;
  };
  const CONTINENTS = [...new Set([...SITE.values()].map((v) => v.continent))];
  const lists = new Map();
  /** A war or a disaster is a continent's where a third of the lands it is told of, not counting those that only sent forces, lie there; a world war is every one's. */
  const onIt = (e, k) => {
    if (!e.away || e.kind === "World war") return true;
    const here = [...e.codes].filter((c) => !e.away.get(c));
    const l = here.length ? here : [...e.codes];
    return l.filter((c) => SITE.get(c).continent === k).length * 3 >= l.length;
  };
  const KNOWN = { sport: 60, build: 40, nature: 32, econ: 45, move: 20, faith: 40, science: 40, rights: 28 };
  const wide = events.filter((e) => !(e.n < (KNOWN[e.strand] ?? 0) / (e.whens[0].y < 1500 ? 2 : 1)) && !e.local && e.sort !== "landmark" && !(e.sort === "state" && /\b(union territory|territory|province|district|county|state|oblast|region|municipality) (of|in)\b/i.test(e.s ?? "")) && !(e.sort === "university" && (e.n < 60 || (e.whens[0].y > 1950))));
  for (const c of SITE.keys()) lists.set(c, [0, [...events.filter((e) => e.codes.has(c) && !e.local && !(e.sort === "landmark" && e.n < 25) && !(e.sort === "university" && e.whens[0].y > 1990)), ...(own.get(c) ?? [])]]);
  // The fifty states and the District: Puerto Rico and the other territories have pages of their own, as PR, VI and so on.
  const TERRITORY = new Set(["AS", "GU", "MP", "PR", "UM", "VI"]);
  for (const s of new Set(stateItem.values())) if (!TERRITORY.has(s)) lists.set(`US-${s}`, [2, [...events.filter((e) => e.states.has(s) && !(e.sort === "4" && e.n < 3)), ...(own.get(`US-${s}`) ?? [])]]);
  for (const k of CONTINENTS) lists.set(k.toLowerCase().replace(/[^a-z]+/g, "-"), [1, wide.filter((e) => [...e.codes].some((c) => SITE.get(c).continent === k) && onIt(e, k)).concat(own.get(k.toLowerCase().replace(/[^a-z]+/g, "-")) ?? [])]);
  lists.set("world", [1, [...wide, ...(own.get("world") ?? [])]]);

  let files = new Map();
  /** A day, or its year alone where the article's opening gives days of that year and not this one. */
  const borne = (text, w) => {
    const m = new RegExp(`^(\\d{1,2}) (${MONTHS.join("|")}) (\\d{3,4})$`).exec(w);
    const said = m ? daysIn(text ?? "").filter((d) => d[3] === m[3]) : [];
    return said.length && !said.some(([a, b, month]) => month === m[2] && +m[1] >= a && +m[1] <= b) ? m[3] : w;
  };
  const span = (a, b) => { const y = /^\d{3,4}$/.test(a) ? a : /^\d{3,4}$/.test(b) ? b : null; return a === b ? a : y && a.endsWith(y) && b.endsWith(y) ? y : `${a} to ${b}`; };
  let disagree = 0, unended = 0;
  for (let round = 1; ; round++) {
    files = new Map([...lists].map(([key, [k, list]]) => [key, choose(list, k, key)]));
    const todo = [...new Set([...files.values()].flat().map((e) => e.a).filter((a) => a && !story.has(a)))].sort();
    console.log(`  round ${round}: ${todo.length} articles to read`);
    if (!todo.length) break;
    for (const a of todo) if (kept[a] && Date.now() - kept[a][0] < 60 * 864e5) story.set(a, kept[a][1]);
    await each(chunks(todo.filter((a) => !story.has(a)), 20), 3, async (c) => {
      const u = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=1000&exlimit=20&redirects=1&format=json&formatversion=2&maxlag=5&titles=${encodeURIComponent(c.join("|"))}`;
      const j = await get(`x-${md5(u)}.json`, u, {}, 60, (t) => { const v = JSON.parse(t); if (!v.query) throw new Error(v.error?.code ?? "no answer"); return v; });
      const from = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((r) => [r.from, r.to]));
      const by = new Map(j.query.pages.map((p) => [p.title, p.extract ?? ""]));
      for (const a of c) { let t = a; for (let i = 0; i < 4 && !by.has(t) && from.has(t); i++) t = from.get(t); story.set(a, by.get(t) ?? ""); kept[a] = [Date.now(), story.get(a)]; }
    });
    fs.writeFileSync(KEPT, JSON.stringify(kept));
    for (const e of events) {
      if (e.y !== undefined || e.bad || !story.has(e.a)) continue;
      const w = settled(e);
      if (!w) { e.bad = 1; disagree++; continue; }
      e.y = w.y;
      e.w = shown(e, w);
      if (e.w !== w.w) { dayless++; if (process.env.SHOW) console.log(`  day not borne out: ${e.t} | ${w.w} | ${daysIn(story.get(e.a)).map((d) => d.join(" ")).join(", ")}`); }
      // Its end is given where the article's opening does not speak against it: where that names a year within three of it and not it, the event is told by its beginning; and a life whose opening names later years but not that of its death is left out.
      if (e.end && e.end.y > w.y) {
        const later = yearsIn(story.get(e.a) ?? "").filter(([, b]) => b > w.y + off(w));
        if (later.length && !later.some(([a, b]) => (b - a < 10 || off(e.end) > 1) && b >= e.end.y - off(e.end) && a <= e.end.y + off(e.end)) && (e.sort === "person" || later.some(([a, b]) => a === b && Math.abs(a - e.end.y) <= 3))) {
          unended++;
          if (process.env.SHOW) console.log(`  end not borne out: ${e.t} | ${w.w} to ${e.end.w} | ${later.map((l) => l.join("-")).join(", ")}`);
          e.end = null;
          if (e.sort === "person") { e.bad = 1; continue; }
        }
      }
      if (e.end && e.end.y >= w.y && e.end.w !== w.w) { e.e = e.end.y; e.w = span(e.w.split(" to ")[0], borne(story.get(e.a), e.end.w.split(" to ").at(-1))); }
    }
  }
  // The days a term began and ended, held to the same test.
  let terms = 0;
  for (const e of new Set([...files.values()].flat())) {
    if (e.sort !== "leader" || !story.get(e.a)) continue;
    const was = e.w, [, lead, from, to] = /^(Since |From )?(.*?)(?: to (.*))?$/.exec(e.w);
    e.w = `${lead ?? ""}${to ? span(borne(story.get(e.a), from), borne(story.get(e.a), to)) : borne(story.get(e.a), from)}`;
    if (e.w !== was) { terms++; if (process.env.SHOW) console.log(`  term's day not borne out: ${e.t} | ${was} | now ${e.w}`); }
  }
  console.log(`  terms told by the year where their article gives another day: ${terms}`);
  // The German National Library's years: a second record of when a person lived, or a state, a war or a body began and ended.
  {
    const shownNow = [...new Set([...files.values()].flat())];
    const idOf = (e) => listed.get(e.sort === "leader" ? /^leader-(Q\d+)-/.exec(e.q)?.[1] : e.q)?.P227;
    const with_ = shownNow.filter((e) => e.y !== undefined && idOf(e) && e.sort !== "leader");
    const years = await official.libraryYears([...new Set(with_.map(idOf))], { each, chunks, fs, path, CACHE, UA, sleep });
    let agree = 0, differ = 0, silent = 0;
    for (const e of with_) {
      const g = years(idOf(e)) ?? {};
      const near = (l, y, w) => (l ?? []).some((v) => Math.abs(v - y) <= Math.max(off({ y, w }), y < 1700 ? 1 : 0));
      const start = e.sort === "person" ? g.b : g.s, end = e.sort === "person" ? g.d : g.e, last = e.e;
      if (!start && !(end && last !== undefined)) { silent++; continue; }
      const ok = (!start || near(start, e.y, e.w)) && (!end || last === undefined || near(end, last, String(last)));
      if (!ok) { differ++; if (e.sort === "person" && (g.b?.length ?? 0) === 1 && (g.d?.length ?? 0) <= 1 && Math.abs(g.b[0] - e.y) <= 60) e.o = `The German National Library's record gives ${g.d ? `${g.b[0]} to ${g.d[0]}` : `${g.b[0]} as the year of birth`}.`; if (process.env.SHOW && e.sort === "person") console.log(`  the library's years differ: ${e.t} | ${e.w} | ${JSON.stringify(g)}`); continue; }
      agree++;
      const at = e.l.findIndex((l) => /^(?:Britannica|Wikidata|Wikipedia)$/.test(l[0]));
      e.l = [...e.l.slice(0, at), ["German National Library", `https://d-nb.info/gnd/${idOf(e)}`], ...e.l.slice(at)];
    }
    // A war that UCDP has with the same first and last years, fought in the same country, the only one there that fits, and fitting no other. An invasion is between governments: UCDP's Panama of 1989 is the attempted coup before it.
    const WARLIKE = /\b(?:war|invasion|conflict|insurgency|uprising|rebellion|intervention)\b/i;
    const wars = shownNow.filter((e) => e.strand === "war" && e.codes && WARLIKE.test(e.t) && !/^(?:battle|siege|operation)\b/i.test(e.t));
    const pairs = [];
    for (const u of loose) {
      if (u.c !== WAR || !/ucdp/i.test(u.l[0][1])) continue;
      const [from, to = from] = [...u.w.matchAll(/\d{4}/g)].map((m) => +m[0]);
      const fit = wars.filter((e) => Math.abs(e.y - from) + Math.abs((e.e ?? e.y) - to) <= 1 && (!/invasion/i.test(e.t) || (u.t.match(/Government of/g) ?? []).length > 1) && [...u.codes].every((c) => e.codes.has(c) && !e.away?.get(c)));
      if (fit.length === 1) pairs.push([fit[0], u]);
    }
    let fought = 0;
    for (const [e, u] of pairs) {
      if (pairs.filter((x) => x[0] === e).length > 1 || e.l.some((l) => l[0] === "UCDP")) continue;
      e.l = [["UCDP", u.l[0][1]], ...e.l];
      fought++;
      if (process.env.SHOW) console.log(`  UCDP: ${e.t} ${e.y} to ${e.e} = ${u.t.slice(0, 90)} ${u.w}`);
    }
    console.log(`  wars linked to UCDP's record: ${fought}`);
    console.log(`  the German National Library's years: agree with ${agree}, differ from ${differ}, none given for ${silent}`);
  }
  console.log(`  ends their article does not bear out: ${unended}`);
  console.log(`  left out: ${disagree} whose article gives other dates; shown by the year alone, their article giving another day: ${dayless}`);
  for (const v of ["rule", "vote", "law", "rights", "people", "econ", "science", "build", "culture", "faith", "move", "sport", "nature", "war", "disaster"]) console.log(`  ${v}: told in ${[...files].filter(([k, l]) => /^[A-Z]{2}$/.test(k) && l.some((e) => e.strand === v && e.y !== undefined)).length} countries, ${[...files].filter(([k, l]) => /^US-/.test(k) && l.some((e) => e.strand === v && e.y !== undefined)).length} states`);
  const dayIn = (w) => { const m = new RegExp(`^(?:(\\d{1,2}) )?(${MONTHS.join("|")})`).exec(w); return m ? (MONTHS.indexOf(m[2]) + 1) * 40 + +(m[1] ?? 0) : 0; };
  for (const [k, l] of files) {
    const told = l.filter((e) => e.y !== undefined && e.whens);
    const twice = (e) =>
      (e.sort === "constitution" && told.some((o) => /constitution|basic law/i.test(o.t) && Math.abs(o.y - e.y) <= 1)) ||
      (e.sort === "independence" && told.some((o) => /declaration of independence|independence day/i.test(o.t) && o.y === e.y));
    const best = new Map();
    for (const e of told) if (!best.has(e.t) || best.get(e.t).n < e.n) best.set(e.t, e);
    files.set(k, l.filter((e) => e.y !== undefined && !(!e.whens && twice(e)) && !(e.whens && best.get(e.t) !== e)).sort((a, b) => a.y - b.y || dayIn(a.w) - dayIn(b.w) || a.t.localeCompare(b.t)));
  }

  // 7. What is told of each: the first sentences of its article.
  const tidy = (s) => {
    const t = s.replace(/\s+/g, " ").replace(/\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, "").replace(/\s+([,.;:])/g, "$1").replace(/\.\.\.$/, "").trim();
    const ends = [...t.matchAll(/(?<!\b(?:c|ca|cf|St|Mr|Mrs|Dr|No|vs|lit|approx|Gen|Col|Lt|Capt|Sgt|Jr|Sr|[A-Z]))[.!?]["”’)]?(?=\s+["“‘]?[A-Z0-9]|$)/g)].map((m) => m.index + m[0].length).filter((i) => i <= 420);
    return ends.length ? t.slice(0, ends.at(-1)) : "";
  };

  // 8. Written.
  fs.mkdirSync(OUT, { recursive: true });
  const index = [];
  let bytes = 0;
  const wrote = new Set();
  for (const [key, list] of files) {
    if (!list.length) continue;
    // The best known of each age, a strand at a time, where a place has more than a line can be taken in by.
    const top = new Set();
    if (list.length > 120) {
      const ages = new Map();
      for (const e of list) push(ages, ageOf(e.y), e);
      for (const l of ages.values()) {
        const by = new Map();
        for (const e of l.sort((a, b) => rank(b) - rank(a))) push(by, e.strand, e);
        const turn = [...by.values()], most = key.length === 2 ? 8 : 10;
        for (let i = 0, n = 0; n < most && turn.some((t) => t[i]); i++) for (const t of turn) if (t[i] && n < most) { top.add(t[i]); n++; }
      }
    }
    const rows = list.map((e) => {
      const x = e.x ?? (e.a && story.has(e.a) ? tidy(story.get(e.a)) : "");
      return { k: e.strand, t: e.t, y: e.y, w: e.sort === "person" ? `Lived ${e.w}` : e.w, ...(e.e ?? e.ends ? { e: e.e ?? e.ends } : {}), ...(e.s ? { s: e.s } : {}), ...(x ? { x } : {}), ...(x && e.x && e.by ? { b: e.by } : {}), ...(e.o ? { o: e.o } : {}), ...(e.away?.get(key) ? { f: 1 } : {}), ...(top.has(e) ? { h: 1 } : {}), l: e.l };
    });
    const t = JSON.stringify(rows);
    bytes += t.length;
    wrote.add(`${key}.json`);
    fs.writeFileSync(path.join(OUT, `${key}.json`), t);
    index.push([key, list.length, list[0].y]);
  }
  // Only this build's own earlier files are cleared: governed.json and governed-states.json are build-governed.cjs's.
  for (const f of fs.readdirSync(OUT)) if (/^([A-Z]{2}(-[A-Z]{2})?|[a-z-]+)\.json$/.test(f) && !/^governed/.test(f) && !wrote.has(f)) fs.rmSync(path.join(OUT, f));
  fs.writeFileSync(
    path.join(__dirname, "src/data/historyIndex.ts"),
    `/**
 * The places the History page has events for: how many each file in static/history holds, and the year of its first
 * (0 is 1 BC, -1 is 2 BC).
 *
 * GENERATED by build-history-pins.cjs on ${TODAY} - do not edit by hand; change the script and re-run it.
 */
export const HISTORY_RETRIEVED = "${TODAY}";
export const HISTORY_INDEX: Record<string, readonly [events: number, first: number]> = ${JSON.stringify(Object.fromEntries(index.map(([k, n, y]) => [k, [n, y]])))};
`,
  );
  console.log(`wrote ${files.size} places, ${index.reduce((n, r) => n + r[1], 0)} events, ${(bytes / 1e6).toFixed(1)} MB`);
  console.log("now run build-history-ideas.cjs: the ideologies are its own, and these files have none");
})().catch((e) => { console.error(e); process.exit(1); });
