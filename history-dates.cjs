/**
 * history-dates.cjs
 *
 * The years and days a text names, read out of its words: what an event's record is held to, wherever the History page
 * shows a date (build-event-checks.cjs; build-history-pins.cjs reads its articles the same way).
 */
const THIS_YEAR = new Date().getFullYear();
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MN = MONTHS.join("|"), TO = "\\s*(?:–|-|/|to|and|or)\\s*";

/** The years a text gives, each as the span it may mean, counted with a year nought: 0 is 1 BC. */
function yearsIn(t) {
  const out = [];
  let s = ` ${t.replace(/(\d),(\d{3})/g, "$1$2")} `;
  const take = (re, f) => { s = s.replace(re, (...m) => { const r = f(...m); if (r) out.push(...r); return " · "; }); };
  const O = "(\\d{1,2})(?:st|nd|rd|th)";
  take(new RegExp(`${O}(?:\\s*(?:–|-|to|or|and)\\s*${O})?[ -]century\\s*(BCE?)?`, "gi"), (_, a, b, bc) => { const c = (n) => (bc ? [1 - +n * 100, 100 - +n * 100] : [(+n - 1) * 100, +n * 100]); return b ? [c(a), c(b)] : [c(a)]; });
  take(new RegExp(`${O}(?:\\s*(?:–|-|to|or|and)\\s*${O})?[ -]millennium\\s*(BCE?)?`, "gi"), (_, a, b, bc) => { const c = (n) => (bc ? [1 - +n * 1000, 1000 - +n * 1000] : [(+n - 1) * 1000, +n * 1000]); return b ? [c(a), c(b)] : [c(a)]; });
  take(/(\d{1,5})\s*(?:BCE?)?\s*(?:–|-|to|and|or|\/)\s*(?:c\.\s*)?(\d{1,5})\s*BCE?\b/g, (_, a, b) => [[1 - +a, 1 - +a], [1 - +b, 1 - +b]]);
  take(/(\d{1,5})\s*BCE?\b/g, (_, a) => [[1 - +a, 1 - +a]]);
  take(/\b(\d{3,4})s\b/g, (_, a) => [[+a, +a + 9]]);
  // A range told by its last figures: 1914-18, 2020–21.
  take(/\b([12]\d)(\d\d)\s?[–/-]\s?(\d\d)\b(?!\d)/g, (_, c, a, b) => (+b > +a ? [[+(c + a), +(c + a)], [+(c + b), +(c + b)]] : null));
  take(/\b(?:AD\s*)?(\d{4})\b(?!\s*(?:km|m\b|ft|feet|metres|meters|miles|people|kg|tons|tonnes|years|soldiers|men\b))/g, (_, a) => (+a <= THIS_YEAR + 5 ? [[+a, +a]] : null));
  take(/(?:\b(?:in|from|since|by|around|circa|until|between|and|to|about|year|AD|–)\s|c\.\s?|–)(\d{2,3})\b(?!\s*(?:km|m\b|ft|feet|metres|meters|miles|people|kg|tons|tonnes|years|soldiers|men\b|%|per))/g, (_, a) => [[+a, +a]]);
  return out;
}

/** The days a text gives: [first, last, month, year or undefined]. */
function daysIn(t) {
  const out = [];
  for (const m of t.matchAll(new RegExp(`(?<![\\d,])(\\d{1,2})(?:st|nd|rd|th)?(?:${TO}(\\d{1,2})(?:st|nd|rd|th)?)? (?:of )?(${MN})\\b(?:,? (\\d{3,4})\\b)?`, "g"))) out.push([+m[1], +(m[2] ?? m[1]), m[3], m[4]]);
  for (const m of t.matchAll(new RegExp(`\\b(${MN}) (\\d{1,2})(?!\\d)(?:${TO}(\\d{1,2})(?!\\d))?(?:,? (\\d{3,4})\\b)?`, "g"))) out.push([+m[2], +(m[3] ?? m[2]), m[1], m[4]]);
  return out;
}

/* ─── Wikidata's dates, in words ─────────────────────────────────────────── */

const JULIAN = "http://www.wikidata.org/entity/Q1985786";
/** A proleptic Gregorian date (astronomical year) as a Julian calendar date - the inverse of what the export did. */
function gregorianToJulian(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jdn = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const c = jdn + 32082;
  const dd = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * dd) / 4);
  const m2 = Math.floor((5 * e + 2) / 153);
  return [dd - 4800 + Math.floor(m2 / 10), m2 + 3 - 12 * Math.floor(m2 / 10), e - Math.floor((153 * m2 + 2) / 5) + 1];
}
/** A Wikidata time as its parts in the calendar it was kept in: [year (astronomical), month, day, precision]. */
function timeParts(value, precision, calendar) {
  const m = /^(-?)(\d+)-(\d\d)-(\d\d)/.exec(value);
  if (!m) return null;
  let y = (m[1] ? -1 : 1) * +m[2];
  let mo = +m[3] || 1;
  let d = +m[4] || 1;
  const p = +precision;
  if (calendar === JULIAN && p >= 10) [y, mo, d] = gregorianToJulian(y, mo, d);
  // A year alone is given as its first of January, already in its own calendar: turned back like a day, it fell in the year
  // before (the Second Crusade in 1146). Where it was turned into the other calendar, it falls in the last days of the year before.
  else if (p === 9 && mo === 12 && d > 20) y += 1;
  return [y, mo, d, p];
}
const yearWords = (y) => (y <= 0 ? `${1 - y} BC` : `${y}`);
/** A date's words at its precision: a day, a month, a year, a decade, a century or a millennium. */
function dateWords([y, mo, d, p]) {
  if (p >= 11) return `${d} ${MONTHS[mo - 1]} ${yearWords(y)}`;
  if (p === 10) return `${MONTHS[mo - 1]} ${yearWords(y)}`;
  if (p === 9) return yearWords(y);
  if (p === 8 && y > 0) return `${Math.floor(y / 10) * 10}s`;
  const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
  if (p === 7) return y > 0 ? `${ord(Math.floor((y - 1) / 100) + 1)} century` : `${ord(Math.floor(-y / 100) + 1)} century BC`;
  if (p <= 6) return y > 0 ? `${ord(Math.floor((y - 1) / 1000) + 1)} millennium` : `${ord(Math.floor(-y / 1000) + 1)} millennium BC`;
  return yearWords(y);
}
/** What several dates of one event agree on: their shared day, month or year, or the coarsest of them; null if they differ in year. */
function agreed(list) {
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const p = Math.min(...list.map((t) => t[3]));
  const [y, mo, d] = list[0];
  if (!list.every((t) => t[0] === y)) return null;
  if (p >= 11 && list.every((t) => t[1] === mo && t[2] === d)) return list[0];
  if (p >= 10 && list.every((t) => t[1] === mo)) return [y, mo, 1, 10];
  return [y, 1, 1, Math.min(p, 9)];
}
/** The best-ranked of a statement's values: preferred if any, else normal; deprecated ones never. */
function bestRanked(rows) {
  const ok = rows.filter((r) => !r.rank.endsWith("DeprecatedRank"));
  const pref = ok.filter((r) => r.rank.endsWith("PreferredRank"));
  return pref.length ? pref : ok;
}

/** The first year of the period a date names, at its precision, for sorting. */
function startYear([y, , , p]) {
  if (p >= 9) return y;
  if (p === 8) return Math.floor(y / 10) * 10;
  if (p === 7) return y > 0 ? Math.floor((y - 1) / 100) * 100 + 1 : -Math.floor(-y / 100) * 100 - 99;
  return y > 0 ? Math.floor((y - 1) / 1000) * 1000 + 1 : -Math.floor(-y / 1000) * 1000 - 999;
}

/** Whether an end is before its start, as far as both are told: "12 July 2020 to July 2020" is not, nor "1850 to the 19th century". */
function backwards(from, to) {
  const last = startYear(to) + ({ 8: 9, 7: 99 }[to[3]] ?? (to[3] < 7 ? 999 : 0));
  if (last !== startYear(from) || Math.min(from[3], to[3]) < 10) return last < startYear(from);
  return to[1] !== from[1] ? to[1] < from[1] : Math.min(from[3], to[3]) >= 11 && to[2] < from[2];
}

/**
 * How an event of Wikidata's is dated: { words, y, d }. Its start and its end, where the record gives both: a war's
 * "point in time" is often the day it ended (World War I's is 11 November 1918), and is told only where there is no such
 * span, or the span is a single day or year. A span that ends before it starts tells what its two ends agree on, the
 * month or the year, or nothing.
 */
function toldOf({ at, from, to }) {
  const one = (t) => ({ words: dateWords(t), y: startYear(t), d: t });
  if (from && to) {
    const a = dateWords(from), b = dateWords(to);
    if (a === b) return one(at && at[3] > from[3] && at[0] === from[0] ? at : from);
    // Its one day lies months outside its span: the record is at odds with itself, and only the year they share is told.
    if (at && at[3] >= 10 && from[3] >= 10 && to[3] >= 10 && at[0] === from[0] && at[0] === to[0]) {
      const day = (t) => (t[1] - 1) * 30.4 + (t[3] >= 11 ? t[2] : 15);
      if (day(at) < day(from) - 45 || day(at) > day(to) + 45) return one([at[0], 1, 1, 9]);
    }
    if (!backwards(from, to)) return { words: `${a} – ${b}`, y: startYear(from), d: from };
    if (at) return one(at);
    const both = agreed([from, to]);
    return both ? one(both) : { words: "dates differ in the record", y: null, d: null };
  }
  if (at) return one(at);
  if (from) return { words: `from ${dateWords(from)}`, y: startYear(from), d: from };
  return to ? { words: `to ${dateWords(to)}`, y: startYear(to), d: null } : { words: "", y: null, d: null };
}

/** What has not happened: set in a year or on a day still to come, only proposed, called off beforehand, or hypothetical by its record's own word. */
function neverWas(title, desc, { y, d } = {}) {
  if (y > THIS_YEAR || (d && d[3] >= 11 && Date.UTC(d[0], d[1] - 1, d[2]) > Date.now() + 864e5)) return true;
  if (y == null && /^(?:potential|proposed|possible future)\b/i.test(desc ?? "")) return true;
  return /^proposed\b/i.test(title ?? "") || /^cancelled .*\b(?:festival|concert|rally|march|protest)\b|\bhypothetical (?:battle|siege|war|invasion|conflict|military)/i.test(desc ?? "");
}

module.exports = { yearsIn, daysIn, MONTHS, THIS_YEAR, timeParts, dateWords, agreed, bestRanked, startYear, yearWords, toldOf, neverWas };
