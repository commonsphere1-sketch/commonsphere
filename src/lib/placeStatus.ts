/**
 * The current status of a place, as asked: what a reader who picks a country, a state or an economy should know of it now,
 * gathered from everything the site holds - safety, politics, law, the economy, its people, the climate and the news - by one
 * process, so that every window and the Worldview map say the same thing of the same place.
 *
 * It gathers; it does not judge. Every fact is one publisher's, with its date, its link and, where that publisher has an
 * earlier figure, which way it moved. There is no score, no summary and no forecast of the site's own. What is counted here
 * from a publisher's own records (the deaths in a month, the headlines in a week) is a sum and nothing more. A subject on
 * which nothing is published for the place says so.
 *
 * Which fact a subject opens on is fixed, the same for every place, and is the order the facts are added in below:
 *
 *   Safety    deaths in organised violence in UCDP's latest month, where there are any; then the travel advice in force
 *   Politics  for a state, who was elected or governs; then the newest dated entry on politics in the year's record
 *   Law       a US presidential document, for the US; then the newest dated entry on law or the courts
 *   Economy   the latest year's growth; then prices, jobs and the IMF's outlook
 *   People    a UN appeal running now; then health notices in force, refugees and length of life
 *   Climate   disaster alerts and earthquakes of the last thirty days; then the air
 *   News      the newest headline that names it alone, with how many there were this week and the week before
 *
 * Travel warnings stay up until the body that gave them lifts them: they are read from the full lists in force
 * (data/countryStatus.ts), and a notice in the live feed newer than the list takes the place of the one in it.
 *
 * A figure two years old or more is marked as the latest published. A state with no figure of its own shows the country's,
 * and says whose it is.
 */
import { CIVIC_ELECTIONS } from "../data/civicCalendar";
import { CLIMATE_INDICATORS } from "../data/climateIndicators";
import { CLIMATE_WATCH_SOURCES, DISASTER_DISPLACED, ENSO } from "../data/climateWatch";
import { COMMODITY_PRICES, COMMODITY_PRICE_SOURCES } from "../data/commodityPrices";
import { CONFLICT_MONTHS } from "../data/conflictMonths";
import { CONFLICT_SOURCES } from "../data/conflictEventsMeta";
import { COUNTRY_INDEXES, INDEX_DEFS, type IndexId } from "../data/countryIndexes";
import { COUNTRY_INDICATOR_FALLBACKS, COUNTRY_INDICATORS, COUNTRY_INDICATORS_SOURCE } from "../data/countryIndicators";
import { COUNTRY_STATUS, COUNTRY_STATUS_RETRIEVED, COUNTRY_STATUS_SOURCES } from "../data/countryStatus";
import { COUNTRY_YEAR_LICENCE, COUNTRY_YEAR_PAGES, type CountryYearFile } from "../data/countryYear";
import { countriesData } from "../data/countriesData";
import { ECONOMY_DETAILS, ECONOMY_DETAILS_SOURCES, type YearSeries } from "../data/economyDetails";
import { ECONOMY_FIGURE_SOURCES, economyForCountry, type Economy } from "../data/economiesData";
import { ECONOMY_MARKETS, ECONOMY_MARKETS_SOURCE } from "../data/economyMarkets";
import { AIR_QUALITY, AIR_QUALITY_SOURCE } from "../data/airQuality";
import { EIA_ELECTRICITY, EIA_ELECTRICITY_PERIODS, ENERGY_PRICE_SOURCES } from "../data/energyPrices";
import { FX_RATES, FX_SOURCES } from "../data/fxRates";
import { HUMANITARIAN_PLANS, HUMANITARIAN_PLANS_RETRIEVED, HUMANITARIAN_PLANS_SOURCE, planUrl } from "../data/humanitarianPlans";
import { CODE_OF_ECONOMY } from "../data/placeIndex";
import { PROJECTION_SOURCES, WEO_COUNTRIES, WEO_GROUPS, type Point } from "../data/projections";
import { PUBLIC_SECURITY, PUBLIC_SECURITY_SOURCES } from "../data/publicSecurity";
import { REGIMES, REGIME_SOURCE, REGIME_TYPES } from "../data/regimes";
import { ECONOMY_ISO3 } from "../data/resourceRents";
import { STATE_HEALTH_SAFETY_SOURCES, STATE_HOMICIDE, STATE_LIFE_EXPECTANCY } from "../data/stateHealthSafety";
import { STATE_INDICATORS, STATE_SOURCES, STATE_TAX_SOURCES } from "../data/stateIndicators";
import { STATE_OFFICES, STATE_OFFICES_SOURCES } from "../data/stateOffices";
import type { USState } from "../data/statesData";
import { WORLD } from "../data/worldview";
import { inSentence } from "./inSentence";
import { conflictsByCountry } from "./layerSaid";
import { monthOf, type ConflictLayer } from "./conflictEvents";
import { ECB_SOURCE, type EcbPoint } from "./ecb";
import { PARTY_NAME, type Calls } from "./elections2026";
import type { UpcomingEvent } from "./liveFigures";
import { wordsOf } from "./newsSubjects";
import { civicDay, upcomingCivicDates } from "./usCivicDates";

// ── What a status is made of ────────────────────────────────────────────────

export type Trend = {
  dir: "up" | "down" | "same";
  /** The whole of it in words, for a reader who does not see the arrow: "down from 733 in October 2026". */
  said: string;
  /** Whether that is for the better, where one way plainly is; null where it is not for the site to say. */
  good: boolean | null;
};
export type Fact = {
  id: string;
  /** The fact in a sentence, or a headline as its outlet wrote it. */
  text: string;
  /** What it is dated: "November 2026", "15 May 2026", "2025". */
  when: string;
  /** Its publisher, short, and the page it can be checked on. */
  by: string;
  url: string;
  trend?: Trend;
  /** The step of a body's own scale of four, 1 the mildest. */
  level?: 1 | 2 | 3 | 4;
  /** That step in the body's words, short enough to stand beside the subject's name: "US Level 4", "Red alert". */
  badge?: string;
  /** The country the fact is for, where it is not the place's own. */
  whose?: string;
  /** The newest there is, and two years old or more. */
  old?: boolean;
};
export type SubjectId = "safety" | "politics" | "law" | "economy" | "people" | "climate" | "news" | "growth" | "prices" | "jobs" | "finances" | "trade" | "currency" | "energy";
export type StatusRow = {
  id: SubjectId;
  facts: Fact[];
  /** What is said where there is no fact. */
  none: string;
};
export type Cite = { label: string; url: string };
export type Gathered = { rows: StatusRow[]; sources: Cite[] };

/** What a status is asked for. */
export type StatusOf =
  | { kind: "country"; code: string; name: string }
  | { kind: "state"; state: USState }
  | { kind: "economy"; economy: Economy }
  | { kind: "world" }
  | { kind: "world-economy" };

/** A row of place_events, and one of news_items, as the status reads them. */
export type EventRow = { id: string; kind: string; title: string; summary: string | null; level: string | null; happened_at: string; places: string[]; source: string; source_url: string };
export type NewsRow = { url: string; title: string; outlet: string; published_at: string; places: string[]; topics: string[] };
/** What is read as the window opens. Null is "could not be read", which is said; undefined is "still being read". */
export type LiveRead = {
  events?: EventRow[] | null;
  news?: NewsRow[] | null;
  /** Headlines naming the place in the last seven days, and in the seven before: counts of rows, not of the rows fetched. */
  week?: [now: number, before: number] | null;
  year?: CountryYearFile | null;
  conflicts?: ConflictLayer | null;
  calls?: Calls | null;
  upcoming?: UpcomingEvent[];
  /** The currency's daily rates to the euro over the past year, and the dollar's. */
  rates?: Map<string, EcbPoint[]> | null;
  /** The World Bank's average of each year, units of the currency to the dollar, where the ECB sets none. */
  yearRates?: Point[] | null;
  /** The currency's rate is still being asked for, of a bank outside: its row says so, and the rest do not wait for it. */
  asking?: boolean;
};

// ── Words and dates ─────────────────────────────────────────────────────────

const n = (v: number) => v.toLocaleString("en-US");
/** A figure to so many places, without the trailing nought a whole number would carry. */
const dp = (v: number, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d });
const pct = (v: number, d = 1) => `${v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const taxed = (v: number) => `${dp(v, 3)}%`;
const money = (usd: number) => (usd >= 1e9 ? `$${(usd / 1e9).toFixed(2)} billion` : `$${Math.round(usd / 1e6).toLocaleString("en-US")} million`);
const dayOf = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const UK_SAID: Record<string, string> = {
  avoid_all_travel_to_whole_country: "against all travel",
  avoid_all_but_essential_travel_to_whole_country: "against all but essential travel",
  avoid_all_travel_to_parts: "against all travel to parts of it",
  avoid_all_but_essential_travel_to_parts: "against all but essential travel to parts of it",
};
const ukStep = (s: string[]): 1 | 2 | 3 | 4 => (s.includes("avoid_all_travel_to_whole_country") ? 4 : s.includes("avoid_all_but_essential_travel_to_whole_country") ? 3 : s.length ? 2 : 1);
/** The step of a body's own scale: "Level 3" of four, GDACS's orange and red, PAGER's green to red. */
function stepOf(level: string | null): 1 | 2 | 3 | 4 | undefined {
  const l = /^Level ([1-4])$/.exec(level ?? "");
  if (l) return Number(l[1]) as 1 | 2 | 3 | 4;
  const c = /\b(green|yellow|orange|red)\b/i.exec(level ?? "");
  return c ? ((["green", "yellow", "orange", "red"].indexOf(c[1].toLowerCase()) + 1) as 1 | 2 | 3 | 4) : undefined;
}
/** Whether a year's figure is two years old or more: 2024's, at the end of 2026. */
const isOld = (year: number, now: Date) => year <= now.getUTCFullYear() - 2;

/** Which way a figure moved, compared as they are both shown: a change too small to show is none. */
function trendOf(v: number, was: number, said: (v: number) => string, when: string, up: boolean | null): Trend {
  const [a, b] = [said(v), said(was)];
  if (a === b) return { dir: "same", said: `the same as in ${when}`, good: null };
  const dir = v > was ? "up" : "down";
  return { dir, said: `${dir} from ${b} in ${when}`, good: up === null ? null : (dir === "up") === up };
}

/** A deficit or a surplus against the year before's: "wider than 2.2% in 2024", or "after a surplus of 1.0% in 2024". */
function balanceTrend(v: number, was: number, when: string): Trend {
  const size = (x: number) => pct(Math.abs(x));
  if (v < 0 !== was < 0) return { dir: v > was ? "up" : "down", said: `after a ${was < 0 ? "deficit" : "surplus"} of ${size(was)} in ${when}`, good: null };
  if (size(v) === size(was)) return { dir: "same", said: `the same as in ${when}`, good: null };
  const more = Math.abs(v) > Math.abs(was);
  return { dir: more ? "up" : "down", said: `${v < 0 ? (more ? "wider" : "narrower") : more ? "larger" : "smaller"} than ${size(was)} in ${when}`, good: null };
}

/** A yearly series' latest value, up to a year, and the one before it. */
function latest(s: YearSeries | undefined, upTo = 9999): { y: number; v: number; was?: { y: number; v: number } } | null {
  if (!s) return null;
  const pts = s[1].flatMap((v, i): Point[] => (v === null || s[0] + i > upTo ? [] : [[s[0] + i, v]]));
  return ofPoints(pts);
}
function ofPoints(pts: Point[] | undefined, upTo = 9999) {
  const p = (pts ?? []).filter(([y]) => y <= upTo);
  if (!p.length) return null;
  const [y, v] = p[p.length - 1];
  const w = p[p.length - 2];
  // Only the year just before: a rise "from 2011" to 2024 is not which way it is going.
  return { y, v, was: w && w[0] === y - 1 ? { y: w[0], v: w[1] } : undefined };
}

/*
 * Which subject a dated entry or a headline is about, by its words: the site's own word lists for politics, security and the
 * economy (lib/newsSubjects.ts), and the words of law and the courts here. An entry goes under the first that fits, in
 * this order, so that none is told twice. "Ruled out" is not a ruling, nor "Bill" a bill.
 */
const LAW_WORDS =
  /\b(laws?(?! enforcement)|lawsuits?|legislation|courts?|tribunals?|constitution(al)?|judges?|judicial|judiciary|(?:a|the|new|draft|final|controversial|spending|reform|tax|housing) bill|ruling (?:that|on|against|in)|rul(?:es|ed) (?:that|against|in favou?r)|convict(?:ed|s|ion)|sentenced?|sentences|indict(?:ed|ment)|charged with|pleads? guilty|extradit(?:ed|ion|es)|legali[sz](?:es?|ed|ing|ation)|criminali[sz](?:es?|ed|ing)|outlaws?|decrees?|ratif(?:y|ies|ied)|repeal(?:s|ed)?|referendum)\b/i;
type Told = "law" | "safety" | "climate" | "people" | "economy" | "politics";
/** Wars long over, named to date something else: "the first since World War II". */
const PAST_WARS = /\b(World War (I{1,2}|One|Two)|(First|Second) World War|WW ?I{1,2}|Cold War|Civil War era)\b/gi;
function subjectOf(said: string): Told | null {
  const text = said.replace(PAST_WARS, "");
  if (LAW_WORDS.test(text)) return "law";
  if (wordsOf("war")!.test(text) || wordsOf("terror")!.test(text) || wordsOf("revolution")!.test(text) || wordsOf("security")!.test(text)) return "safety";
  if (wordsOf("disaster")!.test(text)) return "climate";
  if (wordsOf("epidemic")!.test(text)) return "people";
  if (wordsOf("political")!.test(text)) return "politics";
  if (wordsOf("economic")!.test(text)) return "economy";
  return null;
}

// ── Where the facts come from ───────────────────────────────────────────────

const WB = (code: string, at: string) => ({ by: "World Bank", url: `https://data.worldbank.org/indicator/${code}?locations=${at}` });
const UCDP = CONFLICT_SOURCES[0];
const NEWS_CITE: Cite = { label: "The site's news desk — headlines from established outlets' public feeds, each linked to its outlet", url: "/dashboard/news" };

/** The collector: facts under their subjects, in the order they are given, and what each was read from. */
function collector(ids: SubjectId[], none: Partial<Record<SubjectId, string>>) {
  const rows = new Map<SubjectId, StatusRow>(ids.map((id) => [id, { id, facts: [], none: none[id] ?? "Nothing is published on this for the place." }]));
  const sources: Cite[] = [];
  const cite = (s: Cite) => {
    if (!sources.some((x) => x.label === s.label)) sources.push(s);
  };
  return {
    add(id: SubjectId, fact: Fact, from?: Cite) {
      const row = rows.get(id);
      if (!row || row.facts.some((f) => f.id === fact.id)) return;
      row.facts.push(fact);
      if (from) cite(from);
    },
    has: (id: SubjectId) => Boolean(rows.get(id)?.facts.length),
    done: (): Gathered => ({ rows: [...rows.values()], sources }),
  };
}
type Collector = ReturnType<typeof collector>;

/** The date a fact is told by, for the days and months just gone. */
const monthBefore = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

/** Deaths in organised violence in UCDP's latest month, against the month before; for a country with none, nothing is said here. */
function conflictFact(code: string | null, live: LiveRead): Fact | null {
  const now = CONFLICT_MONTHS[CONFLICT_MONTHS.length - 1];
  if (!now) return null;
  const at = (m: typeof now) => (code ? m.by[code] : m.world);
  const [deaths, events] = at(now) ?? [0, 0];
  if (!deaths) return null;
  const before = CONFLICT_MONTHS.find((m) => m.month === monthBefore(now.month));
  const was = before && (at(before)?.[0] ?? 0);
  const what = code && live.conflicts?.month === now.month ? conflictsByCountry(live.conflicts).get(code)?.what : undefined;
  return {
    id: "ucdp-month",
    text: `${n(deaths)} ${deaths === 1 ? "person" : "people"} killed in ${n(events)} event${events === 1 ? "" : "s"} of organised violence${what ? `. ${what}` : ""}`,
    when: monthOf(now.month),
    by: "Uppsala Conflict Data Program, its best estimate so far, which it may revise",
    url: UCDP.url,
    trend:
      before && was !== undefined
        ? was === 0
          ? { dir: "up", said: `up from none recorded in ${monthOf(before.month)}`, good: false }
          : trendOf(deaths, was, n, monthOf(before.month), false)
        : undefined,
  };
}

/** The travel advice in force: each advisory of the full list read, the live feed's in its place where that is newer. */
function adviceFacts(code: string, live: LiveRead): { fact: Fact; from: Cite }[] {
  const s = COUNTRY_STATUS[code] ?? {};
  const out: { fact: Fact; from: Cite }[] = [];
  const mine = (live.events ?? []).filter((e) => e.places.includes(`c:${code}`));
  // The newest of each advisory's own name - "Israel", "West Bank", "Gaza" - from the feed, which holds what changed lately.
  const fresh = new Map<string, { name: string; level: 1 | 2 | 3 | 4; advice: string; issued: string; url: string }>();
  for (const e of mine.filter((x) => x.source === "state-dept")) {
    const m = /^(.+?)\s*[-–—]\s*Level ([1-4]):\s*(.+)$/.exec(e.title);
    if (m && !fresh.has(m[1].toLowerCase())) fresh.set(m[1].toLowerCase(), { name: m[1], level: Number(m[2]) as 1 | 2 | 3 | 4, advice: m[3], issued: e.happened_at.slice(0, 10), url: e.source_url });
  }
  const list = (s.us ?? []).map((a) => {
    const f = fresh.get(a.name.toLowerCase());
    if (f) fresh.delete(a.name.toLowerCase());
    return f && f.issued >= a.issued ? f : a;
  });
  // One the saved list does not have, given since it was read.
  for (const f of fresh.values()) if (f.issued > COUNTRY_STATUS_RETRIEVED) list.push(f);
  for (const a of [...list].sort((x, y) => y.level - x.level))
    out.push({
      fact: { id: `us-${a.name}`, text: `US travel advisory${list.length > 1 ? ` for ${a.name}` : ""}: Level ${a.level} of 4, ${a.advice}`, when: `in force since ${dayOf(a.issued)}`, by: "US State Department", url: a.url, level: a.level, badge: `US Level ${a.level}` },
      from: COUNTRY_STATUS_SOURCES.us,
    });
  if (s.uk) {
    const said = s.uk.status.map((k) => UK_SAID[k] ?? k.replace(/_/g, " "));
    const newer = mine.find((e) => e.source === "fcdo" && e.happened_at.slice(0, 10) > s.uk!.updated.slice(0, 10));
    out.push({
      fact: {
        id: "uk",
        text: `UK travel advice: ${said.length ? `advises ${said.join(", and ")}` : "no advice against travel"}${newer?.summary ? `. What changed: ${newer.summary.trim()}` : ""}`,
        when: newer ? `the advice as read ${dayOf(COUNTRY_STATUS_RETRIEVED)}; its page changed ${dayOf(newer.happened_at)}` : `last changed ${dayOf(s.uk.updated)}`,
        by: "UK Foreign Office",
        url: s.uk.url,
        level: ukStep(s.uk.status),
        badge: s.uk.status.length ? "UK advises against travel" : undefined,
      },
      from: COUNTRY_STATUS_SOURCES.uk,
    });
  }
  return out;
}

/** GDACS writes an area as "1009449 km2". */
const areas = (t: string) => t.replace(/(\d{4,}) km2/g, (_, v: string) => `${n(Number(v))} km²`);
/** Disaster alerts and significant earthquakes of the last thirty days: the live feed's, or the saved list's where it could not be read. */
function hazardFacts(tag: string, live: LiveRead, now: Date): { fact: Fact; from: Cite }[] {
  const GDACS = COUNTRY_STATUS_SOURCES.gdacs;
  const USGS = { label: "US Geological Survey — significant earthquakes (public domain)", url: "https://earthquake.usgs.gov/earthquakes/map/" };
  const since = new Date(now.getTime() - 30 * 864e5).toISOString();
  if (live.events)
    return live.events
      .filter((e) => (e.source === "gdacs" || e.source === "usgs") && e.happened_at >= since && (tag === "world" || e.places.includes(tag)))
      .sort((a, b) => (stepOf(b.level) ?? 0) - (stepOf(a.level) ?? 0) || b.happened_at.localeCompare(a.happened_at))
      .map((e) => {
        const many = e.places.filter((p) => p.startsWith("c:")).length;
        // GDACS names every country a drought touches in its title, a list a reader need not read twice.
        const what = many > 3 ? `${e.kind} across ${many} countries` : e.title;
        return {
          fact: { id: e.id, text: `${what}${e.level ? `: ${/^PAGER/.test(e.level) ? `${e.level.slice(6).toLowerCase()} on PAGER, its scale of likely loss` : e.level.toLowerCase()}` : ""}${e.summary ? `. ${areas(e.summary).replace(/ · since (\d{4}-\d{2}-\d{2})/, (_, d) => `, since ${dayOf(d)}`)}` : ""}`, when: dayOf(e.happened_at), by: e.source === "gdacs" ? "GDACS" : "US Geological Survey", url: e.source_url, level: stepOf(e.level), badge: e.source === "gdacs" ? (e.level ?? undefined) : undefined },
          from: e.source === "gdacs" ? GDACS : USGS,
        };
      });
  if (tag === "world" || !tag.startsWith("c:")) return [];
  return (COUNTRY_STATUS[tag.slice(2)]?.hazards ?? []).map((h) => ({
    fact: { id: h.url, text: `${h.among && h.among > 3 ? `${h.kind} across ${h.among} countries` : (h.name ?? h.kind)}: ${h.alert.toLowerCase()} alert${h.said ? `. ${areas(h.said)}` : ""}`, when: `${dayOf(h.from)} to ${dayOf(h.to)}`, by: "GDACS", url: h.url, level: h.alert === "Red" ? 4 : 3, badge: `${h.alert} alert` },
    from: GDACS,
  }));
}

/** An index's figure as a fact: its value on its scale and its place among those scored. */
function indexFact(code: string, id: IndexId, now: Date, says: (v: string) => string): { fact: Fact; from: Cite } | null {
  const f = COUNTRY_INDEXES[code]?.[id];
  const def = INDEX_DEFS.find((d) => d.id === id);
  if (!f || !def) return null;
  const place = f.rank ?? f.place;
  return {
    fact: { id: `index-${id}`, text: `${says(dp(f.v, def.scale?.[1] === 1 ? 3 : 1))}${place && f.of ? `, ${ordinal(place)} of ${f.of}` : ""}`, when: String(f.y), by: def.by, url: def.source.url, old: isOld(f.y, now) },
    from: def.source,
  };
}
const ordinal = (v: number) => {
  const t = v % 100;
  return `${n(v)}${t > 10 && t < 14 ? "th" : (["th", "st", "nd", "rd"][v % 10] ?? "th")}`;
};

/** A headline as a fact: the outlet's words, its name and its link, and nothing of the story. */
const headline = (r: NewsRow): Fact => ({ id: r.url, text: `“${r.title}”`, when: dayOf(r.published_at), by: r.outlet, url: r.url });
/** Whether a headline names this place and no other: the surest sign that it is about it. A state's is also tagged with the country. */
const alone = (r: NewsRow, tag: string) => r.places.filter((p) => p !== tag && !(tag.startsWith("s:") && p === "c:US")).length === 0;

const distinct = (rows: NewsRow[]) => {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const t = r.title.toLowerCase().replace(/\s+/g, " ").trim();
    return seen.has(t) ? false : (seen.add(t), true);
  });
};

/** The newest entries of the year's record on each subject, and the newest headline on it that is about the place alone. */
function told(c: Collector, live: LiveRead, code: string | null, tag: string, subjects: { on: Told; to: SubjectId }[], each = 3) {
  const page = code ? COUNTRY_YEAR_PAGES[code] : undefined;
  for (const { on, to } of subjects) {
    const mine = (live.year?.e ?? []).filter(([, text]) => subjectOf(text) === on).slice(0, each);
    for (const [day, text, outlet, url] of mine)
      c.add(
        to,
        { id: `${day}-${url}`, text, when: dayOf(day), by: `${outlet}, in the year's record`, url },
        page && {
          label: `Wikipedia — ${page.title} (revision ${page.revid}; ${COUNTRY_YEAR_LICENCE.label}), whose dated entries each cite the report linked beside them`,
          url: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(page.title.replace(/ /g, "_"))}&oldid=${page.revid}`,
        },
      );
    const news = (live.news ?? []).find((r) => alone(r, tag) && subjectOf(r.title) === on);
    if (news) c.add(to, headline(news), NEWS_CITE);
  }
}

/** The newest headlines, those about the place alone first; and beside the first, how many there were this week and the week before. */
function newsFacts(c: Collector, live: LiveRead, tag: string | null) {
  const rows = distinct(live.news ?? []);
  const first = tag ? rows.filter((r) => alone(r, tag)) : rows;
  const list = [...first, ...rows.filter((x) => !first.includes(x))].slice(0, 6);
  const [now, before] = live.week ?? [];
  const count: Trend | undefined =
    now === undefined || before === undefined
      ? undefined
      : { dir: now === before ? "same" : now > before ? "up" : "down", said: `${now ? n(now) : "no"} headline${now === 1 ? "" : "s"} this week, ${before ? n(before) : "none"} the week before`, good: null };
  list.forEach((r, i) => c.add("news", i === 0 ? { ...headline(r), trend: count } : headline(r), NEWS_CITE));
}

/** A measured year's figure, the live one where it is newer than the series, against the year before. */
function yearly(id: string, says: (v: string) => string, s: { y: number; v: number; was?: { y: number; v: number } } | null, up: boolean | null, by: { by: string; url: string }, now: Date, digits = 1): Fact | null {
  if (!s) return null;
  const f = (v: number) => pct(v, digits);
  return { id, text: says(f(s.v)), when: String(s.y), ...by, trend: s.was ? trendOf(s.v, s.was.v, f, String(s.was.y), up) : undefined, old: isOld(s.y, now) };
}

/** A country's figure as its window shows it: the one the site was built with, or the live refresh's where that is of a later year or a revision of the same one. */
const BY_CODE = new Map(countriesData.map((x) => [x.code, x]));
function measured(code: string, field: "gdpGrowth" | "inflationRate" | "unemploymentRate" | "lifeExpectancy") {
  const held = COUNTRY_INDICATORS[code]?.[field];
  const c = BY_CODE.get(code) as unknown as Record<string, unknown> | undefined;
  const cited = (c?.sources as Record<string, { label: string } | undefined> | undefined)?.[field]?.label;
  const y = /^World Bank\b.*, (\d{4})$/.exec(cited ?? "")?.[1];
  const v = c?.[field];
  if (y && typeof v === "number" && Number.isFinite(v) && (!held || y >= held.y)) return { v, y, s: undefined };
  return held;
}

const IMF = PROJECTION_SOURCES.weo;
const WEO_BY_CODE = new Map(WEO_COUNTRIES.flatMap((c) => (c.code ? [[c.code, c] as const] : [])));
const WDI: Cite = { label: ECONOMY_MARKETS_SOURCE.label, url: ECONOMY_MARKETS_SOURCE.url };
const WDI_IDS = ECONOMY_MARKETS_SOURCE.indicators as Record<string, string>;
const IMF_BY = { by: `IMF, World Economic Outlook, ${IMF.edition}`, url: IMF.url };

/** Growth, prices and jobs, from the World Bank's series; and the IMF's projection of this year, named as one. */
function economyFacts(c: Collector, code: string, iso3: string | undefined, to: { growth: SubjectId; prices: SubjectId; jobs: SubjectId }, now: Date) {
  const m = iso3 ? ECONOMY_MARKETS[iso3] : undefined;
  const weo = WEO_BY_CODE.get(code);
  const one = (key: "growth" | "inflation" | "unemployment", field: "gdpGrowth" | "inflationRate" | "unemploymentRate", says: (v: string) => string, up: boolean | null, subject: SubjectId) => {
    let s = latest(m?.[key]);
    let by = WB(WDI_IDS[key], code);
    let from: Cite = WDI;
    const held = measured(code, field);
    // Where the Bank has no series, the body the site takes the figure from.
    // And where the Bank has revised the year since its series was read, its new figure - with no year before it, since that
    // may have been revised too.
    const revised = !!held && !held.s && !!s && Number(held.y) === s.y && Math.abs(held.v - s.v) > 0.06 && Math.abs(held.v - s.v) > Math.abs(s.v) * 0.006;
    if (held && (!s || Number(held.y) > s.y || revised) && Number.isFinite(Number(held.y))) {
      s = { y: Number(held.y), v: held.v, was: s && s.y === Number(held.y) - 1 ? { y: s.y, v: s.v } : undefined };
      if (held.s) {
        const alt = COUNTRY_INDICATOR_FALLBACKS[held.s];
        by = { by: alt.label.split(" — ")[0].split(",")[0], url: alt.url };
        from = alt;
      } else from = COUNTRY_INDICATORS_SOURCE;
    }
    const imf = ofPoints(weo?.[key], IMF.firstProjected - 1);
    // The figure the IMF's later year stands before is told after it: the two bodies can be far apart.
    const before = imf && s && imf.y > s.y ? { s, by, from } : null;
    if (imf && (!s || imf.y > s.y)) [s, by, from] = [imf, { ...IMF_BY, by: "IMF, World Economic Outlook, which may be its estimate" }, IMF];
    const f = yearly(`year-${key}`, says, s, up, by, now);
    if (f) c.add(subject, f, from);
    const g = before && yearly(`before-${key}`, says, before.s, up, before.by, now);
    if (g) c.add(subject, g, before.from);
  };
  one("growth", "gdpGrowth", (v) => (v.startsWith("-") ? `The economy shrank by ${v.slice(1)}` : `The economy grew by ${v}`), true, to.growth);
  one("inflation", "inflationRate", (v) => (v.startsWith("-") ? `Prices fell by ${v.slice(1)}` : `Prices rose by ${v}`), null, to.prices);
  one("unemployment", "unemploymentRate", (v) => `${v} of the labour force is out of work`, false, to.jobs);
  const year = now.getUTCFullYear();
  const said = (id: string, pts: Point[] | undefined, says: (v: string) => string, subject: SubjectId) => {
    const p = pts?.find(([y]) => y === year);
    if (p && year >= IMF.firstProjected) c.add(subject, { id, text: says(pct(p[1])), when: `for ${year}, a projection`, ...IMF_BY }, IMF);
  };
  said("imf-growth", weo?.growth, (v) => (v.startsWith("-") ? `Projected to shrink by ${v.slice(1)} this year` : `Projected to grow by ${v} this year`), to.growth);
  said("imf-inflation", weo?.inflation, (v) => (v.startsWith("-") ? `Prices projected to fall by ${v.slice(1)} this year` : `Prices projected to rise by ${v} this year`), to.prices);
  said("imf-jobs", weo?.unemployment, (v) => `Unemployment projected at ${v} this year`, to.jobs);
}

/** UN appeals running today, the largest first. */
const appealsNow = (now: Date) => {
  const today = now.toISOString().slice(0, 10);
  return HUMANITARIAN_PLANS.filter((p) => p.from <= today && p.to >= today).sort((a, b) => (b.needs ?? 0) - (a.needs ?? 0));
};

/** The next national vote on record, within a year. */
function electionFact(code: string | null, now: Date): { fact: Fact; from: Cite } | null {
  const today = now.toISOString().slice(0, 10);
  const to = new Date(now.getTime() + 366 * 864e5).toISOString().slice(0, 10);
  const e = CIVIC_ELECTIONS.filter((x) => x.level === "National" && x.date >= today && x.date <= to && (!code || x.cc === code)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!e?.sources.length) return null;
  return { fact: { id: e.id, text: `Next national vote on record: ${e.name}`, when: dayOf(e.date), by: e.sources[0].label.split(/ [—-] /)[0], url: e.sources[0].url }, from: e.sources[0] };
}

/** US presidential documents, newest first, as the Federal Register publishes them. */
function federal(live: LiveRead): { fact: Fact; from: Cite }[] {
  const from = { label: "Federal Register — presidential documents (public domain)", url: "https://www.federalregister.gov/presidential-documents" };
  return (live.events ?? [])
    .filter((e) => e.source === "federal-register")
    .slice(0, 3)
    .map((e) => ({ fact: { id: e.id, text: `${e.kind.replace(/^US (.)/, (_, x: string) => x.toUpperCase())}: ${e.title}`, when: dayOf(e.happened_at), by: "Federal Register", url: e.source_url }, from }));
}

// ── A country ───────────────────────────────────────────────────────────────

const SEVEN: SubjectId[] = ["safety", "politics", "law", "economy", "people", "climate", "news"];

export function ofCountry(code: string, name: string, live: LiveRead, now: Date): Gathered {
  const land = inSentence(name);
  const c = collector(SEVEN, {
    safety: `No body the site reads has published on the safety of ${land}.`,
    politics: `No dated record of politics in ${land} this year, and no national vote on record.`,
    law: `No body publishes a feed of new laws for every country, and nothing on law or the courts in ${land} is on record this year.`,
    economy: `Neither the World Bank nor the IMF publishes figures for ${land}.`,
    climate: `No disaster alert or significant earthquake in ${land} in the last thirty days.`,
    news: live.news === null ? "The headlines could not be read just now." : `No headline of the last fourteen days names ${land}, among the outlets the site reads. That is a count of its coverage here, not a sign that nothing is happening.`,
  });
  const sec = PUBLIC_SECURITY[code];

  // Safety.
  const month = conflictFact(code, live);
  if (month) c.add("safety", month, UCDP);
  for (const a of adviceFacts(code, live)) c.add("safety", a.fact, a.from);
  if (sec?.conflict) {
    const dead = sec.conflict.stateBased + sec.conflict.nonState + sec.conflict.oneSided;
    if (dead > 0) c.add("safety", { id: "ucdp-year", text: `${n(dead)} people killed in armed conflict in the year${sec.conflict.oneSided ? `, ${n(sec.conflict.oneSided)} of them in violence against civilians` : ""}`, when: String(sec.conflict.y), by: "Uppsala Conflict Data Program", url: PUBLIC_SECURITY_SOURCES.ucdp.url, old: isOld(sec.conflict.y, now) }, PUBLIC_SECURITY_SOURCES.ucdp);
  }
  const stable = indexFact(code, "stability", now, (v) => `Political stability and absence of violence scored ${v} of 100`);

  // The climate's alerts now, before the year's record of its disasters.
  for (const h of hazardFacts(`c:${code}`, live, now).slice(0, 4)) c.add("climate", h.fact, h.from);

  // Politics and law, from the year's record and the headlines; then what is measured of them.
  if (code === "US") for (const d of federal(live)) c.add("law", d.fact, d.from);
  told(c, live, code, `c:${code}`, [{ on: "safety", to: "safety" }, { on: "politics", to: "politics" }, { on: "law", to: "law" }, { on: "climate", to: "climate" }]);
  if (stable) c.add("safety", stable.fact, stable.from);
  if (code === "US") {
    const next = upcomingCivicDates(now)[0];
    if (next) c.add("politics", { id: next.id, text: `${next.short}. ${next.what}`, when: civicDay(next.date), by: next.law.label, url: next.law.url }, next.law);
  }
  const vote = electionFact(code, now);
  if (vote) c.add("politics", vote.fact, vote.from);
  const regime = REGIMES[code];
  if (regime) c.add("politics", { id: "regime", text: `Classed as ${/^[aeiou]/i.test(REGIME_TYPES[regime[0]].name) ? "an" : "a"} ${REGIME_TYPES[regime[0]].name.toLowerCase()}: ${REGIME_TYPES[regime[0]].said.toLowerCase()}`, when: String(regime[1]), by: "V-Dem, via Our World in Data", url: REGIME_SOURCE.url, old: isOld(regime[1], now) }, REGIME_SOURCE);
  const voice = indexFact(code, "voice", now, (v) => `Voice and accountability scored ${v} of 100`);
  if (voice) c.add("politics", voice.fact, voice.from);
  const rule = indexFact(code, "ruleOfLaw", now, (v) => `Rule of law scored ${v} of 100`);
  if (rule) c.add("law", rule.fact, rule.from);

  // The economy.
  const eco = economyForCountry({ code, name });
  economyFacts(c, code, (eco && ECONOMY_ISO3[eco.id]) ?? WEO_BY_CODE.get(code)?.iso3, { growth: "economy", prices: "economy", jobs: "economy" }, now);
  told(c, live, code, `c:${code}`, [{ on: "economy", to: "economy" }], 2);

  // Its people.
  for (const p of appealsNow(now).filter((x) => x.countries.includes(code)))
    c.add("people", { id: `fts-${p.id}`, text: `${p.needs ? `The UN is asking for ${money(p.needs)}` : "A UN appeal is running"}: ${p.name}${p.countries.length > 1 ? `, across ${p.countries.length} countries` : ""}`, when: `runs to ${dayOf(p.to)}`, by: "UN OCHA, Financial Tracking Service", url: planUrl(p.id) }, HUMANITARIAN_PLANS_SOURCE);
  const notice = (h: NonNullable<(typeof COUNTRY_STATUS)[string]["health"]>[number]) =>
    c.add("people", { id: h.url, text: `US health notice, level ${h.level} of 4: ${h.title}${h.among && h.among > 1 ? `, for ${h.among} countries` : ""}`, when: `issued ${dayOf(h.issued)}`, by: "US CDC", url: h.url, level: h.level, badge: `Health notice, level ${h.level}` }, COUNTRY_STATUS_SOURCES.cdc);
  const notices = COUNTRY_STATUS[code]?.health ?? [];
  notices.filter((h) => !h.among || h.among === 1).forEach(notice);
  for (const e of (live.events ?? []).filter((x) => x.source === "cdc" && x.happened_at.slice(0, 10) > COUNTRY_STATUS_RETRIEVED))
    c.add("people", { id: e.source_url, text: `US health notice: ${e.title}`, when: `issued ${dayOf(e.happened_at)}`, by: "US CDC", url: e.source_url, level: stepOf(e.level) }, COUNTRY_STATUS_SOURCES.cdc);
  const life = measured(code, "lifeExpectancy");
  if (life) {
    const alt = life.s ? COUNTRY_INDICATOR_FALLBACKS[life.s] : null;
    c.add("people", { id: "life", text: `People live ${dp(life.v)} years on average`, when: life.y, ...(alt ? { by: alt.label.split(" — ")[0], url: alt.url } : WB("SP.DYN.LE00.IN", code)), old: isOld(Number(life.y), now) }, alt ?? COUNTRY_INDICATORS_SOURCE);
  }
  told(c, live, code, `c:${code}`, [{ on: "people", to: "people" }], 2);
  if (sec?.refugeesFrom && sec.refugeesFrom.v > 0) c.add("people", { id: "refugees-from", text: `${n(sec.refugeesFrom.v)} refugees have left ${land}`, when: String(sec.refugeesFrom.y), by: "UNHCR, via the World Bank", url: "https://data.worldbank.org/indicator/SM.POP.RHCR.EO", old: isOld(sec.refugeesFrom.y, now) }, PUBLIC_SECURITY_SOURCES.unhcr);
  if (sec?.refugeesHosted && sec.refugeesHosted.v > 0) c.add("people", { id: "refugees-in", text: `${land[0].toUpperCase()}${land.slice(1)} hosts ${n(sec.refugeesHosted.v)} refugees`, when: String(sec.refugeesHosted.y), by: "UNHCR, via the World Bank", url: "https://data.worldbank.org/indicator/SM.POP.RHCR.EA", old: isOld(sec.refugeesHosted.y, now) }, PUBLIC_SECURITY_SOURCES.unhcr);
  notices.filter((h) => h.among && h.among > 1).forEach(notice);
  const hdi = indexFact(code, "hdi", now, (v) => `Human Development Index of ${v}`);
  if (hdi) c.add("people", hdi.fact, hdi.from);

  // The climate, as measured.
  const air = AIR_QUALITY[code];
  if (air) c.add("climate", { id: "air", text: `Fine particles in the air averaged ${dp(air.pm25)} micrograms a cubic metre`, when: air.year, by: "World Bank", url: `${AIR_QUALITY_SOURCE.url}?locations=${code}`, old: isOld(Number(air.year), now) }, AIR_QUALITY_SOURCE);
  const moved = DISASTER_DISPLACED.byCountry[code];
  if (moved) c.add("climate", { id: "displaced", text: `Disasters made people leave their homes ${n(moved)} time${moved === 1 ? "" : "s"} in the year`, when: String(DISASTER_DISPLACED.year), by: "Internal Displacement Monitoring Centre, via the World Bank", url: CLIMATE_WATCH_SOURCES.displaced.url, old: isOld(DISASTER_DISPLACED.year, now) }, CLIMATE_WATCH_SOURCES.displaced);

  newsFacts(c, live, `c:${code}`);
  return c.done();
}

// ── A US state ──────────────────────────────────────────────────────────────

const PARTY_WORD: Record<string, string> = { Democrat: "Democratic" };

export function ofState(state: USState, live: LiveRead, now: Date): Gathered {
  const { id, name } = state;
  const abbr = id.toUpperCase();
  const built = STATE_INDICATORS[id];
  const c = collector(SEVEN, {
    climate: `No disaster alert or significant earthquake in ${name} in the last thirty days.`,
    news: live.news === null ? "The headlines could not be read just now." : `No headline of the last fourteen days names ${name}, among the outlets the site reads. That is a count of its coverage here, not a sign that nothing is happening.`,
  });

  // Safety.
  const h = STATE_HOMICIDE[name];
  const cdc = STATE_HEALTH_SAFETY_SOURCES.homicide;
  if (h !== undefined) c.add("safety", { id: "homicide", text: `${dp(h)} deaths by homicide to 100,000 residents`, when: String(cdc.year), by: "US CDC", url: cdc.url, old: isOld(cdc.year, now) }, cdc);

  // Politics: who was elected, who governs, what is voted on next.
  const office = STATE_OFFICES[id];
  const call = live.calls?.governor[abbr];
  if (call && now.getTime() < Date.UTC(2027, 1, 1))
    c.add(
      "politics",
      { id: "elected", text: `${call.winner} (${PARTY_NAME[call.party] ?? call.party}) won the 2026 election for governor`, when: "3 November 2026", by: "News organisations' calls, as two of Wikipedia's records agree", url: `https://en.wikipedia.org/wiki/${encodeURIComponent((call.article ?? `2026 ${name} gubernatorial election`).replace(/ /g, "_"))}` },
      { label: "Wikipedia — the 2026 elections' articles, kept only where two of their records agree on the winner", url: "https://en.wikipedia.org/wiki/2026_United_States_gubernatorial_elections" },
    );
  if (state.governor)
    c.add(
      "politics",
      { id: "governor", text: `${state.governor} (${PARTY_WORD[state.party] ?? state.party}) is governor${office && office.governor.name === state.governor ? `; the term ends in ${office.governor.termEnds}` : ""}`, when: `as of ${dayOf(STATE_OFFICES_SOURCES.retrieved)}`, by: office?.governor.nga ? "National Governors Association" : "Wikidata", url: office?.governor.nga ?? STATE_SOURCES.governors.url },
      STATE_OFFICES_SOURCES.governors,
    );
  for (const e of (live.upcoming ?? []).filter((x) => x.area === id && x.source === "wikidata").slice(0, 2))
    c.add("politics", { id: e.id, text: `Voting next: ${e.title}`, when: dayOf(e.event_date), by: "Wikidata", url: e.source_url }, { label: "Wikidata — dated elections (CC0)", url: "https://www.wikidata.org/" });

  for (const x of hazardFacts(`s:${id}`, live, now).slice(0, 4)) c.add("climate", x.fact, x.from);

  // Law: what is reported of it, then what the state's own law sets now.
  told(c, live, null, `s:${id}`, [{ on: "law", to: "law" }, { on: "politics", to: "politics" }, { on: "safety", to: "safety" }, { on: "climate", to: "climate" }]);
  if (built) {
    const wage = built.minimumWage;
    if (wage.v > 0) c.add("law", { id: "wage", text: `The minimum wage is $${wage.v.toFixed(2)} an hour`, when: `as of ${/^[A-Z][a-z]+ \d+, \d{4}$/.test(String(wage.y)) ? dayOf(new Date(`${wage.y} 12:00 UTC`).toISOString()) : wage.y}`, by: "US Department of Labor", url: STATE_SOURCES.dol.url }, STATE_SOURCES.dol);
    const tax = STATE_TAX_SOURCES[id];
    if (tax) c.add("law", { id: "tax", text: state.stateTaxRate > 0 ? `The top rate of state income tax is ${taxed(state.stateTaxRate)}, and the state sales tax ${taxed(state.salesTaxRate)}` : `The state taxes no wages, and its sales tax is ${taxed(state.salesTaxRate)}`, when: String(built.stateTaxRate.y), by: tax.income.label.split(" — ")[0], url: tax.income.url }, tax.income);
  }

  // The economy: the month's jobs, then what power costs, then the year's figures.
  const jobs = built?.unemploymentRate;
  if (Number.isFinite(state.unemploymentRate)) {
    const period = state.figureYears?.unemploymentRate ?? jobs?.y ?? "";
    // The live month against the one the site was built with, where they are two months.
    const was = jobs && String(jobs.y).replace(/ \(.*/, "") !== period.replace(/ \(.*/, "") ? jobs : null;
    c.add("economy", { id: "bls", text: `${pct(state.unemploymentRate)} of the labour force is out of work`, when: period, by: "US Bureau of Labor Statistics", url: STATE_SOURCES.bls.url, trend: was ? trendOf(state.unemploymentRate, was.v, pct, String(was.y).replace(/ \(.*/, ""), false) : undefined }, STATE_SOURCES.bls);
  }
  const power = EIA_ELECTRICITY[abbr]?.month;
  const [home, homeWas] = [power?.[0]?.[0], power?.[1]?.[0]];
  if (home) c.add("economy", { id: "eia", text: `Homes pay ${dp(home, 2)} cents for a kilowatt-hour of electricity`, when: EIA_ELECTRICITY_PERIODS.month[0], by: "US Energy Information Administration", url: ENERGY_PRICE_SOURCES.eiaElectricity[0].url, trend: homeWas ? trendOf(home, homeWas, (v) => `${dp(v, 2)} cents`, EIA_ELECTRICITY_PERIODS.month[1], null) : undefined }, ENERGY_PRICE_SOURCES.eiaElectricity[0]);
  if (built?.medianIncome) c.add("economy", { id: "income", text: `The middle household takes in $${n(built.medianIncome.v)} a year`, when: String(built.medianIncome.y), by: "US Census Bureau", url: STATE_SOURCES.acs.url, old: isOld(Number(built.medianIncome.y), now) }, STATE_SOURCES.acs);

  told(c, live, null, `s:${id}`, [{ on: "economy", to: "economy" }]);

  // Its people.
  const poor = built?.poverty.groups.find((g) => /^Below/.test(g.label));
  if (poor) c.add("people", { id: "poverty", text: `${pct(poor.pct)} of people live below the poverty line`, when: built.poverty.y, by: "US Census Bureau", url: STATE_SOURCES.acs.url, old: isOld(Number(built.poverty.y), now) }, STATE_SOURCES.acs);
  if (built?.population) c.add("people", { id: "population", text: `${n(built.population.v)} people live here`, when: String(built.population.y), by: "US Census Bureau", url: STATE_SOURCES.population.url }, STATE_SOURCES.population);
  const years = STATE_LIFE_EXPECTANCY[name];
  const life = STATE_HEALTH_SAFETY_SOURCES.life;
  if (years) c.add("people", { id: "life", text: `People live ${dp(years)} years on average`, when: String(life.year), by: "US CDC", url: life.url, old: isOld(life.year, now) }, life);

  told(c, live, null, `s:${id}`, [{ on: "people", to: "people" }]);

  newsFacts(c, live, `s:${id}`);
  return c.done();
}

/**
 * A state's status with the country's facts put under its own, each marked as the country's: a national warning or a
 * presidential document holds in every state, and a state with nothing of its own on a subject still says what holds there.
 */
export function withParent(own: Gathered, parent: Gathered, whose: string): Gathered {
  const holds: Partial<Record<SubjectId, (f: Fact) => boolean>> = {
    safety: (f) => f.id === "uk",
    law: (f) => f.by === "Federal Register",
    economy: (f) => f.id === "year-growth" || f.id === "year-inflation",
    climate: (f) => f.by === "GDACS" || f.id === "air",
  };
  const rows = own.rows.map((r) => {
    const f = holds[r.id];
    const from = f ? (parent.rows.find((p) => p.id === r.id)?.facts ?? []).filter(f).slice(0, 2) : [];
    return { ...r, facts: [...r.facts, ...from.map((x) => ({ ...x, id: `parent-${x.id}`, whose }))] };
  });
  return { rows, sources: [...own.sources, ...parent.sources.filter((s) => !own.sources.some((x) => x.label === s.label))] };
}

// ── An economy ──────────────────────────────────────────────────────────────

const ECONOMIC: SubjectId[] = ["growth", "prices", "jobs", "finances", "trade", "currency", "news"];

/** What a currency buys in dollars today against a year ago; for the dollar itself, in euros. */
function rateFact(code: string, currency: string, live: LiveRead, now: Date): { fact: Fact; from: Cite } | null {
  const against = code === "USD" ? "EUR" : "USD";
  const mine = live.rates?.get(code);
  const usd = live.rates?.get("USD");
  // One of the currency in the other: through the euro, which both are set against.
  const pts: EcbPoint[] =
    code === "USD" ? (usd ?? []).map(([d, v]) => [d, 1 / v]) : code === "EUR" ? (usd ?? []) : (mine ?? []).flatMap(([d, v]): EcbPoint[] => {
      const u = usd?.find((x) => x[0] === d);
      return u ? [[d, u[1] / v]] : [];
    });
  const last = pts[pts.length - 1];
  if (last) {
    const yearAgo = new Date(Date.parse(last[0]) - 365 * 864e5).toISOString().slice(0, 10);
    const then = pts.filter(([d]) => d <= yearAgo).pop();
    const sig = (v: number) => v.toLocaleString("en-US", { maximumSignificantDigits: 4 });
    const moved = then ? (last[1] / then[1] - 1) * 100 : null;
    // A currency worth little is told the other way up: what one dollar buys.
    const small = last[1] < 0.1;
    return {
      fact: {
        id: "ecb",
        text: small ? `One ${against === "USD" ? "US dollar" : "euro"} buys ${sig(1 / last[1])} ${code}` : `One ${currency} buys ${sig(last[1])} ${against === "USD" ? "US dollars" : "euros"}`,
        when: dayOf(last[0]),
        by: "European Central Bank reference rate",
        url: ECB_SOURCE.url,
        trend: moved === null ? undefined : Math.abs(moved) < 0.05 ? { dir: "same", said: `worth the same as on ${dayOf(then![0])}`, good: null } : { dir: moved > 0 ? "up" : "down", said: `worth ${Math.abs(moved).toFixed(1)}% ${moved > 0 ? "more" : "less"} than on ${dayOf(then![0])}, worked out here`, good: null },
      },
      from: ECB_SOURCE,
    };
  }
  const fx = FX_RATES[code];
  const few = (v: number) => v.toLocaleString("en-US", { maximumSignificantDigits: 5 });
  if (!fx || fx.source === "base") {
    const y = ofPoints(live.yearRates ?? undefined);
    if (!y || code === "USD") return null;
    const moved = y.was ? (y.was.v / y.v - 1) * 100 : null;
    const from = { label: "World Bank — official exchange rate, local currency units per US$, period average (PA.NUS.FCRF)", url: "https://data.worldbank.org/indicator/PA.NUS.FCRF" };
    return {
      fact: { id: "fcrf", text: `One US dollar bought ${few(y.v)} ${code} on average over the year`, when: String(y.y), by: "World Bank", url: from.url, old: isOld(y.y, now), trend: moved === null ? undefined : Math.abs(moved) < 0.05 ? { dir: "same", said: `worth the same as in ${y.y - 1}`, good: null } : { dir: moved > 0 ? "up" : "down", said: `worth ${Math.abs(moved).toFixed(1)}% ${moved > 0 ? "more" : "less"} than in ${y.y - 1}, worked out here`, good: null } },
      from,
    };
  }
  const src = FX_SOURCES[fx.source];
  return { fact: { id: "fx", text: `One US dollar buys ${few(fx.perUsd)} ${code}`, when: dayOf(fx.date), by: src.name, url: src.url }, from: { label: src.name, url: src.url } };
}

export function ofEconomy(e: Economy, live: LiveRead, now: Date): Gathered {
  const code = e.iso2 ?? CODE_OF_ECONOMY[e.id];
  const land = inSentence(e.name);
  const c = collector(ECONOMIC, {
    growth: "No growth figure is published for this economy.",
    prices: "No inflation figure is published for this economy.",
    jobs: "No unemployment rate is published for this economy.",
    finances: "The IMF publishes no debt or budget figures for this economy.",
    trade: "The IMF publishes no current account for this economy.",
    currency: live.asking ? "Asking for the latest official rate…" : "No official exchange rate is held for this currency.",
    news: !code ? "Headlines are matched to countries and states, not to groups of them." : live.news === null ? "The headlines could not be read just now." : `No headline on the economy of the last fourteen days names ${land}, among the outlets the site reads.`,
  });
  if (code) economyFacts(c, code, ECONOMY_ISO3[e.id], { growth: "growth", prices: "prices", jobs: "jobs" }, now);
  else {
    // A group of countries, or a region: the World Bank's and IMF's figures for it, as its card gives them.
    const cited = ECONOMY_FIGURE_SOURCES[e.id];
    const own = (field: "gdpGrowthRate" | "inflationRate" | "unemploymentRate", id: SubjectId, says: (v: string) => string, up: boolean | null, t?: "growth" | "inflation") => {
      const v = e[field];
      const from = cited?.[field];
      const y = Number(from?.year ?? e.figureYears?.[field]);
      if (!Number.isFinite(v) || !from || !Number.isFinite(y)) return;
      const was = t && e.trends.find((x) => Number(x.year) === y - 1)?.[t];
      c.add(id, { id: field, text: says(pct(v)), when: String(y), by: from.label.split(" — ")[0], url: from.url, trend: typeof was === "number" ? trendOf(v, was, pct, String(y - 1), up) : undefined, old: isOld(y, now) }, from);
    };
    own("gdpGrowthRate", "growth", (v) => (v.startsWith("-") ? `The economy shrank by ${v.slice(1)}` : `The economy grew by ${v}`), true, "growth");
    own("inflationRate", "prices", (v) => (v.startsWith("-") ? `Prices fell by ${v.slice(1)}` : `Prices rose by ${v}`), null, "inflation");
    own("unemploymentRate", "jobs", (v) => `${v} of the labour force is out of work`, false);
  }
  // Public finances and the current account: the last year that is not a projection, then this year's projection, named as one.
  const d = ECONOMY_DETAILS[e.id];
  const first = ECONOMY_DETAILS_SOURCES.firstProjected;
  const year = now.getUTCFullYear();
  const weo = ECONOMY_DETAILS_SOURCES.weo;
  const by = { by: "IMF, World Economic Outlook", url: weo.url };
  const both = (id: SubjectId, key: "debt" | "balance" | "currentAccount", says: (v: string) => string, then: (v: string) => string, up: boolean | null) => {
    const s = latest(d?.[key], first - 1);
    const f = yearly(key, says, s, up, by, now);
    if (f) c.add(id, key !== "debt" && s?.was ? { ...f, trend: balanceTrend(s.v, s.was.v, String(s.was.y)) } : f, weo);
    const p = latest(d?.[key], year);
    if (p && p.y === year && year >= first) c.add(id, { id: `${key}-now`, text: then(pct(p.v)), when: `for ${year}, a projection`, ...by }, weo);
  };
  both("finances", "debt", (v) => `The government owes ${v} of a year's GDP`, (v) => `Government debt projected at ${v} of GDP this year`, null);
  both("finances", "balance", (v) => (v.startsWith("-") ? `The government spent more than it took in, by ${v.slice(1)} of GDP` : `The government took in more than it spent, by ${v} of GDP`), (v) => (v.startsWith("-") ? `A deficit of ${v.slice(1)} of GDP projected this year` : `A surplus of ${v} of GDP projected this year`), null);
  both("trade", "currentAccount", (v) => (v.startsWith("-") ? `The current account was in deficit, by ${v.slice(1)} of GDP` : `The current account was in surplus, by ${v} of GDP`), (v) => (v.startsWith("-") ? `A current account deficit of ${v.slice(1)} of GDP projected this year` : `A current account surplus of ${v} of GDP projected this year`), null);
  const tariff = yearly("tariff", (v) => `Imports are taxed at ${v} on average, weighted by what is bought`, latest(d?.tariff), null, WB("TM.TAX.MRCH.WM.AR.ZS", code ?? ""), now);
  if (tariff) c.add("trade", tariff, ECONOMY_DETAILS_SOURCES.tariffs);
  const rate = !live.asking && /^[A-Z]{3}$/.test(e.currencyCode) ? rateFact(e.currencyCode, e.currencyName, live, now) : null;
  if (rate) c.add("currency", rate.fact, rate.from);
  if (code) newsFacts(c, live, `c:${code}`);
  return c.done();
}

// ── The world ───────────────────────────────────────────────────────────────

/** One of the world's figures as a fact: its latest year against the one before. */
function worldFact(id: string, says: (v: string) => string, f: (v: number) => string, now: Date, up?: boolean | null): { fact: Fact; from: Cite } | null {
  const w = WORLD[id];
  const s = ofPoints(w?.series as Point[]);
  if (!w || !s) return null;
  // A share is told to the places it is held in: rounded again, 2.949 held as 2.95 would be told as 3.0.
  if (f === pct) f = (v) => pct(v, w.dp);
  return { fact: { id, text: says(f(s.v)), when: String(s.y), by: w.source.label.split(" — ")[0], url: w.source.url, trend: s.was ? trendOf(s.v, s.was.v, f, String(s.was.y), up === undefined ? w.upIsGood : up) : undefined, old: isOld(s.y, now) }, from: w.source };
}
const outOf = (id: SubjectId, c: Collector, x: { fact: Fact; from: Cite } | null) => x && c.add(id, x.fact, x.from);
const people = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : n(v));

export function ofWorld(live: LiveRead, now: Date): Gathered {
  const c = collector(SEVEN, {
    climate: "No disaster alert or significant earthquake is on record in the last thirty days.",
    news: "The headlines could not be read just now.",
  });
  const month = conflictFact(null, live);
  if (month) c.add("safety", month, UCDP);
  outOf("safety", c, worldFact("conflictDeaths", (v) => `${v} people killed in armed conflicts in the year`, n, now));
  outOf("safety", c, worldFact("conflicts", (v) => `${v} armed conflicts in which a state is a side`, n, now));
  const banned = Object.values(COUNTRY_STATUS).filter((s) => s.us?.some((a) => a.level === 4)).length;
  c.add("safety", { id: "level4", text: `The US advises against any travel to ${banned} countries and territories, or parts of them: its Level 4 of 4`, when: `as read ${dayOf(COUNTRY_STATUS_RETRIEVED)}, counted here`, by: "US State Department", url: COUNTRY_STATUS_SOURCES.us.url }, COUNTRY_STATUS_SOURCES.us);
  outOf("politics", c, worldFact("democracyShare", (v) => `${v} of people live in a democracy`, pct, now));
  outOf("politics", c, worldFact("autocratizing", (v) => `${v} countries are becoming less democratic`, n, now));
  outOf("politics", c, electionFact(null, now));
  outOf("law", c, worldFact("ruleOfLaw", (v) => `The rule of law scores ${v}, where 1 is the strongest, averaged over the world's people`, (v) => v.toFixed(2), now));
  const grew = (v: string) => (v.startsWith("-") ? `The world economy shrank by ${v.slice(1)}` : `The world economy grew by ${v}`);
  outOf("economy", c, worldFact("gdpGrowth", grew, pct, now, true));
  outOf("economy", c, worldFact("inflation", (v) => `Prices rose by ${v}`, pct, now, null));
  outOf("economy", c, worldFact("unemployment", (v) => `${v} of the labour force is out of work`, pct, now));
  worldOutlook(c, "economy", now);
  outOf("people", c, worldFact("displaced", (v) => `${v} people are forced from their homes`, people, now));
  const appeals = appealsNow(now);
  if (appeals.length) c.add("people", { id: "appeals", text: `${appeals.length} UN appeals are running, asking ${money(appeals.reduce((s, p) => s + (p.needs ?? 0), 0))} between them`, when: `today, as read ${dayOf(HUMANITARIAN_PLANS_RETRIEVED)}; added up here`, by: "UN OCHA, Financial Tracking Service", url: HUMANITARIAN_PLANS_SOURCE.url }, HUMANITARIAN_PLANS_SOURCE);
  outOf("people", c, worldFact("extremePoverty", (v) => `${v} of people live in extreme poverty, on less than $3 a day`, pct, now));
  outOf("people", c, worldFact("undernourished", (v) => `${v} of people are undernourished`, pct, now));
  outOf("people", c, worldFact("lifeExpectancy", (v) => `People live ${v} years on average`, (v) => dp(v), now));
  const alerts = hazardFacts("world", live, now).filter((h) => h.fact.by === "GDACS");
  if (alerts.length)
    c.add("climate", { id: "alerts", text: `${alerts.length} disaster alert${alerts.length === 1 ? "" : "s"} at orange or red in the last thirty days`, when: "to today", by: "GDACS, counted here", url: COUNTRY_STATUS_SOURCES.gdacs.url, level: alerts[0].fact.level }, COUNTRY_STATUS_SOURCES.gdacs);
  for (const h of alerts.slice(0, 3)) c.add("climate", h.fact, h.from);
  const warm = CLIMATE_INDICATORS.find((x) => x.id === "warming");
  if (warm) c.add("climate", { id: "warming", text: `The world's surface was ${dp(warm.value, 2)} ${warm.unit} warmer than its 1951 to 1980 average${warm.decadeAgo !== null ? `; ten years before, ${dp(warm.decadeAgo, 2)}` : ""}`, when: warm.period, by: warm.source.split(" — ")[0], url: warm.url }, { label: warm.source, url: warm.url });
  const [last, before] = ENSO.seasons.slice(-2).reverse();
  if (last && before) c.add("climate", { id: "enso", text: `The Pacific is in ${ENSO.state}: ${Math.abs(last[2]).toFixed(2)} °C ${last[2] >= 0 ? "above" : "below"} its average`, when: ENSO.latest.season.replace(/^([A-Z]{3}) /, (_, s: string) => `${SEASON[s] ?? s} `), by: "US NOAA, Oceanic Niño Index", url: CLIMATE_WATCH_SOURCES.oni.url, trend: { dir: last[2] === before[2] ? "same" : last[2] > before[2] ? "up" : "down", said: last[2] === before[2] ? "the same as the season before" : `${last[2] > before[2] ? "up" : "down"} from ${before[2].toFixed(2)} °C the season before`, good: null } }, CLIMATE_WATCH_SOURCES.oni);
  newsFacts(c, live, null);
  return c.done();
}
const SEASON: Record<string, string> = { DJF: "December to February", JFM: "January to March", FMA: "February to April", MAM: "March to May", AMJ: "April to June", MJJ: "May to July", JJA: "June to August", JAS: "July to September", ASO: "August to October", SON: "September to November", OND: "October to December", NDJ: "November to January" };

/** The IMF's projection of the world's growth and prices this year, named as one. */
function worldOutlook(c: Collector, to: SubjectId | { growth: SubjectId; prices: SubjectId }, now: Date) {
  const year = now.getUTCFullYear();
  if (year < IMF.firstProjected) return;
  const g = WEO_GROUPS.world.growth?.find(([y]) => y === year);
  const p = WEO_GROUPS.world.inflation?.find(([y]) => y === year);
  const [a, b] = typeof to === "string" ? [to, to] : [to.growth, to.prices];
  if (g) c.add(a, { id: "imf-growth", text: `Projected to grow by ${pct(g[1])} this year`, when: `for ${year}, a projection`, ...IMF_BY }, IMF);
  if (p) c.add(b, { id: "imf-inflation", text: `Prices projected to rise by ${pct(p[1])} this year`, when: `for ${year}, a projection`, ...IMF_BY }, IMF);
}

export function ofWorldEconomy(live: LiveRead, now: Date): Gathered {
  const c = collector(["growth", "prices", "jobs", "finances", "trade", "energy", "news"], { news: "The headlines could not be read just now." });
  outOf("growth", c, worldFact("gdpGrowth", (v) => (v.startsWith("-") ? `The world economy shrank by ${v.slice(1)}` : `The world economy grew by ${v}`), pct, now, true));
  outOf("prices", c, worldFact("inflation", (v) => `Prices rose by ${v}`, pct, now, null));
  worldOutlook(c, { growth: "growth", prices: "prices" }, now);
  outOf("jobs", c, worldFact("unemployment", (v) => `${v} of the labour force is out of work`, pct, now));
  outOf("finances", c, worldFact("govDebt", (v) => `Governments owe ${v} of the world's GDP`, pct, now, null));
  outOf("trade", c, worldFact("trade", (v) => `Trade is worth ${v} of the world's GDP`, pct, now, null));
  for (const [name, what] of [["Crude Oil", "A barrel of Brent crude oil"], ["Natural Gas", "US natural gas, at Henry Hub,"]] as const) {
    const p = COMMODITY_PRICES[name];
    const [then, last] = p?.series.slice(-2) ?? [];
    if (!p || !last || !then) continue;
    const src = COMMODITY_PRICE_SOURCES[p.source];
    const f = (v: number) => `$${v.toFixed(2)}`;
    c.add("energy", { id: name, text: `${what} averaged ${f(last[1])}${name === "Crude Oil" ? "" : " a million British thermal units"}`, when: monthOf(last[0]), by: src.label.split(" — ")[0], url: src.url, trend: trendOf(last[1], then[1], f, monthOf(then[0]), null) }, src);
  }
  newsFacts(c, live, null);
  return c.done();
}

/** Whether the site has a record of the year for a country. */
export const hasYear = (code: string) => Boolean(COUNTRY_YEAR_PAGES[code]);
