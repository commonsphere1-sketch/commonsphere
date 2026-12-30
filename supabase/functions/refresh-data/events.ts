/**
 * What is happening in each country and US state, and between them, from
 * official feeds - job "events", every hour, into place_events.
 *
 *   GDACS             disasters with an orange or red alert, and the
 *                     countries each affects (CC BY 4.0, European Commission)
 *   USGS              the month's significant earthquakes (public domain)
 *   State Department  travel advisories issued or changed in the last 30
 *                     days (public domain)
 *   CDC               travel health notices (public domain)
 *   FCDO              UK travel advice changed in the last 30 days, with the
 *                     FCDO's own line on what changed (Open Government
 *                     Licence v3.0)
 *   Federal Register  presidential documents of the last 30 days, and the
 *                     countries and states they name (public domain)
 *
 * Each row is what the publisher says, with its link: nothing is worked out
 * but the places, read from the publisher's own country fields where it
 * gives them and otherwise from the names in its title, as headlines are
 * tagged. A feed that fails is left out of a run and named in its note; the
 * run fails only if none answers.
 */
import { COUNTRY_NAMES } from "./places.ts";
import { decode, placesIn, readText, tag } from "./news.ts";
import { STATES, UA } from "./sources.ts";

export type PlaceEvent = {
  id: string;
  kind: string;
  title: string;
  summary: string | null;
  level: string | null;
  happened_at: string;
  places: string[];
  source: "gdacs" | "usgs" | "state-dept" | "cdc" | "fcdo" | "federal-register";
  source_url: string;
};

/** How long an event is kept, from when it happened. */
export const EVENTS_KEEP_DAYS = 120;
/** How far back an advisory, a notice or a document counts as news. */
const RECENT_DAYS = 30;

const CODES = new Set(COUNTRY_NAMES.map(([code]) => code));
const COUNTRY_BY_NAME = new Map(COUNTRY_NAMES.map(([code, name]) => [name.toLowerCase(), code]));
const STATE_BY_NAME = new Map(Object.entries(STATES).map(([id, [name]]) => [name.toLowerCase(), id]));

async function get(url: string, accept = "application/json"): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: accept }, signal: AbortSignal.timeout(40_000) });
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  return res;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : null);
const unique = (xs: string[]) => [...new Set(xs)];

/** The places a country name stands for: its own entry, or the names in it as a headline's are read. */
function countryPlaces(name: string): string[] {
  const code = COUNTRY_BY_NAME.get(name.trim().toLowerCase());
  return code ? [`c:${code}`] : placesIn(name, false).filter((p) => p.startsWith("c:"));
}

// ── GDACS ─────────────────────────────────────────────────────────────────

const GDACS_KINDS: Record<string, string> = {
  EQ: "Earthquake",
  TC: "Tropical cyclone",
  FL: "Flood",
  VO: "Volcano",
  DR: "Drought",
  WF: "Wildfire",
};

type GdacsFeature = {
  properties: {
    eventtype: string;
    eventid: number;
    name?: string;
    alertlevel?: string;
    fromdate?: string;
    todate?: string;
    affectedcountries?: { iso2?: string }[];
    severitydata?: { severitytext?: string };
    url?: { report?: string };
  };
};

export async function gdacs(): Promise<PlaceEvent[]> {
  const from = daysAgo(RECENT_DAYS).toISOString().slice(0, 10);
  const to = new Date().toISOString().slice(0, 10);
  const j = (await (await get(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?fromdate=${from}&todate=${to}&alertlevel=orange;red`)).json()) as { features?: GdacsFeature[] };
  const out: PlaceEvent[] = [];
  for (const f of j.features ?? []) {
    const p = f.properties;
    const kind = GDACS_KINDS[p.eventtype];
    const url = p.url?.report ?? `https://www.gdacs.org/report.aspx?eventtype=${p.eventtype}&eventid=${p.eventid}`;
    const places = unique((p.affectedcountries ?? []).map((c) => (c.iso2 ?? "").toUpperCase()).filter((c) => CODES.has(c)).map((c) => `c:${c}`));
    // A long event - a drought - runs for months: it is dated by GDACS's latest word on it, and says when it began.
    const at = p.todate ?? p.fromdate;
    if (!kind || !p.name || !at || !places.length || !/^https:\/\//.test(url)) continue;
    const began = p.fromdate?.slice(0, 10);
    const since = began && began !== at.slice(0, 10) ? `since ${began}` : null;
    out.push({
      id: `gdacs:${p.eventtype}${p.eventid}`,
      kind,
      // Its own name, without the empty places GDACS's lists leave ("Aruba, , Brazil").
      title: clip(p.name.replace(/(,\s*)+,/g, ",").replace(/\s{2,}/g, " ").trim(), 400)!,
      summary: clip([p.severitydata?.severitytext, since].filter(Boolean).join(" · ") || null, 600),
      level: p.alertlevel ? `${p.alertlevel} alert` : null,
      happened_at: new Date(`${at.slice(0, 19)}Z`).toISOString(),
      places,
      source: "gdacs",
      source_url: url,
    });
  }
  return out;
}

// ── USGS ──────────────────────────────────────────────────────────────────

type UsgsFeature = { id: string; properties: { mag: number; place: string; time: number; url: string; alert: string | null }; geometry: { coordinates: number[] } };

/** "9 km NW of Point MacKenzie, Alaska", "10 km N of Ridgecrest, CA", "Kermadec Islands region": the state, or the country. */
function usgsPlaces(place: string): string[] {
  const tail = place.split(", ").pop()?.trim() ?? "";
  const state = STATE_BY_NAME.get(tail.toLowerCase()) ?? (STATES[tail.toLowerCase()] ? tail.toLowerCase() : undefined);
  if (state) return [`s:${state}`, "c:US"];
  const country = countryPlaces(tail);
  return country.length ? country : placesIn(place, false).filter((p) => p.startsWith("c:"));
}

export async function usgs(): Promise<PlaceEvent[]> {
  const j = (await (await get("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson")).json()) as { features?: UsgsFeature[] };
  const out: PlaceEvent[] = [];
  for (const f of j.features ?? []) {
    const p = f.properties;
    const places = usgsPlaces(p.place ?? "");
    if (!Number.isFinite(p.mag) || !p.place || !places.length || !/^https:\/\//.test(p.url)) continue;
    const depth = f.geometry?.coordinates?.[2];
    out.push({
      id: `usgs:${f.id}`,
      kind: "Earthquake",
      title: clip(`M ${p.mag.toFixed(1)} earthquake, ${p.place}`, 400)!,
      // Its depth. USGS's tsunami field is left out: it marks any large quake at sea, and USGS says it does not mean a tsunami.
      summary: Number.isFinite(depth) ? `${Math.round(depth)} km deep` : null,
      level: p.alert ? `PAGER ${p.alert}` : null,
      happened_at: new Date(p.time).toISOString(),
      places,
      source: "usgs",
      source_url: p.url,
    });
  }
  return out;
}

// ── RSS ───────────────────────────────────────────────────────────────────

function items(xml: string): { title: string; link: string; date: Date | null; description: string }[] {
  const out = [];
  for (const block of xml.split(/<item[\s>]/i).slice(1, 1001)) {
    const title = decode(tag(block, "title") ?? "");
    const link = decode(tag(block, "link") ?? "");
    const raw = tag(block, "pubDate") ?? tag(block, "dc:date");
    const date = raw ? new Date(decode(raw)) : null;
    out.push({ title, link, date: date && !Number.isNaN(+date) ? date : null, description: decode(tag(block, "description") ?? "") });
  }
  return out;
}

/** "Antigua and Barbuda - Level 1: Exercise Normal Precautions". */
export async function stateDepartment(): Promise<PlaceEvent[]> {
  const xml = await readText(await get("https://travel.state.gov/_res/rss/TAsTWs.xml", "application/rss+xml, application/xml"));
  const since = daysAgo(RECENT_DAYS);
  const out: PlaceEvent[] = [];
  for (const it of items(xml)) {
    const m = /^(.+?) - (Level (\d)):\s*(.+)$/.exec(it.title);
    if (!m || !it.date || it.date < since || !/^https:\/\//.test(it.link)) continue;
    const places = countryPlaces(m[1].replace(/ and /g, " & "));
    const placesToo = places.length ? places : countryPlaces(m[1]);
    if (!placesToo.length) continue;
    out.push({
      id: `state-dept:${it.link.split("/").pop()?.replace(/\.html$/, "")}:${it.date.toISOString().slice(0, 10)}`,
      kind: "US travel advisory",
      title: clip(it.title, 400)!,
      summary: null,
      level: m[2],
      happened_at: it.date.toISOString(),
      places: placesToo,
      source: "state-dept",
      source_url: it.link,
    });
  }
  return out;
}

/** "Level 2 - Yellow Fever in Venezuela". */
export async function cdc(): Promise<PlaceEvent[]> {
  const xml = await readText(await get("https://wwwnc.cdc.gov/travel/rss/notices.xml", "application/rss+xml, application/xml"));
  const since = daysAgo(RECENT_DAYS * 6);
  const out: PlaceEvent[] = [];
  for (const it of items(xml)) {
    const m = /^(Level \d)\s*-\s*(.+)$/.exec(it.title);
    const places = placesIn(m ? m[2] : it.title, false).filter((p) => p.startsWith("c:"));
    if (!places.length || !/^https:\/\//.test(it.link) || (it.date && it.date < since)) continue;
    out.push({
      id: `cdc:${it.link.split("/").filter(Boolean).pop()}`,
      kind: "US health notice",
      title: clip(it.title, 400)!,
      summary: clip(it.description, 600),
      level: m ? m[1] : null,
      happened_at: (it.date ?? new Date()).toISOString(),
      places,
      source: "cdc",
      source_url: it.link,
    });
  }
  return out;
}

// ── FCDO ──────────────────────────────────────────────────────────────────

type GovUkResult = { title: string; link: string; public_timestamp: string };

export async function fcdo(): Promise<PlaceEvent[]> {
  const j = (await (await get("https://www.gov.uk/api/search.json?filter_format=travel_advice&order=-public_timestamp&count=40&fields=title,link,public_timestamp")).json()) as { results?: GovUkResult[] };
  const since = daysAgo(RECENT_DAYS);
  const recent = (j.results ?? []).filter((r) => r.link?.startsWith("/foreign-travel-advice/") && new Date(r.public_timestamp) >= since);
  const out: PlaceEvent[] = [];
  // Its own line on what changed, from each page's record: a few at a time.
  for (let i = 0; i < recent.length; i += 8) {
    const done = await Promise.all(
      recent.slice(i, i + 8).map(async (r) => {
        try {
          const c = (await (await get(`https://www.gov.uk/api/content${r.link}`)).json()) as { details?: { change_description?: string; country?: { name?: string } } };
          return { r, change: c.details?.change_description ?? null, country: c.details?.country?.name ?? r.title.replace(/ travel advice$/i, "") };
        } catch {
          return { r, change: null, country: r.title.replace(/ travel advice$/i, "") };
        }
      }),
    );
    for (const { r, change, country } of done) {
      const places = countryPlaces(country);
      if (!places.length) continue;
      out.push({
        id: `fcdo:${r.link.split("/").pop()}:${r.public_timestamp}`,
        kind: "UK travel advice",
        title: clip(`${country}: UK travel advice updated`, 400)!,
        summary: clip(change, 600),
        level: null,
        happened_at: new Date(r.public_timestamp).toISOString(),
        places,
        source: "fcdo",
        source_url: `https://www.gov.uk${r.link}`,
      });
    }
  }
  return out;
}

// ── Federal Register ──────────────────────────────────────────────────────

type FrDoc = { title: string; document_number: string; html_url: string; publication_date: string; subtype?: string | null; abstract?: string | null };

export async function federalRegister(): Promise<PlaceEvent[]> {
  const since = daysAgo(RECENT_DAYS).toISOString().slice(0, 10);
  const q = new URLSearchParams({ per_page: "100", order: "newest", "conditions[type][]": "PRESDOCU", "conditions[publication_date][gte]": since });
  for (const f of ["title", "document_number", "html_url", "publication_date", "subtype", "abstract"]) q.append("fields[]", f);
  const j = (await (await get(`https://www.federalregister.gov/api/v1/documents.json?${q}`)).json()) as { results?: FrDoc[] };
  const out: PlaceEvent[] = [];
  for (const d of j.results ?? []) {
    if (!d.title || !/^https:\/\//.test(d.html_url) || !/^\d{4}-\d{2}-\d{2}$/.test(d.publication_date)) continue;
    // The United States, and the countries and states its title names.
    const places = unique(["c:US", ...placesIn(d.title, true)]);
    out.push({
      id: `federal-register:${d.document_number}`,
      kind: d.subtype ? `US ${d.subtype.toLowerCase()}` : "US presidential document",
      title: clip(d.title, 400)!,
      summary: clip(d.abstract ?? null, 600),
      level: null,
      happened_at: new Date(`${d.publication_date}T12:00:00Z`).toISOString(),
      places,
      source: "federal-register",
      source_url: d.html_url,
    });
  }
  return out;
}

/** Every feed, each on its own: what came back, and the feeds that did not answer. */
export async function placeEvents(): Promise<{ rows: PlaceEvent[]; failed: string[] }> {
  const feeds: [string, () => Promise<PlaceEvent[]>][] = [
    ["GDACS", gdacs],
    ["USGS", usgs],
    ["State Department", stateDepartment],
    ["CDC", cdc],
    ["FCDO", fcdo],
    ["Federal Register", federalRegister],
  ];
  const settled = await Promise.allSettled(feeds.map(([, f]) => f()));
  const rows: PlaceEvent[] = [];
  const failed: string[] = [];
  settled.forEach((s, i) => {
    if (s.status === "fulfilled") rows.push(...s.value);
    else failed.push(`${feeds[i][0]}: ${s.reason instanceof Error ? s.reason.message : String(s.reason)}`.slice(0, 120));
  });
  if (failed.length === feeds.length) throw new Error(`no feed answered: ${failed.join("; ")}`);
  // One row per id: a feed can list the same item twice.
  const byId = new Map(rows.map((r) => [r.id, r]));
  return { rows: [...byId.values()], failed };
}
