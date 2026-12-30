#!/usr/bin/env node
/**
 * Builds static/predecessors/<CC>.json: for each country on the World Leaders page, everyone who has held its two highest
 * offices - head of state, head of government - and the dates of each term, for the Predecessors tab of a leader's window.
 *
 * Two records of every term, or it is left out:
 *   Wikidata   (CC0) each person's own "position held" (P39) statement of the office the country names as its head of state's
 *              (P1906) or its head of government's (P1313), with the day or the year it began and ended.
 *   Wikipedia  (CC BY-SA 4.0) the office's list of its holders, or the office's own article: the person's row there gives the
 *              same years. Where it does not, the term still stands if the country's own Wikidata statement of its head of
 *              state (P35) or government (P6) agreed with the person's, as build-election-history.cjs checked.
 * How many of Wikidata's terms found no second record, or no end, is kept with each office, and the page says so. Whoever is
 * in office now is not among them: that is the page's own, checked record. Nothing is estimated.
 *
 *   node build-predecessors.cjs            (reads are kept a day in the temp folder)
 *   node build-predecessors.cjs --only=FR,KP
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { syncClock, nowIso } = require("./build-clock.cjs");

const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const OUT = path.join(__dirname, "static/predecessors");
const CACHE = path.join(os.tmpdir(), "commonsphere-predecessors");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fresh = (f) => fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 24 * 3600e3;

const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX pqv: <http://www.wikidata.org/prop/qualifier/value/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
`;
async function qlever(name, query) {
  const file = path.join(CACHE, name);
  if (!fresh(file)) {
    for (let tries = 1; ; tries++) {
      const res = await fetch("https://qlever.dev/api/wikidata", {
        method: "POST",
        headers: { "User-Agent": UA, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
        body: `query=${encodeURIComponent(PREFIX + query)}`,
      });
      if (res.status === 429 && tries < 5) {
        console.log(`QLever: too many requests - asking again in ${tries} min`);
        await wait(tries * 60e3);
        continue;
      }
      if (!res.ok) throw new Error(`QLever: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
      fs.writeFileSync(file, await res.text());
      break;
    }
  }
  return JSON.parse(fs.readFileSync(file, "utf8")).results.bindings;
}
/** An article as it is drawn, by its title; null where there is none. */
async function article(title) {
  const file = path.join(CACHE, `wp-${Buffer.from(title).toString("base64url").slice(0, 150)}.json`);
  if (!fresh(file)) {
    for (let tries = 1; ; tries++) {
      const res = await fetch(`https://en.wikipedia.org/w/api.php?action=parse&prop=text&redirects=1&format=json&formatversion=2&page=${encodeURIComponent(title)}`, { headers: { "User-Agent": UA } });
      if (res.status === 429 && tries < 5) {
        await wait(tries * 15e3);
        continue;
      }
      if (!res.ok) return null;
      fs.writeFileSync(file, await res.text());
      break;
    }
  }
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  return j.parse ? { title: j.parse.title, html: j.parse.text } : null;
}

const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const unescape = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** The article's table rows: who each links to, by address and by the link's words, and the years it gives. */
function rowsOf(html) {
  const clean = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<sup[^>]*class="[^"]*reference[\s\S]*?<\/sup>/g, "");
  return clean
    .split(/<tr[\s>]/)
    .slice(1)
    .map((r) => {
      const links = new Set();
      for (const m of r.matchAll(/<a [^>]*href="\/wiki\/([^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
        let t = m[1];
        try {
          t = decodeURIComponent(m[1]);
        } catch {
          /* An address that is not encoded is itself. */
        }
        links.add(fold(t.replace(/_/g, " ")));
        const words = fold(unescape(m[2].replace(/<[^>]+>/g, " ")));
        if (words.length > 4) links.add(words);
      }
      const text = unescape(r.replace(/<[^>]+>/g, " "));
      return { links, years: new Set(text.match(/\b1[0-9]{3}\b|\b20[0-9]{2}\b/g) ?? []) };
    });
}

/** What a person is called in an article's rows: their article's title, with and without what tells it from another's, and their name. */
const namesOf = (t) => [t.title && fold(t.title), t.title && fold(t.title.replace(/\s*\(.*\)$/, "")), fold(t.name)].filter(Boolean);
/**
 * A person's terms that run on from one another - Wikidata can give a prime minister's each cabinet its own - as the one stay
 * in office they are. Joined before they are checked, so that a part of a stay is never listed as the whole of it: one whose
 * last part has no end has none.
 */
function joined(terms) {
  const list = terms.filter((t) => !t.start.startsWith("-")).sort((a, b) => a.start.localeCompare(b.start) || (a.end ?? "9").localeCompare(b.end ?? "9"));
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]];
      if (a.id !== b.id || !a.end) continue;
      const days = (Date.parse(b.start.slice(0, 10)) - Date.parse(a.end.slice(0, 10))) / 864e5;
      // Two that meet in a year given alone meet if it is the same year.
      const meet = a.endPrec >= 11 && b.startPrec >= 11 ? days <= 1 : a.end.slice(0, 4) === b.start.slice(0, 4);
      if (!meet) continue;
      if (!b.end || b.end > a.end) list[i] = { ...a, end: b.end, endPrec: b.endPrec };
      list.splice(j--, 1);
    }
  return list;
}

async function main() {
  await syncClock();
  const index = fs.readFileSync(path.join(__dirname, "src/data/leaderIndex.ts"), "utf8");
  const codes = [...index.matchAll(/^  ([A-Z]{2}): \[/gm)].map((m) => m[1]).filter((c) => c !== "UN" && (!ONLY.length || ONLY.includes(c)));
  const all = new Set(codes);

  const officeRows = await qlever(
    "offices2.json",
    `SELECT DISTINCT ?cc ?role ?office ?officeName ?officeTitle ?listTitle WHERE {
  ?country wdt:P297 ?cc .
  { ?country wdt:P1906 ?office . BIND("state" AS ?role) } UNION { ?country wdt:P1313 ?office . BIND("government" AS ?role) }
  ?office rdfs:label ?officeName . FILTER(LANG(?officeName) = "en" || LANG(?officeName) = "mul")
  OPTIONAL { ?oa schema:about ?office ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?officeTitle }
  OPTIONAL { ?office wdt:P2354 ?list . ?la schema:about ?list ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?listTitle }
}`,
  );
  const offices = new Map();
  for (const b of officeRows) {
    if (!all.has(b.cc.value)) continue;
    const id = b.office.value.split("/").pop();
    const key = `${b.cc.value}|${id}`;
    /* A name can stand under Wikidata's "mul", for every language, and not under English: Rishi Sunak's does. English first where both are given. */
    const o = offices.get(key) ?? { cc: b.cc.value, id, name: b.officeName.value, roles: new Set(), titles: new Set() };
    if (b.officeName["xml:lang"] === "en") o.name = b.officeName.value;
    o.roles.add(b.role.value);
    if (b.listTitle) o.titles.add(b.listTitle.value);
    if (b.officeTitle) o.titles.add(b.officeTitle.value);
    offices.set(key, o);
  }
  const ids = [...new Set([...offices.values()].map((o) => o.id))].sort();
  console.log(`${offices.size} offices in ${new Set([...offices.values()].map((o) => o.cc)).size} of ${codes.length} countries`);

  const held = [];
  for (let i = 0; i < ids.length; i += 80) {
    const part = ids.slice(i, i + 80);
    held.push(
      ...(await qlever(
        `holders2-${part[0]}-${part.length}.json`,
        `SELECT DISTINCT ?office ?st ?person ?name ?title ?start ?startPrec ?end ?endPrec WHERE {
  VALUES ?office { ${part.map((q) => `wd:${q}`).join(" ")} }
  ?st ps:P39 ?office . ?person p:P39 ?st .
  ?st pqv:P580 ?sv . ?sv wikibase:timeValue ?start ; wikibase:timePrecision ?startPrec .
  OPTIONAL { ?st pqv:P582 ?ev . ?ev wikibase:timeValue ?end ; wikibase:timePrecision ?endPrec }
  ?person rdfs:label ?name . FILTER(LANG(?name) = "en" || LANG(?name) = "mul")
  OPTIONAL { ?a schema:about ?person ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title }
}`,
      )),
    );
  }
  const termsOf = new Map();
  for (const b of held) {
    const id = b.office.value.split("/").pop();
    const terms = termsOf.get(id) ?? termsOf.set(id, new Map()).get(id);
    if (terms.has(b.st.value) && b.name["xml:lang"] !== "en") continue;
    terms.set(b.st.value, {
      id: b.person.value.split("/").pop(),
      name: b.name.value,
      title: b.title?.value,
      start: b.start.value,
      startPrec: +b.startPrec.value,
      end: b.end?.value,
      endPrec: b.endPrec ? +b.endPrec.value : 0,
    });
  }
  console.log(`${held.length} rows of terms read`);

  /* The offices' lists, four at a time. */
  const list = [...offices.values()];
  const pages = new Map();
  const titles = [...new Set(list.flatMap((o) => [...o.titles]))];
  let at = 0;
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      while (at < titles.length) {
        const t = titles[at++];
        const a = await article(t).catch(() => null);
        if (a) pages.set(t, { title: a.title, rows: rowsOf(a.html) });
      }
    }),
  );
  console.log(`${pages.size} of ${titles.length} articles read`);

  const y = (iso) => String(+iso.slice(0, 4));
  const said = (iso, prec) => (prec >= 11 ? iso.slice(0, 10) : y(iso));
  let kept = 0;
  let dropped = 0;
  const thin = [];
  /* Whoever is in office now, by the site's checked heads: a term with no end that is not theirs is one no record ends, and is counted with those left out. */
  const now = new Map();
  {
    const src = fs.readFileSync(path.join(__dirname, "src/data/representatives.ts"), "utf8");
    for (const m of src.slice(src.indexOf("export const NATIONAL_HEADS")).matchAll(/\["([A-Z]{2})","[^"]*",[-\d.]+,[-\d.]+,(\[\[.*?\]\])\]/g)) now.set(m[1], fold(JSON.parse(m[2]).map((h) => h[1]).join(" ")).split(" "));
  }
  const inOffice = (cc, name) => fold(name).split(" ").filter((w) => w.length > 2).some((w) => (now.get(cc) ?? []).includes(w));
  const byCountry = new Map(codes.map((c) => [c, []]));
  for (const o of list) {
    const file = path.join(__dirname, `static/elections/history/${o.cc}.json`);
    const agreed = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")).leaders ?? []) : [];
    const used = new Set();
    const holders = [];
    let left = 0;
    const seen = new Set();
    const names = new Set([...(termsOf.get(o.id)?.values() ?? [])].flatMap((t) => namesOf(t)));
    for (const t of joined([...(termsOf.get(o.id)?.values() ?? [])])) {
      if (t.start.startsWith("-") || t.startPrec < 9) {
        left++;
        continue;
      }
      if (!t.end || t.endPrec < 9) {
        if (!inOffice(o.cc, t.name)) left++;
        continue;
      }
      const [from, to] = [y(t.start), y(t.end)];
      if (t.end < t.start) {
        left++;
        continue;
      }
      const who = namesOf(t);
      let ok = false;
      for (const title of o.titles) {
        const page = pages.get(title);
        if (!page || ok) continue;
        page.rows.forEach((r, i) => {
          if (ok || !who.some((w) => r.links.has(w))) return;
          // A term's dates can stand in the rows under the person's own, where a cell spans several: as far as the next holder's row.
          const years = new Set(r.years);
          for (let k = i + 1; k <= i + 6 && page.rows[k] && ![...page.rows[k].links].some((l) => names.has(l) && !who.includes(l)); k++) page.rows[k].years.forEach((x) => years.add(x));
          // A term of a single day is right for an acting president, and a slip where the row runs over years.
          if (t.start.slice(0, 10) === t.end.slice(0, 10) && r.years.size > 1) return;
          if (years.has(from) && years.has(to)) {
            ok = true;
            used.add(page.title);
          }
        });
      }
      if (!ok) ok = agreed.some((l) => l.id === t.id && o.roles.has(l.role) && l.from.slice(0, 4) === from && l.to?.slice(0, 4) === to);
      if (!ok) {
        left++;
        continue;
      }
      const key = `${t.id}|${from}|${to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      holders.push({ name: t.name, id: t.id, ...(t.title ? { article: t.title } : {}), from: said(t.start, t.startPrec), to: said(t.end, t.endPrec) });
    }
    holders.sort((a, b) => b.from.localeCompare(a.from) || b.to.localeCompare(a.to));
    kept += holders.length;
    dropped += left;
    if (holders.length) byCountry.get(o.cc).push({ office: o.name, id: o.id, roles: [...o.roles].sort(), lists: [...used].sort(), left, holders });
  }
  const read = nowIso().slice(0, 10);
  for (const [cc, offs] of byCountry) {
    if (offs.length) fs.writeFileSync(path.join(OUT, `${cc}.json`), JSON.stringify({ cc, read, offices: offs }));
    const n = offs.reduce((s, o) => s + o.holders.length, 0);
    if (n < 4) thin.push(`${cc} ${n}`);
  }
  console.log(`${kept} terms kept, ${dropped} without a second record; fewer than four: ${thin.join(", ") || "none"}`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
