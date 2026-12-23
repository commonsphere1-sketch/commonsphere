/**
 * Reads what a place's current status needs as its window opens - the official notices and the headlines that name it, the
 * year's record, the month's conflicts, the currency's rate - and gathers it with what the site holds (lib/placeStatus.ts).
 *
 * Every read is on its own and given eight seconds: one that fails leaves the rest standing, and the subject it was for says
 * that it could not be read, never that there is nothing. A place read in the last ten minutes is not read again.
 */
import { useEffect, useMemo, useState } from "react";
import { CONFLICT_MONTHS } from "../data/conflictMonths";
import { FX_RATES } from "../data/fxRates";
import { CODE_OF_ECONOMY } from "../data/placeIndex";
import { supabase } from "./supabase";
import { ecb } from "./ecb";
import { readCalls } from "./elections2026";
import { useLiveStatus } from "./liveFigures";
import { trueNow } from "./trueTime";
import { hasYear, ofCountry, ofEconomy, ofState, ofWorld, ofWorldEconomy, withParent, type EventRow, type Gathered, type LiveRead, type NewsRow, type StatusOf } from "./placeStatus";

const WAIT_MS = 8000;
const KEEP_MS = 10 * 60_000;
const DAY = 864e5;

/** A read given up on after eight seconds, or on any failure: null. */
const inTime = <T,>(p: PromiseLike<T | null>): Promise<T | null> =>
  Promise.race([Promise.resolve(p).catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS))]);

/** A file of the site's own. Only JSON is read: for one that is not there, the dev server answers with the page itself. */
const file = <T,>(url: string) => inTime<T>(fetch(url).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<T>) : null)));

const EVENT_COLS = "id, kind, title, summary, level, happened_at, places, source, source_url";
const NEWS_COLS = "url, title, outlet, published_at, places, topics";
const linked = (url: unknown) => typeof url === "string" && /^https:\/\//.test(url);

/** The notices that concern a place, newest first; or, with no place, the disaster alerts of the last thirty days everywhere. */
function readEvents(tag: string | null): Promise<EventRow[] | null> {
  const db = supabase;
  if (!db) return Promise.resolve(null);
  const all = db.from("place_events").select(EVENT_COLS).order("happened_at", { ascending: false }).limit(200);
  const q = tag ? all.contains("places", [tag]) : all.eq("source", "gdacs").gte("happened_at", new Date(trueNow().getTime() - 30 * DAY).toISOString());
  return inTime(q.then(({ data, error }) => (error || !data ? null : (data as EventRow[]).filter((r) => typeof r.title === "string" && linked(r.source_url)))));
}

/** The newest headlines that name a place, through one desk where one is asked for, and how many there were this week and last. */
async function readNews(tag: string | null, topic?: string): Promise<Pick<LiveRead, "news" | "week">> {
  const db = supabase;
  if (!db) return { news: null, week: null };
  const at = trueNow().getTime();
  const [week, fortnight] = [7, 14].map((d) => new Date(at - d * DAY).toISOString());
  const rows = () => {
    let q = db.from("news_items").select(NEWS_COLS);
    if (tag) q = q.contains("places", [tag]);
    if (topic) q = q.contains("topics", [topic]);
    return q;
  };
  const count = (from: string, to?: string) => {
    let q = db.from("news_items").select("url", { count: "exact", head: true }).gte("published_at", from);
    if (to) q = q.lt("published_at", to);
    if (tag) q = q.contains("places", [tag]);
    if (topic) q = q.contains("topics", [topic]);
    return inTime(q.then(({ count: c, error }) => (error ? null : c)));
  };
  const [news, now, before] = await Promise.all([
    inTime(rows().gte("published_at", fortnight).order("published_at", { ascending: false }).limit(60).then(({ data, error }) => (error || !data ? null : (data as NewsRow[]).filter((r) => typeof r.title === "string" && linked(r.url))))),
    count(week),
    count(fortnight, week),
  ]);
  return { news, week: now === null || before === null ? null : [now, before] };
}

/** A currency's rates of the past year from the ECB, where it sets one; otherwise, where the site holds none, the World Bank's yearly averages. */
async function readRates(currency: string, code: string | undefined): Promise<Pick<LiveRead, "rates" | "yearRates">> {
  if (!/^[A-Z]{3}$/.test(currency)) return {};
  const set = FX_RATES[currency]?.source;
  if (currency === "USD" || currency === "EUR" || set === "ECB") {
    const from = new Date(trueNow().getTime() - 380 * DAY).toISOString().slice(0, 10);
    const keys = [...new Set([currency, "USD"])].filter((k) => k !== "EUR").join("+");
    return { rates: await inTime(ecb(`D.${keys}.EUR.SP00.A?startPeriod=${from}`)) };
  }
  if (set || !code) return {};
  const yearRates = await inTime(
    fetch(`https://api.worldbank.org/v2/country/${code}/indicator/PA.NUS.FCRF?format=json&per_page=80`)
      .then((r) => (r.ok ? (r.json() as Promise<[unknown, { date: string; value: number | null }[] | null]>) : null))
      .then((j) => (j?.[1] ?? []).flatMap((x): [number, number][] => (x.value !== null && x.value > 0 ? [[Number(x.date), x.value]] : [])).sort((a, b) => a[0] - b[0])),
  );
  return { yearRates };
}

const LAST_MONTH = CONFLICT_MONTHS[CONFLICT_MONTHS.length - 1];
async function readCountry(code: string): Promise<LiveRead> {
  const [events, news, year, conflicts] = await Promise.all([
    readEvents(`c:${code}`),
    readNews(`c:${code}`),
    hasYear(code) ? file<NonNullable<LiveRead["year"]>>(`/year/${code}.json`) : null,
    // Who fought whom, only where someone was killed.
    LAST_MONTH?.by[code] ? file<NonNullable<LiveRead["conflicts"]>>("/geo/conflicts.json") : null,
  ]);
  return { events, ...news, year, conflicts };
}

export const codeOfEconomy = (e: { id: string; iso2?: string }) => e.iso2 ?? CODE_OF_ECONOMY[e.id];
type Read = { own: LiveRead; parent?: LiveRead };
/** Everything a status is read from. `early` is handed what is ready while a bank outside the site is still being asked. */
async function read(of: StatusOf, early: (r: Read) => void): Promise<Read> {
  if (of.kind === "country") return { own: await readCountry(of.code) };
  if (of.kind === "state") {
    const tag = `s:${of.state.id}`;
    // The country's notices and its growth: what of the United States' holds in every state.
    const [events, news, calls, us] = await Promise.all([readEvents(tag), readNews(tag), inTime(readCalls()), readEvents("c:US")]);
    return { own: { events, ...news, calls }, parent: { events: us } };
  }
  if (of.kind === "economy") {
    const code = codeOfEconomy(of.economy);
    const asked = readRates(of.economy.currencyCode, code);
    const news = code ? await readNews(`c:${code}`, "economy") : {};
    early({ own: { ...news, asking: true } });
    return { own: { ...news, ...(await asked) } };
  }
  if (of.kind === "world") {
    const [events, news] = await Promise.all([readEvents(null), readNews(null, "world")]);
    return { own: { events, ...news } };
  }
  return { own: await readNews(null, "economy") };
}

const keyOf = (of: StatusOf) => (of.kind === "country" ? `c:${of.code}` : of.kind === "state" ? `s:${of.state.id}` : of.kind === "economy" ? `e:${of.economy.id}` : of.kind);
const cache = new Map<string, { at: number; read: Read }>();

/** A place's current status: null while it is being gathered. */
export function usePlaceStatus(of: StatusOf): Gathered | null {
  const key = keyOf(of);
  const live = useLiveStatus();
  const [got, setGot] = useState<{ key: string; read: Read } | null>(() => {
    const hit = cache.get(key);
    return hit && Date.now() - hit.at < KEEP_MS ? { key, read: hit.read } : null;
  });
  useEffect(() => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < KEEP_MS) {
      setGot({ key, read: hit.read });
      return;
    }
    let on = true;
    void read(of, (r) => on && setGot({ key, read: r })).then((r) => {
      // One that could not be read in full is tried again when next asked for.
      if (r.own.events !== null && r.own.news !== null && r.own.rates !== null && r.own.yearRates !== null) cache.set(key, { at: Date.now(), read: r });
      if (on) setGot({ key, read: r });
    });
    return () => {
      on = false;
    };
    // The key says which place: `of` is a new object at each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => {
    if (!got || got.key !== key) return null;
    const now = trueNow();
    const own = { ...got.read.own, upcoming: live.events };
    if (of.kind === "country") return ofCountry(of.code, of.name, own, now);
    if (of.kind === "state") return withParent(ofState(of.state, own, now), ofCountry("US", "United States", got.read.parent ?? {}, now), "United States");
    if (of.kind === "economy") return ofEconomy(of.economy, own, now);
    return of.kind === "world" ? ofWorld(own, now) : ofWorldEconomy(own, now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [got, key, live.version, live.events]);
}
