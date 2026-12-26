/**
 * Builds static/cabinets/<code>.json - who sits in each country's government beside its leader, for the Cabinet tab of a
 * leader's window on the World Leaders page.
 *
 * No single open record of the world's ministers is current. The CIA's World Leaders lists every government, but a list can
 * be a year old when a reshuffle comes; Wikidata leaves ministers in office who have gone. So a person is kept only where two
 * records, kept by different hands, agree on the person and on the post:
 *
 *   1  the CIA's World Leaders (US government work), or for the United States, which it leaves out, the White House's own page
 *   2  the person's own Wikipedia article, whose infobox has them in that post with no end date
 *   3  Wikidata's record of the person, with the post open: a start and no end
 *
 *   - 1 with 2, where the list is newer than the day the article says the post began: an older list was speaking of another.
 *   - 2 with 3, the same post begun the same year, for whoever has moved or come to office since the list was made.
 *   - 1 with 3, where there is no article to ask, or it gives no offices, and the list was changed within the year.
 *   An article that ends the post always counts against it, whatever the other two say. And where whoever governs took office
 *   after both the list and the minister, the minister's article must name them: a new government keeps few of the old one's.
 *
 * Whoever fails is left out and counted, and the file says how many, with the day the CIA last changed its list. Nothing is
 * filled in or guessed. Ambassadors, central bankers, judges, speakers, monarchs and heads of state are not listed: this is
 * the cabinet. A government sworn in since the lists were made can be read by hand from two reports (BY_HAND), each named.
 *
 *   node build-cabinets.cjs            (what is fetched is kept for the day: a run cut short picks up where it stopped)
 *   node build-cabinets.cjs --why KE   (says what became of each name on one country's list)
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const OUT = path.join(__dirname, "static/cabinets");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const WHY = process.argv.includes("--why") ? process.argv[process.argv.indexOf("--why") + 1] : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 16);

/* Kept for the day it was read on, by a server's clock: this machine's may be wrong. */
let CACHE, TODAY;
async function cached(name, load) {
  const at = path.join(CACHE, name);
  if (fs.existsSync(at)) return JSON.parse(fs.readFileSync(at, "utf8"));
  const got = await load();
  fs.writeFileSync(at, JSON.stringify(got));
  return got;
}

const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[đð]/gi, "d").replace(/ł/gi, "l").replace(/ø/gi, "o").replace(/[əæ]/gi, "a").replace(/ß/g, "ss").toLowerCase().replace(/&/g, " and ").replace(/['’ʻʼ`]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

// ── The records ──────────────────────────────────────────────────────────────
const PREFIX = "PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wd: <http://www.wikidata.org/entity/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> ";
async function qlever(query) {
  for (let i = 0; ; i++) {
    const res = await fetch("https://qlever.dev/api/wikidata", { method: "POST", headers: { "User-Agent": UA, Accept: "text/tab-separated-values", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ query: PREFIX + query }) });
    const text = await res.text();
    if (res.ok) return text.split("\n").slice(1).filter(Boolean).map((l) => l.split("\t").map((x) => x.replace(/^"([\s\S]*)"(@[a-z-]+|\^\^<[^>]*>)?$/, "$1").replace(/^<.*\/(Q\d+)>$/, "$1").replace(/\\"/g, '"')));
    if (i > 3 || /timed out/i.test(text)) throw new Error(`QLever ${res.status}: ${text.slice(0, 300)}`);
    await sleep(35000);
  }
}
/* Denmark's people are citizens of the Kingdom of Denmark in Wikidata, which has no code of its own. */
const CITIZEN = `{ ?who wdt:P27 ?c . ?c wdt:P297 ?code } UNION { ?who wdt:P27 wd:Q756617 . wd:Q35 wdt:P297 ?code }`;
const NAMED = `?who rdfs:label ?name FILTER(LANG(?name) = "en")`;

async function readCia() {
  const map = await (await fetch("https://www.cia.gov/resources/world-leaders/sitemap/sitemap-0.xml", { headers: { "User-Agent": UA } })).text();
  const slugs = [...new Set([...map.matchAll(/foreign-governments\/([a-z0-9-]+)/g)].map((m) => m[1]))];
  if (slugs.length < 150) throw new Error(`the CIA's list of governments has only ${slugs.length}`);
  const out = [];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (slugs.length) {
        const slug = slugs.shift();
        const res = await fetch(`https://www.cia.gov/resources/world-leaders/page-data/foreign-governments/${slug}/page-data.json`, { headers: { "User-Agent": UA } });
        if (!res.ok) throw new Error(`CIA ${slug}: ${res.status}`);
        const p = (await res.json()).result.data.page;
        out.push({ slug, country: p.country, updated: p.date_updated.slice(0, 10), leaders: p.leaders.map((l) => [l.name.trim(), l.title.trim()]) });
      }
    }),
  );
  return out.sort((a, b) => (a.slug < b.slug ? -1 : 1));
}

async function readWhiteHouse() {
  const url = "https://www.whitehouse.gov/administration/the-cabinet/";
  let html = await (await fetch(url, { headers: { "User-Agent": UA } })).text();
  html = html.slice(html.indexOf("<main")).replace(/<(script|style)[\s\S]*?<\/\1>/g, "");
  const lines = html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "’").split("\n").map((l) => l.trim()).filter(Boolean);
  const post = /^(Vice President|Secretary of|Attorney General|Administrator of|Director of|Director, |United States Trade|U\.S\. Trade|U\.S\. Ambassador|United States Ambassador|White House Chief of Staff|Chief of Staff|Ambassador|Acting |Special Presidential|Chair)/;
  const leaders = [];
  lines.forEach((l, i) => {
    const name = lines[i - 1] ?? "";
    if (l.length < 90 && post.test(l) && !/[.;:]$/.test(l) && /^[A-Z][\p{L}.'’-]+( [\p{L}.,'’"“”-]+){1,4}$/u.test(name)) leaders.push([name, l]);
  });
  if (leaders.length < 15) throw new Error(`the White House's page gave only ${leaders.length} names: its layout has changed`);
  return { slug: null, url, country: "United States", updated: TODAY, leaders };
}

/** The leads of the people's own articles, by title. */
async function readArticles(titles) {
  const out = {};
  for (const f of fs.readdirSync(CACHE)) if (f.startsWith("wp-")) for (const [asked, title, text] of JSON.parse(fs.readFileSync(path.join(CACHE, f), "utf8"))) out[asked] = { title, text };
  const none = fs.existsSync(path.join(CACHE, "none.json")) ? JSON.parse(fs.readFileSync(path.join(CACHE, "none.json"), "utf8")) : [];
  titles = titles.filter((t) => !out[t] && !none.includes(t));
  const batches = [];
  for (let i = 0; i < titles.length; i += 50) batches.push(titles.slice(i, i + 50));
  for (const [n, batch] of batches.entries()) {
    const got = await cached(`wp-${hash(batch.join("|"))}.json`, async () => {
      for (let i = 0; ; i++) {
        const res = await fetch("https://en.wikipedia.org/w/api.php", { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content|ids", rvslots: "main", rvsection: "0", redirects: "1", format: "json", formatversion: "2", maxlag: "5", titles: batch.join("|") }) });
        const text = await res.text();
        if (res.ok && text[0] === "{" && !JSON.parse(text).error) {
          await sleep(900);
          const q = JSON.parse(text).query;
          const back = new Map([...(q.redirects ?? []), ...(q.normalized ?? [])].map((r) => [r.to, r.from]));
          return q.pages.filter((p) => p.revisions).map((p) => [back.get(p.title) ?? p.title, p.title, p.revisions[0].slots.main.content]);
        }
        if (i > 6) throw new Error(`Wikipedia ${res.status}: ${text.slice(0, 200)}`);
        await sleep(15000);
      }
    });
    for (const [asked, title, text] of got) out[asked] = { title, text };
    none.push(...batch.filter((t) => !out[t]));
    fs.writeFileSync(path.join(CACHE, "none.json"), JSON.stringify(none));
    if (n % 10 === 9) console.log(`  articles ${Math.min(titles.length, (n + 1) * 50)} of ${titles.length}`);
  }
  return out;
}

// ── Posts ────────────────────────────────────────────────────────────────────
/** What a post is about, so that "Min. of Defense" and "Minister for the Armed Forces" can be told to be the same one. */
const ABOUT = [
  ["deputy", /\bvice.?pres|\bdep(uty|\.)? (prime|pres|premier|chancellor|head)|\bdeputy (prime|pres|premier)|vice.?premier|vice.?chancellor|t[aá]naiste|first (deputy|vice)/i],
  ["premier", /(?<!deputy |dep\. |vice.?|first deputy )\b(prime min|premier\b|taoiseach|(?<!vice.)chancellor(?! of the (exchequer|duchy)))/i],
  ["foreign", /foreign|external (affairs|rel)|international (affairs|rel)|secretary of state$|sec\. of state$/i],
  ["finance", /financ|treasur|exchequer|budget|public accounts|fiscal/i],
  ["defense", /defen[cs]e|armed forces|armies|secretary of war|sec\. of war|military/i],
  ["interior", /interior|home (affairs|sec|dep)|internal affairs|homeland|public security|public safety|national security|police|min(ister)? of (the )?government$|secretary of government$/i],
  ["justice", /justice|attorney|legal affairs|\blaw\b/i],
  ["health", /health|medical/i],
  ["education", /educat|schools|universit/i],
  ["agriculture", /agric|farm|rural|livestock|food/i],
  ["fisheries", /fish|marine|maritime|ocean|blue economy|\bsea\b/i],
  ["environment", /environ|climate|ecolog|forest|nature/i],
  ["energy", /energy|power|petrol|\boil\b|electric/i],
  ["mines", /\bmin(es|ing|erals?)\b|mineral|geology/i],
  ["economy", /econom|industr|commerce|trade|business|enterprise|investment|compan|market|small and medium|competitiveness/i],
  ["labor", /labou?r|employ|work and|workforce|manpower|human resources/i],
  ["transport", /transport|railway|aviation|roads|highway|shipping|\bports?\b/i],
  ["works", /public works|infrastructure|construction|housing|urban|cities/i],
  ["culture", /cultur|heritage|\barts?\b|tradition/i],
  ["sport", /sport/i],
  ["youth", /youth|young/i],
  ["tourism", /touris/i],
  ["science", /scien|technolog|research|innovation|digital|cyber/i],
  ["information", /communicat|information|media|broadcast|telecom|press/i],
  ["social", /social|welfare|famil|women|gender|child|disab|equal|solidarity|human rights|pension|elder/i],
  ["planning", /planning|development/i],
  ["local", /local gov|region|provinc|municipal|territor|decentrali|communities|counties/i],
  ["land", /\blands?\b|survey/i],
  ["water", /water|irrigation|sanitation|hydraul/i],
  ["religion", /relig|islamic|awqaf|endowment|church|worship|hajj/i],
  ["veterans", /veteran|martyr/i],
  ["administration", /public (service|admin|function)|civil service|administrat|cabinet (affairs|office)|parliament|state reform|presiden(cy|tial)|council of min|prime minister.s office/i],
  ["immigration", /immigra|migration|citizenship|diaspora|refugee|asylum|integration|absorption/i],
  ["indigenous", /indigen|native|aborigin|m[aā]ori|tribal|crown/i],
  ["europe", /europe/i],
  ["emergency", /emergenc|disaster|civil protection|civil defen/i],
];
const aboutOf = (post) => new Set(ABOUT.filter(([, re]) => re.test(post)).map(([k]) => k));
const FILLER = new Set("minister ministry ministers min secretary sec state of the for and in to a an federal national union cabinet department dept charge with without portfolio head office first second third deputy dep vice president prime government republic affairs senior junior acting general interim relations matters responsible also member council his her minister's kingdom united states".split(" "));
const wordsOf = (post) => new Set(fold(post).replace(/defence/g, "defense").replace(/labour/g, "labor").replace(/programme/g, "program").replace(/\b(transportation)\b/g, "transport").split(" ").filter((w) => w.length > 2 && !FILLER.has(w)));
/** The same post, in two records' words for it. */
function samePost(a, b) {
  const [x, y] = [aboutOf(a), aboutOf(b)];
  for (const k of x) if (y.has(k)) return true;
  const w = wordsOf(b);
  for (const k of wordsOf(a)) if (w.has(k)) return true;
  const without = /without portfolio|minister of state|state minister|minister delegate/i;
  return without.test(a) && without.test(b);
}
/** How much of the shorter of two posts' words the other has, from 0 to 1; a post of no words of its own (Prime Minister) by what it is about. */
function nearness(a, b) {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  if (!x.size || !y.size) return [...aboutOf(a)].some((k) => aboutOf(b).has(k)) ? 0.6 : 0;
  return [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size);
}
const nearest = (post, offices, of = (o) => o.post) => offices.filter((o) => samePost(post, of(o))).sort((a, b) => nearness(post, of(b)) - nearness(post, of(a)))[0];

/** A post of the cabinet: not an ambassador's, a judge's, a banker's, a speaker's, nor a head of state's. */
const NOT_CABINET = /ambassador(?! to the united nations$)|permanent rep|governor|central bank|national bank|reserve bank|monetary|charg[eé] d|\bbank\b|chief justice|supreme court|speaker|\bking\b|\bqueen\b|emir\b|amir\b|sultan|sovereign prince|crown prince$|grand duke|pontiff|co-prince|captain regent|supreme leader|general sec|sec(\.|retary) gen|politburo|chief of (the )?(general )?staff of|army|chief of police|clerk|(?<!vice )(?<!dep\. )(?<!deputy )(?<!vice-)\bpres(\.|ident)(?!('s)? office|ency|ential|.* council of min)/i;
const isCabinet = (post) => !NOT_CABINET.test(post) || /\bvice.?pres|dep(\.|uty) pres/i.test(post) && !/bank|court|assembly|council of state/i.test(post);

/** The same of a post in Wikidata, whose own words take in advisers, party officers and officials beneath a minister. */
const isMinisters = (post) =>
  isCabinet(post) &&
  /minister|secretary (of state|for|of the (treasury|interior|navy))|^(united states )?secretary of|vice.?president|deputy (president|premier|prime)|premier|attorney general|chancellor|treasurer|t[aá]naiste|chief cabinet secretary|cabinet secretary|federal councill?or/i.test(post) &&
  !/advis|private secretary|chief of staff|party|house of|senate|assembly|congress|chamber|knesset|bundestag|riksdag|parliamentary (sec|under)|under.?secretary|deputy (minister|secretary)|vice.?minister|assistant|general secretary|secretary.general|spokes|press secretary|council of state|commission|committee|court|tribunal|smithsonian|of [a-z .]*university|treasurer of the united states|secretary of the (air force|army|navy)|shadow|former|minister president|minister.president|first minister of|premier of (new south|victoria|queens|south aus|western aus|tasm|ontario|quebec|british col|alberta|manitoba|sask|nova|new brun|newf|prince)|plenipotentiary|envoy|permanent/i.test(post);

/** The CIA's shorthand written out. */
const spelt = (t) =>
  t.replace(/\b(Mins?|Dep|Sec) \./g, "$1.").replace(/^Min (?=(of|for)\b)/, "Minister ").replace(/\bof foreign\b/g, "of Foreign").replace(/\bFed\./g, "Federal").replace(/\bMins\./g, "Ministers").replace(/\bMin\./g, "Minister").replace(/\bDep\./g, "Deputy").replace(/\bSec\./g, "Secretary").replace(/\bPres\./g, "President").replace(/\bGen\./g, "General").replace(/\bDir\./g, "Director").replace(/\bChmn\./g, "Chairman").replace(/\bAdmin\./g, "Administrator").replace(/\bAsst\./g, "Assistant").replace(/\bGovt?\./g, "Government").replace(/\bAtty\./g, "Attorney").replace(/\bDept\./g, "Department").replace(/\bNatl\./g, "National").replace(/\bCdr\./g, "Commander").replace(/\bComm\./g, "Commissioner").replace(/\bRep\./g, "Representative").replace(/\s*&\s*/g, " and ").replace(/, and /g, " and ").replace(/\s+/g, " ").trim();

// ── A person's own article ───────────────────────────────────────────────────
const MONTHS = "january february march april may june july august september october november december".split(" ");
function dayOf(raw) {
  const t = raw.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, "");
  let m = /\{\{\s*(?:start|birth|end)?[ -]?date[^|}]*\|(?:[a-z]+=\w+\|)*(\d{4})(?:\|(\d{1,2}))?(?:\|(\d{1,2}))?/i.exec(t);
  if (m) return [m[1], m[2] && m[2].padStart(2, "0"), m[3] && m[3].padStart(2, "0")].filter(Boolean).join("-");
  const p = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/&nbsp;/g, " ").replace(/\{\{[^{}]*\|([^{}|]*)\}\}/g, "$1");
  m = /(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]+),?\s+(\d{4})/.exec(p);
  if (m && MONTHS.includes(m[2].toLowerCase())) return `${m[3]}-${String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = /([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(p);
  if (m && MONTHS.includes(m[1].toLowerCase())) return `${m[3]}-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  m = /([A-Za-z]+)\s+(\d{4})/.exec(p);
  if (m && MONTHS.includes(m[1].toLowerCase())) return `${m[2]}-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}`;
  return /\b(19|20)\d\d\b/.exec(p)?.[0] ?? "";
}
/** Every office the infobox gives: its name, its start and its end ("" where it gives none). */
function officesOf(text) {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "").replace(/\{\{\s*collapsible list(?:[^{}]|\{\{(?:[^{}]|\{\{[^{}]*\}\})*\}\})*\}\}/gi, "");
  const now = new Map();
  const got = [];
  // One parameter to a line, or several: split where a new one begins. A second box in the article numbers its offices from
  // the start again, so a parameter given twice begins another office. The df=y inside a date is not a parameter of the box.
  for (const m of clean.matchAll(/\|\s*(office|order|title|term_start|term_end|term|termstart|termend|minister_from|status)(\d*)\s*=\s*((?:(?!\n\s*\||\n\}\}|\|\s*(?![dm]f\s*=)[a-z_]+\d*\s*=)[\s\S])*)/gi)) {
    const n = m[2] || "0";
    const k = m[1].toLowerCase().replace("termstart", "term_start").replace("termend", "term_end");
    let o = now.get(n);
    if (!o || k in o) { o = {}; got.push(o); now.set(n, o); }
    o[k] = m[3].trim();
  }
  const plain = (s) => (s ?? "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\{\{(?:nowrap|small|nobold|ubl|unbulleted list|plainlist|hlist|nbsp|lang)\s*\|([^{}]*)\}\}/gi, "$1").replace(/\{\{[^{}]*\}\}/g, " ").replace(/<br\s*\/?>/gi, "; ").replace(/<[^>]+>/g, "").replace(/'''?/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const out = [];
  for (const o of got) {
    const post = plain(o.office || o.title || o.order);
    if (!post) continue;
    // An end written only as {{End date|2026|2|26}} is an end: the words are looked at for "incumbent", the date for itself.
    const said = plain(o.term_end), day = o.term_end ? dayOf(o.term_end) : "";
    const ended = /incumbent|present/i.test(said) ? "" : day ? (day > TODAY ? "" : day) : said;
    out.push({ post, from: o.term_start ? dayOf(o.term_start) : "", to: ended });
  }
  return out;
}

// ── Governments read by hand ─────────────────────────────────────────────────
/* A government sworn in after the lists were made: every name and post is in both reports, and is worded as both have it. */
const BY_HAND = {
  IL: {
    since: "2026-12-10",
    sources: [
      { label: "The Jerusalem Post, the 38th government's ministers, 10 December 2026", url: "https://www.jpost.com/israel-news/politics-and-diplomacy/article-917786" },
      { label: "Wikipedia, Thirty-eighth government of Israel", url: "https://en.wikipedia.org/wiki/Thirty-eighth_government_of_Israel" },
    ],
    people: [
      ["Avigdor Liberman", "Acting Prime Minister and Minister of Defense"],
      ["Yair Golan", "Deputy Prime Minister and Minister of Public Security"],
      ["Yoram Cohen", "Deputy Prime Minister"],
      ["Yair Lapid", "Minister of Foreign Affairs"],
      ["Liran Avishar Ben-Horin", "Minister of Finance"],
      ["Oded Forer", "Minister of Justice"],
      ["Elazar Stern", "Minister of Agriculture and Food Security"],
      ["Alex Kushnir", "Minister of Immigration and Absorption"],
      ["Efrat Rayten", "Minister of Communications"],
      ["Yitzhak Goldknopf", "Minister of Construction and Housing"],
      ["Gilad Kariv", "Minister of Culture and Sport"],
      ["Shaul Meridor", "Minister of Economy and Industry"],
      ["Adi Altschuler", "Minister of Education"],
      ["Orit Farkash-Hacohen", "Minister of Energy and Infrastructure"],
      ["Noam Tibon", "Minister of Environmental Protection"],
      ["Eitan Ginzburg", "Minister of Health"],
      ["Shira Shapira", "Minister of Heritage, National Resilience and Social Cohesion"],
      ["Tair Ifergan", "Minister of Innovation, Science and Technology"],
      ["Oshrat Gani Gonen", "Minister of Settlement"],
      ["Meirav Ben-Ari", "Minister of Tourism"],
      ["Keren Terner", "Minister of Transport and Road Safety"],
      ["Naama Lazimi", "Minister of Welfare"],
    ],
  },
};

/** Other names a country goes by in Wikidata's words for its posts. */
const HOMES = { US: "United States|United States of America|American", FR: "French|France|French Republic", GB: "United Kingdom|British", CN: "People's Republic of China|China", TR: "Turkey|Türkiye|Turkish", KR: "South Korea|Republic of Korea", KP: "North Korea", CZ: "Czech Republic|Czechia", DE: "Federal Republic of Germany|German", IE: "Republic of Ireland|Irish", MM: "Myanmar|Burma", TW: "Republic of China|Taiwan", CD: "Democratic Republic of the Congo|DR Congo", CG: "Republic of the Congo", PL: "Republic of Poland|Polish", IN: "Republic of India|Union", NL: "Dutch", NO: "Norwegian", SE: "Swedish", ES: "Spanish", RU: "Russian Federation|Russia|Russian", UA: "Ukraine|Ukrainian", IT: "Italian|Italy", GR: "Greek|Greece", PT: "Portuguese|Portugal", AT: "Austrian|Austria", BE: "Belgian|Belgium", IL: "Israeli|Israel" };

// ── The build ────────────────────────────────────────────────────────────────
/** The nearest to a leader first: the deputies, then the offices every cabinet is built on. */
const RANK = ["premier", "deputy", "foreign", "finance", "defense", "interior", "justice"];
/* A junior or a neighbouring post is not the office itself: the chief whip is "to the Treasury", a minister for defense industry is not the defense minister. */
const LESSER = /\b(parliamentary (under-?)?sec\w*|chief whip|associate|assistant|defen[cs]e personnel|foreign trade|financial services|defen[cs]e industry)\b|minister of state for the armed forces/i;
const rankOf = (posts, code) =>
  Math.min(
    ...posts.flatMap((p) => {
      if (LESSER.test(p.t) && !/\b(prime minister|deputy|vice)\b/i.test(p.t)) return [99];
      if (code === "ES" && /^secretary of state/i.test(p.t)) return [99];
      return [...aboutOf(p.t)].filter((k) => !(k === "premier" && /lord chancellor/i.test(p.t))).map((k) => (RANK.indexOf(k) < 0 ? 99 : RANK.indexOf(k)));
    }),
    99,
  );

(async () => {
  const res = await fetch("https://en.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json", { headers: { "User-Agent": UA } });
  TODAY = new Date(res.headers.get("date")).toISOString().slice(0, 10);
  CACHE = path.join(os.tmpdir(), "commonsphere-cabinets", TODAY);
  fs.mkdirSync(CACHE, { recursive: true });

  const cia = await cached("cia.json", readCia);
  const wh = await cached("whitehouse.json", readWhiteHouse);
  console.log(`CIA: ${cia.length} governments, ${cia.reduce((t, g) => t + g.leaders.length, 0)} names; White House: ${wh.leaders.length}`);
  const politicians = await cached("politicians.json", () => qlever(`SELECT ?code ?who ?name ?title WHERE { ?who wdt:P106 wd:Q82955 . ${CITIZEN} ?a schema:about ?who ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . ?who wdt:P569 ?b . FILTER(YEAR(?b) >= 1935) FILTER NOT EXISTS { ?who wdt:P570 ?d } ${NAMED} }`));
  const offices = await cached("offices.json", () => qlever(`SELECT ?code ?who ?name ?post ?from ?title ?o WHERE { ?who p:P39 ?s . ?s ps:P39 ?o . ?s pq:P580 ?from . FILTER(?from >= "2005-01-01T00:00:00Z"^^xsd:dateTime) FILTER NOT EXISTS { ?s pq:P582 ?to } FILTER NOT EXISTS { ?s wikibase:rank wikibase:DeprecatedRank } FILTER NOT EXISTS { ?who wdt:P570 ?d } ${CITIZEN} ?o rdfs:label ?post FILTER(LANG(?post) = "en") FILTER(REGEX(?post, "minister|secretary|vice.president|deputy president|vice.chancellor|attorney general|chancellor|premier|tánaiste|cabinet|treasur", "i")) FILTER(!REGEX(?post, "member of|ambassador|shadow|permanent secretary|parliamentary", "i")) ${NAMED} OPTIONAL { ?a schema:about ?who ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title } }`));
  const national = new Set((await cached("national.json", () => qlever(`SELECT DISTINCT ?o ?code WHERE { { ?o wdt:P1001 ?c } UNION { ?o wdt:P2389 ?m . ?m wdt:P1001 ?c } . ?c wdt:P297 ?code . ?who wdt:P39 ?o }`))).map(([o, c]) => `${o} ${c}`));
  console.log(`Wikidata: ${politicians.length} living politicians with an article; ${offices.length} posts open; ${national.size} posts of a country's own government`);

  // Each government's country.
  const cd = fs.readFileSync(path.join(__dirname, "src/data/countriesData.ts"), "utf8");
  const byName = new Map();
  for (const m of cd.matchAll(/name:\s*"([^"]+)",[^}]*?\bcode:\s*"([A-Z]{2})"/g)) byName.set(fold(m[1]), m[2]);
  const ALIAS = { "bahamas the": "BS", burma: "MM", "congo democratic republic of the": "CD", "congo republic of the": "CG", "cote d ivoire": "CI", "cote divoire": "CI", "gambia the": "GM", "korea north": "KP", "korea south": "KR", "micronesia federated states of": "FM", turkey: "TR", turkiye: "TR", "turkey turkiye": "TR", "holy see vatican city": "VA", "holy see": "VA", "cabo verde": "CV", "timor leste": "TL", czechia: "CZ", "united states": "US" };
  const govs = new Map();
  for (const g of [...cia, wh]) {
    const code = ALIAS[fold(g.country)] ?? byName.get(fold(g.country));
    if (!code) console.log(`  no country on the site for ${g.country}`);
    else govs.set(code, g);
  }

  const group = (rows, make) => { const by = new Map(); for (const r of rows) (by.get(r[0]) ?? by.set(r[0], []).get(r[0])).push(make(r)); return by; };
  const pol = group(politicians, ([, q, n, t]) => ({ q, n, t, w: fold(n).split(" ") }));
  const off = group(offices, ([, q, n, post, from, t, o]) => ({ q, n, post, from: from.slice(0, 10), t, o, w: fold(n).split(" ") }));

  /* A name on a list and a name in Wikidata are the same person's: the surname in both, and every word of the shorter, or three in four of a long one. "Russ" is Russell. */
  const like = (x, y) => x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)));
  const sameName = (name) => {
    const bare = name.replace(/\(.*?\)/g, " ").replace(/["“”].*?["“”]/g, " ").replace(/,? (Jr|Sr|III?|IV)\b\.?/g, " ");
    const w = fold(bare).split(" ").filter((x) => x.length > 1);
    const last = bare.split(/\s+/).filter((x) => x.replace(/[^\p{L}]/gu, "").length > 2 && x === x.toUpperCase()).flatMap((x) => fold(x).split(" ")).filter(Boolean);
    return (p) => {
      const his = p.w.filter((x) => x.length > 1 && !/^(jr|sr|ii|iii|iv)$/.test(x));
      const k = w.filter((x) => his.some((y) => like(x, y))).length;
      const least = Math.min(w.length, his.length);
      return k >= 2 && (!last.length || last.some((x) => his.includes(x))) && (least <= 3 ? k >= least : k / least >= 0.75);
    };
  };
  /** The title an article of the name would have: "KOO Yun-cheol" is "Koo Yun-cheol". */
  const titled = (name) => name.replace(/\(.*?\)/g, " ").replace(/["“”].*?["“”]/g, " ").replace(/\s+/g, " ").trim().split(" ").map((x) => (x.length > 2 && x === x.toUpperCase() && !/\./.test(x) ? x.split("-").map((y) => y[0] + y.slice(1).toLowerCase()).join("-") : x)).join(" ");

  // Who each name could be, and their articles.
  const asked = new Set();
  for (const [code, g] of govs) {
    g.rows = [];
    for (const [name, title] of g.leaders) {
      if (/vacant/i.test(name) || !isCabinet(title)) continue;
      const is = sameName(name);
      const open = (off.get(code) ?? []).filter(is);
      const who = new Map();
      for (const p of [...open, ...(pol.get(code) ?? []).filter(is)]) if (!who.has(p.q)) who.set(p.q, { q: p.q, n: p.n, t: p.t || null });
      // Not a politician by Wikidata's word: whoever has an article of the very name, if it speaks of the country.
      const t = titled(name);
      if (!who.size && t.includes(" ")) who.set(t, { q: t, n: t, t, byName: true });
      const his = fold(name).split(" ");
      const near = (p) => { const w = fold(p.n).split(" "); return his.filter((x) => w.includes(x)).length / Math.max(his.length, w.length); };
      g.rows.push({ name, title: spelt(title), who: [...who.values()].sort((a, b) => near(b) - near(a)), open });
      for (const p of who.values()) if (p.t) asked.add(p.t);
    }
    // And whoever has come to a national post since the list was made.
    g.later = (off.get(code) ?? []).filter((o) => o.t && national.has(`${o.o} ${code}`) && isMinisters(o.post) && o.from <= TODAY);
    for (const o of g.later) asked.add(o.t);
  }
  const governs = {};
  for (const m of fs.readFileSync(path.join(__dirname, "src/data/representatives.ts"), "utf8").matchAll(/\n  \["([A-Z]{2})","[^"]+",[-\d.]+,[-\d.]+,(\[\[.*?\]\])\]/g)) {
    const who = JSON.parse(m[2]).find((x) => x[2] === 1)?.[1].split(" – ")[1];
    if (who) { governs[m[1]] = who; asked.add(who); }
  }
  console.log(`${asked.size} articles to read`);
  const articles = await readArticles([...asked].sort());

  fs.mkdirSync(OUT, { recursive: true });
  const kept = new Set();
  const tally = { listed: 0, confirmed: 0, later: 0, countries: 0 };
  for (const [code, g] of [...govs].sort()) {
    const say = (...x) => WHY === code && console.log(" ", ...x);
    const people = new Map();
    const home = g.country.replace(/,.*| \(.*/g, "").replace(/[.*+?^${}|[\]\\]/g, "");
    const boss = governs[code];
    const reign = boss && articles[boss] ? officesOf(articles[boss].text).filter((o) => !o.to && o.from && /president|prime minister|chancellor|premier|taoiseach|king|sultan|emir|leader|chairman|governor/i.test(o.post)).map((o) => o.from).sort().pop() : null;
    const family = boss ? fold(boss).split(" ").pop() : "";
    /** Whether a minister from before the present government is known to be of it. */
    const kept2 = (p, from) => {
      if (!reign || code === "CH" || !from || from >= reign.slice(0, from.length) || g.updated >= reign) return true;
      const page = articles[p.t];
      return Boolean(page && fold(page.text).split(" ").includes(family));
    };
    const add = (p, post, from, by) => {
      const page = articles[p.t] ?? null;
      const key = page ? page.title : p.q;
      const at = people.get(key) ?? { n: page && p.byName ? page.title.replace(/ \(.*\)$/, "") : p.n, posts: [], a: page?.title ?? null };
      post = post.replace(new RegExp(`,? (of|in|for) (the )?(${home}|${HOMES[code] ?? home})$| \\((${home})\\)$`, "i"), "").replace(new RegExp(`^(${HOMES[code] ?? home}) (?=[A-Z])`), "").replace(/^Federal (?=Minister)/, "").replace(/^./, (x) => x.toUpperCase());
      if (!at.posts.some((x) => fold(x.t) === fold(post) || (by === "wd" && samePost(x.t, post)))) at.posts.push({ t: post, s: from, by });
      people.set(key, at);
    };
    let missed = 0;
    for (const row of g.rows) {
      let done = false;
      let why = row.who.length ? "no record has the post open" : "nobody of the name in Wikidata with an article or an open post";
      for (const p of row.who) {
        const page = p.t ? articles[p.t] : null;
        if (p.byName && !(page && page.text.includes(g.country.replace(/,.*| \(.*/g, "")))) { why = "nobody of the name in Wikidata, nor an article of it that speaks of the country"; continue; }
        const held = page ? officesOf(page.text) : [];
        const open = held.filter((o) => !o.to && o.from);
        const wd = row.open.filter((o) => o.q === p.q);
        // The list and the article.
        const fits = nearest(row.title, open.filter((o) => o.from <= g.updated.slice(0, o.from.length)));
        if (fits && kept2(p, fits.from)) { add(p, row.title, nearness(row.title, fits.post) >= 0.5 ? fits.from : "", "list"); done = row.title; break; }
        // Switzerland's ministers are its Federal Council, and their articles say that and no more: which department, the list says.
        const council = /^Chief, Federal Dep/.test(row.title) && open.find((o) => /federal councill?or|member of the (swiss )?federal council/i.test(o.post) && o.from <= g.updated.slice(0, o.from.length));
        if (council) { add(p, row.title, "", "list"); done = row.title; break; }
        // The article and Wikidata: the person is in a post of the cabinet, though not the list's, or since the list.
        const other = open.map((o) => [o, wd.find((x) => national.has(`${x.o} ${code}`) && isMinisters(x.post) && samePost(x.post, o.post) && x.from.slice(0, 4) === o.from.slice(0, 4))]).find(([o, x]) => x && kept2(p, o.from));
        if (other) { add(p, other[1].post, other[0].from, "wd"); done = other[1].post; break; }
        // The list and Wikidata, with no article to say otherwise.
        const same = nearest(row.title, wd.filter((o) => o.from <= g.updated));
        if (!held.length && same && Date.parse(TODAY) - Date.parse(g.updated) < 366 * 864e5 && kept2(p, same.from)) { add(p, row.title, nearness(row.title, same.post) >= 0.5 ? same.from : "", "list"); done = row.title; break; }
        if (fits || other) { why = `from before ${boss} (${reign}), and the article does not name them`; continue; }
        const said = held.filter((o) => samePost(row.title, o.post));
        why = said.length ? `the article: ${said.map((o) => `${o.post}, ${o.from || "no start"} to ${o.to || "now"}`).join("; ")}` : held.length ? `the article has other offices: ${held.slice(0, 3).map((o) => `${o.post}, ${o.from || "no start"} to ${o.to || "now"}`).join("; ")}` : "its article gives no offices";
      }
      if (!done) missed++;
      say(done ? "kept" : "LEFT", row.name, "|", row.title, done ? (done === row.title ? "" : `| now ${done}`) : `| ${why}`);
    }
    // Come to office since the list was made: both the article and Wikidata have the post open.
    for (const o of g.later) {
      if (people.has(articles[o.t]?.title ?? o.q)) continue;
      const held = articles[o.t] ? officesOf(articles[o.t].text).find((x) => !x.to && x.from && samePost(x.post, o.post) && x.from.slice(0, 4) === o.from.slice(0, 4)) : null;
      if (!held || !kept2(o, held.from)) continue;
      add(o, o.post, held.from, "wd");
      tally.later++;
      say("SINCE", o.n, "|", o.post, held.from);
    }
    let out = [...people.values()].map((p, i) => ({ ...p, i }));
    // One post in two people's hands. The list's own two stay. Between the list and Wikidata, whoever came after the list has it; else the list's.
    for (const p of out)
      p.posts = p.posts.filter((x) => {
        const over = out.find((q) => q !== p && q.posts.some((y) => fold(y.t) === fold(x.t) && y.by !== x.by && (x.by === "wd" ? !(x.s > g.updated) : y.s > g.updated)));
        if (over) say("OVER", p.n, "|", x.t, "| is", over.n);
        return !over;
      });
    missed += out.filter((p) => !p.posts.length).length;
    out = out.filter((p) => p.posts.length);
    out.sort((a, b) => rankOf(a.posts, code) - rankOf(b.posts, code) || a.i - b.i);
    let sources = [
      ...(g.slug ? [{ label: `CIA, World Leaders: ${g.country}, updated ${g.updated}`, url: `https://www.cia.gov/resources/world-leaders/foreign-governments/${g.slug}/` }] : [{ label: "The White House, The Cabinet", url: g.url }]),
      { label: "Wikidata, positions held", url: "https://www.wikidata.org/wiki/Property:P39" },
      { label: "Wikipedia, each person's own article", url: "https://en.wikipedia.org/" },
    ];
    let listed = g.rows.length;
    const hand = BY_HAND[code];
    if (hand) {
      out = hand.people.map(([n, post]) => ({ n, posts: [{ t: post, s: hand.since }], a: null }));
      sources = hand.sources;
      missed = 0;
      listed = out.length;
    }
    if (!out.length) { if (WHY === code) console.log("nobody confirmed"); continue; }
    tally.countries++; tally.listed += listed; tally.confirmed += out.length;
    const file = { code, read: TODAY, updated: hand ? null : g.updated, listed, left: missed, sources, people: out.map((p) => ({ n: p.n, p: p.posts.map((x) => (x.s ? [x.t, x.s] : [x.t])), ...(p.a ? { a: p.a } : {}), ...(rankOf(p.posts, code) < 99 ? { c: 1 } : {}) })) };
    kept.add(`${code}.json`);
    if (!WHY) fs.writeFileSync(path.join(OUT, `${code}.json`), JSON.stringify(file));
    else if (WHY === code) console.log(JSON.stringify(file.people, null, 0));
  }
  // A government that no longer has anyone confirmed keeps no file from an earlier run.
  if (!WHY) for (const f of fs.readdirSync(OUT)) if (!kept.has(f)) fs.unlinkSync(path.join(OUT, f));
  console.log(tally);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
