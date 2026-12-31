/**
 * What a reader can place on their Dashboard, page by page, as asked: the lists DashboardEdit offers, in the order of the
 * site's own menu. Each page's list is its own data's; one the Dashboard does not already hold is read in when it is first
 * asked for, and once.
 */
import { countriesData } from "../data/countriesData";
import { economiesData } from "../data/economiesData";
import { RESOURCES } from "../data/resourceList";
import { usStatesData } from "../data/statesData";
import { capitalLabel } from "../lib/countryFace";
import { SECTIONS, placedBlock, sectionBlock, type Block } from "../lib/dashboardLayout";
import { PANES, PANE_PAGES, panesOf, type PanePage } from "../lib/dashboardPanes";
import { economyFlag } from "../lib/economyFace";
import { WORLD_PANELS } from "./WorldCard";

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

/** A section of a page, by its name there; `sub` says what is in it. */
const section = (ref: string, name: string, sub: string, flag: string | null = null, also = "") => row(placedBlock("pane", ref, name), name, sub, flag, also);
/** The sections of a page that it has one of, first in its list. */
const sectionsOf = (page: PanePage) => panesOf(page).map((p) => section(p.ref, p.name, p.sub));
/** The world's figures, panel by panel, as the Worldview page has them. */
const worldPanels = () => WORLD_PANELS.map((p) => section(`figures/${p.ref}`, `The world: ${p.name}`, p.sub));
const STATUS = "Current status, subject by subject";

/** One page's list: `now` where the Dashboard already holds its data, `later` where it is read in when asked for. `note` is said over it, where the reader needs it. */
export type Source = { id: string; label: string; note?: string } & ({ now: () => Row[]; later?: undefined } | { later: () => Promise<Row[]>; now?: undefined });

export const SOURCES: Source[] = [
  {
    id: "pane",
    label: "Every section",
    note: "The sections of every page, as they stand there. Type a name to find anything on any page: a country, a city, a leader, a commodity.",
    now: () => [
      ...SECTIONS.map((s) => row(sectionBlock(s.ref), s.name, "Dashboard", null)),
      ...PANES.map((p) => section(p.ref, p.name, `${PANE_PAGES[p.ref.split("/")[0] as PanePage]} · ${p.sub}`)),
      ...worldPanels(),
    ],
  },
  {
    id: "world",
    label: "Worldview",
    note: "The page's sections and the world's figures, then each country's, subject by subject: type a country's name.",
    later: async () => {
      const [{ WORLD_CARDS }, { COUNTRY_SECTIONS }] = await Promise.all([import("../pages/WorldviewPage"), import("./CountryFigures")]);
      return [
        ...sectionsOf("worldview"),
        ...worldPanels(),
        ...WORLD_CARDS.map((c) => row(placedBlock("world", c.ref, c.ref === "wheel" ? c.name : `The world: ${c.name}`), c.name, c.sub, null)),
        ...COUNTRIES.flatMap((c) => [
          section(`status/country:${c.code}`, `${c.name}: current status`, STATUS, flagOf(c.code), c.code),
          section(`place/${c.code}/glance`, `${c.name} at a glance`, "Its output, its budget and its people", flagOf(c.code), c.code),
          ...COUNTRY_SECTIONS.map((s) => section(`place/${c.code}/${s.ref}`, `${c.name}: ${s.name.charAt(0).toLowerCase()}${s.name.slice(1)}`, s.sub, flagOf(c.code), `${c.code} ${s.ref}`)),
        ]),
      ];
    },
  },
  {
    id: "state",
    label: "US states",
    now: () => [
      ...sectionsOf("states"),
      ...STATES.map((s) => row(placedBlock("state", s.id), s.name, `${s.capital} · ${s.region}`, flagOf(`us-${s.id}`), s.abbreviation)),
      ...STATES.map((s) => section(`status/state:${s.id}`, `${s.name}: current status`, STATUS, flagOf(`us-${s.id}`), s.abbreviation)),
    ],
  },
  {
    id: "country",
    label: "Countries",
    now: () => [...sectionsOf("countries"), ...COUNTRIES.map((c) => row(placedBlock("country", c.id), c.name, `${capitalLabel(c)} · ${c.continent}`, flagOf(c.code), c.code))],
  },
  {
    id: "division",
    label: "Municipalities",
    note: "Each country's card of its divisions, then the states, provinces and regions themselves, the most populous first.",
    later: async () => {
      const { SUBNATIONS } = await import("../data/subnations");
      // Found by its capital, and by its article's name, too: Bavaria's own name on the maps is Bayern.
      const divided = new Set(SUBNATIONS.map((s) => s.cc));
      return [
        ...COUNTRIES.filter((c) => divided.has(c.code)).map((c) => section(`divisions/${c.code}`, `${c.name}: its divisions`, "A card that opens them", flagOf(c.code), c.code)),
        ...[...SUBNATIONS]
          .sort((a, b) => (b.pop?.[1] ?? -1) - (a.pop?.[1] ?? -1) || a.name.localeCompare(b.name))
          .map((s) => row(placedBlock("division", s.id, `${s.name}, ${nameOf(s.cc)}`), s.name, `${s.kind || "Division"} · ${nameOf(s.cc)}`, flagOf(s.cc), `${s.capital ?? ""} ${s.article ?? ""}`)),
      ];
    },
  },
  {
    id: "city",
    label: "Cities",
    note: "The page's sections, each country's card of its cities, then every city the United Nations counts, the most populous first.",
    later: async () => {
      const [{ UN_CITIES }, { unCityId }] = await Promise.all([import("../data/unCities"), import("../lib/profiledCities")]);
      const counted = new Set<string>(UN_CITIES.map((c) => c[0]));
      return [
        ...sectionsOf("cities"),
        ...COUNTRIES.filter((c) => counted.has(c.code)).map((c) => section(`cities/${c.code}`, `${c.name}: its cities`, "A card that opens them", flagOf(c.code), c.code)),
        ...UN_CITIES.map((c) => row(placedBlock("city", unCityId(c), `${c[2]}, ${nameOf(c[0])}`), c[2], `${c[5] ? "Capital" : "City"} · ${nameOf(c[0])}`, flagOf(c[0]))),
      ];
    },
  },
  {
    id: "economy",
    label: "Economies",
    // The European Union's card is off the Economies page's list, as asked, and so off this one.
    now: () => {
      const all = [...economiesData].filter((e) => e.id !== "eu-eco").sort(byName);
      const flag = (e: (typeof all)[number]) => economyFlag(e)?.replace("/w640/", "/w80/") ?? null;
      return [
        ...sectionsOf("economies"),
        ...RESOURCES.map((r) => section(`resource/${r.name}`, r.name, "Commodity: its price, output and largest producer")),
        ...all.map((e) => row(placedBlock("economy", e.id), e.name, e.entityType, flag(e), "economy")),
        ...all.map((e) => section(`status/economy:${e.id}`, `${e.name}: current status of its economy`, STATUS, flag(e))),
      ];
    },
  },
  {
    id: "leader",
    label: "World Leaders",
    note: "The page's sections, leaders in office by country, those who have left it, then royal families and alliances.",
    later: async () => {
      const [{ LEADERS }, { ROYAL_FAMILIES }, { ALLIANCES }] = await Promise.all([import("../pages/WorldleadersPage"), import("../data/royalFamiliesData"), import("../data/alliances")]);
      const byCountry = (a: { country: string; name: string }, b: { country: string; name: string }) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name);
      return [
        ...sectionsOf("leaders"),
        ...[...LEADERS].sort((a, b) => Number(a.status === "Former") - Number(b.status === "Former") || byCountry(a, b)).map((l) => row(placedBlock("leader", l.id, l.name), l.name, `${l.title} · ${l.country}`, flagOf(l.countryCode))),
        ...[...ROYAL_FAMILIES].sort(byCountry).map((m) => row(placedBlock("monarch", m.id, m.name), m.name, `${m.title} · ${m.country}${/^(abdicat|died)/i.test(m.successionOrder) ? ` · ${m.successionOrder}` : ""}`, flagOf(m.countryCode), "royal monarch")),
        ...ALLIANCES.map((a) => row(placedBlock("alliance", a.id, a.short), a.short, a.name, null, `alliance ${a.kind}`)),
      ];
    },
  },
  {
    id: "history",
    label: "History",
    note: "The world and its continents, then each country and US state: its history on a line, its events in order, how it has been governed, and its historic accounts.",
    later: async () => {
      const { HISTORY_PLACES, historyFlag } = await import("./HistoryLine");
      return HISTORY_PLACES.flatMap((p) => {
        const flag = historyFlag(p.key);
        return [
          row(placedBlock("history", p.key, `${p.name}: history`), `${p.name}: history on a line`, p.kind, flag, p.key),
          section(`events/${p.key}`, `${p.name}: events in order`, p.kind, flag, p.key),
          // The world's is one of the Dashboard's own cards, and is among those.
          ...(p.key === "world" ? [] : [section(`governed/${p.key}`, `${p.name}: how it has been governed`, p.kind, flag, p.key)]),
          section(`accounts/${p.key}`, `${p.name}: historic accounts`, p.kind, flag, p.key),
        ];
      });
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
    note: "The page's sections, then each place's policy, the largest economies first, and its policy areas.",
    later: async () => {
      const { policyPlaces } = await import("../pages/countiresPolicyPage");
      const places = policyPlaces();
      const code = new Map(countriesData.map((c) => [c.name, c.code]));
      return [
        ...sectionsOf("policy"),
        ...places.map((p) => row(placedBlock("policy", p.ref, `${p.name}: policy`), p.name, p.kind, p.flag)),
        ...places.flatMap((p) => (p.kind === "Country" && code.has(p.name) ? [section(`areas/${code.get(p.name)}`, `${p.name}: policy areas`, "What it spends on each, and its policies there", p.flag)] : [])),
      ];
    },
  },
  {
    id: "ranking",
    label: "Compare",
    note: "The page's sections, then the world's rankings.",
    later: async () => {
      const { WORLD_RANKINGS } = await import("../pages/WorldviewPage");
      return [...sectionsOf("rankings"), ...WORLD_RANKINGS.map((r) => row(placedBlock("ranking", r.ref, r.name), r.name, r.sub, null))];
    },
  },
  {
    id: "index",
    label: "Indexes",
    note: "The page's sections, then what each index measures, and who publishes it.",
    later: async () => {
      const { DOMAINS } = await import("../data/societyIndexFramework");
      return [...sectionsOf("indexes"), ...DOMAINS.map((d) => row(placedBlock("index", d.id, `Indexes: ${d.label}`), d.label, d.description, null))];
    },
  },
  {
    id: "news",
    label: "News",
    note: "The last two days' headlines: the page's sections, the world's condition side by side, then by place.",
    later: async () => {
      const [{ newsName }, { CONTINENTS }, { CONDITIONS }] = await Promise.all([import("./NewsCard"), import("../lib/newsSubjects"), import("../lib/newsConditions")]);
      const of = (where: string, sub: string, flag: string | null) => row(placedBlock("news", where, `News: ${newsName(where)}`), newsName(where), sub, flag);
      return [
        ...sectionsOf("news"),
        ...CONDITIONS.map((c) => section(`condition/${c.id}`, c.label, "The condition of the world, by its headlines")),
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
      ...sectionsOf("maps"),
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

let every: Row[] | null = null;
/** Every list there is as one, each row by its page: what a name typed in the first list is looked for in. The sections come first. */
export const everyNow = () => every;
export async function readEvery(): Promise<Row[]> {
  if (every) return every;
  const read = await Promise.allSettled(SOURCES.map(readRows));
  const seen = new Set<string>();
  const rows = read.flatMap((r, i) => (r.status === "fulfilled" ? r.value.filter((x) => !seen.has(x.b.id) && seen.add(x.b.id)).map((x) => (i ? { ...x, sub: x.sub ? `${SOURCES[i].label} · ${x.sub}` : SOURCES[i].label, find: `${x.find} ${fold(SOURCES[i].label)}` } : x)) : []));
  // One that could not be read is asked for again the next time.
  if (read.every((r) => r.status === "fulfilled")) every = rows;
  return rows;
}

/** The rows a name typed finds: each of its words, in any order. The one of that very name is first, then those that begin with it, then with its first word. */
export function found(rows: Row[], typed: string): Row[] {
  const words = fold(typed).split(/[^\p{L}\p{N}&$%.'-]+/u).filter(Boolean);
  if (!words.length) return rows;
  const whole = words.join(" ");
  const rank = (r: Row) => {
    const name = fold(r.name).replace(/[:,]/g, "");
    return name === whole ? 0 : name.startsWith(whole) ? 1 : name.startsWith(words[0]) ? 2 : 3;
  };
  const by: Row[][] = [[], [], [], []];
  for (const r of rows) if (words.every((w) => r.find.includes(w))) by[rank(r)].push(r);
  return by.flat();
}
