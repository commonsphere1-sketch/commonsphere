/**
 * Builds static/events/yearly.json - what comes round every year, for the Dashboard's calendar of the year's events:
 *
 *   United Nations days   the UN's own list of international days and weeks, each with its resolution and its page
 *   National days         every country's, from The World Factbook (CIA, public domain) as archived: the CIA closed it on
 *                         4 February 2026
 *   Holidays, festivals   the holidays kept in many countries and the best-known festivals, listed below, with the countries
 *                         that public holiday records name: Nager.Holidays (MIT licence), Wikidata (CC0) and, for India, its
 *                         government's orders of holidays for 2026 and 2027; and how many countries keep the commonest, by Pew Research
 *                         Center's count for 2026
 *
 * Dates. A day fixed in the ordinary calendar is given as its month and day. One that moves is worked out here for each year
 * from FROM to TO by its own rule - an nth weekday, the western and the Orthodox Easter, the Umm al-Qura, Hebrew and
 * Ethiopic calendars as Unicode's ICU holds them, the full moon of May - and set against Nager's published dates, with every
 * difference listed. The Chinese calendar's days are the Hong Kong Observatory's, not ICU's, which is a day out on the new
 * years of 2027 and 2030. India's festivals, and Oktoberfest, are given only for the years whose dates have been published.
 *
 * Words. A day's description is its encyclopedia article's opening, shortened (Wikipedia, CC BY-SA 4.0, credited on the
 * card), kept only where the article gives the same date or rule; for the UN days with none, the site's own words from the
 * UN's page (yearly-events-text.cjs); for a national day, what the Factbook's entry says, and the article's where one is held.
 *
 *   node build-yearly-events.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const OUT = process.env.CS_YEARLY_OUT || path.join(__dirname, "static/events/yearly.json");
const CACHE = process.env.CS_YEARLY_CACHE || path.join(os.tmpdir(), "commonsphere-yearly");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const FROM = 2026;
const TO = 2032;
const OWN = require("./yearly-events-text.cjs");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const log = (...a) => console.log(...a);

/* ── Reading, with what was read kept for the run ── */
async function read(url, file, opts = {}) {
  const f = path.join(CACHE, file);
  if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": opts.browser ? "Mozilla/5.0 (compatible; data-build/1.0)" : UA, ...(opts.headers ?? {}) }, method: opts.method, body: opts.body, signal: AbortSignal.timeout(25000) });
      if (r.status === 404 || r.status === 204) return "";
      if (r.ok) {
        const t = await r.text();
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, t);
        return t;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
  throw new Error("could not read " + url);
}
async function each(list, n, fn) {
  const jobs = [...list];
  await Promise.all(Array.from({ length: n }, async () => { for (let j; (j = jobs.shift()); ) await fn(j); }));
}
const plain = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&#0?39;|&rsquo;|&#8217;/g, "'").replace(/&ocirc;/g, "ô").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

/* ── Dates that move ── */
const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
const plus = (dt, n) => new Date(dt.getTime() + n * 864e5);
const md = (dt) => dt.toISOString().slice(5, 10);
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return D(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}
/** The Orthodox Easter: the Julian calendar's, thirteen days on in this century. */
function orthodox(y) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  return plus(D(y, Math.floor((d + e + 114) / 31), ((d + e + 114) % 31) + 1), 13);
}
/** The nth of a weekday (0 Sunday) in a month, or its last. */
function nth(y, m, wd, n) {
  if (n === "last") {
    const l = D(y, m + 1, 0);
    return plus(l, -((l.getUTCDay() - wd + 7) % 7));
  }
  const f = D(y, m, 1);
  return plus(f, ((wd - f.getUTCDay() + 7) % 7) + 7 * (n - 1));
}
/** The first of a weekday on or after a day. */
const onOrAfter = (y, m, d, wd) => plus(D(y, m, d), (wd - D(y, m, d).getUTCDay() + 7) % 7);
/** The Hong Kong Observatory's table of the Chinese calendar: "month-day" to the first such day of each year. */
const LUNAR = {};
async function readLunar() {
  for (let y = FROM; y <= TO; y++) {
    const t = await read(`https://www.hko.gov.hk/en/gts/time/calendar/text/files/T${y}e.txt`, `hko/${y}.txt`);
    let month = null;
    const got = (LUNAR[y] = {});
    for (const l of t.split(/\r?\n/)) {
      const m = /^\d{4}\/(\d+)\/(\d+)\s+(?:(\d+)(?:st|nd|rd|th) Lunar Month|(\d+))/i.exec(l);
      if (!m) continue;
      if (m[3]) month = +m[3];
      if (month) got[`${month}-${m[3] ? 1 : +m[4]}`] ??= D(y, +m[1], +m[2]);
    }
    if (!got["1-1"] || !got["5-5"] || !got["8-15"]) throw new Error("the lunar table was not read: " + y);
  }
}
const CAL = {};
/** The days of a year that are a given day of another calendar's month. */
function inCalendar(ca, month, day, y) {
  const f = (CAL[ca] ??= new Intl.DateTimeFormat("en-u-ca-" + ca, { month: ca === "hebrew" ? "long" : "numeric", day: "numeric", timeZone: "UTC" }));
  const out = [];
  for (let d = D(y, 1, 1); d.getUTCFullYear() === y; d = plus(d, 1)) {
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    if (p.month === String(month) && +p.day === day) out.push(d);
  }
  return out;
}
/** Israel's independence day: 5 Iyar, brought forward from a Friday or Saturday to the Thursday, put back from a Monday to the Tuesday. */
function israel(y) {
  const d = inCalendar("hebrew", "Iyar", 5, y)[0];
  return plus(d, { 5: -1, 6: -2, 1: 1 }[d.getUTCDay()] ?? 0);
}
/** The full moon that falls in May, in universal time (Meeus, Astronomical Algorithms, ch. 49, its larger terms). */
function fullMoonOfMay(y) {
  const r = Math.PI / 180;
  for (let k = Math.floor((y + 0.25 - 2000) * 12.3685) + 0.5; ; k++) {
    const T = k / 1236.85;
    const M = (2.5534 + 29.1053567 * k) * r, N = (201.5643 + 385.81693528 * k) * r, F = (160.7108 + 390.67050284 * k) * r;
    const jd = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.40614 * Math.sin(N) + 0.17302 * Math.sin(M) + 0.01614 * Math.sin(2 * N) + 0.01043 * Math.sin(2 * F) + 0.00734 * Math.sin(N - M) - 0.00515 * Math.sin(N + M) + 0.00209 * Math.sin(2 * M) - 0.00111 * Math.sin(N - 2 * F);
    const d = new Date((jd - 2440587.5) * 864e5);
    if (d.getUTCFullYear() === y && d.getUTCMonth() === 4) return D(y, 5, d.getUTCDate());
    if (d > D(y, 6, 1)) throw new Error("no full moon in May " + y);
  }
}
/** A rule worked out for every year the file covers: { "2027": ["03-09"] }. */
const years = (fn) => {
  const out = {};
  for (let y = FROM; y <= TO; y++) out[y] = [].concat(fn(y)).map(md);
  return out;
};

/* ── Words ── */
/** A parenthesis that only says how a name is written or said is left out. */
const NOT_WORDS = /[^\u0000-\u024F\u2010-\u2027\u20AC]|romani[sz]ed|pronounced|\bIPA\b|\blit\.|transl\.|\[|\bISO:|\bIAST\b|pronunciation|^\s*[;,]|^\s*$|\b[A-Z]{2,}-[a-zə]/;
function tidy(s) {
  let t = s.replace(/\s+/g, " ").replace(/\[\d+\]/g, "");
  for (let i = 0; i < 4; i++) t = t.replace(/\s?\(([^()]*)\)/g, (whole, inner) => (NOT_WORDS.test(inner) ? "" : whole.replace("(", "\u0001").replace(")", "\u0002")));
  return t.replace(/\u0001/g, "(").replace(/\u0002/g, ")").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim();
}
/** Its opening sentences, whole, up to a length. */
function opening(s, max, skip) {
  const t = tidy(s);
  const parts = t.split(/(?<=[a-z0-9)"'’”][.!?])\s+(?=[A-Z"“‘])/).filter((p) => !skip?.test(p));
  let out = "";
  for (const p of parts) {
    if (out && out.length + p.length + 1 > max) break;
    out += (out ? " " : "") + p;
    if (out.length > max * 0.8) break;
  }
  return out;
}
async function articles(titles) {
  const out = {};
  const list = [...new Set(titles)].filter((t) => t && !/[|#<>[\]{}]/.test(t)).sort();
  const chunks = [];
  for (let i = 0; i < list.length; i += 20) chunks.push(list.slice(i, i + 20));
  await each(chunks, 3, async (c) => {
    const id = require("crypto").createHash("sha1").update(c.join("|")).digest("hex").slice(0, 16);
    const j = JSON.parse(await read("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", prop: "extracts|info|pageprops", exintro: "1", explaintext: "1", exlimit: "20", inprop: "url", titles: c.join("|") }), `w/${id}.json`));
    const map = {};
    for (const x of [...(j.query.normalized ?? []), ...(j.query.redirects ?? [])]) map[x.from] = x.to;
    const pages = Object.fromEntries(j.query.pages.map((p) => [p.title, p]));
    for (const t of c) {
      let k = t;
      for (let i = 0; i < 4 && map[k]; i++) k = map[k];
      const p = pages[k];
      if (p && !p.missing && p.pageprops?.disambiguation === undefined && p.extract) out[t] = { title: p.title, url: p.fullurl, text: p.extract };
    }
  });
  return out;
}

/* ── Sources given on the card ── */
/** Pages the UN's own list points to that answer "not found". */
const GONE = new Set(["https://www.un.org/en/elimination-of-child-and-forced-marriage-day"]);
const S = {
  pew: ["Pew Research Center - public holidays by country, 2026", "https://www.pewresearch.org/short-reads/2026/02/05/which-countries-have-the-most-and-fewest-public-holidays/"],
  nager: ["Nager.Holidays - public holidays by country", "https://nagerholidays.com/"],
  wikidata: ["Wikidata - public holidays of countries", "https://www.wikidata.org/wiki/Property:P832"],
  india: ["Government of India (DoPT) - holidays for 2027, F.No.12/2/2023-JCA (copy)", "https://www.gconnect.in/gc22/wp-content/uploads/2026/07/Holiday-list-2027.pdf"],
  india26: ["Government of India (DoPT) - holidays for 2026 (as reprinted by StaffNews)", "https://www.staffnews.in/2025/07/list-of-holidays-2026-closed-holidays.html"],
  unlist: ["United Nations - list of international days and weeks", "https://www.un.org/en/observances/list-days-weeks"],
  opm: ["US Office of Personnel Management - federal holidays", "https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/"],
  hko: ["Hong Kong Observatory - Gregorian and lunar calendar tables", "https://www.hko.gov.hk/en/gts/time/conversion.htm"],
  hk: ["Government of Hong Kong - general holidays for 2027", "https://www.gov.hk/en/about/abouthk/holiday/2027.htm"],
  sg: ["Singapore Ministry of Manpower - public holidays", "https://www.mom.gov.sg/employment-practices/public-holidays"],
};
const wikiSource = (a) => [`Wikipedia - ${a.title}`, a.url];

/* ── The holidays and festivals ──
   when: its date or rule. names: what the holiday records call it. near: how many days from its date a record may put it, for a
   day off given on the Monday. add: countries another source names, with that source. where: said in words. */
const E = (n, len) => ({ rule: (y) => plus(easter(y), n), len });
const U = (m, d, len) => ({ rule: (y) => inCalendar("islamic-umalqura", m, d, y), len, note: "moon" });
const C = (m, d, len) => ({ rule: (y) => LUNAR[y][`${m}-${d}`], len });
const H = (m, d, len) => ({ rule: (y) => inCalendar("hebrew", m, d, y), len, note: "eve" });
const HOLIDAYS = [
  { id: "new-year", n: "New Year's Day", on: [1, 1], a: "New Year's Day", everywhere: ["GB"], names: /^New Year('s Day)?$|^New Year's Day/i, near: 3, where: "A public holiday on 1 January in at least 169 of the 190 UN member countries Pew Research Center looked at, the commonest in the world.", s: [S.pew] },
  { id: "epiphany", n: "Epiphany", on: [1, 6], a: "Epiphany (holiday)", names: /^Epiphany/i, near: 5, s: [] },
  { id: "orthodox-christmas", n: "Orthodox Christmas", on: [1, 7], names: /Christmas Day \(Orthodox\)|Orthodox Christmas/i, near: 1, t: "Christmas as the churches that keep the Julian calendar for their feasts have it: its 25 December falls on 7 January. Pew Research Center counts nine countries whose only Christmas holiday is the Orthodox one, and a few, among them Belarus, Lebanon and Sudan, with a holiday on both dates.", s: [S.pew] },
  { id: "timkat", n: "Timkat (Ethiopian Epiphany)", when: { rule: (y) => inCalendar("ethiopic", 5, 11, y) }, a: "Timkat", skip: /best known for its ritual/, names: /Timk|Epiphany \(Orthodox\)|Epiphany/i, only: ["ET", "ER"], near: 2, s: [] },
  { id: "mlk", n: "Martin Luther King Jr. Day", when: { rule: (y) => nth(y, 1, 1, 3) }, a: "Martin Luther King Jr. Day", add: ["US"], s: [S.opm, ["US National Park Service - Martin Luther King, Jr. Memorial", "https://www.nps.gov/mlkm/index.htm"]] },
  { id: "lunar-new-year", n: "Lunar New Year", when: C(1, 1, 3), a: "Chinese New Year", names: /Chinese New Year|Lunar New Year|Spring Festival|Tsagaan Sar|Seollal/i, near: 2, add: ["VN"], where: "China, where it is the Spring Festival, and across East and Southeast Asia, as Seollal in Korea and Tết in Viet Nam; Mongolia keeps its own lunar new year close to it.", s: [S.hko, S.hk, S.sg] },
  { id: "carnival", n: "Carnival", when: E(-48, 2), a: "Carnival", names: /^Carnival|Mardi Gras|Shrove/i, near: 2, where: "Brazil, much of Latin America, the Caribbean and southern Europe. The dates here are the Monday and Tuesday before Lent; some places, Antigua and Grenada among them, hold theirs in August.", s: [] },
  { id: "valentines", n: "Valentine's Day", on: [2, 14], a: "Valentine's Day", where: "Kept in many countries, and a public holiday in none.", s: [["US Census Bureau - Valentine's Day", "https://www.census.gov/newsroom/stories/valentines-day.html"]] },
  { id: "presidents-day", n: "Washington's Birthday (Presidents' Day)", when: { rule: (y) => nth(y, 2, 1, 3) }, a: "Presidents' Day", add: ["US"], s: [S.opm] },
  { id: "ramadan", n: "Ramadan begins", when: U(9, 1), a: "Ramadan", where: "Muslims throughout the world keep it.", s: [S.pew] },
  { id: "st-patrick", n: "Saint Patrick's Day", on: [3, 17], a: "Saint Patrick's Day", names: /Saint Patrick|St\.? Patrick/i, near: 2, where: "Ireland, whose national day it is. It is also a public holiday in Northern Ireland, Montserrat and part of Canada, and is kept by the Irish abroad, above all in the United States, Great Britain, Canada and Australia.", s: [["UK government - bank holidays", "https://www.gov.uk/bank-holidays"]] },
  { id: "eid-al-fitr", n: "Eid al-Fitr", when: U(10, 1, 3), a: "Eid al-Fitr", names: /Eid al-Fitr|End of Ramadan|Korit/i, near: 3, wd: ["Eid al-Fitr"], add: ["IN"], where: "A public holiday in at least 71 of the 190 UN member countries Pew Research Center looked at. It is Korité in West Africa and Hari Raya Puasa in Southeast Asia.", s: [S.pew, S.india] },
  { id: "holi", n: "Holi", dates: { 2026: ["03-04"], 2027: ["03-23"] }, a: "Holi", names: /^Holi\b|Phagwah/i, near: 2, add: ["IN"], where: "India, Nepal, and Hindu communities around the world. The dates are those India's central government gives.", s: [S.india, S.india26] },
  { id: "good-friday", n: "Good Friday", when: E(-2), a: "Good Friday", names: /^Good Friday|^Holy Friday/i, near: 0, wd: [], add: ["IN"], where: "A public holiday in at least 98 of the 190 UN member countries Pew Research Center looked at, counting those that keep it by the Orthodox date.", s: [S.pew] },
  { id: "easter", n: "Easter", when: E(0, 2), a: "Easter", names: /^Easter (Sunday|Monday)$/i, near: 1, where: "Easter Monday is a public holiday in at least 87 of the 190 UN member countries Pew Research Center looked at, counting Orthodox dates.", s: [S.pew] },
  { id: "passover", n: "Passover", when: H("Nisan", 15, 7), a: "Passover", add: ["IL"], where: "Israel, where it is a public holiday, and Jewish communities throughout the world. Outside Israel it is usually kept for eight days, not seven.", s: [S.pew] },
  { id: "orthodox-easter", n: "Orthodox Easter", when: { rule: (y) => plus(orthodox(y), -2), len: 4 }, names: /Easter|Good Friday|Holy Friday/i, near: 3, west: false, t: "Easter as the Orthodox churches reckon it, by the Julian calendar, which puts it in the same week as the western one in some years and as much as five weeks later in others. The dates here run from its Good Friday to its Monday.", s: [S.pew] },
  { id: "songkran", n: "Songkran (Thai New Year)", on: [4, 13], len: 3, a: "Songkran (Thailand)", add: ["TH"], where: "Thailand; Laos, Cambodia and Myanmar keep their own new year at the same time.", s: [["Government of Singapore - public holidays in Thailand, 2026 (PDF)", "https://isomer-user-content.by.gov.sg/251/3a3b2dff-7626-43a2-a3ca-8b015e18ba9b/Thai%20Public%20Holidays%202026.pdf"]] },
  { id: "anzac", n: "Anzac Day", on: [4, 25], a: "Anzac Day", names: /^Anzac/i, near: 2, s: [["Australian War Memorial - Anzac Day", "https://www.awm.gov.au/commemoration/anzac-day"]] },
  { id: "may-day", n: "International Workers' Day", on: [5, 1], a: "International Workers' Day", skip: /statutory holiday/, names: /Labou?r Day|May Day|Workers?'? ?s? Day|International Workers/i, near: 2, where: "A public holiday on 1 May in at least 144 of the 190 UN member countries Pew Research Center looked at. Another 13, among them Canada, Jamaica, New Zealand and the United States, honour workers on a different date.", s: [S.pew] },
  { id: "ve-day", n: "Victory in Europe Day", on: [5, 8], a: "Victory in Europe Day", names: /Victory|Liberation|End of (the )?(World War|WWII)|V-?E Day/i, near: 0, s: [S.pew] },
  { id: "europe-day", n: "Europe Day", on: [5, 9], a: "Europe Day", names: /^Europe Day/i, near: 0, add: ["XK"], where: "The European Union and its 27 member countries, and others in Europe that mark it; it is a public holiday in Luxembourg and Kosovo. The Council of Europe keeps 5 May.", s: [["European Union - Europe Day", "https://european-union.europa.eu/principles-countries-history/symbols/europe-day_en"]] },
  { id: "victory-9-may", n: "Victory Day", on: [5, 9], a: "Victory Day (9 May)", names: /Victory/i, near: 0, only: ["RU", "BY", "KZ", "KG", "UZ", "TJ", "TM", "AM", "AZ", "GE", "MD"], s: [] },
  { id: "ascension", n: "Ascension Day", when: E(39), a: "Feast of the Ascension", names: /^Ascension/i, near: 0, s: [S.pew] },
  { id: "whit", n: "Pentecost and Whit Monday", when: E(49, 2), a: "Pentecost", names: /^Pentecost|^Whit ?Monday/i, near: 1, s: [S.pew] },
  { id: "eid-al-adha", n: "Eid al-Adha", when: U(12, 10, 4), a: "Eid al-Adha", names: /Eid al-Adha|Tabaski/i, near: 3, wd: ["Eid al-Adha"], add: ["IN"], where: "A public holiday in at least 70 of the 190 UN member countries Pew Research Center looked at. It falls during the pilgrimage to Mecca, in Saudi Arabia.", s: [S.pew, S.india] },
  { id: "memorial-day", n: "Memorial Day", when: { rule: (y) => nth(y, 5, 1, "last") }, a: "Memorial Day", add: ["US"], s: [S.opm, ["US National Cemetery Administration - history of Memorial Day", "https://www.cem.va.gov/history/Memorial-Day-history.asp"]] },
  { id: "corpus-christi", n: "Corpus Christi", when: E(60), a: "Corpus Christi (feast)", names: /^Corpus Christi/i, near: 0, s: [] },
  { id: "dragon-boat", n: "Dragon Boat Festival", when: C(5, 5), a: "Dragon Boat Festival", names: /Dragon Boat|Tuen Ng/i, near: 1, s: [S.hko, S.hk] },
  { id: "islamic-new-year", n: "Islamic New Year", when: U(1, 1), a: "Islamic New Year", names: /Islamic New Year|Muharram|Hijri/i, near: 1, wd: ["Islamic New Year"], s: [S.pew] },
  { id: "ashura", n: "Ashura", when: U(1, 10), a: "Ashura", names: /Ashura/i, near: 1, add: ["IN"], where: "Shia communities above all, in Iran, Iraq, Lebanon, Bahrain, Pakistan and India among others. India's holiday for the day is named Muharram.", s: [S.india] },
  { id: "juneteenth", n: "Juneteenth", on: [6, 19], a: "Juneteenth", add: ["US"], where: "The United States, where it has been a federal holiday since 2021.", s: [S.opm, S.pew] },
  { id: "midsummer", n: "Midsummer", when: { rule: (y) => plus(onOrAfter(y, 6, 20, 6), -1), len: 2 }, a: "Midsummer", names: /^Midsummer/i, near: 1, where: "Sweden and Finland, on these dates, and across the Nordic and Baltic countries, where some keep it on 23 and 24 June.", s: [["Sweden.se - Midsummer", "https://sweden.se/culture/celebrations/midsummer"]] },
  { id: "san-fermin", n: "San Fermín and the running of the bulls", on: [7, 6], len: 9, a: "Festival of San Fermín", add: ["ES"], where: "Pamplona, in Navarre, Spain.", s: [["Sanfermin.com - the festival's guide", "https://www.sanfermin.com/en/"]] },
  { id: "emancipation", n: "Emancipation Day", on: [8, 1], a: "Emancipation Day", names: /Emancipation/i, near: 2, where: "Much of the Caribbean. Pew Research Center counts 16 countries with a holiday for the end of slavery, on this date or another.", s: [S.pew] },
  { id: "mawlid", n: "Mawlid, the Prophet Muhammad's birthday", when: U(3, 12), a: "Mawlid", skip: /Gökböri/, names: /Prophet|Mawlid|Maouloud|Milad/i, near: 1, wd: ["Mawlid"], add: ["IN"], where: "A public holiday in at least 44 of the 190 UN member countries Pew Research Center looked at. Shia Muslims keep it five days later.", s: [S.pew, S.india] },
  { id: "assumption", n: "Assumption of Mary", on: [8, 15], a: "Assumption of Mary", names: /^Assumption/i, near: 1, s: [S.pew] },
  { id: "us-labor-day", n: "Labor Day", when: { rule: (y) => nth(y, 9, 1, 1) }, names: /^Labou?r Day/i, near: 0, only: ["US", "CA", "PR", "GU", "VI", "MP", "AS", "PW", "MH", "BM"], t: "A holiday for working people and what they have built, on the first Monday of September: a federal holiday in the United States since 1894, and a statutory holiday in Canada, where it is Labour Day. For many people it also ends the summer.", s: [S.opm] },
  { id: "enkutatash", n: "Enkutatash (Ethiopian New Year)", when: { rule: (y) => inCalendar("ethiopic", 1, 1, y) }, a: "Enkutatash", names: /Enkutatash|New Year/i, only: ["ET", "ER"], near: 1, s: [] },
  { id: "meskel", n: "Meskel, the Finding of the True Cross", when: { rule: (y) => inCalendar("ethiopic", 1, 17, y) }, a: "Meskel", names: /Meskel|True Cross/i, only: ["ET", "ER"], near: 1, s: [] },
  { id: "mid-autumn", n: "Mid-Autumn Festival and Chuseok", when: C(8, 15), a: "Mid-Autumn Festival", names: /Mid-Autumn|Chuseok|Moon Festival/i, near: 1, where: "China, Hong Kong, Taiwan, Viet Nam, and Chinese communities elsewhere; in Korea it is Chuseok, a three-day holiday.", s: [S.hko, S.hk] },
  { id: "oktoberfest", n: "Oktoberfest", dates: { 2026: ["09-19"], 2027: ["09-18"] }, len: 16, a: "Oktoberfest", add: ["DE"], where: "The Theresienwiese, in Munich, Germany. It ran from 19 September to 4 October in 2026, and runs from 18 September to 3 October in 2027.", s: [["Oktoberfest.de - the 2027 dates and opening hours", "https://www.oktoberfest.de/en/information/when-is-oktoberfest"], ["City of Munich - Oktoberfest", "https://www.muenchen.de/int/en/events/oktoberfest.html"]] },
  { id: "rosh-hashanah", n: "Rosh Hashanah", when: H("Tishri", 1, 2), a: "Rosh Hashanah", add: ["IL"], where: "Israel, where it is a public holiday, and Jewish communities throughout the world.", s: [S.pew] },
  { id: "dussehra", n: "Dussehra (Vijayadashami)", dates: { 2026: ["10-20"], 2027: ["10-09"] }, a: "Vijayadashami", add: ["IN"], where: "India, on the date its central government gives, and Nepal, where the festival is Dashain.", s: [S.india, S.india26] },
  { id: "yom-kippur", n: "Yom Kippur", when: H("Tishri", 10), a: "Yom Kippur", add: ["IL"], where: "Israel, where it is a public holiday, and Jewish communities throughout the world.", s: [S.pew] },
  { id: "columbus", n: "Columbus Day", when: { rule: (y) => nth(y, 10, 1, 2) }, a: "Columbus Day", add: ["US"], where: "The United States, on the second Monday of October; many of its states and cities keep Indigenous Peoples' Day then. Spain and much of Latin America mark 12 October under other names.", s: [S.opm] },
  { id: "thanksgiving-ca", n: "Thanksgiving in Canada", when: { rule: (y) => nth(y, 10, 1, 2) }, a: "Thanksgiving (Canada)", add: ["CA"], names: /^Thanksgiving/i, only: ["CA"], near: 0, s: [] },
  { id: "diwali", n: "Diwali (Deepavali)", dates: { 2026: ["11-08"], 2027: ["10-29"] }, a: "Diwali", names: /Deepavali|Diwali|Divali/i, near: 1, add: ["IN"], where: "India, on the date its central government gives. In 2027 that is 29 October, and Singapore's holiday is a day earlier. Nepal, Sri Lanka, Malaysia, Fiji, Trinidad and Tobago and Hindu, Jain and Sikh communities elsewhere keep it too.", s: [S.india, S.india26, S.sg] },
  { id: "halloween", n: "Halloween", on: [10, 31], a: "Halloween", where: "Kept in many countries, most widely in the United States, Canada and Ireland.", s: [["Library of Congress - Today in History, 31 October", "https://www.loc.gov/item/today-in-history/october-31/"]] },
  { id: "all-saints", n: "All Saints' Day", on: [11, 1], a: "All Saints' Day", names: /^All Saints/i, near: 1, s: [] },
  { id: "day-of-the-dead", n: "Day of the Dead", on: [11, 1], len: 2, a: "Day of the Dead", add: ["MX"], where: "Mexico above all, and people of Mexican heritage elsewhere.", s: [["Library of Congress - Today in History, 2 November", "https://www.loc.gov/item/today-in-history/november-02/"]] },
  { id: "armistice", n: "Armistice Day, Remembrance Day and Veterans Day", on: [11, 11], a: "Armistice Day", skip: /expired after/, names: /Armistice|Remembrance|Veterans/i, near: 0, s: [["US Department of Veterans Affairs - Veterans Day", "https://department.va.gov/veterans-day/"]] },
  { id: "guru-nanak", n: "Guru Nanak's birthday", dates: { 2026: ["11-24"], 2027: ["11-14"] }, a: "Guru Nanak Gurpurab", add: ["IN"], where: "India, on the date its central government gives, and Sikh communities throughout the world.", s: [S.india, S.india26] },
  { id: "thanksgiving-us", n: "Thanksgiving in the United States", when: { rule: (y) => nth(y, 11, 4, 4) }, a: "Thanksgiving (United States)", add: ["US"], names: /^Thanksgiving/i, only: ["US", "PR", "VI", "GU", "MP", "AS", "FM", "PW"], near: 0, s: [S.opm, ["US National Archives - Thanksgiving", "https://www.archives.gov/news/topics/thanksgiving"]] },
  { id: "immaculate", n: "Immaculate Conception", on: [12, 8], a: "Feast of the Immaculate Conception", names: /Immaculate Conception/i, near: 0, s: [] },
  { id: "hanukkah", n: "Hanukkah", when: H("Kislev", 25, 8), a: "Hanukkah", where: "Israel and Jewish communities throughout the world.", s: [S.pew] },
  { id: "christmas", n: "Christmas", on: [12, 25], a: "Christmas", names: /^Christmas( Day)?$/i, near: 3, where: "At least 154 of the 190 UN member countries Pew Research Center looked at have a public holiday for Christmas, most of them on 25 December.", s: [S.pew] },
  { id: "boxing-day", n: "Boxing Day and St Stephen's Day", on: [12, 26], a: "Boxing Day", names: /Boxing Day|St\.? Stephen|Saint Stephen|Second Day of Christmas/i, near: 2, where: "At least 68 of the countries that keep Christmas on 25 December have a holiday on the 26th too, by Pew Research Center's count.", s: [S.pew] },
  { id: "new-years-eve", n: "New Year's Eve", on: [12, 31], a: "New Year's Eve", names: /^New Year's Eve/i, near: 0, where: "Nearly everywhere the Gregorian calendar is used; the countries named are those that make it a holiday.", s: [] },
];

/* ── The UN days whose date moves: their rule, as the UN or the body that leads them gives it ── */
const UN_MOVES = [
  [/^International Girls in ICT Day/, (y) => nth(y, 4, 4, 4), "On the fourth Thursday of April."],
  [/^Vesak/, fullMoonOfMay, "On the day of the full moon in May."],
  [/^International Day of Cooperatives/, (y) => nth(y, 7, 6, 1), "On the first Saturday of July."],
  [/^World Maritime Day/, (y) => nth(y, 9, 4, "last"), "On the last Thursday of September, as in recent years."],
  [/^World Habitat Day/, (y) => nth(y, 10, 1, 1), "On the first Monday of October."],
  [/^World Day of Remembrance for Road Traffic/, (y) => nth(y, 11, 0, 3), "On the third Sunday of November."],
  [/^World Philosophy Day/, (y) => nth(y, 11, 4, 3), "On the third Thursday of November."],
];
/** UN days kept in particular countries, or that public holiday records name. */
const UN_WHERE = [
  [/^International Women's Day/, { names: /Women'?s'? Day/i, on: "03-08", where: "Worldwide. It is a public holiday in at least 23 of the 190 UN member countries Pew Research Center looked at, not counting those that give the day to women alone.", s: [S.pew] }],
  [/^International Day of Nowruz/, { names: /Nowruz|Nauryz|Navruz|Novruz/i, on: "03-21", wd: ["Nowruz"], where: "Iran, Central Asia, the Caucasus, Afghanistan, and Kurdish and other communities further afield.", s: [S.pew] }],
  [/^Vesak/, { names: /Vesak|Wesak|Buddha/i, near: 8, wd: ["Vesak", "Buddha's birthday"], add: ["IN"], where: "Buddhist countries and communities in South, Southeast and East Asia. East Asian countries keep the Buddha's birthday a week earlier.", s: [S.pew, S.india] }],
  [/^International Day of Reflection on the 1994/, { add: ["RW"], where: "Rwanda, where the genocide took place, and worldwide." }],
  [/Srebrenica/, { add: ["BA"], where: "Srebrenica, in Bosnia and Herzegovina, and worldwide." }],
  [/^World Steelpan/, { add: ["TT"], where: "Trinidad and Tobago, where the instrument was created, and worldwide." }],
  [/^Nelson Mandela/, { add: ["ZA"], where: "South Africa, Nelson Mandela's own country, and worldwide." }],
  [/^International Chernobyl/, { add: ["UA"], where: "Ukraine, where the disaster happened, and worldwide." }],
];

/* ── National days the Factbook has out of date, in another form or on a day that moves ──
   Each was looked up on 21 December 2026; the source of the change is given with it. An empty list drops the country. */
const WP = (t) => [`Wikipedia - ${t}`, `https://en.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, "_"))}`];
const NATIONAL = {
  AF: [
    { n: "Victory Day", on: [8, 15], about: 2021, a: null, t: "Declared a national holiday by the Taliban government in 2022, for the anniversary of its taking of Kabul on 15 August 2021.", s2: [WP("Public holidays in Afghanistan")] },
    { n: "Independence Day", on: [8, 19], year: 1919, a: "Afghan Independence Day", t: "Afghanistan's independence day, for the end of British control of its foreign affairs in 1919." },
  ],
  AD: [{ n: "Our Lady of Meritxell Day", on: [9, 8], a: "Our Lady of Meritxell", t: "Andorra's national holiday, the feast of its patron saint." }],
  BA: [
    { n: "Independence Day", on: [3, 1], year: 1992, a: null, t: "Marks independence from Yugoslavia, on 1 March 1992. It is kept in the Federation of Bosnia and Herzegovina, one of the country's two entities: no national holiday is shared by the whole country." },
    { n: "Statehood Day", on: [11, 25], year: 1943, a: null, t: "Kept in the Federation of Bosnia and Herzegovina, one of the country's two entities, for an event of 25 November 1943, during the Second World War. No national holiday is shared by the whole country." },
    { n: "Dayton Agreement Day", on: [11, 21], year: 1995, a: null, t: "Kept in Republika Srpska, one of the country's two entities, for the agreement of 21 November 1995 that ended the war in Bosnia and Herzegovina. No national holiday is shared by the whole country." },
  ],
  BM: [{ n: "Bermuda Day", rule: (y) => nth(y, 5, 5, 4), a: "Bermuda Day", t: "Bermuda's national holiday, on the fourth Friday of May. It was formerly known as Victoria Day, Empire Day and Commonwealth Day, and was kept on 24 May." }],
  CH: [{ n: "Swiss National Day", on: [8, 1], a: "Swiss National Day", t: "Marks the founding of the Swiss Confederation in 1291. It has been celebrated as Swiss National Day since 1 August 1891." }],
  CK: [{ n: "Constitution Day", on: [8, 4], year: 1965, a: null, t: "The Cook Islands' national holiday, for the constitution of 4 August 1965, under which they govern themselves in free association with New Zealand.", s2: [WP("Public holidays in the Cook Islands")] }],
  GU: [{ n: "Guam History and Chamorro Heritage Day", rule: (y) => nth(y, 3, 1, 1), about: 1521, a: null, t: "Guam's national holiday, on the first Monday of March. The World Factbook has it under its older names, Discovery Day or Magellan Day, for Ferdinand Magellan's landing in 1521." }],
  IL: [{ n: "Independence Day", rule: israel, a: "Independence Day (Israel)", t: "Israel's national holiday. It declared independence on 14 May 1948, which was 5 Iyar in the Hebrew calendar; the holiday follows that calendar, moved a day or two where it would touch the Sabbath, so that it falls in April or May. It begins at sunset on the evening before the date shown." }],
  IQ: [{ n: "Independence Day", on: [10, 3], year: 1932, a: null, t: "Iraq's National Day: it marks independence from a League of Nations mandate under British administration, on 3 October 1932." }],
  KY: [{ n: "Constitution Day", rule: (y) => nth(y, 7, 1, 1), about: 1959, a: null, t: "The Cayman Islands' national holiday, on the first Monday of July, for their constitution of 1959." }],
  MP: [],
  MS: [],
  NP: [{ n: "Constitution Day", on: [9, 20], year: 2015, a: null, t: "Nepal's national day, for the constitution that took effect on 20 September 2015. It replaced Republic Day, on 28 May, as the official one. Nepal's own calendar sets it, and in some years that puts it a day away from the date shown." }],
  NU: [{ n: "Constitution Day", on: [10, 19], year: 1974, a: null, t: "Marks 19 October 1974, when Niue began to govern itself in free association with New Zealand.", s2: [WP("Public holidays in Niue")] }],
  OM: [{ n: "National Day", on: [11, 20], len: 2, a: null, t: "Oman's national holiday, on 20 and 21 November by a royal decree of January 2025. It marks the founding in 1744 of the Al Bu Said dynasty, which still rules. Until then it was kept on 18 November, the birthday of Sultan Qaboos, who reigned from 1970 to 2020.", s: [["Royal Decree 15/2025, on official holidays (Decree.om)", "https://decree.om/2025/rd20250015/"]], s2: [WP("Public holidays in Oman")] }],
  PN: [{ n: "Bounty Day", on: [1, 23], a: "Bounty Day", own: true, t: "The Pitcairn Islands' own holiday: the islanders descend from the mutineers of HMS Bounty and the Tahitians who came with them." }],
  PY: [{ n: "Independence Day", on: [5, 14], len: 2, year: 1811, a: null, t: "Paraguay's national holiday, kept over 14 and 15 May. Its independence dates from 1811." }],
  QA: [{ n: "National Day", on: [12, 18], a: "National Day (Qatar)", t: "Marks the accession of the Al Thani family, which still rules, on 18 December 1878." }],
  TK: [{ n: "Tokehega Day", on: [9, 3], a: null, own: true, t: "Tokelau's own holiday, on the date the Treaty of Tokehega came into effect in 1983.", s2: [WP("Public holidays in Tokelau")] }],
  TM: [{ n: "Independence Day", on: [9, 27], a: "Independence Day (Turkmenistan)", t: "Turkmenistan's national holiday. Independence from the Soviet Union was declared on 27 October 1991, and the day was kept on that date until it was moved to 27 September.", s: [["Embassy of Turkmenistan in the UAE - Independence Day on 27 September", "https://uae.tmembassy.gov.tm/news/65872"]] }],
  TN: [
    { n: "Independence Day", on: [3, 20], year: 1956, a: null, t: "Tunisia's national holiday. It marks independence from France, on 20 March 1956." },
    { n: "Revolution and Youth Day", on: [12, 17], about: 2011, a: null, own: true, t: "Marks the start of the Tunisian revolution on 17 December 2010, which brought down President Zine El Abidine Ben Ali on 14 January 2011. It was kept on 14 January until a presidential decree moved it in 2021.", s2: [WP("Public holidays in Tunisia")] },
  ],
};
/** The article about a day where its title is not one that can be guessed; null where the one found is about something wider. */
const TITLES = {
  "DZ 11-1": null,
  "MN 11-26": null,
  "MY 9-16": "Malaysia Day",
  "GG 5-9": "Liberation Day (Channel Islands)",
  "MM 2-12": "Union Day (Myanmar)",
  "MA 7-30": "Throne Day (Morocco)",
  "FR 7-14": "Bastille Day",
  "MN 7-11": "Naadam",
  "CR 9-15": "Act of Independence of Central America",
  "US 7-4": "Independence Day (United States)",
  "NL 4-27": "Koningsdag",
  "CO 7-20": "Colombian Declaration of Independence",
  "GY 2-23": "Mashramani",
};
const DAY_NAMES = { "FR 7-14": "Bastille Day (Fête nationale)", "MN 7-11": "Naadam", "MN 11-26": "Republic Day", "FO 7-29": "Ólavsøka (Olaifest)", "SI 6-25": "Statehood Day", "TH 7-28": "Birthday of King Vajiralongkorn", "PR 7-25": "Constitution Day", "SO 7-1": "Republic Day", "VG 7-1": "Virgin Islands Day" };
/** What was read, beside the Factbook, for the site's own words on a day. */
const READ_FOR = { "AW 3-18": ["Flag of Aruba"], "CF 12-1": ["Central African Republic"], "CZ 10-28": ["Czechoslovakia"], "DZ 11-1": ["Algerian War"], "EC 8-10": ["Public holidays in Ecuador"], "GW 9-24": ["Guinea-Bissau"], "GY 2-23": ["Guyana"], "KW 2-25": ["Abdullah Al-Salim Al-Sabah"], "SK 9-1": ["Constitution of Slovakia"], "VG 7-1": ["Public holidays in the British Virgin Islands"], "SM 9-3": ["San Marino"] };
/** Days on which the Factbook's sentence for the year is about something else. */
const NO_HISTORY = ["AF 8-15", "TZ 4-26", "UA 8-24", "MN 11-26", "KZ 12-16", "BS 7-10", "UZ 9-1"];
const TEXTS = {
  "FR 7-14": "France's national holiday, which recalls the Fête de la Fédération of 14 July 1790, held a year to the day after the storming of the Bastille. Overseas, it is kept in {others}.",
  "CR 9-15": "The national holiday of five countries, Costa Rica, El Salvador, Guatemala, Honduras and Nicaragua, which became independent from Spain together, on 15 September 1821.",
  "MN 7-11": "Mongolia's national holiday, which commemorates independence from China in the 1921 revolution, with several days of games.",
  "AW 3-18": "Aruba's national holiday. Its flag and its anthem, Aruba Dushi Tera, were adopted on 18 March 1976.",
  "CF 12-1": "The Central African Republic's national holiday. It marks 1 December 1958, when it became a self-governing republic within the French Community; full independence came on 13 August 1960.",
  "CZ 10-28": "The Czech Republic's national holiday. It marks the founding of independent Czechoslovakia, on 28 October 1918.",
  "DZ 11-1": "Algeria's holiday for the start of its war of independence from France, on 1 November 1954.",
  "EC 8-10": "Ecuador's national holiday. It marks the first declaration of independence, made in Quito on 10 August 1809.",
  "GG 5-9": "The national day of Guernsey and of Jersey, for the end of the German occupation of the Channel Islands, on 9 May 1945.",
  "GW 9-24": "Guinea-Bissau's national holiday. Independence from Portugal was declared on 24 September 1973, and recognised a year later, on 10 September 1974.",
  "GY 2-23": "Guyana's national holiday. It marks the day it became a republic, 23 February 1970.",
  "KW 2-25": "Kuwait's national holiday, on the anniversary of the coronation in 1950 of Sheikh Abdullah Al-Salim Al-Sabah, under whom the country became independent.",
  "MM 2-12": "Marks the Panglong Agreement of 12 February 1947, which united the upper and lower parts of Myanmar before independence.",
  "SK 9-1": "Slovakia's national holiday. It marks the passing of its constitution by the Slovak National Council, on 1 September 1992.",
  "VG 7-1": "The British Virgin Islands' national holiday, kept since 1956. It was Colony Day at first, then Territory Day, and has had its present name since 2021.",
  "BH 12-16": "Bahrain's national holiday. It marks the end of British protection, on 16 December 1971; independence from the United Kingdom was dated 15 August that year.",
  "TZ 4-26": "Tanzania's national holiday. It marks the union of Tanganyika and Zanzibar, on 26 April 1964, which made the country.",
  "JP 2-23": "Japan's national holiday, the birthday of the reigning emperor. Emperor Naruhito was born on 23 February 1960.",
  "TH 7-28": "Thailand's national holiday, the birthday of the reigning king. King Vajiralongkorn was born on 28 July 1952.",
  "BN 2-23": "Brunei's national holiday. It marks the end of British protection, on 23 February 1984; independence from the United Kingdom was dated 1 January that year.",
  "DK 6-5": "Marks Denmark's constitution of 1849. The country has no national holiday as such, and this is the closest to one.",
  "KE 12-12": "Kenya's national holiday, for its independence on 12 December 1963.",
  "LU 6-23": "Luxembourg's national holiday, the official birthday of its Grand Duke. It is not the true birthday of any of them: the festivities were moved in 1962 to a more favourable time of year.",
  "NZ 2-6": "New Zealand's national holiday, for the signing of the Treaty of Waitangi on 6 February 1840.",
  "PT 6-10": "Portugal's national holiday, also called Camões Day: it is the day on which the national poet, Luís de Camões, died in 1580.",
  "SM 9-3": "San Marino's national holiday, the feast of Saint Marinus, who by tradition founded the republic in the year 301.",
  "TO 7-4": "Marks the crowning of King Tupou VI, on 4 July 2015. It is his official birthday: the actual one is 12 July.",
  "MN 11-26": "Marks the date that the Mongolian People's Republic was created under a new constitution, in 1924. It is now called Republic Day.",
};

async function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  const report = [];
  /* The site's own countries, by code: a place outside them is not listed. */
  const bundle = path.join(CACHE, "countries.cjs");
  execSync(`npx esbuild src/data/countriesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  const names = new Map(require(bundle).countriesData.filter((c) => !c.uninhabited).map((c) => [c.code, c.name]));
  await readLunar();
  if (names.size < 200) throw new Error("the site's countries were not read: " + names.size);

  /* Public holidays by country. */
  const countries = JSON.parse(await read("https://date.nager.at/api/v3/AvailableCountries", "nagerc.json")).map((c) => c.countryCode);
  const nager = [];
  await each(countries.flatMap((c) => [FROM, FROM + 1, FROM + 2].map((y) => [c, y])), 8, async ([c, y]) => {
    const t = await read(`https://date.nager.at/api/v3/PublicHolidays/${y}/${c}`, `n/${c}-${y}.json`);
    if (t) for (const h of JSON.parse(t)) if (h.types?.some((k) => k === "Public" || k === "Bank")) nager.push({ cc: c, y, md: h.date.slice(5), name: h.name, part: !h.global });
  });
  const q = `PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> SELECT ?iso ?name WHERE { ?c wdt:P832 ?h . ?c wdt:P297 ?iso . ?h rdfs:label ?name . FILTER(LANG(?name)="en") }`;
  const wd = {};
  for (const b of JSON.parse(await read("https://qlever.dev/api/wikidata", "wd-p832.json", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/sparql-results+json" }, body: "query=" + encodeURIComponent(q) })).results.bindings) (wd[b.name.value] ??= new Set()).add(b.iso.value);
  log(`holidays read: ${nager.length} from ${countries.length} countries; Wikidata names ${Object.keys(wd).length}`);

  const apart = (a, b) => Math.abs(new Date(`2027-${a}T00:00Z`) - new Date(`2027-${b}T00:00Z`)) / 864e5;
  /** The countries the records name for a holiday, near its dates. */
  function placesFor(h, dateOf) {
    const from = new Set();
    const cc = new Set();
    const whole = new Set();
    if (h.names)
      for (const r of nager) {
        if (!h.names.test(r.name) || (h.only && !h.only.includes(r.cc))) continue;
        const dates = dateOf(r.y);
        const len = h.when?.len ?? h.len ?? 1;
        if (dates.some((d) => apart(r.md, d) <= (h.near ?? 0) + (len - 1))) {
          cc.add(r.cc);
          from.add("nager");
          if (!r.part) whole.add(r.cc);
        }
      }
    for (const n of h.wd ?? []) for (const c of wd[n] ?? []) cc.add(c), whole.add(c), from.add("wikidata");
    for (const c of h.add ?? []) cc.add(c), whole.add(c);
    for (const c of h.everywhere ?? []) whole.add(c);
    const list = [...cc].filter((c) => names.has(c)).sort((a, b) => names.get(a).localeCompare(names.get(b)));
    return { cc: list, from, part: list.filter((c) => !whole.has(c)) };
  }

  const events = [];
  const the = (c) => (/^(United|Bahamas|Netherlands|Philippines|Gambia|Maldives|Marshall|Solomon|Cook|Cayman|Dominican Rep|Central African|British Virgin|US Virgin|Comoros|Seychelles|Isle of|Faroe|Falkland|Northern Mariana|Turks|Vatican|Czech Rep|Republic of|Pitcairn|DR Congo)/.test(c) ? "the " : "");

  /* ── United Nations days ── */
  const html = await read("https://www.un.org/en/observances/list-days-weeks", "un.html", { browser: true });
  const un = [];
  for (const [, b] of html.matchAll(/<div class="views-row[^>]*>([\s\S]*?)(?=<div class="views-row|<h3>|<\/section)/g)) {
    const link = /views-field-title">\s*<span class="field-content">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(b);
    const bare = /views-field-title">\s*<span class="field-content">([^<]+)/.exec(b);
    const res = /views-field-field-url">[\s\S]*?<a href="([^"]+)">([^<]+)</.exec(b);
    const date = /date-display-\w+"?[^>]*>(\d+) (\w+)</.exec(b);
    if (!date || !(link || bare)) throw new Error("a day of the UN's list was not read: " + plain(b).slice(0, 90));
    const full = plain(link ? link[2] : bare[1]);
    un.push({ full, url: link?.[1].replace(/^http:/, "https:") ?? "", res: res ? plain(res[2]) : "", resUrl: res?.[1].replace(/^http:/, "https:") ?? "", d: +date[1], m: MONTHS.findIndex((x) => x.startsWith(date[2])) + 1, org: /\[([A-Z][^\]]*)\]/.exec(plain(b))?.[1] ?? "" });
  }
  const unArt = await articles(un.map((u) => u.full.replace(/\s*\[[^\]]+\]\s*$/, "").replace(/,\s*\d+.*$/, "").trim()));
  const NOT_THE_DAY = /^(Potato|Friendship Day|Cotton|UNESCO|Lists of holidays|Bird Day|Glacier|Tuna)$/;
  const ORG = { FAO: "the Food and Agriculture Organization (FAO)", WHO: "the World Health Organization (WHO)", UNESCO: "UNESCO", UNAIDS: "UNAIDS", WMO: "the World Meteorological Organization (WMO)", ITU: "the International Telecommunication Union (ITU)", WIPO: "the World Intellectual Property Organization (WIPO)", IMO: "the International Maritime Organization (IMO)", UNEP: "the UN Environment Programme (UNEP)", "UN Tourism": "UN Tourism" };
  const seen = new Set();
  for (const u of un) {
    const name = u.full.replace(/\s*\[[^\]]+\]\s*$/, "").trim();
    const span = /,\s*(\d+)\s*-\s*(\d+)\s+(\w+)/.exec(name);
    let bare = name.replace(/,\s*\d+.*$/, "").trim();
    const key = `${bare}|${u.m}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const ev = { id: "un-" + bare.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) + (bare === "World Migratory Bird Day" ? `-${u.m}` : ""), n: bare, k: "un" };
    const move = UN_MOVES.find(([re]) => re.test(bare)) ?? (bare === "World Migratory Bird Day" ? [null, (y) => nth(y, u.m, 6, 2), `On the second Saturday of ${MONTHS[u.m - 1]}.`] : null);
    if (move) {
      ev.y = years(move[1]);
      // The list gives the day of one recent year: the rule must give it too.
      const listed = `${String(u.m).padStart(2, "0")}-${String(u.d).padStart(2, "0")}`;
      const fits = [2023, 2024, 2025, 2026, 2027].filter((y) => md(move[1](y)) === listed);
      report.push(`UN rule ${bare}: listed ${listed}, the rule gives it in ${fits.join(", ") || "NO YEAR"}`);
    } else ev.f = [u.m, u.d];
    if (span) ev.len = +span[2] - +span[1] + 1;
    if (/^Time of Remembrance/.test(bare)) ev.len = 2;
    const setBy = /^A\/RES/.test(u.res) ? `Set by the United Nations General Assembly, in resolution ${u.res}.` : u.res ? `Set in ${u.res.replace(/^UNESCO /, "")}${u.org || /UNESCO/.test(u.res) ? ` of ${ORG[u.org] ?? "UNESCO"}` : ""}.` : u.org ? `Led by ${ORG[u.org] ?? u.org}.` : "On the United Nations' list of international days.";
    const ownKey = Object.keys(OWN).find((k) => bare.startsWith(k));
    const art = unArt[bare];
    ev.b = [setBy, move?.[2]].filter(Boolean).join(" ");
    const dateSaid = art && (art.text.includes(`${u.d} ${MONTHS[u.m - 1]}`) || art.text.includes(`${MONTHS[u.m - 1]} ${u.d}`) || move || span || art.title.toLowerCase().startsWith(bare.toLowerCase().slice(0, 24)));
    if (ownKey) ev.t = OWN[ownKey];
    else if (art && dateSaid && !NOT_THE_DAY.test(art.title)) (ev.x = opening(art.text, 620, /^According to the \d+ \w+ data/)), (ev.a = [art.title, art.url]);
    else throw new Error("no words for " + bare);
    const special = UN_WHERE.find(([re]) => re.test(bare))?.[1];
    ev.w = special?.where ?? "Worldwide: a day of the United Nations, for all of its 193 member states.";
    if (special) {
      const p = placesFor({ ...special, when: { len: 1 } }, (y) => (special.on ? [special.on] : (ev.y?.[y] ?? [])));
      if (p.cc.length) ev.p = p.cc;
      if (p.part.length) ev.q = p.part;
      ev.s = [...(p.from.has("nager") ? [S.nager] : []), ...(p.from.has("wikidata") ? [S.wikidata] : []), ...(special.s ?? [])];
    }
    ev.s = [...(u.url && !GONE.has(u.url) ? [[`United Nations - ${bare}`, u.url]] : []), ...(u.resUrl ? [[u.res, u.resUrl]] : []), S.unlist, ...(ev.s ?? [])];
    events.push(ev);
  }
  log(`UN days: ${events.length}, of them with an article ${events.filter((e) => e.a).length}`);

  /* ── National days ── */
  const tree = JSON.parse(await read("https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1", "fbtree.json")).tree.filter((x) => /\/[a-z]{2}\.json$/.test(x.path));
  const nat = [];
  const month = MONTHS.join("|");
  await each(tree, 8, async (x) => {
    const j = JSON.parse(await read(`https://raw.githubusercontent.com/factbook/factbook.json/master/${x.path}`, `f/${x.path.replace("/", "_")}`));
    const g = j.Government ?? {};
    const text = plain(g["National holiday"]?.text ?? "");
    const tld = /\.([a-z]{2})/.exec(j.Communications?.["Internet country code"]?.text ?? "")?.[1];
    const cc = tld === "uk" ? "GB" : tld?.toUpperCase();
    if (text && cc) nat.push({ cc, path: x.path, text, note: plain(g["National holiday"]?.note ?? ""), ind: plain(g.Independence?.text ?? ""), past: plain(j.Introduction?.Background?.text ?? "") });
  });
  nat.sort((a, b) => a.cc.localeCompare(b.cc));
  /** The Factbook sets surnames in capitals; its acronyms stay as they are. */
  const soft = (s) => s.replace(/\b(KIM|OLI|[A-ZÀ-Ý]{4,})\b/g, (w) => (/^(VIII|USSR|SFRY|RSFSR|EPRDF|DPRK|TTPI|SWAPO|COFA|NATO|ASEAN|UNTAET)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase()));
  const dash = (s) => soft(s).replace(/ -- /g, " - ");
  const days = [];
  for (const n of nat) {
    if (!names.has(n.cc)) {
      report.push(`national: ${n.cc} is not among the site's places (${n.text.slice(0, 60)})`);
      continue;
    }
    const fix = NATIONAL[n.cc];
    if (fix) {
      for (const f of fix) days.push({ cc: n.cc, path: n.path, name: f.n, inner: "", m: f.on?.[0] ?? 0, d: f.on?.[1] ?? 0, len: f.len ?? 1, year: f.year ?? null, rule: f.rule ?? null, ind: n.ind, note: "", past: n.past, fix: f });
      continue;
    }
    for (const raw of n.text.replace(/;\s*note - .*$/, "").split(/;\s*/)) {
      const p = raw.trim().replace(/, also (?:known as|referred to as) .*$/, "");
      let m = new RegExp(`^(.*?),?\\s+(\\d+)(?:-(\\d+))? (${month})\\b(?:\\s*\\((\\d{3,4})[^)]*\\))?`).exec(p);
      if (!m) {
        const k = new RegExp(`^(.*?),?\\s+(${month}) (\\d+)(?:\\s*\\((\\d{3,4})\\))?`).exec(p);
        if (k) m = [0, k[1], k[3], undefined, k[2], k[4]];
      }
      if (!m) {
        report.push(`national: not read - ${names.get(n.cc)}: ${p.slice(0, 80)}`);
        continue;
      }
      const inner = /\(([^)]*)\)/.exec(m[1])?.[1];
      days.push({ cc: n.cc, path: n.path, name: soft(m[1].replace(/\s*\([^)]*\)/g, "").trim()), inner: inner ? soft(inner) : "", m: MONTHS.indexOf(m[4]) + 1, d: +m[2], len: m[3] ? +m[3] - +m[2] + 1 : 1, year: m[5] ? +m[5] : null, rule: null, ind: n.ind, note: n.note, past: n.past });
    }
  }
  // A territory that keeps its state's day is on its state's entry.
  const HEAD = Object.fromEntries(Object.entries({ FR: ["PF", "NC", "BL", "MF", "PM", "WF"], AU: ["CX", "CC"], NL: ["CW", "SX"], CN: ["HK", "MO"], US: ["PR"], GG: ["JE"], CR: ["SV", "GT", "HN", "NI"] }).flatMap(([h, t]) => t.map((c) => [c, h])));
  const byKey = new Map();
  for (const d of days) {
    // ... unless its state does not keep that day: then the day is its own.
    const up = HEAD[d.cc];
    const head = up && days.some((o) => o.cc === up && o.m === d.m && o.d === d.d) ? up : d.cc;
    const k = `${head}|${d.rule ? "r" + d.name : `${d.m}-${d.d}`}`;
    if (!byKey.has(k)) byKey.set(k, { ...d, head, ccs: [] });
    const g = byKey.get(k);
    if (d.cc === head) Object.assign(g, d, { head });
    g.ccs.push(d.cc);
  }
  const groups = [...byKey.values()];
  for (const g of groups) if (!g.ccs.includes(g.head)) throw new Error("a territory without its state: " + g.ccs);
  const wikiNames = (g) => {
    const c = names.get(g.head);
    if (g.fix?.a !== undefined) return [g.fix.a];
    if (TITLES[`${g.head} ${g.m}-${g.d}`] !== undefined) return [TITLES[`${g.head} ${g.m}-${g.d}`]];
    return [`${g.name} (${c})`, `${c} ${g.name}`, `National Day (${c})`, `Independence Day (${c})`, `Republic Day (${c})`, `National Day of ${c}`, `National Day of the ${c}`, `${c} Independence Day`, `Independence Day of ${c}`, `Independence Day (the ${c})`, g.name];
  };
  const natArt = await articles(groups.flatMap(wikiNames).filter(Boolean));
  const FROM_WHOM = (s) =>
    s === "Australia-, NZ-, and UK-administered UN trusteeship" ? "a United Nations trusteeship run by Australia, New Zealand and the United Kingdom"
    : s.replace(/^((?:[A-Z][\w-]* )?(?:[A-Z][\w-]*-administered )?)(UN trusteeship|League of Nations mandate|South African mandate|mandate)/, (w, a, b) => `${/^[AEIO]/.test(a + b) ? "an" : "a"} ${a}${b}`).replace(/^a US-/, "a US-").replace(/\bUN\b/g, "United Nations").replace(/^UK$|(?<=and |the )UK\b/g, (w, i, all) => (all.slice(0, i).endsWith("the ") ? "United Kingdom" : "the United Kingdom")).replace(/\bUK\b/g, "the United Kingdom").replace(/the the /g, "the ").replace(/^US$/, "the United States").replace(/^(Soviet Union|Netherlands|Ottoman Empire)/, "the $1");
  /** The Factbook's note on the day, as sentences. */
  const noted = (s) => {
    if (!s) return "";
    const t = soft(s.replace(/^note(?: 1)?:\s*/i, "").replace(/\s*note 2:.*$/i, "").trim()).replace(/ A\.D\./g, " AD");
    const first = /^(commemorates|celebrates|marks|replaces)/.test(t) ? "It " + t : /^also called/.test(t) ? "It is " + t : /^(closest|day of)/.test(t) ? "It is the " + t : /^observed/.test(t) ? "It is " + t : /^became/.test(t) ? "The country " + t : /^(formerly|celebrated as)/.test(t) ? "It was " + t : t[0].toUpperCase() + t.slice(1);
    return /[.!]$/.test(first) ? first : first + ".";
  };
  let withArt = 0;
  for (const g of groups) {
    const c = names.get(g.head);
    if (g.head === "NZ" && g.m === 4) continue; // Anzac Day is among the holidays.
    if (g.head === "IE") continue; // Saint Patrick's Day too.
    const ev = { id: `nat-${g.head.toLowerCase()}-${g.rule ? g.name.toLowerCase().replace(/\W+/g, "-") : `${g.m}-${g.d}`}`, n: DAY_NAMES[`${g.head} ${g.m}-${g.d}`] ?? g.name, k: "nat", p: [g.head, ...g.ccs.filter((x) => x !== g.head).sort((a, b) => names.get(a).localeCompare(names.get(b)))] };
    if (g.rule) ev.y = years(g.rule);
    else ev.f = [g.m, g.d];
    if (g.len > 1) ev.len = g.len;
    const art = wikiNames(g).filter(Boolean).map((t) => natArt[t]).find((a) => a && !/^(Public )?[Hh]olidays in /.test(a.title) && a.title !== c && (g.fix?.a || TITLES[`${g.head} ${g.m}-${g.d}`] || ((a.text.includes(`${g.d} ${MONTHS[g.m - 1]}`) || a.text.includes(`${MONTHS[g.m - 1]} ${g.d}`)) && (a.text + a.title).includes(c.replace(/^The /, "").slice(0, 6)))));
    const free = /independ/i.test(g.name) && new RegExp(`^(\\d+ (?:${month}) \\d{4}) \\(from (?:the )?([^);]+?)\\)`).exec(g.ind);
    const itsDay = free && free[1] === `${g.d} ${MONTHS[g.m - 1]} ${g.year}`;
    const owner = `${the(c)}${c}'${/s$/.test(c) ? "" : "s"}`;
    const also = g.inner && (/^(?:or|also known as) (.+)$/.exec(g.inner)?.[1] ?? (/ Day$|^Olavsoka$|^Hispanic|^Dia de/.test(g.inner) && !/commem|birth/.test(g.inner) ? g.inner : ""));
    const about = g.inner && !also && !/^(DPRK|Dprk|games|birthday of Grand)/.test(g.inner) ? g.inner : "";
    const others = ev.p.slice(1).map((x) => names.get(x));
    const listed = others.length > 1 ? `${others.slice(0, -1).join(", ")} and ${others[others.length - 1]}` : others[0];
    if (g.fix?.t) ev.t = g.fix.t;
    else if (TEXTS[`${g.head} ${g.m}-${g.d}`]) ev.t = TEXTS[`${g.head} ${g.m}-${g.d}`].replace("{others}", listed ?? "");
    else {
      const note = noted(g.note && days.filter((d) => d.cc === g.head).length === 1 ? g.note : "");
      ev.t = [
        `${owner[0].toUpperCase()}${owner.slice(1)} national holiday${also ? `, also called ${also}` : ""}${about ? `: ${about.replace(/^commemorates /, "it commemorates ").replace(/^anniversary/, "the anniversary").replace(/^accession/, "the accession").replace(/^defeat of/, "the defeat of the").replace(/^independence of/, "the independence of").replace(/^founding/, "the founding").replace(/^birthday/, "the birthday").replace(/^Tanganyika/, "the union of Tanganyika")}` : ""}.`,
        itsDay && !note.includes(`${g.d} ${MONTHS[g.m - 1]} ${g.year}`) ? `It marks independence from ${FROM_WHOM(soft(free[2]))}, on ${free[1]}.`
        : note && note.includes(String(g.year)) ? ""
        : !g.year || art ? ""
        : /birthday/i.test(g.name + g.inner) ? `The monarch it honours was born in ${g.year}.`
        : /^Constitution/.test(g.name) ? `It marks the constitution of ${g.year}.`
        : /^Republic Day/.test(g.name) ? `The republic it marks was proclaimed in ${g.year}.`
        : /^Independence Day/.test(g.name) ? `Independence was declared in ${g.year}.`
        : `The event it marks dates from ${g.year}.`,
        note,
        others.length ? `${others.length === 1 ? `${listed} keeps` : `Its territories keep`} the same day${others.length > 1 ? `: ${listed}` : ""}.` : "",
      ].filter(Boolean).join(" ");
    }
    if (art) withArt++, (ev.x = opening(art.text, 620)), (ev.a = [art.title, art.url]);
    // Where no article says more, what the Factbook's history of the country says of that year.
    if (!art || ev.x.length < 160) {
      const y = g.year ?? g.fix?.about;
      const parts = g.past.split(/(?<=(?:[a-z0-9)"’]|[A-Z]{2})[.])\s+(?=[A-Z"])/);
      // The sentence that names the year, and best one that says what happened in it; and the one before, where it leans on that.
      const worth = (s) => (/independen|self-gov|sovereign/.test(s) ? 3 : /constitution|republic|founded|unif|ceded|purchased|toppled|overthr|seced|revolution|took over|state|tradition/i.test(s) ? 2 : 1);
      const hit = parts.map((s, i) => ({ s, i })).filter(({ s }) => y && s.length < 430 && s.includes(String(y))).sort((p, q) => worth(q.s) - worth(p.s) || p.i - q.i)[0];
      if (hit && !NO_HISTORY.includes(`${g.head} ${g.m}-${g.d}`)) {
        const leans = /^(It|This|He|She|They|These|Those|As a result|From it|In \d{4}, these|The (?:country|two|new|latter|move|coup|agreement|remaining|colony|islands?))\b/.test(hit.s) && hit.i > 0 && parts[hit.i - 1].length < 300;
        ev.h = dash((leans ? parts[hit.i - 1] + " " : "") + hit.s);
      }
    }
    ev.w = g.head === "CR" ? "Costa Rica, El Salvador, Guatemala, Honduras and Nicaragua." : g.fix?.w ?? `${c}${others.length ? ` and ${listed}` : ""}.`;
    // Set against the public holidays recorded for the country.
    const at = (y) => (ev.f ? [`${String(g.m).padStart(2, "0")}-${String(g.d).padStart(2, "0")}`] : ev.y[y]);
    const held = nager.filter((r) => r.cc === g.head);
    const agrees = held.some((r) => at(r.y)?.some((d) => apart(r.md, d) <= 2));
    if (held.length && !agrees) report.push(`national: ${c}, ${g.name} ${at(2027)} - no public holiday recorded near it`);
    ev.s = [...(g.fix?.s ?? []), ...(g.fix?.own ? [] : [["The World Factbook (CIA), as archived - national holidays", `https://github.com/factbook/factbook.json/blob/master/${g.path}`]]), ...(agrees ? [S.nager] : [])];
    ev.s.push(...(g.fix?.s2 ?? []), ...(READ_FOR[`${g.head} ${g.m}-${g.d}`] ?? []).map(WP));
    events.push(ev);
  }
  log(`national days: ${groups.length}, with an article ${withArt}, with the Factbook's history ${events.filter((e) => e.h).length}`);

  /* ── Holidays and festivals ── */
  const holArt = await articles(HOLIDAYS.map((h) => h.a));
  for (const h of HOLIDAYS) {
    const ev = { id: `hol-${h.id}`, n: h.n, k: "hol" };
    if (h.on) ev.f = h.on;
    else if (h.dates) ev.y = h.dates;
    else ev.y = years(h.when.rule);
    const len = h.when?.len ?? h.len;
    if (len > 1) ev.len = len;
    if (h.when?.note) ev.note = h.when.note;
    const dateOf = (y) => (h.on ? [`${String(h.on[0]).padStart(2, "0")}-${String(h.on[1]).padStart(2, "0")}`] : (ev.y[y] ?? []));
    const p = placesFor(h, dateOf);
    // Easter's two dates: a country is given under the one its holiday falls on.
    if (h.id === "orthodox-easter") p.cc = p.cc.filter((c) => nager.some((r) => r.cc === c && r.y === 2027 && /Easter|Good Friday/i.test(r.name) && r.md > "04-20"));
    if (h.id === "good-friday" || h.id === "easter") p.cc = p.cc.filter((c) => c === "IN" || nager.some((r) => r.cc === c && r.y === 2027 && /Easter|Good Friday/i.test(r.name) && r.md < "04-05"));
    if (p.cc.length) ev.p = p.cc;
    if (h.t) ev.t = h.t;
    const a = h.a && holArt[h.a];
    if (h.a && !a) throw new Error("no article: " + h.a);
    if (a) (ev.x = opening(a.text, 760, h.skip)), (ev.a = [a.title, a.url]);
    p.part = p.part.filter((c) => p.cc.includes(c));
    if (p.part.length) ev.q = p.part;
    const said = p.cc.map((c) => `${the(names.get(c))}${names.get(c)}`);
    ev.w = h.where ?? (p.cc.length && p.cc.length < 5 ? `A public holiday in ${said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0]}.` : p.cc.length ? `A public holiday in ${p.cc.length} of the ${countries.length} countries and territories whose holidays were read${p.part.length ? `, in ${p.part.length} of them only in part of the country` : ""}.` : "");
    if (!ev.w) throw new Error("nowhere: " + h.id);
    ev.s = [...h.s, ...(p.from.has("nager") ? [S.nager] : []), ...(p.from.has("wikidata") ? [S.wikidata] : [])];
    events.push(ev);
    // What the records give for the days worked out here.
    if (h.names && !h.on) {
      const got = {};
      for (const r of nager) if (h.names.test(r.name) && (!h.only || h.only.includes(r.cc)) && r.y === 2027) got[r.md] = (got[r.md] ?? 0) + 1;
      report.push(`date ${h.id}: here ${dateOf(2027).join("/")}${len > 1 ? ` for ${len} days` : ""}; recorded ${Object.entries(got).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} x${v}`).join(", ") || "none"}`);
    }
  }

  /* ── Set down ── */
  for (const e of events) {
    // A count of more countries than the records name: the card says so.
    const count = Number(/(?:at least|counts) (\d+) (?:of|countries)/i.exec(e.w)?.[1] ?? 0);
    if (e.p && e.p.length < count) e.w += ` Only ${e.p.length} are named here: those whose holiday records, as read, list it.`;
    e.s = e.s.filter((s, i, all) => all.findIndex((o) => o[1] === s[1]) === i);
    if (e.a) e.s.push(wikiSource({ title: e.a[0], url: e.a[1] }));
    if (e.a) e.a = e.a[0];
  }
  const ids = events.map((e) => e.id);
  const twice = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (twice.length) throw new Error("two entries share an id: " + twice.join(", "));
  const read0 = process.env.CS_READ_ON || new Date().toISOString().slice(0, 10);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ read: read0, from: FROM, to: TO, events }));
  log(report.join("\n"));
  log(`${events.length} entries: ${["un", "nat", "hol"].map((k) => `${k} ${events.filter((e) => e.k === k).length}`).join(", ")}; ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
  log("only an encyclopedia behind them: " + events.filter((e) => e.s.length === 1 && /wikipedia/.test(e.s[0][1])).map((e) => e.n).join(", "));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
