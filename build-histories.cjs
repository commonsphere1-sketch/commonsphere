/**
 * Saves on the site every history the site shows from Wikipedia, so a
 * window's History tab opens at once instead of waiting on Wikipedia and
 * Wikidata - as asked. Writes static/wiki/<hash>.json, one file a history,
 * which components/HistoryPanel.tsx reads before it would ask Wikipedia.
 *
 *   countries and US states   HistoryPanel: the "History of …" article
 *                             Wikidata links to the place (P2184), by ISO
 *                             code, else the History section of its own
 *                             article - read through QLever, which answers
 *                             for every place at once
 *   cities                    the article data/cityPlaces.ts names
 *   provinces and regions     the article data/subnations.ts names
 *   US counties               "<county>, <state>", as the county window asks
 *                             for it
 *   World Leaders             each person's, family's and organisation's
 *                             article (data/wikiArticles.ts), as a life and
 *                             as a history, and each royal house
 *   officials                 each one's article (data/officialProfiles.ts),
 *                             as a life
 *
 * Each history is cut from the article exactly as the panel cuts it
 * (src/lib/wikiHistory.ts, bundled here), and saved with the day it was read,
 * which the panel shows. The text is Wikipedia's, under CC BY-SA 4.0; the
 * panel credits it, links to the article and says the copy is of that day.
 *
 * An article that could not be read is not written, so its earlier copy -
 * or, with none, a live reading in the panel - stands; every such article is
 * listed at the end. Saved copies no longer asked for are removed.
 *
 * Wikipedia is read two requests at a time with a contact User-Agent and
 * maxlag, and each answer is kept in a cache for six days, so a run that is
 * stopped resumes where it was.
 *
 *   node build-histories.cjs           every history
 *   node build-histories.cjs "--only=code:FR|history:Pulaski County, Arkansas"
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execSync } = require("child_process");

const OUT = path.join(__dirname, "static/wiki");
const CACHE = path.join(os.tmpdir(), "commonsphere-histories");
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const CACHE_DAYS = 6;
const AT_ONCE = 2;
fs.mkdirSync(path.join(CACHE, "pages"), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha1 = (s) => crypto.createHash("sha1").update(s).digest("hex");

/** The site's data and the history-cutting code, bundled from the TypeScript sources. */
function loadSite() {
  const entry = path.join(CACHE, "entry.ts");
  const out = path.join(CACHE, "entry.cjs");
  const from = (p) => JSON.stringify(path.join(__dirname, p).replace(/\\/g, "/"));
  fs.writeFileSync(
    entry,
    [
      `export { countriesData } from ${from("src/data/countriesData.ts")};`,
      `export { usStatesData } from ${from("src/data/statesData.ts")};`,
      `export { CITY_PLACES } from ${from("src/data/cityPlaces.ts")};`,
      `export { SUBNATIONS } from ${from("src/data/subnations.ts")};`,
      `export { US_COUNTIES } from ${from("src/data/usCounties.ts")};`,
      `export { WIKI_ARTICLES } from ${from("src/data/wikiArticles.ts")};`,
      `export { OFFICIAL_PROFILES } from ${from("src/data/officialProfiles.ts")};`,
      `export * from ${from("src/lib/wikiHistory.ts")};`,
    ].join("\n"),
  );
  execSync(`npx esbuild "${entry}" --bundle --format=cjs --platform=node --log-level=error --outfile="${out}"`, { cwd: __dirname, stdio: "inherit" });
  delete require.cache[out];
  return require(out);
}

// ── Reading Wikipedia ────────────────────────────────────────────────────────────────────────────────────────────────

/** A title → the day its text was read, for the saved copy's date. */
const readOn = new Map();
let requests = 0;

/**
 * An article's plain text by title, following redirects, as the panel reads
 * it: { title, extract } or null where there is no text. Throws when
 * Wikipedia cannot be read after a few tries.
 */
async function getPage(title) {
  const file = path.join(CACHE, "pages", `${sha1(title)}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * 86_400_000) {
    const hit = JSON.parse(fs.readFileSync(file, "utf8"));
    if (hit.page) readOn.set(hit.page.title, hit.read);
    return hit.page;
  }
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&maxlag=5&titles=${encodeURIComponent(title)}`;
  for (let attempt = 1; ; attempt++) {
    requests++;
    let res;
    try {
      res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
    } catch (e) {
      if (attempt >= 4) throw new Error(`${title}: ${e.cause?.code || e.message}`);
      await sleep(5000 * attempt);
      continue;
    }
    const body = res.ok ? await res.json() : null;
    // Busy (429, 5xx) or lagging (maxlag): wait as asked and try again.
    if (!res.ok || body?.error?.code === "maxlag") {
      if (attempt >= 4) throw new Error(`${title}: ${res.ok ? "maxlag" : `HTTP ${res.status}`}`);
      await sleep(1000 * Math.max(Number(res.headers.get("retry-after")) || 5, 5) * attempt);
      continue;
    }
    if (body?.error) throw new Error(`${title}: ${body.error.code}`);
    const p = body?.query?.pages?.[0];
    const page = p?.extract ? { title: p.title ?? title, extract: p.extract } : null;
    // The day, by Wikipedia's clock, not this machine's.
    const read = new Date(res.headers.get("date") || Date.now()).toISOString().slice(0, 10);
    fs.writeFileSync(file, JSON.stringify({ title, read, page }));
    if (page) readOn.set(page.title, read);
    return page;
  }
}

// ── Wikidata, through QLever ─────────────────────────────────────────────────────────────────────────────────────────

/** The rows of the panel's own query for each country (ISO 3166-1) and US state (ISO 3166-2 "US-…"), by code. */
async function placeRows(codes) {
  const query = `PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX schema: <http://schema.org/>
SELECT ?code ?hist ?main WHERE {
  { ?item wdt:P297 ?code . } UNION { ?item wdt:P300 ?code . FILTER(STRSTARTS(?code, "US-")) }
  OPTIONAL { ?item wdt:P2184 ?h . ?hist schema:about ?h ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?main schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
}`;
  const file = path.join(CACHE, `qlever-${sha1(query)}.json`);
  let json;
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * 86_400_000) json = JSON.parse(fs.readFileSync(file, "utf8"));
  else {
    const res = await fetch("https://qlever.dev/api/wikidata", {
      method: "POST",
      headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" },
      body: new URLSearchParams({ query }),
      signal: AbortSignal.timeout(120_000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`QLever: HTTP ${res.status} ${text.slice(0, 200)}`);
    json = JSON.parse(text);
    fs.writeFileSync(file, text);
  }
  const by = new Map(codes.map((c) => [c, []]));
  for (const b of json.results.bindings) {
    const code = b.code?.value;
    if (by.has(code)) by.get(code).push(b);
  }
  return by;
}

// ── The run ──────────────────────────────────────────────────────────────────────────────────────────────────────────

(async () => {
  const site = loadSite();
  const { storyKey, savedPath, placeHistory, articleStory } = site;
  const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split("|").filter(Boolean);

  /** Every history to save: key → how it is read. */
  const jobs = new Map();
  const add = (key, job) => jobs.has(key) || jobs.set(key, job);
  for (const c of site.countriesData) add(storyKey.place(c.code), { code: c.code });
  for (const s of site.usStatesData) add(storyKey.place(`US-${s.id.toUpperCase()}`), { code: `US-${s.id.toUpperCase()}` });
  for (const p of Object.values(site.CITY_PLACES)) if (p.wiki) add(storyKey.article(p.wiki, "history"), { title: p.wiki, mode: "history" });
  for (const s of site.SUBNATIONS) if (s.article) add(storyKey.article(s.article, "history"), { title: s.article, mode: "history" });
  const stateName = new Map(site.usStatesData.map((s) => [s.abbreviation, s.name]));
  for (const [, name, abbr] of site.US_COUNTIES) {
    const state = stateName.get(abbr);
    if (state) add(storyKey.article(`${name}, ${state}`, "history"), { title: `${name}, ${state}`, mode: "history" });
  }
  for (const a of Object.values(site.WIKI_ARTICLES)) {
    // The page reads a leader's or a monarch's as a life, a family's or an alliance's as a history: both are saved.
    add(storyKey.article(a.title, "life"), { title: a.title, mode: "life" });
    add(storyKey.article(a.title, "history"), { title: a.title, mode: "history" });
    if (a.house) add(storyKey.article(a.house, "history"), { title: a.house, mode: "history" });
  }
  for (const p of Object.values(site.OFFICIAL_PROFILES)) if (p.wiki) add(storyKey.article(p.wiki, "life"), { title: p.wiki, mode: "life" });

  const todo = only.length ? [...jobs].filter(([k]) => only.includes(k)) : [...jobs];
  const titles = new Set(todo.filter(([, j]) => j.title).map(([, j]) => j.title));
  console.log(`${jobs.size} histories asked for (${todo.length} this run): ${todo.filter(([, j]) => j.code).length} countries and states, ${titles.size} other articles`);

  // Two keys must never share a file.
  const fileOf = new Map();
  for (const [key] of jobs) {
    const f = savedPath(key);
    if (fileOf.has(f)) throw new Error(`hash clash: ${key} and ${fileOf.get(f)}`);
    fileOf.set(f, key);
  }

  const codes = todo.filter(([, j]) => j.code).map(([, j]) => j.code);
  const rows = codes.length ? await placeRows(codes) : new Map();

  fs.mkdirSync(OUT, { recursive: true });
  const failed = [];
  let written = 0;
  let none = 0;
  let next = 0;
  const t0 = Date.now();
  async function worker() {
    while (next < todo.length) {
      const [key, job] = todo[next++];
      try {
        const history = job.code ? await placeHistory(rows.get(job.code) ?? [], getPage) : articleStory(await getPage(job.title), job.mode);
        const read = (history && readOn.get(history.article)) || new Date().toISOString().slice(0, 10);
        fs.writeFileSync(path.join(OUT, path.basename(savedPath(key))), JSON.stringify({ key, read, history }));
        written++;
        if (!history) none++;
      } catch (e) {
        failed.push(`${key}: ${e.message}`);
      }
      const done = written + failed.length;
      if (done % 250 === 0) console.log(`  ${done} of ${todo.length} · ${requests} requests · ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker));

  // Copies no longer asked for go, on a full run.
  let removed = 0;
  if (!only.length) {
    const keep = new Set([...fileOf.keys()].map((f) => path.basename(f)));
    for (const f of fs.readdirSync(OUT)) if (f.endsWith(".json") && !keep.has(f)) (fs.unlinkSync(path.join(OUT, f)), removed++);
  }

  const bytes = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`\n${written} saved (${none} where Wikipedia has nothing to show), ${failed.length} not read, ${removed} old copies removed; static/wiki is ${(bytes / 1048576).toFixed(1)} MB`);
  if (failed.length) console.log(`Not read - their earlier copy, or a live reading, stands:\n  ${failed.slice(0, 60).join("\n  ")}${failed.length > 60 ? `\n  … and ${failed.length - 60} more` : ""}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
