/**
 * What a reader can place on their Dashboard, page by page, as asked: the lists DashboardEdit offers, in the order of the
 * site's own menu. Each page's list is its own data's; one the Dashboard does not already hold is read in when it is first
 * asked for, and once.
 */
import { countriesData } from "../data/countriesData";
import { economiesData } from "../data/economiesData";
import { usStatesData } from "../data/statesData";
import { capitalLabel } from "../lib/countryFace";
import { placedBlock, type Block } from "../lib/dashboardLayout";
import { economyFlag } from "../lib/economyFace";

export type Row = { b: Block; name: string; sub: string; flag: string | null; find: string };

/** Folded for matching: no case and no accents. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
export const row = (b: Block, name: string, sub: string, flag: string | null, also = ""): Row => ({ b, name, sub, flag, find: fold(`${name} ${sub} ${also}`) });

const flagOf = (code: string) => `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const COUNTRIES = [...countriesData].sort(byName);
const STATES = [...usStatesData].sort(byName);
const NAME = new Map(countriesData.map((c) => [c.code, c.name]));
const nameOf = (cc: string) => NAME.get(cc.toUpperCase()) ?? cc;

/** One page's list: `now` where the Dashboard already holds its data, `later` where it is read in when asked for. `note` is said over it, where the reader needs it. */
export type Source = { id: string; label: string; note?: string } & ({ now: () => Row[]; later?: undefined } | { later: () => Promise<Row[]>; now?: undefined });

export const SOURCES: Source[] = [
  {
    id: "world",
    label: "Worldview",
    later: async () => {
      const { WORLD_CARDS } = await import("../pages/WorldviewPage");
      return WORLD_CARDS.map((c) => row(placedBlock("world", c.ref, c.ref === "wheel" ? c.name : `The world: ${c.name}`), c.name, c.sub, null));
    },
  },
  {
    id: "state",
    label: "US states",
    now: () => STATES.map((s) => row(placedBlock("state", s.id), s.name, `${s.capital} · ${s.region}`, flagOf(`us-${s.id}`), s.abbreviation)),
  },
  {
    id: "country",
    label: "Countries",
    now: () => COUNTRIES.map((c) => row(placedBlock("country", c.id), c.name, `${capitalLabel(c)} · ${c.continent}`, flagOf(c.code), c.code)),
  },
  {
    id: "division",
    label: "Municipalities",
    note: "States, provinces and regions, the most populous first.",
    later: async () => {
      const { SUBNATIONS } = await import("../data/subnations");
      // Found by its capital, and by its article's name, too: Bavaria's own name on the maps is Bayern.
      return [...SUBNATIONS]
        .sort((a, b) => (b.pop?.[1] ?? -1) - (a.pop?.[1] ?? -1) || a.name.localeCompare(b.name))
        .map((s) => row(placedBlock("division", s.id, `${s.name}, ${nameOf(s.cc)}`), s.name, `${s.kind || "Division"} · ${nameOf(s.cc)}`, flagOf(s.cc), `${s.capital ?? ""} ${s.article ?? ""}`));
    },
  },
  {
    id: "city",
    label: "Cities",
    note: "Every city the United Nations counts, the most populous first.",
    later: async () => {
      const [{ UN_CITIES }, { unCityId }] = await Promise.all([import("../data/unCities"), import("../lib/profiledCities")]);
      return UN_CITIES.map((c) => row(placedBlock("city", unCityId(c), `${c[2]}, ${nameOf(c[0])}`), c[2], `${c[5] ? "Capital" : "City"} · ${nameOf(c[0])}`, flagOf(c[0])));
    },
  },
  {
    id: "economy",
    label: "Economies",
    // The European Union's card is off the Economies page's list, as asked, and so off this one.
    now: () =>
      [...economiesData]
        .filter((e) => e.id !== "eu-eco")
        .sort(byName)
        .map((e) => row(placedBlock("economy", e.id), e.name, e.entityType, economyFlag(e)?.replace("/w640/", "/w80/") ?? null)),
  },
  {
    id: "leader",
    label: "World Leaders",
    note: "Leaders in office by country, then those who have left it, then royal families and alliances.",
    later: async () => {
      const [{ LEADERS }, { ROYAL_FAMILIES }, { ALLIANCES }] = await Promise.all([import("../pages/WorldleadersPage"), import("../data/royalFamiliesData"), import("../data/alliances")]);
      const byCountry = (a: { country: string; name: string }, b: { country: string; name: string }) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name);
      return [
        ...[...LEADERS].sort((a, b) => Number(a.status === "Former") - Number(b.status === "Former") || byCountry(a, b)).map((l) => row(placedBlock("leader", l.id, l.name), l.name, `${l.title} · ${l.country}`, flagOf(l.countryCode))),
        ...[...ROYAL_FAMILIES].sort(byCountry).map((m) => row(placedBlock("monarch", m.id, m.name), m.name, `${m.title} · ${m.country}${/^(abdicat|died)/i.test(m.successionOrder) ? ` · ${m.successionOrder}` : ""}`, flagOf(m.countryCode), "royal monarch")),
        ...ALLIANCES.map((a) => row(placedBlock("alliance", a.id, a.short), a.short, a.name, null, `alliance ${a.kind}`)),
      ];
    },
  },
  {
    id: "history",
    label: "History",
    note: "The world and its continents, then each country and US state, on a line of pins from the first record to today.",
    later: async () => {
      const { HISTORY_PLACES, historyFlag } = await import("./HistoryLine");
      return HISTORY_PLACES.map((p) => row(placedBlock("history", p.key, `${p.name}: history`), p.name, p.kind, historyFlag(p.key), p.key));
    },
  },
  {
    id: "elections",
    label: "Elections & polls",
    note: "The polls, then each country's elections and its political timeline.",
    later: async () => {
      const [{ POLLS, POLL_TOPICS }, { ELECTION_HISTORY_INDEX }] = await Promise.all([import("../data/polls"), import("../data/electionHistory")]);
      const topic = new Map(POLL_TOPICS.map((t) => [t.id, t.label]));
      const held = ELECTION_HISTORY_INDEX.map((r) => ({ cc: r[0], name: nameOf(r[0]), elections: r[1] + r[2] }))
        .filter((c) => NAME.has(c.cc))
        .sort(byName);
      return [
        ...POLLS.map((p) => row(placedBlock("poll", p.id, p.question), p.question, `Poll · ${topic.get(p.topic) ?? ""} · an example, not yet live`, null)),
        ...held.flatMap((c) => [
          ...(c.elections ? [row(placedBlock("elections", c.cc, `${c.name}: elections`), c.name, "Elections", flagOf(c.cc), c.cc)] : []),
          row(placedBlock("timeline", c.cc, `${c.name}: political timeline`), c.name, "Political timeline", flagOf(c.cc), c.cc),
        ]),
      ];
    },
  },
  {
    id: "policy",
    label: "Policy",
    note: "The largest economies first.",
    later: async () => {
      const { policyPlaces } = await import("../pages/countiresPolicyPage");
      return policyPlaces().map((p) => row(placedBlock("policy", p.ref, `${p.name}: policy`), p.name, p.kind, p.flag));
    },
  },
  {
    id: "ranking",
    label: "Rankings",
    later: async () => {
      const { WORLD_RANKINGS } = await import("../pages/WorldviewPage");
      return WORLD_RANKINGS.map((r) => row(placedBlock("ranking", r.ref, r.name), r.name, r.sub, null));
    },
  },
  {
    id: "index",
    label: "Indexes",
    note: "What each index measures, and who publishes it.",
    later: async () => {
      const { DOMAINS } = await import("../data/societyIndexFramework");
      return DOMAINS.map((d) => row(placedBlock("index", d.id, `Indexes: ${d.label}`), d.label, d.description, null));
    },
  },
  {
    id: "news",
    label: "News",
    note: "The last two days' headlines.",
    later: async () => {
      const [{ newsName }, { CONTINENTS }] = await Promise.all([import("./NewsCard"), import("../lib/newsSubjects")]);
      const of = (where: string, sub: string, flag: string | null) => row(placedBlock("news", where, `News: ${newsName(where)}`), newsName(where), sub, flag);
      return [
        of("global", "From anywhere", null),
        of("intl", "Headlines naming two countries or more", null),
        ...CONTINENTS.map((c) => of(`cont:${c}`, "Continent", null)),
        ...COUNTRIES.filter((c) => !c.uninhabited).map((c) => of(`c:${c.code}`, "Country", flagOf(c.code))),
        ...STATES.map((s) => of(`s:${s.id}`, "US state", flagOf(`us-${s.id}`))),
      ];
    },
  },
  {
    id: "map",
    label: "Maps",
    now: () => [
      ...COUNTRIES.map((c) => row(placedBlock("map", `country:${c.code}`), c.name, "Country", flagOf(c.code), c.code)),
      ...STATES.map((s) => row(placedBlock("map", `state:${s.abbreviation}`), s.name, "US state", flagOf(`us-${s.id}`), s.abbreviation)),
    ],
  },
];

/** Each list once made. */
const made = new Map<string, Row[]>();
/** A list, where it is at hand. */
export function rowsNow(s: Source): Row[] | undefined {
  if (!made.has(s.id) && s.now) made.set(s.id, s.now());
  return made.get(s.id);
}
/** A list, read in. One that could not be is asked for again the next time. */
export async function readRows(s: Source): Promise<Row[]> {
  const rows = rowsNow(s) ?? (await s.later!());
  made.set(s.id, rows);
  return rows;
}
