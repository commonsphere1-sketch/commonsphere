/**
 * build-event-checks.cjs
 *
 * Holds each of the historic accounts (src/data/eventHistory, build-event-history.cjs) to records other than the one it
 * was read from, and lists them for whole regions. Run after build-event-history.cjs, which writes the files afresh.
 *
 * What an event's date is held to:
 *
 *   German National Library   the years its authority file gives the event (CC0).
 *   US Geological Survey      its catalogue of earthquakes of magnitude 5.5 or more since 1900 (public domain): the same
 *                             day or the one beside, within 150 km of where NOAA puts it, and within 0.7 in magnitude.
 *   NOAA NCEI, GDACS          where the event is Wikidata's and theirs both: they were joined by their day and country.
 *   Its article               the days and years that the opening of its article in Wikipedia names.
 *
 * What agrees is kept in `v`, a letter for each. Where the library's years or the article's differ, the event stays as
 * its record tells it and `r` says what the other gives: nothing is decided here that the records leave open.
 *
 * An event whose name holds its year, "2002 La Plata Tornado", and whose record gives another that the opening of its
 * article does not bear out, is told by the year in its name, with what the record gave; so is one whose record gives no
 * date but words. What was there is kept in `b`, so that a second run starts from the record again.
 *
 * Registers that hold a page on an event (the Library of Congress, the national archives, the National Library of
 * France) are linked by the number Wikidata holds for them; their dates are not compared. An event that would still cite
 * only Wikidata and Wikipedia is linked to the pages its record or its article cites, where a public body, a reference
 * work, a museum, a university or an established newsroom is behind them (event-cited.cjs; run that first).
 *
 * A region's list has each event of its countries once, with the countries it is told in, and leaves out what a
 * country's own list tells within another event. Writes, beside the files it adds to:
 *
 *   static/accounts/<region>.<kind>.json     each continent's events of a kind, newest first; the world's are the six
 *   src/data/eventRegions.ts                 how many of each there are, and how many a second record bears out
 *
 *   node build-event-checks.cjs              (SHOW=1 prints a sample of what differs)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { REGISTERS, libraryYears } = require("./history-official.cjs");
const { pagesFor, citedPages, linkedPages } = require("./event-cited.cjs");
const { yearsIn, daysIn, MONTHS, THIS_YEAR, timeParts, agreed, bestRanked, toldOf, neverWas } = require("./history-dates.cjs");

const CACHE = path.join(os.tmpdir(), "commonsphere-event-checks");
fs.mkdirSync(CACHE, { recursive: true });
const DIR = path.join(__dirname, "src/data/eventHistory");
const OUT = path.join(__dirname, "static/accounts");
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const KINDS = ["terror", "revolutions", "unrest", "epidemic", "disaster", "war"];
const [, , , , DISASTER] = KINDS.map((_, i) => i);
const DAY = 864e5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
async function each(list, n, fn) { const todo = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (todo.length) await fn(todo.shift()); })); }
/** What is kept from earlier runs: key -> [when read, value]. */
const store = (name) => { const at = path.join(CACHE, name); const v = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : {}; return { v, fresh: (k, days) => Date.now() - (v[k]?.[0] ?? 0) < days * DAY, save: () => fs.writeFileSync(at, JSON.stringify(v)) }; };
async function ask(url, init, tries = 5) {
  let last;
  for (let a = 1; a <= tries; a++) {
    try {
      const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(75000) });
      if (r.ok) return await r.text();
      last = new Error(`HTTP ${r.status}`);
      if (r.status === 429) await sleep(Math.min(60, +(r.headers.get("retry-after") ?? 15)) * 1000);
    } catch (e) { last = e; }
    await sleep(2500 * a);
  }
  throw last;
}

const ITEM = /wikidata\.org\/wiki\/(Q\d+)/;
const itemOf = (e) => (e.l ?? []).map((l) => ITEM.exec(l[1])?.[1]).find(Boolean);
const WIKI = "https://en.wikipedia.org/wiki/";
const articleOf = (e) => { const u = (e.l ?? []).find((l) => l[1].startsWith(WIKI))?.[1]; try { return u && decodeURIComponent(u.slice(WIKI.length)).replace(/_/g, " ").split("#")[0]; } catch { return undefined; } };
const quakeOf = (e) => (e.l ?? []).map((l) => /hazards\/earthquake\/event-more-info\/(\d+)/.exec(l[1])?.[1]).find(Boolean);

/** A date in the accounts' words, as its days and years: { from: { d, m, y }, to: { … } }, y counted with a year nought. */
function spanOf(w) {
  if (!w || /differ|century|millennium/.test(w)) return {};
  const part = (s) => {
    const m = new RegExp(`^(?:(\\d{1,2}) )?(?:(${MONTHS.join("|")}) )?(\\d{1,4})(s)?( BC)?$`).exec(s.trim());
    return m && !m[4] ? { d: m[1] && +m[1], m: m[2], y: m[5] ? 1 - +m[3] : +m[3] } : null;
  };
  if (/^from /.test(w)) return { from: part(w.slice(5)) };
  if (/^to /.test(w)) return { to: part(w.slice(3)) };
  const [a, b] = w.split(/\s*–\s*/);
  return b ? { from: part(a), to: part(b) } : { from: part(a), one: true };
}

const MN = MONTHS.join("|");
/** Whether words are a date, as far as the accounts' go: a day, a month, a year, a decade, a century, or two of them. */
const isDate = (w) => /^dates differ/.test(w) || (!/\d{2,}th millennium$/.test(w) && !w.replace(new RegExp(`\\b(?:${MN}|from|to|and|or|between|since|onwards|present|about|early|mid|late|spring|summer|autumn|winter|centur(?:y|ies)|millennium|BC|AD|CE|BCE|c)\\b`, "gi"), " ").replace(/\d+(?:st|nd|rd|th|s)?\b|\([^)]*\)/g, " ").match(/\p{L}/u));
/** The year or years an event's name holds: at its start, "1984–1985 Yale strike", or in brackets at its end. */
function yearsOfName(t) {
  const m = /^(1\d{3}|20[0-2]\d)(?:\s?[–-]\s?(\d{4}|\d{2}))?\b(?! ?(?:BC|km|men|people|rally|Revolution\b))/.exec(t) ?? /\((1\d{3}|20[0-2]\d)(?:\s?[–-]\s?(\d{4}|\d{2}))?\)$/.exec(t);
  if (!m) return null;
  const a = +m[1], b = m[2] ? (m[2].length === 4 ? +m[2] : +(m[1].slice(0, 2) + m[2])) : a;
  return a <= THIS_YEAR && b >= a && b - a < 60 ? [a, b] : null;
}
/** The years a record's own description says a thing ran between: "1883–1896 pair of invasions", "starting in 1953 culminating in 1959". */
function yearsOfWords(s) {
  const m = /(?<![\d–-])(\d{3,4})\s?[–-]\s?(\d{4}|\d{2,3})(?![\d–-])/.exec(s ?? "") ?? /\b(?:from|starting in|between) (\d{3,4}) (?:to|until|and|culminating in|ending in) (\d{3,4})\b/.exec(s ?? "");
  if (!m || /^\s?(?:BC|km|men|people)/.test(s.slice(m.index + m[0].length))) return null;
  const a = +m[1], b = m[2].length < m[1].length ? +(m[1].slice(0, m[1].length - m[2].length) + m[2]) : +m[2];
  return a < b && b <= THIS_YEAR ? [a, b] : null;
}
/** Days as the accounts write them: "July 1, 2016" is 1 July 2016. */
const tidy = (w) => w.replace(new RegExp(`\\b(${MN}) (\\d{1,2}), (\\d{4})\\b`, "g"), "$2 $1 $3").replace(new RegExp(`^(${MN}) (\\d{1,2}) ?[-–] ?(${MN}) (\\d{1,2}), (\\d{4})$`), "$2 $1 – $4 $3 $5").replace(/\s*—\s*/g, " – ").replace(/^(\d{4})-(\d{4})$/, "$1 – $2").replace(/^(.+) – \1$/, "$1");
/** A thousand thousands of years ago is not told as the 5331st millennium. */
const deep = (w) => w.replace(/^(?:from )?(\d{2,})(?:st|nd|rd|th) millennium BC$/, (_, n) => (+n >= 1000 ? `about ${(+n / 1000).toFixed(1).replace(/\.0$/, "")} million BC` : `about ${(+n * 1000).toLocaleString("en-US")} BC`));

/** The first day a text gives, in full. */
function firstDay(t) {
  const m = new RegExp(`(?<![\\d–-])(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTHS.join("|")}),? (\\d{4})\\b|\\b(${MONTHS.join("|")}) (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})\\b`).exec(t);
  const d = m && { d: +(m[1] ?? m[5]), m: m[2] ?? m[4], y: +(m[3] ?? m[6]) };
  return d && { ...d, words: `${d.d} ${d.m} ${d.y}` };
}

/** Where an event stands in order of time: by its day, where it has one; one told by the year alone comes before the year's days. */
function standing(e) {
  if (e.y == null) return -1e12;
  const { from, to } = spanOf(e.w), p = from ?? to;
  return e.y * 500 + (p?.m && p.y === e.y ? (MONTHS.indexOf(p.m) + 1) * 31 + (p.d ?? 0) : 0);
}

/* Events whose record names another country than their own name and description do, found by comparing the three. */
const MISPLACED = { Q139718908: ["MY", "US"] }; // the hantavirus outbreak "in the United States": its item says Malaysia

(async () => {
  const files = new Map(fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"))]));
  // What an earlier run lent an account that had only its own two (marked m) comes off first, so that every run starts from the same.
  for (const { events } of files.values()) for (const e of events) if (e.m) { e.l = e.l.filter((x) => /^Wiki(?:data|pedia)/.test(x[0])); delete e.m; }
  for (const [q, [from, to]] of Object.entries(MISPLACED)) {
    const a = files.get(from), b = files.get(to), i = a.events.findIndex((e) => itemOf(e) === q);
    if (i < 0) continue;
    const [e] = a.events.splice(i, 1), kind = a.kinds[e.k];
    for (const x of a.events) if (x.u === i) delete x.u; else if (x.u > i) x.u--;
    delete e.u;
    if (!b.kinds.includes(kind)) b.kinds.push(kind);
    if (!b.events.some((x) => itemOf(x) === q)) b.events.push({ ...e, k: b.kinds.indexOf(kind) });
    console.log(`moved from ${from} to ${to}: ${e.t}`);
  }
  let events = [...files].flatMap(([, j]) => j.events);
  const items = [...new Set(events.map(itemOf).filter(Boolean))];
  const articles = [...new Set(events.map(articleOf).filter(Boolean))];
  console.log(`${events.length} accounts, ${items.length} items, ${articles.length} articles`);

  // 1. Each item's number in each register.
  const PROPS = [...REGISTERS.map((r) => r[0]), "P227"];
  const regs = store("registers.json");
  const listing = (async () => {
    let missed = 0;
    await each(chunks(items.filter((q) => !regs.fresh(q, 30)), 1400), 2, async (c) => {
      const query = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> SELECT ?i ?p ?x WHERE { VALUES ?i { ${c.map((q) => `wd:${q}`).join(" ")} } VALUES ?p { ${PROPS.map((p) => `wdt:${p}`).join(" ")} } ?i ?p ?x }`;
      try {
        const rows = JSON.parse(await ask("https://query.wikidata.org/sparql", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" }, body: "query=" + encodeURIComponent(query) })).results.bindings;
        for (const q of c) regs.v[q] = [Date.now(), {}];
        for (const r of rows) { const at = regs.v[r.i.value.split("/").pop()][1], p = r.p.value.split("/").pop(); if (!at[p] || r.x.value < at[p]) at[p] = r.x.value; }
      } catch { missed += c.length; }
    });
    regs.save();
    if (missed) console.log(`  registers: ${missed} items could not be asked`);
    const years = await libraryYears([...new Set(items.map((q) => regs.v[q]?.[1].P227).filter(Boolean))], { each, chunks, fs, path, CACHE, UA, sleep });
    console.log(`  in a register: ${items.filter((q) => Object.keys(regs.v[q]?.[1] ?? {}).length).length}; in the German National Library: ${items.filter((q) => regs.v[q]?.[1].P227).length}`);
    return years;
  })();

  // 1b. The start and the end of each item that gives them beside a "point in time", or that end before they start.
  const dated = store("spans.json");
  const spanning = (async () => {
    let missed = 0;
    await listing;
    await each(chunks(items.filter((q) => !dated.fresh(q, 30)), 1400), 2, async (c) => {
      const query = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX wikibase: <http://wikiba.se/ontology#> SELECT ?i ?w ?t ?p ?cal ?rank WHERE { VALUES ?i { ${c.map((q) => `wd:${q}`).join(" ")} } VALUES (?pp ?pv ?w) { (p:P580 psv:P580 "from") (p:P582 psv:P582 "to") (p:P585 psv:P585 "at") } ?i ?pp ?s . ?s ?pv ?v ; wikibase:rank ?rank . ?v wikibase:timeValue ?t ; wikibase:timePrecision ?p ; wikibase:timeCalendarModel ?cal . }`;
      try {
        const rows = JSON.parse(await ask("https://query.wikidata.org/sparql", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" }, body: "query=" + encodeURIComponent(query) })).results.bindings;
        const by = new Map();
        for (const r of rows) { const q = r.i.value.split("/").pop(), at = by.get(q) ?? by.set(q, {}).get(q); (at[r.w.value] ??= new Map()).set([r.t.value, r.p.value, r.rank.value].join(), { t: r.t.value, p: r.p.value, cal: r.cal.value, rank: r.rank.value }); }
        for (const q of c) {
          const it = by.get(q), o = {};
          for (const [k, m] of Object.entries(it ?? {})) { const a = agreed(bestRanked([...m.values()]).map((r) => timeParts(r.t, r.p, r.cal)).filter(Boolean)); if (a) o[k] = a; }
          dated.v[q] = [Date.now(), o.from && o.to ? o : 0];
        }
      } catch { missed += c.length; }
    });
    dated.save();
    if (missed) console.log(`  spans: ${missed} items could not be asked`);
  })();

  // 2. The opening of each article: those the line's own build has read are taken from it.
  const opens = store("openings.json");
  const lineAt = path.join(os.tmpdir(), "commonsphere-history-pins", "openings.json");
  if (fs.existsSync(lineAt)) for (const [a, v] of Object.entries(JSON.parse(fs.readFileSync(lineAt, "utf8")))) if (!opens.v[a] || opens.v[a][0] < v[0]) opens.v[a] = v;
  const reading = (async () => {
    const todo = chunks(articles.filter((a) => !opens.fresh(a, 60)), 20);
    let done = 0, missed = 0;
    await each(todo, 3, async (c) => {
      try {
        const j = JSON.parse(await ask(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=1000&exlimit=20&redirects=1&format=json&formatversion=2&maxlag=5&titles=${encodeURIComponent(c.join("|"))}`));
        if (!j.query) throw new Error(j.error?.code ?? "no answer");
        const from = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((r) => [r.from, r.to]));
        const by = new Map(j.query.pages.map((p) => [p.title, p.extract ?? ""]));
        for (const a of c) { let t = a; for (let i = 0; i < 4 && !by.has(t) && from.has(t); i++) t = from.get(t); opens.v[a] = [Date.now(), by.get(t) ?? ""]; }
      } catch { missed += c.length; }
      if (++done % 200 === 0) { opens.save(); console.log(`  read ${done * 20} of ${todo.length * 20} openings`); }
    });
    opens.save();
    if (missed) console.log(`  openings: ${missed} articles could not be read`);
  })();

  // 3. Where NOAA puts each earthquake, and the Geological Survey's of the same day and place.
  const quakes = new Map(), survey = new Map();
  const shaking = (async () => {
    const kept = async (name, url, days) => { const at = path.join(CACHE, name); if (!(fs.existsSync(at) && Date.now() - fs.statSync(at).mtimeMs < days * DAY)) fs.writeFileSync(at, await ask(url)); return fs.readFileSync(at, "utf8"); };
    for (let page = 1, of = 1; page <= of; page++) {
      const j = JSON.parse(await kept(`noaa-${page}.json`, `https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/earthquakes?page=${page}`, 30));
      of = j.totalPages;
      for (const x of j.items) quakes.set(String(x.id), x);
    }
    const byDay = new Map();
    const spans = [];
    for (let y = 1900; y <= THIS_YEAR; y += 10) spans.push([y, Math.min(y + 10, THIS_YEAR + 1)]);
    await each(spans, 2, async ([a, b]) => {
      const text = await kept(`usgs-${a}.csv`, `https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=${a}-01-01&endtime=${b}-01-01&minmagnitude=5.5&eventtype=earthquake&orderby=time-asc&limit=20000`, b > THIS_YEAR ? 1 : 180);
      const [head, ...rows] = text.trim().split("\n");
      const at = Object.fromEntries(head.split(",").map((h, i) => [h, i]));
      for (const row of rows) {
        const c = row.split(",");
        const t = Date.parse(c[at.time]);
        if (Number.isFinite(t)) { const k = Math.floor(t / DAY); (byDay.get(k) ?? byDay.set(k, []).get(k)).push({ lat: +c[at.latitude], lon: +c[at.longitude], mag: +c[at.mag], id: c[at.id] }); }
      }
    });
    const km = (a, b, c, d) => { const r = Math.PI / 180; const h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
    for (const [id, x] of quakes) {
      if (!(x.year >= 1900) || !x.month || !x.day || x.latitude == null || !x.eqMagnitude) continue;
      const k = Math.floor(Date.UTC(x.year, x.month - 1, x.day) / DAY);
      const near = [k, k - 1, k + 1].flatMap((d, i) => (byDay.get(d) ?? []).map((s) => ({ ...s, far: km(x.latitude, x.longitude, s.lat, s.lon) + (i ? 60 : 0) })));
      const best = near.filter((s) => s.far <= 150 && Math.abs(s.mag - x.eqMagnitude) <= 0.7).sort((a, b) => a.far + 100 * Math.abs(a.mag - x.eqMagnitude) - (b.far + 100 * Math.abs(b.mag - x.eqMagnitude)))[0];
      if (best) survey.set(id, best.id);
    }
    console.log(`  earthquakes: ${quakes.size} of NOAA's, ${survey.size} of them in the Geological Survey's catalogue`);
  })();

  const years = await listing;
  await reading;
  await spanning;

  // 4. The date itself, where it is no date, or not the one in the event's own name.
  await shaking;
  const mended = [];
  let spans = 0;
  for (const e of events) {
    if (e.b) { [e.w, e.y] = e.b; if (e.w == null) delete e.w; if (e.y == null) delete e.y; delete e.b; }
    delete e.r;
    for (const l of e.l ?? []) l[0] = l[0].replace(/^\[\[/, "");
    const text = opens.v[articleOf(e)]?.[1] ?? "", said = text ? yearsIn(text).filter(([a, b]) => a === b).map(([a]) => a) : [];
    const name = yearsOfName(e.t), was = [e.w ?? null, e.y ?? null];
    // Its start and its end, where the record gives both and it was told by a "point in time" alone; or a span that runs backwards.
    const held = dated.v[itemOf(e)]?.[1];
    if (held && e.w) {
      const now = toldOf(held), mine = spanOf(e.w), day = mine.one && mine.from;
      const backwards = mine.from && mine.to && (mine.from.y > mine.to.y || (mine.from.y === mine.to.y && mine.from.m && mine.to.m && (MONTHS.indexOf(mine.from.m) - MONTHS.indexOf(mine.to.m) || (mine.from.d && mine.to.d ? mine.from.d - mine.to.d : 0)) > 0));
      if (backwards || (day && now.words !== e.w && (now.words.includes(" – ") || (now.d?.[3] === 9 && day.m && held.at?.[3] >= 10)) && day.y >= now.y - 1 && day.y <= (spanOf(now.words).to ?? spanOf(now.words).from)?.y + 1)) {
        e.b = was;
        let { words, y } = now;
        if (y == null) {
          // Its ends are in different years, the wrong way round: the one its article or its own description names, if only one is.
          const known = [...said, ...yearsIn(`${e.t}. ${e.s ?? ""}`).filter(([a, b]) => a === b).map(([a]) => a), ...[...e.t.matchAll(/\b(\d{3,4})\b/g)].map((m) => +m[1])];
          const ends = [["from", mine.from], ["to", mine.to]].filter(([, x]) => known.includes(x.y));
          if (ends.length === 1) { const [end, x] = ends[0]; words = `${end} ${e.w.split(/\s*–\s*/)[end === "from" ? 0 : 1]}`; y = x.y; }
        }
        if (backwards) e.r = `Its record gives ${was[0]}, which ends before it starts.`;
        e.w = words;
        if (y != null) e.y = y; else delete e.y;
        spans++;
        if (backwards) mended.push(`${e.t} | ${was[0]} -> ${e.w}`);
      }
    }
    const first = text ? firstDay(text) : null;
    const set = (y, w) => { e.b = was; if (w) e.w = w; else delete e.w; if (y != null) e.y = y; else delete e.y; };
    const byName = () => (first && first.y >= name[0] && first.y <= name[1] && name[0] === name[1] ? first.words : name[0] === name[1] ? String(name[0]) : `${name[0]} – ${name[1]}`);
    if (e.w && !isDate(e.w)) {
      if (name) set(name[0], byName());
      else if (first) set(first.y, first.words);
      else set(null, null);
      mended.push(`${e.t} | ${was[0]} -> ${e.w ?? "no date"}`);
    } else if (e.w && name && e.y != null) {
      const ys = [e.y, ...[...e.w.matchAll(/\b(\d{4})\b/g)].map((m) => +m[1])];
      const decade = /^(\d{3})0s$/.exec(e.w), century = /^(\d+)(?:st|nd|rd|th) century$/.exec(e.w);
      const quake = quakes.get(quakeOf(e));
      if ((decade && Math.floor(name[0] / 10) === +decade[1]) || (century && Math.ceil(name[0] / 100) === +century[1])) set(name[0], byName());
      else if (quake && Math.abs(quake.year - e.y) <= 1 && Math.abs(quake.year - name[0]) > 1) {
        // Two earthquakes made one by a wrong date in Wikidata: it stays as NOAA has it, without the other's name.
        mended.push(`${e.t} | ${e.w} -> NOAA's own of that day`);
        e.t = `Earthquake${quake.eqMagnitude ? `, magnitude ${quake.eqMagnitude}` : ""}`;
        const dead = quake.deathsTotal ?? quake.deaths;
        if (dead != null) e.d = dead.toLocaleString("en-US"); else delete e.d;
        delete e.s;
        delete e.x;
        delete e.o;
        e.l = e.l.filter((l) => !/wikidata|wikipedia|britannica/.test(l[1]));
      }
      else if ((Math.max(...ys) < name[0] - 1 || Math.min(...ys) > name[1] + 1) && !said.includes(e.y)) {
        set(name[0], byName());
        e.r = `Its record gives ${was[0]}, which is not the date in its name${said.includes(name[0]) ? " or its article" : ""}.`;
        mended.push(`${e.t} | ${was[0]} -> ${e.w}`);
      }
    }
    if (e.w) { const w = deep(tidy(e.w)); if (w !== e.w) { e.b ??= was; e.w = w; } }
  }
  // A war dated by one day, by its end alone, or from a day after its own battles: the years its description or its name
  // gives, or "since 1947" where its article opens so; else its dates are at odds. Settled once for every country's list.
  const settled = new Map(); // item -> [parts begun earlier, the first of their years]
  for (const [, j] of files) {
    const early = new Map();
    for (const e of j.events) if (e.u != null && e.y != null && e.y < j.events[e.u].y - 1) early.set(e.u, [...(early.get(e.u) ?? []), e.y]);
    for (const [i, ys] of early) { const q = itemOf(j.events[i]); if (q && ys.length > (settled.get(q)?.[0] ?? 0)) settled.set(q, [ys.length, Math.min(...ys)]); }
  }
  for (const e of events) {
    const at = settled.get(itemOf(e));
    if (!at || !e.w || e.y == null || / – |differ/.test(e.w)) continue;
    const [n, first] = at, was = [e.w, e.y], text = opens.v[articleOf(e)]?.[1] ?? "";
    const ran = yearsOfWords(e.s), named = / of (1\d{3}|20[0-2]\d)$/.exec(e.t), since = /^Since [^.]{0,60}?\b(\d{4})\b/.exec(text);
    const open = /^from /.test(e.w), said = yearsIn(text).some(([a, b]) => a === b && a === e.y);
    if (ran && ran[0] < e.y && ran[1] >= e.y - 3) [e.w, e.y] = [`${ran[0]} – ${ran[1]}`, ran[0]];
    else if (named && +named[1] < e.y && +named[1] >= first - 1) [e.w, e.y] = [named[1], +named[1]];
    else if (since && +since[1] < e.y && !(open && said)) [e.w, e.y] = [`from ${since[1]}`, +since[1]];
    else if (!open && !/^to /.test(e.w) && (n > 1 || !said)) { e.w = "dates differ in the record"; delete e.y; }
    else continue;
    e.b ??= was;
    e.r = `Its record gives ${was[0].replace(/^from /, "its start as ").replace(/^to /, "only its end, ")}${e.y == null || since ? ", after events within it" : ""}.`;
    mended.push(`${e.t} | ${was[0]} -> ${e.w}`);
  }
  console.log(`told by the start and end their record gives, not one day of it: ${spans}`);
  console.log(`dates mended by the event's own name or article: ${mended.length}`);
  if (process.env.SHOW) for (const m of mended) console.log("  " + m);

  // What has not happened is no account of history: it goes, and what was listed within it stands by itself.
  const gone = new Set();
  for (const [, j] of files) {
    const keep = j.events.map((e) => {
      const { from, one } = spanOf(e.w);
      return !neverWas(e.t, e.s, { y: e.y, d: one && from?.d ? [from.y, MONTHS.indexOf(from.m) + 1, from.d, 11] : null });
    });
    if (keep.every(Boolean)) continue;
    const to = new Map();
    keep.forEach((k, i) => (k ? to.set(i, to.size) : gone.add(`${j.events[i].t} | ${j.events[i].w ?? "no date"}`)));
    j.events = j.events.filter((_, i) => keep[i]);
    for (const e of j.events) if (e.u != null) { if (to.has(e.u)) e.u = to.get(e.u); else delete e.u; }
  }
  events = [...files].flatMap(([, j]) => j.events);
  if (gone.size) console.log(`taken off, as not having happened: ${[...gone].join("; ")}`);

  // 5. Each event held to them. What an earlier run added is taken off first.
  const MINE = /^https:\/\/(?:www\.legislation\.gov\.uk\/|eur-lex\.europa\.eu\/legal-content\/|npgallery\.nps\.gov\/AssetDetail\/|www\.protectedplanet\.net\/|catalog\.archives\.gov\/id\/|discovery\.nationalarchives\.gov\.uk\/details\/c\/|id\.loc\.gov\/authorities\/|catalogue\.bnf\.fr\/ark|d-nb\.info\/gnd\/|earthquake\.usgs\.gov\/earthquakes\/eventpage\/)/;
  const cited = citedPages(), linked = linkedPages();
  const tally = { any: 0, official: 0, article: 0, differs: 0, only: 0, lent: 0 };
  const differ = [];
  for (const e of events) {
    const own = (e.l ?? []).filter((l) => !MINE.test(l[1]));
    delete e.v;
    const q = itemOf(e), at = regs.v[q]?.[1] ?? {};
    const { from, to, one } = spanOf(e.w);
    let v = "";
    const add = [];
    // The library's years.
    const g = at.P227 && years(at.P227);
    if (g) {
      const near = (l, y) => l.some((x) => Math.abs(x - y) <= (y < 1700 ? 1 : 0));
      const s = g.s?.length ? g.s : null, f = g.e?.length ? g.e : null;
      const tests = [s && from && from.y > 0 && near(s, from.y), f && to && to.y > 0 && near(f, to.y), f && one && from && from.y > 0 && near(f, from.y), !s && !f && g.o?.length && from && from.y > 0 && near(g.o, from.y) ? true : null].filter((t) => typeof t === "boolean");
      if (tests.length && tests.every(Boolean)) { v += "g"; add.push(["German National Library", `https://d-nb.info/gnd/${at.P227}`]); }
      else if (tests.length && s?.length === 1 && (!f || f.length === 1) && (s[0] !== from?.y || (f && f[0] !== (to ?? from)?.y))) e.r = `The German National Library's record gives ${f && f[0] !== s[0] ? `${s[0]} to ${f[0]}` : s[0]}.`;
    }
    // The Survey's catalogue; and the disaster records joined to Wikidata's by their day.
    const quake = quakeOf(e);
    if (quake && survey.has(quake)) { v += "u"; add.push(["US Geological Survey", `https://earthquake.usgs.gov/earthquakes/eventpage/${survey.get(quake)}`]); }
    if (q && e.c === DISASTER && own.some((l) => /ngdc\.noaa\.gov/.test(l[1]))) v += "n";
    if (q && own.some((l) => /gdacs\.org/.test(l[1]))) v += "d";
    // Its article.
    const text = opens.v[articleOf(e)]?.[1] ?? "";
    if (text && (from || to)) {
      const days = daysIn(text), said = yearsIn(text);
      const isDay = (x) => x?.d && days.some(([a, b, m, y]) => m === x.m && a <= x.d && x.d <= b && (!y || +y === x.y)) && said.some(([a, b]) => a === b && a === x.y);
      const isYear = (x) => x && said.some(([a, b]) => a === b && a === x.y);
      if (isDay(from) || isDay(to)) v += "w";
      else if (isYear(from) || isYear(to)) {
        // The year is right. Of an event of one day, the article may open with another: the first it gives, if that is a
        // few days off or the same day of another month - further off, it is likely the day of something else.
        const first = one && from?.d ? firstDay(text) : null;
        const gap = first && first.y === from.y ? Math.abs(Date.UTC(2000, MONTHS.indexOf(first.m), first.d) - Date.UTC(2000, MONTHS.indexOf(from.m), from.d)) / DAY : Infinity;
        if (gap && (gap <= 10 || (gap < Infinity && first.d === from.d))) e.r ??= `Its Wikipedia article opens with ${first.words}.`;
        else v += "y";
      }
    }
    const listed = REGISTERS.filter(([p]) => at[p]).map(([p, label, link]) => [label, link(at[p])]);
    add.push(...listed.filter((l) => !(l[0] === "National Library of France" && listed.some((o) => o[0] === "Library of Congress"))).slice(0, 2));
    if ([...own, ...add].every((x) => /^Wiki(?:data|pedia)/.test(x[0]))) {
      const pages = pagesFor({ title: e.t, year: e.y, when: e.w, cited: cited[q], linked: linked[articleOf(e)] });
      if (pages.length) { add.push(...pages); e.m = 1; tally.lent++; }
    }
    // Official records first, then the encyclopaedias, Wikipedia last.
    const last = own.findIndex((l) => /^(?:Wikidata|Britannica|Wikipedia)\b/.test(l[0]));
    const cut = last < 0 ? own.length : last;
    const l = [...own.slice(0, cut), ...add, ...own.slice(cut).sort((x, y) => /^Wiki/.test(x[0]) - /^Wiki/.test(y[0]))]
      .filter((x, i, all) => all.findIndex((y) => y[1] === x[1]) === i); // the same page once
    if (l.length) e.l = l;
    if (v) e.v = v;
    if (v) tally.any++;
    if (/[gund]/.test(v)) tally.official++;
    else if (v) tally.article++;
    if (e.r) { tally.differs++; differ.push(`${e.t} | ${e.w} | ${e.r}`); }
    if (l.every((x) => /^Wiki(?:data|pedia)/.test(x[0]))) tally.only++;
  }
  console.log(`borne out by a second record: ${tally.any} of ${events.length} (${tally.official} by an official one, ${tally.article} by the article alone); another date given for ${tally.differs}; citing only Wikidata and Wikipedia: ${tally.only}; linked to a page their record or article cites: ${tally.lent}`);
  if (process.env.SHOW) for (let i = 0; i < differ.length; i += Math.ceil(differ.length / 40)) console.log("  " + differ[i]);
  // Newest first again, now that some have moved, each still within the event it is part of.
  for (const [code, j] of files) {
    const order = j.events.map((e, i) => [e, i, standing(e)]).sort((a, b) => b[2] - a[2] || a[0].t.localeCompare(b[0].t) || a[1] - b[1]);
    const to = new Map(order.map(([, i], at) => [i, at]));
    j.events = order.map(([e]) => (e.u != null ? { ...e, u: to.get(e.u) } : e));
    fs.writeFileSync(path.join(DIR, `${code}.json`), JSON.stringify(j));
  }

  // Each country's counts, now that some have gone.
  const indexAt = path.join(__dirname, "src/data/eventHistoryIndex.ts");
  const line = /^export const EVENT_COUNTS: Record<string, number\[\]> = .*$/m, index = fs.readFileSync(indexAt, "utf8");
  if (!line.test(index)) throw new Error("eventHistoryIndex.ts: no counts found");
  const held = Object.fromEntries(Object.keys(JSON.parse(/= (\{.*\});$/.exec(line.exec(index)[0])[1])).map((c) => [c, KINDS.map((_, k) => files.get(c)?.events.filter((e) => e.c === k).length ?? 0)]));
  fs.writeFileSync(indexAt, index.replace(line, () => `export const EVENT_COUNTS: Record<string, number[]> = ${JSON.stringify(held)};`));

  // 6. The regions' lists.
  const countries = fs.readFileSync(path.join(__dirname, "src/data/countriesData.ts"), "utf8");
  const regionOf = new Map();
  for (const m of countries.matchAll(/\bcode:\s*"([A-Z]{2})"/g)) {
    if (regionOf.has(m[1])) continue;
    const c = /\bcontinent:\s*"([^"]+)"/.exec(countries.slice(m.index, m.index + 1500))?.[1];
    if (c) regionOf.set(m[1], c.toLowerCase().replace(/ /g, "-"));
  }
  const REGIONS = ["africa", "asia", "europe", "north-america", "south-america", "oceania"];
  const strange = [...files.keys()].filter((c) => !REGIONS.includes(regionOf.get(c)));
  if (strange.length) console.log("  in no region:", strange.join(", "));
  const keyOf = (e) => itemOf(e) ?? `${e.l?.[0]?.[1] ?? ""}|${e.t}|${e.w ?? ""}`;
  const lists = new Map(); // region|kind -> key -> event
  for (const [code, j] of files) {
    const region = regionOf.get(code);
    if (!REGIONS.includes(region)) continue;
    const inside = new Map();
    for (const e of j.events) if (e.u != null) inside.set(e.u, (inside.get(e.u) ?? 0) + 1);
    j.events.forEach((e, i) => {
      if (e.u != null) return;
      const k = `${region}|${e.c}`, list = lists.get(k) ?? lists.set(k, new Map()).get(k);
      const had = list.get(keyOf(e));
      if (had) { if (!had.g.includes(code)) had.g.push(code); had.i = Math.max(had.i ?? 0, inside.get(i) ?? 0) || undefined; return; }
      const { u, f, k: cls, l, c, n, b, ...rest } = e;
      list.set(keyOf(e), { ...rest, k: j.kinds[cls] ?? "", g: [code], i: inside.get(i), l });
    });
  }
  fs.mkdirSync(OUT, { recursive: true });
  const counts = {}, world = KINDS.map(() => new Map());
  let bytes = 0;
  for (const region of REGIONS) {
    counts[region] = KINDS.map((id, c) => {
      const list = [...(lists.get(`${region}|${c}`) ?? new Map())];
      for (const [key, e] of list) world[c].set(key, !!e.v || world[c].get(key));
      const rows = list.map(([, e]) => [e, standing(e)]).sort((a, b) => b[1] - a[1] || a[0].t.localeCompare(b[0].t)).map(([e]) => e);
      const kinds = [...new Set(rows.map((e) => e.k))].sort();
      const at = new Map(kinds.map((k, i) => [k, i]));
      // The two links nearly every event has are kept as the item's number and the article's name.
      const text = JSON.stringify({
        kinds,
        events: rows.map(({ l, k, ...e }) => {
          const item = (l ?? []).find((x) => x[0] === "Wikidata" && ITEM.test(x[1]));
          const page = (l ?? []).find((x) => x[0] === "Wikipedia" && x[1].startsWith(WIKI));
          const rest = (l ?? []).filter((x) => x !== item && x !== page);
          return { ...e, k: at.get(k), ...(rest.length ? { l: rest } : {}), ...(item ? { q: +ITEM.exec(item[1])[1].slice(1) } : {}), ...(page ? { a: page[1].slice(WIKI.length) } : {}) };
        }),
      });
      bytes += text.length;
      fs.writeFileSync(path.join(OUT, `${region}.${id}.json`), text);
      return [rows.length, rows.filter((e) => e.v).length];
    });
  }
  counts.world = world.map((m) => [m.size, [...m.values()].filter(Boolean).length]);
  fs.writeFileSync(
    path.join(__dirname, "src/data/eventRegions.ts"),
    `/**
 * How many events of each kind each continent's and the world's historic accounts hold (static/accounts), each once
 * whatever the number of its countries, and how many of them a second record bears out. In the order of EVENT_KINDS.
 *
 * GENERATED by build-event-checks.cjs on ${new Date().toISOString().slice(0, 10)} - do not edit by hand; change the script and re-run it.
 */
export const REGION_COUNTS: Record<string, [number, number][]> = ${JSON.stringify(counts)};
/** What the checks came to, over every country's list. */
export const CHECKED = ${JSON.stringify({ accounts: events.length, second: tally.any, official: tally.official, article: tally.article, differs: tally.differs, lent: tally.lent })};
`,
  );
  console.log(`regions: ${(bytes / 1e6).toFixed(1)} MB; the world has ${counts.world.map(([n], i) => `${n} ${KINDS[i]}`).join(", ")}`);
})().catch((e) => { console.error(e); process.exit(1); });
