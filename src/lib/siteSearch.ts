/**
 * What the header's search finds: everything the site holds that has a name, each leading to where it is told. Asked for on
 * 31 December 2026 as "update this with the site data" - it had the places, the people in office, the alliances and the
 * ideas, and none of what the site had gained since.
 *
 * It is read in parts, the pages, countries, US states, profiled cities and economies with the page itself, the rest once
 * the search is first used (askForSearch), and one that does not come leaves the others as they are:
 *
 *   places     every division of every country, every city the United Nations counts, every US county, and every town
 *              GeoNames lists with 15,000 people or more (static/search/towns.json). A smaller town or a village is found
 *              inside its country's or its division's window on the Municipalities page.
 *   people     the leaders the site profiles, every head of state and of government, the US states' governors and
 *              senators, and the monarchs.
 *   things     the alliances, the ideas, the commodities, the largest companies, the universities, the published indexes,
 *              and what the pages have of each place: its history, how it has been governed, its policy, its news, its map.
 *   sections   the pages' own sections, by the names a reader can place them on the Dashboard by (lib/dashboardPanes).
 *   figures    each measure places are compared on, and each of the world's own figures. With a place's name beside it - "life
 *              expectancy japan" - the figure itself is the answer, with its year and who publishes it (figuresOf).
 *   records    every event on the History page's lines, every policy on the Policy page by its title, everyone who held a
 *              country's two highest offices before now, and its ministers (static/search, build-search-records.cjs).
 *
 * The historic accounts are not in it event by event: there are some 70,000, and that section has a search of its own.
 */
import { useSyncExternalStore } from "react";
import { citiesData } from "@/data/citiesData";
import { countriesData } from "@/data/countriesData";
import { economiesData } from "@/data/economiesData";
import { usStatesData } from "@/data/statesData";

export type SearchType =
  | "Page" | "Section" | "Setting"
  | "Country" | "State" | "City" | "Division" | "County" | "Town" | "Map"
  | "Person"
  | "Figure" | "Index" | "Economy" | "Commodity" | "Company"
  | "History" | "Event"
  | "Policy" | "Law"
  | "News"
  | "Group" | "Idea" | "University";

export interface SearchResult {
  id: string;
  label: string;
  sublabel: string;
  type: SearchType;
  /** Where choosing it goes: the page, with the thing itself opened on it. */
  to: string;
  /** The label and the line under it as they are compared: without accents or case. */
  key: string;
  subkey: string;
  /** Other names it answers to, folded the same way: "usa", "ca", "gdp per capita". */
  also?: string[];
  /** The same person under two offices is one answer: their country and their name. */
  who?: string;
  /** They hold the office now. */
  now?: boolean;
}

/** A name as it is compared: "Tōkyō" answers "tokyo". */
export const fold = (s: string) =>
  // Most names are plain, and are only made small.
  (/^[\x20-\x7e]*$/.test(s) ? s : s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ʻʼ‘’`]/g, "'")).toLowerCase();
const entry = (r: Omit<SearchResult, "key" | "subkey">): SearchResult => ({ ...r, key: fold(r.label), subkey: fold(r.sublabel) });
const q = encodeURIComponent;

/** The kinds a reader can keep to, on the line over the results. */
export type GroupId = "all" | "places" | "people" | "figures" | "history" | "policy" | "news" | "ideas" | "pages";
export const GROUPS: { id: Exclude<GroupId, "all">; label: string; types: SearchType[] }[] = [
  { id: "places", label: "Places", types: ["Country", "State", "City", "Division", "County", "Town", "Map"] },
  { id: "people", label: "People", types: ["Person"] },
  { id: "figures", label: "Figures & economies", types: ["Figure", "Index", "Economy", "Commodity", "Company"] },
  { id: "history", label: "History", types: ["History", "Event"] },
  { id: "policy", label: "Policy", types: ["Policy", "Law"] },
  { id: "news", label: "News", types: ["News"] },
  { id: "ideas", label: "Ideas & groups", types: ["Idea", "Group", "University"] },
  { id: "pages", label: "Pages", types: ["Page", "Section", "Setting"] },
];
const GROUP_OF = Object.fromEntries(GROUPS.flatMap((g) => g.types.map((t) => [t, g.id]))) as Record<SearchType, Exclude<GroupId, "all">>;

/** Which kind comes first where two answer equally well. */
const TYPE_ORDER: Record<SearchType, number> = {
  Page: 0, Country: 1, State: 2, Figure: 3, Person: 4, City: 5, Division: 6, Group: 7, Idea: 8, Economy: 9, Commodity: 10, History: 11, Policy: 12,
  News: 13, Map: 14, Index: 15, Section: 16, Setting: 17, County: 18, Company: 19, University: 20, Town: 21, Event: 22, Law: 23,
};
/** What each kind is called besides its name, so that "gold price" and "france economy" find Gold and France's economy. */
const TYPE_WORDS: Record<SearchType, string> = {
  Page: "page", Section: "section", Setting: "setting settings", Country: "country nation figures", State: "state us", City: "city", Division: "division region province state municipality",
  County: "county", Town: "town", Map: "map maps", Person: "leader leaders politician", Figure: "figure figures statistics rate ranking", Index: "index indexes score", Economy: "economy economics economic finance markets",
  Commodity: "commodity commodities price prices resource resources", Company: "company companies largest business", History: "history historic past", Event: "event history", Policy: "policy policies laws agenda spending",
  Law: "law laws policy policies act", News: "news headlines latest", Group: "alliance alliances bloc members", Idea: "ideology idea theory philosophy doctrine", University: "university universities college education",
};

/** The site's pages, by the names the side menu gives them. */
const PAGES: [label: string, to: string, about: string][] = [
  ["Dashboard", "/dashboard", "Every country on one globe, the news, countries, US states and cities from everywhere, and any section you add, all you have saved among them"],
  ["US States", "/dashboard/states", "The fifty states"],
  ["Countries", "/dashboard/countries", "Every country and territory"],
  ["Municipalities", "/dashboard/subnations", "States, provinces, counties, districts and towns"],
  ["Cities", "/dashboard/cities", "Every city the United Nations counts"],
  ["Economies", "/dashboard/economies", "Economies, markets and sectors"],
  ["World Leaders", "/dashboard/world-leaders", "Ideologies, governments, philosophies and doctrines, heads of state and government, royal houses and alliances"],
  ["History", "/dashboard/elections", "Politics, ideologies, people, laws, science, culture and more through the ages, how each place has been governed, and its historic accounts"],
  ["Policy", "/dashboard/policy", "Laws, agendas and spending, place by place"],
  ["Compare", "/dashboard/rankings", "Places side by side, and ranked by the measure you choose"],
  ["Worldview", "/dashboard/worldview", "The world as a whole, and any place on its map"],
  ["World Maps", "/dashboard/maps", "The world region by region, down to the county and the town, and mapped by measure"],
  ["Indexes", "/dashboard/indexes", "The measures of a society, field by field, and who publishes each"],
  ["News", "/dashboard/news", "The latest headlines, by place and subject"],
  ["My Notes", "/dashboard/notes", "A note on any place or page, and the headlines you save"],
  ["Settings", "/dashboard/settings", "Your profile, Dashboard, news categories, calendar, watch list and theme"],
  ["Membership", "/dashboard/membership", "The plans, and what each holds"],
  ["Terms & Policies", "/dashboard/legal", "The site's terms, its privacy and its sources"],
  ["About", "/dashboard/about", "What the site is, and where its figures come from"],
];
/** The parts of Settings and of the terms, each with its own place on its page. */
const SETTINGS: [label: string, to: string, about: string, also?: string][] = [
  ["Profile", "settings#profile-settings", "Your name, your photo and your e-mail", "account"],
  ["Appearance", "settings#appearance-settings", "Dark or light", "theme dark mode light mode"],
  ["Watch list & alerts", "settings#alert-subscriptions", "The countries and states you watch"],
  ["Calendar's area", "settings#calendar-settings", "The place the calendar opens on"],
  ["Security", "settings#security-settings", "Your password and two-step sign-in", "authenticator two factor"],
  ["Your Dashboard", "settings#dashboard-setting", "Its standard page, and how to arrange your own", "customize customise layout"],
  ["News categories", "settings#news-setting", "The regions, subjects and banners the news shows"],
  ["Google's maps", "settings#google-maps-setting", "Whether the Map tab loads Google's map"],
  ["Page buttons", "settings#floating-buttons", "The calendar's, the notes' and the notepad's, on or off", "notepad"],
  ["Election season", "settings#election-season", "The 2026 midterm counts at the head of every page", "midterms"],
  ["Tour of the site", "settings#site-tour", "A short walk round it", "tutorial help guide"],
  ["Terms of Use", "legal#terms", "Terms & Policies"],
  ["Privacy Policy", "legal#privacy", "Terms & Policies"],
  ["Cookie Policy", "legal#cookies", "Terms & Policies"],
  ["Your Privacy Rights", "legal#gdpr", "Terms & Policies", "gdpr"],
  ["Data & Accuracy", "legal#sources", "Terms & Policies: where the figures come from", "sources licences"],
  ["Accessibility", "legal#accessibility", "Terms & Policies"],
];

/** Other names a country goes by, beside its two-letter code. */
const OTHER_NAMES: Record<string, string[]> = {
  US: ["usa", "u.s.", "u.s.a.", "america", "united states of america"],
  GB: ["uk", "u.k.", "britain", "great britain"],
  AE: ["uae", "emirates"],
  NL: ["holland"],
  MM: ["burma"],
  CZ: ["czechia"],
  CI: ["ivory coast", "cote divoire"],
  SZ: ["swaziland"],
  CV: ["cabo verde"],
  TL: ["east timor"],
  MK: ["macedonia"],
  TR: ["turkey", "turkiye"],
  CD: ["drc", "democratic republic of the congo", "congo-kinshasa", "zaire"],
  CG: ["congo-brazzaville", "congo"],
  KR: ["republic of korea", "korea"],
  KP: ["dprk", "korea"],
  RU: ["russian federation"],
  VA: ["holy see"],
  IR: ["persia"],
  LK: ["ceylon"],
  TW: ["republic of china"],
  CN: ["prc", "people's republic of china"],
};
const NAME = new Map(countriesData.map((c) => [c.code, c.name]));
const ID = new Map(countriesData.map((c) => [c.code, c.id]));
const STATE = new Map(usStatesData.map((s) => [s.abbreviation, s.name]));
/** A place by the key the History and Policy files have it under: "FR", "US-CA", "us-ca", "world", "north-america". */
const CONTINENT: Record<string, string> = { world: "The world", africa: "Africa", asia: "Asia", europe: "Europe", "north-america": "North America", "south-america": "South America", oceania: "Oceania" };
const placeOf = (key: string) => CONTINENT[key] ?? NAME.get(key) ?? STATE.get(key.slice(3).toUpperCase()) ?? key;
const countryTo = (cc: string) => (ID.has(cc) ? `/dashboard/countries?open=${q(ID.get(cc)!)}` : "/dashboard/countries");

/* ── With the page: the pages, the countries, the US states, the profiled cities and the economies ── */
const FIRST: SearchResult[] = [
  ...PAGES.map(([label, to, about]) => entry({ id: `page-${to}`, label, sublabel: about, type: "Page", to })),
  ...countriesData.map((c) =>
    entry({ id: `country-${c.id}`, label: c.name, sublabel: `${c.continent} · ${c.capital}`, type: "Country", to: countryTo(c.code), also: [c.code.toLowerCase(), ...(OTHER_NAMES[c.code] ?? [])] }),
  ),
  ...usStatesData.map((s) =>
    entry({ id: `state-${s.id}`, label: s.name, sublabel: `${s.region} · ${s.capital}`, type: "State", to: `/dashboard/states?open=${q(s.id)}`, also: [s.abbreviation.toLowerCase()] }),
  ),
  ...citiesData.map((c) => entry({ id: `city-${c.id}`, label: c.name, sublabel: `${c.country} · ${c.region}`, type: "City", to: `/dashboard/cities?open=${q(c.id)}` })),
  ...economiesData.map((e) => entry({ id: `economy-${e.id}`, label: e.name, sublabel: `Economy · ${e.entityType} · ${e.currencyCode}`, type: "Economy", to: `/dashboard/economies?open=${q(e.id)}` })),
  entry({ id: "economy-world", label: "Global economy", sublabel: "Every economy added up", type: "Economy", to: "/dashboard/economies?open=world", also: ["world economy"] }),
  ...SETTINGS.map(([label, to, about, also]) => entry({ id: `setting-${to}`, label, sublabel: `${to.startsWith("legal") ? "" : "Settings · "}${about}`, type: "Setting", to: `/dashboard/${to}`, also: also ? [also] : undefined })),
];

/* ── Once the search is used ── */
const json = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok || !/json/.test(r.headers.get("content-type") ?? "")) throw new Error(`${url}: ${r.status}`);
  return r.json() as Promise<T>;
};
const people = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : Math.round(v).toLocaleString("en-US"));

async function places(): Promise<SearchResult[]> {
  const [sub, un, us, towns] = await Promise.all([
    import("@/data/subnations"),
    import("@/data/unCities"),
    import("@/data/usCounties"),
    // The towns: a file of its own, and the search goes on without it should it not come.
    json<{ towns: [name: string, cc: string, id: number, people: number, region: string][] }>("/search/towns.json").catch(() => ({ towns: [] })),
  ]);
  // A town that is one of the UN's cities by the same name in the same country is not listed twice.
  /** "Tōkyō (Tokyo)" goes by both. */
  const both = (name: string) => (name.includes("(") ? fold(name).split(/[()]/).map((x) => x.trim()).filter(Boolean) : []);
  const cityNames = new Set(un.UN_CITIES.flatMap((c) => [fold(c[2]), ...both(c[2])].map((n) => `${c[0]}|${n}`)));
  return [
    ...un.UN_CITIES.map((c) =>
      entry({ id: `un-${c[0]}-${c[1]}`, label: c[2], sublabel: `${placeOf(c[0])} · ${people(c[8])} people, 2025 (UN)${c[5] ? " · capital" : ""}`, type: "City", to: `/dashboard/cities?open=un-${c[0]}-${c[1]}`, also: both(c[2]) }),
    ),
    // A US state is found as a state: its division's record is left out of the list, so that it is not there twice.
    ...sub.SUBNATIONS.filter((s) => !(s.cc === "US" && s.code && STATE.has(s.code.slice(3)))).map((s) =>
      entry({
        id: `division-${s.id}`,
        label: s.name,
        sublabel: [s.kind || "Division", placeOf(s.cc), s.capital ? `capital ${s.capital}` : ""].filter(Boolean).join(" · "),
        type: "Division",
        to: `/dashboard/subnations?open=${q(s.id)}`,
        // Bavaria's own name on the maps is Bayern: its article's name answers too.
        also: s.article && fold(s.article) !== fold(s.name) ? [fold(s.article)] : undefined,
      }),
    ),
    ...us.US_COUNTIES.map((x) => entry({ id: `county-${x[0]}`, label: x[1], sublabel: `County · ${STATE.get(x[2]) ?? x[2]}`, type: "County", to: `/dashboard/subnations?open=county:${x[0]}` })),
    ...towns.towns
      .filter((t) => !cityNames.has(`${t[1]}|${fold(t[0])}`))
      .map((t) => entry({ id: `town-${t[2]}`, label: t[0], sublabel: `${[t[4], placeOf(t[1])].filter(Boolean).join(" · ")} · ${people(t[3])} people (GeoNames)`, type: "Town", to: `/dashboard/subnations?open=place:${t[1]}:${t[2]}` })),
  ];
}

async function inOffice(): Promise<SearchResult[]> {
  const [leaders, reps, states, royals] = await Promise.all([import("@/data/leaderIndex"), import("@/data/representatives"), import("@/data/stateIndicators"), import("@/data/royalFamiliesData")]);
  const out: SearchResult[] = [];
  // One answer a person: the profile first, then the office they are listed under.
  const person = (cc: string, r: Pick<SearchResult, "id" | "label" | "sublabel" | "to">) => r.label && out.push(entry({ ...r, type: "Person", who: `${cc}|${fold(r.label)}`, now: !/^former/i.test(r.sublabel) }));
  for (const [cc, list] of Object.entries(leaders.LEADERS_BY_COUNTRY)) for (const l of list) person(cc, { id: `leader-${l.id}`, label: l.name, sublabel: `${l.title} · ${placeOf(cc)}`, to: `/dashboard/world-leaders?open=${q(l.id)}` });
  for (const m of royals.ROYAL_FAMILIES) person(m.countryCode ?? "", { id: `monarch-${m.id}`, label: m.name, sublabel: `${m.title} · ${m.country}`, to: `/dashboard/world-leaders?monarch=${q(m.id)}` });
  for (const [cc, name, , , lines] of reps.NATIONAL_HEADS)
    for (const [, said] of lines) {
      // "President – Badra Gunba": the office, a dash, the name.
      const cut = said.split(" – ");
      if (cut.length === 2) person(cc, { id: `head-${cc || name}-${cut[1]}`, label: cut[1], sublabel: `${cut[0]} · ${name}`, to: ID.has(cc) ? countryTo(cc) : "/dashboard/maps" });
    }
  for (const s of usStatesData) {
    const i = states.STATE_INDICATORS[s.id];
    if (!i) continue;
    const to = `/dashboard/states?open=${q(s.id)}`;
    if (i.governor?.name) person("US", { id: `governor-${s.id}`, label: i.governor.name, sublabel: `Governor · ${s.name}`, to });
    for (const x of i.senators ?? []) person("US", { id: `senator-${s.id}-${x.name}`, label: x.name, sublabel: `US Senator · ${s.name}`, to });
  }
  return out;
}

async function things(): Promise<SearchResult[]> {
  const [groups, ideas, resources, indexes, framework, companies, schools, stateSchools, history, policy, conditions, subjects] = await Promise.all([
    import("@/data/alliances"),
    import("@/lib/ideas"),
    import("@/data/resourceList"),
    import("@/data/countryIndexes"),
    import("@/data/societyIndexFramework"),
    import("@/data/topCompanies"),
    import("@/data/universities"),
    import("@/data/stateUniversities"),
    import("@/data/historyIndex"),
    import("@/data/policyList"),
    import("@/lib/newsConditions"),
    import("@/lib/newsSubjects"),
  ]);
  const economy = new Map(economiesData.map((e) => [e.name, e.id]));
  const city = new Map(citiesData.map((c) => [c.id, c]));
  const measured = new Set(framework.DOMAINS.flatMap((d) => d.indicators.map((i) => fold(i.label))));
  const places = [...countriesData.map((c) => ({ key: c.code, name: c.name, news: c.uninhabited ? "" : `c:${c.code}`, map: `country=${c.code}` })), ...usStatesData.map((s) => ({ key: `US-${s.abbreviation}`, name: s.name, news: `s:${s.id}`, map: `state=${s.abbreviation}` }))];
  const listed = new Set<string>();
  /** A university once in its country, wherever it is listed first. */
  const school = (cc: string, id: string, name: string, about: string | undefined, where: string, to: string) => {
    const k = `${fold(name)}|${cc}`;
    if (listed.has(k)) return [];
    listed.add(k);
    return [entry({ id: `school-${id}-${name}`, label: name, sublabel: about ? `${about.charAt(0).toUpperCase()}${about.slice(1)}` : where, type: "University", to })];
  };
  const ages = (key: string) => {
    const n = history.HISTORY_INDEX[key]?.[0];
    return n ? `${n} events on one line, and in order` : "";
  };
  return [
    // The alliances and blocs, by their short name too: "NATO" answers as well as its full name.
    ...groups.ALLIANCES.map((a) =>
      entry({ id: `group-${a.id}`, label: a.name, sublabel: `${a.kind}${a.short && a.short !== a.name ? ` · ${a.short}` : ""}`, type: "Group", to: `/dashboard/world-leaders?alliance=${q(a.id)}`, also: a.short ? [fold(a.short)] : undefined }),
    ),
    // The political theories, forms of governance, philosophies and doctrines, each opening in its window on the World Leaders page.
    ...ideas.IDEAS.map((p) => entry({ id: `idea-${p.kind}-${p.name}`, label: p.name, sublabel: `${ideas.IDEA_KINDS[p.kind].one} · ${p.classed}`, type: "Idea", to: ideas.ideaPath(p) })),
    ...resources.RESOURCES.map((r) => entry({ id: `resource-${r.name}`, label: r.name, sublabel: "Commodity · its price, producers and holders", type: "Commodity", to: `/dashboard/economies?resource=${q(r.name)}` })),
    // What the Indexes page measures a society by, field by field; then the published indexes that stand in a country's window alone.
    ...framework.DOMAINS.flatMap((d) => [
      entry({ id: `field-${d.id}`, label: d.label, sublabel: `Indexes · ${d.description}`, type: "Index", to: `/dashboard/indexes?find=${q(d.label)}&section=found` }),
      ...d.indicators.map((i) => entry({ id: `indicator-${d.id}-${i.id}`, label: i.label, sublabel: `${i.source} · ${i.description}`, type: "Index", to: `/dashboard/indexes?find=${q(i.label)}&section=found` })),
    ]),
    ...indexes.INDEX_DEFS.filter((d) => !measured.has(fold(d.name))).map((d) => entry({ id: `index-${d.id}`, label: d.name, sublabel: `${d.by} · ${d.what} · in each country's window`, type: "Index", to: "/dashboard/countries" })),
    ...Object.entries(companies.TOP_COMPANIES).flatMap(([name, list]) =>
      economy.has(name) ? list.map((c) => entry({ id: `company-${name}-${c.name}`, label: c.name, sublabel: [c.industry, name].filter(Boolean).join(" · "), type: "Company", to: `/dashboard/economies?open=${q(economy.get(name)!)}` })) : [],
    ),
    ...Object.entries(schools.COUNTRY_UNIVERSITIES).flatMap(([cc, list]) => list.flatMap((u) => school(cc, cc, u.name, u.about, `University · ${placeOf(cc)}`, countryTo(cc)))),
    ...Object.entries(schools.CITY_UNIVERSITIES).flatMap(([id, list]) => (city.has(id) ? list.flatMap((u) => school(city.get(id)!.countryCode, id, u.name, u.about, `University · ${city.get(id)!.name}`, `/dashboard/cities?open=${q(id)}`)) : [])),
    ...Object.entries(stateSchools.STATE_UNIVERSITIES).flatMap(([id, list]) =>
      Object.entries(list).flatMap(([name, u]) => school("US", id, name, u.about, `University · ${STATE.get(id.toUpperCase()) ?? ""}`, `/dashboard/states?open=${q(id)}`)),
    ),
    // What the pages have of each place.
    ...Object.keys(CONTINENT).flatMap((key) => [
      entry({ id: `history-${key}`, label: `${CONTINENT[key]}: history`, sublabel: ages(key), type: "History", to: `/dashboard/elections${key === "world" ? "" : `?place=${key}`}` }),
      entry({ id: `accounts-${key}`, label: `${CONTINENT[key]}: historic accounts`, sublabel: "Unrest, revolutions, wars, terrorism, disasters and epidemics", type: "History", to: `/dashboard/elections?place=${key}&section=accounts` }),
    ]),
    entry({ id: "governed-world", label: "The world: how it has been governed", sublabel: "Every country's changes of regime, and the presidential votes of each US state", type: "History", to: "/dashboard/elections?section=governed" }),
    ...places.flatMap((p) => [
      ...(history.HISTORY_INDEX[p.key]
        ? [
            entry({ id: `history-${p.key}`, label: `${p.name}: history`, sublabel: ages(p.key), type: "History", to: `/dashboard/elections?place=${p.key}` }),
            entry({ id: `governed-${p.key}`, label: `${p.name}: how it has been governed`, sublabel: "Its regimes, or its votes for president, and each change", type: "History", to: `/dashboard/elections?place=${p.key}&section=governed` }),
            entry({ id: `accounts-${p.key}`, label: `${p.name}: historic accounts`, sublabel: "Unrest, revolutions, wars, terrorism, disasters and epidemics", type: "History", to: `/dashboard/elections?place=${p.key}&section=accounts` }),
          ]
        : []),
      ...(policy.POLICY_COUNTS[p.key] ?? policy.POLICY_COUNTS[p.key.toLowerCase()]
        ? [entry({ id: `policy-${p.key}`, label: `${p.name}: policy`, sublabel: "Its agenda, its laws and what it spends, area by area", type: "Policy", to: `/dashboard/policy?place=${p.key}&section=row` })]
        : []),
      ...(p.news ? [entry({ id: `news-${p.key}`, label: `${p.name}: news`, sublabel: "The latest headlines naming it", type: "News", to: `/dashboard/news?where=${q(p.news)}` })] : []),
      entry({ id: `map-${p.key}`, label: `${p.name}: map`, sublabel: "Its divisions on the World Maps page", type: "Map", to: `/dashboard/maps?${p.map}` }),
    ]),
    ...subjects.CONTINENTS.map((c) => entry({ id: `news-${c}`, label: `${c}: news`, sublabel: "The latest headlines naming a country there", type: "News", to: `/dashboard/news?where=${q(`cont:${c}`)}` })),
    ...conditions.CONDITIONS.filter((c) => c.id !== "other").map((c) => entry({ id: `news-${c.id}`, label: c.label, sublabel: "News · the latest headlines on it, from everywhere", type: "News", to: `/dashboard/news?about=${c.id}` })),
  ];
}

/** Where each page's sections are, and what it must have open to show one. */
const PANE_PATH: Record<string, string> = {
  worldview: "worldview", states: "states", countries: "countries", cities: "cities", economies: "economies", leaders: "world-leaders", policy: "policy", rankings: "rankings", indexes: "indexes", news: "news", maps: "maps",
};
const PANE_VIEW: Record<string, string> = { "economies/resources": "view=resources&", "economies/minerals": "view=resources&" };
/** Sections a reader can only add to a Dashboard: no page has them to be opened at. */
const DASHBOARD_ONLY = new Set(["news/relations", "news/yours"]);
async function sections(): Promise<SearchResult[]> {
  const { PANES, PANE_PAGES } = await import("@/lib/dashboardPanes");
  const starburst = entry({ id: "section-starburst", label: "Starburst globe", sublabel: "Worldview · The world on a globe that turns, a ray for every country as long as its figure", type: "Section", to: "/dashboard/worldview?drawn=starburst&section=map", also: ["the world in one burst", "burst map", "starburst map"] });
  return [starburst, ...PANES.filter((p) => !DASHBOARD_ONLY.has(p.ref)).map((p) => {
    if (p.ref === "news/saved") return entry({ id: `section-${p.ref}`, label: p.name, sublabel: `My Notes · ${p.sub}`, type: "Section", to: "/dashboard/notes" });
    const [page, id] = p.ref.split("/");
    // The page opens on the starburst: who looks for the map is shown the map.
    if (p.ref === "worldview/map") return entry({ id: `section-${p.ref}`, label: p.name, sublabel: `Worldview · ${p.sub}`, type: "Section", to: "/dashboard/worldview?drawn=map&section=map" });
    return entry({ id: `section-${p.ref}`, label: p.name, sublabel: `${PANE_PAGES[page as keyof typeof PANE_PAGES]} · ${p.sub}`, type: "Section", to: `/dashboard/${PANE_PATH[page]}?${PANE_VIEW[p.ref] ?? ""}section=${id}` });
  })];
}

/** What people call a measure, where it is not the name the site gives it. */
const CALLED: Record<string, string> = {
  gdpTotal: "gross domestic product output size of economy", gdpPerCapita: "gdp per person income per head", gdpGrowth: "economic growth", unemployment: "jobless unemployed jobs", inflation: "cost of living prices cpi",
  extremePoverty: "poverty poor", povertyPct: "poverty rate poor", hunger: "hunger undernourishment food malnutrition", gini: "inequality wealth gap", gii: "gender equality", parliamentFemale: "women in politics female", laborFemale: "female labour labor force",
  lifeExpectancy: "how long people live lifespan", childDeaths: "child mortality infant mortality", maternalMortality: "maternal mortality", physicians: "physicians", measles: "vaccination immunisation immunization", healthSpend: "healthcare spending health expenditure",
  literacy: "literacy rate", bachelorsPct: "college degree university graduates", schoolSpend: "education spending", homicide: "murder rate murders killings", roadDeaths: "traffic deaths road safety", incarceration: "prison jail incarceration rate prisoners",
  civil: "freedom human rights", expression: "free speech press freedom", voice: "democracy accountability", cpiScore: "corruption perceptions index", pm25: "air pollution pm2.5 air quality smog", co2: "co2 carbon emissions climate", renewables: "clean energy renewable",
  internetPct: "internet access users online", electricityAccess: "electricity access power", safeWater: "clean water access", population: "how many people live", areaKm2: "size land area largest", hdi: "human development index", medianAge: "age", age65Pct: "elderly old ageing aging", birthRate: "birth rate",
};
/** "gdpPerCapita" is "gdp per capita". */
const idWords = (id: string) => id.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toLowerCase();
/** A source by its publisher: "World Bank - World Development Indicators, ..." is the World Bank. */
const publisher = (label: string) => label.split(/ [—–-] |, /)[0];
const small = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

type Measures = typeof import("@/lib/compareMeasures")["MEASURES"];
type Rows = ReturnType<typeof import("@/lib/rankRows")["buildCountryRows"]>;
/** The measures and the places they can be read of, once in: what answers a question of both. */
let asked: { measures: { m: Measures[number]; name: string; words: string }[]; rows: { r: Rows[number]; key: string; also: readonly string[] }[] } | null = null;

async function figures(): Promise<SearchResult[]> {
  const [{ MEASURES }, { buildCountryRows, buildStateRows }, { WORLD_FIGURES, WORLD_PANEL_LINKS }] = await Promise.all([import("@/lib/compareMeasures"), import("@/lib/rankRows"), import("@/components/WorldCard")]);
  // The site's own score is worked out on the Compare page, among all its places, and is read there.
  const held = MEASURES.filter((m) => m.id !== "composite");
  const codes = new Map<string, readonly string[]>([...countriesData.map((c) => [`country-${c.id}`, [c.code.toLowerCase(), ...(OTHER_NAMES[c.code] ?? [])]] as const), ...usStatesData.map((s) => [`state-${s.id}`, [s.abbreviation.toLowerCase()]] as const)]);
  asked = {
    measures: held.map((m) => ({ m, name: wordsOf(m.label).join(" "), words: `${fold(m.label)} ${idWords(m.id)} ${CALLED[m.id] ?? ""}` })),
    rows: [...buildCountryRows(), ...buildStateRows()].map((r) => ({ r, key: wordsOf(r.name).join(" "), also: codes.get(r.id) ?? [] })),
  };
  return [
    ...held.map((m) => entry({ id: `measure-${m.id}`, label: m.label, sublabel: `Every place ranked · ${m.about}`, type: "Figure", to: `/dashboard/rankings?rank=${m.id}&section=ranked`, also: [idWords(m.id), ...(CALLED[m.id] ? [CALLED[m.id]] : [])] })),
    ...WORLD_FIGURES.map((f) => entry({ id: `world-${f.id}`, label: /world/i.test(f.label) ? f.label : `The world: ${small(f.label)}`, sublabel: `${f.value} · ${f.year} · ${publisher(f.source)}`, type: "Figure", to: `/dashboard/worldview?section=${f.panel}` })),
    ...WORLD_PANEL_LINKS.map((p) => entry({ id: `panel-${p.panel}`, label: `The world: ${small(p.name)}`, sublabel: `Worldview · ${p.sub}`, type: "Section", to: `/dashboard/worldview?section=${p.panel}` })),
  ];
}

async function records(): Promise<SearchResult[]> {
  const [events, held, titles, leaders, { POLICY_AREAS }] = await Promise.all([
    json<Record<string, [title: string, when: string, kind: string][]>>("/search/events.json").catch(() => ({})),
    json<{ before: Record<string, [name: string, office: string, from: string, to: string, head: number][]>; now: Record<string, [name: string, posts: string][]> }>("/search/people.json").catch(() => ({ before: {}, now: {} })),
    json<Record<string, (string | null)[]>>("/policies/names.json").catch(() => ({})),
    import("@/data/leaderIndex"),
    import("@/data/policyList"),
  ]);
  const out: SearchResult[] = [];
  /** The window that tells of a country's past leaders and its cabinet: its leader's in office, at the tab for it; its own where no leader of it is profiled. */
  const seat = (cc: string, head: number | null, tab: string) => {
    const inOffice = (leaders.LEADERS_BY_COUNTRY[cc] ?? []).filter((l) => !/^former/i.test(l.title));
    const l = (head === null ? undefined : inOffice.find((x) => /prime minister|premier|chancellor|taoiseach/i.test(x.title) !== !!head)) ?? inOffice[0];
    return l ? `/dashboard/world-leaders?open=${q(l.id)}&tab=${tab}` : countryTo(cc);
  };
  for (const [cc, list] of Object.entries(held.now)) for (const [name, posts] of list) out.push(entry({ id: `minister-${cc}-${name}`, label: name, sublabel: `${posts} · ${placeOf(cc)}`, type: "Person", to: seat(cc, null, "cabinet"), now: true, who: `${cc}|${fold(name)}` }));
  for (const [cc, list] of Object.entries(held.before)) {
    // Someone who has held an office more than once is one answer, with every term.
    const terms = new Map<string, { name: string; head: number; offices: Map<string, string[]> }>();
    for (const [name, office, from, to, head] of list) {
      const t = terms.get(name) ?? { name, head, offices: new Map<string, string[]>() };
      t.offices.set(office, [from === to ? from : `${from}–${to}`, ...(t.offices.get(office) ?? [])]);
      terms.set(name, t);
    }
    for (const t of terms.values())
      out.push(
        entry({
          id: `past-${cc}-${t.name}`,
          label: t.name,
          sublabel: [...t.offices].map(([office, years]) => `${office}, ${years.join(", ")}`).join(" · "),
          type: "Person",
          to: seat(cc, t.head, "predecessors"),
          who: `${cc}|${fold(t.name)}`,
        }),
      );
  }
  // The world's own events before the countries'.
  for (const [key, list] of Object.entries(events).sort(([a], [b]) => Number(b === "world") - Number(a === "world")))
    for (const [title, when] of list) out.push(entry({ id: `event-${key}-${title}-${when}`, label: title, sublabel: `${when} · ${placeOf(key)}`, type: "Event", to: `/dashboard/elections?place=${key}&event=${q(title)}&when=${q(when)}` }));
  for (const [key, areas] of Object.entries(titles)) {
    // The Union's acts are in force in every member, and are read on the members' rows: the largest's opens.
    const eu = key === "EU";
    areas.forEach((text, i) => {
      for (const title of (text ?? "").split("\n"))
        if (title) out.push(entry({ id: `law-${key}-${i}-${title}`, label: title, sublabel: `${POLICY_AREAS[i]} · ${eu ? "European Union law, in force in every member" : placeOf(key)}`, type: "Law", to: `/dashboard/policy?place=${eu ? "DE" : key.toUpperCase()}&area=${q(POLICY_AREAS[i])}&policy=${q(title)}&section=details` }));
    });
  }
  return out;
}

/* ── The parts, as they come in ── */
const PARTS = [places, inOffice, things, sections, figures, records];
const got: (SearchResult[] | null)[] = PARTS.map(() => null);
const asking = PARTS.map(() => false);
let version = 0;
const told = new Set<() => void>();
/** Asks for the rest of the list: once, and again for any part that did not come. */
export function askForSearch() {
  PARTS.forEach((part, i) => {
    if (got[i] || asking[i]) return;
    asking[i] = true;
    part()
      .then(
        (list) => {
          got[i] = list;
          every = null;
          version++;
          told.forEach((f) => f());
        },
        () => {},
      )
      .finally(() => {
        asking[i] = false;
      });
  });
}
/** Draws again as each part comes in. */
export const useSearchParts = () =>
  useSyncExternalStore(
    (f) => {
      told.add(f);
      return () => told.delete(f);
    },
    () => version,
  );
export const searchIsWhole = () => got.every(Boolean);

let every: SearchResult[] | null = null;
/** All there is now. With the UN's cities in, they stand for the few profiled ones, which they include. */
const all = () => (every ??= [...(got[0] ? FIRST.filter((r) => r.type !== "City") : FIRST), ...got.flatMap((p) => p ?? [])]);

/* ── How well an entry answers ── */
const FILLER = new Set(["of", "the", "in", "and", "for", "to", "a", "an", "on", "at", "by", "is", "are", "was", "what", "who", "how", "where", "when", "does", "do"]);
const wordsOf = (s: string) => {
  const w = fold(s).split(/[^\p{L}\p{N}.']+/u).filter(Boolean);
  const kept = w.filter((x) => !FILLER.has(x));
  return kept.length ? kept : w;
};
const LETTER = /[\p{L}\p{N}]/u;
/** Whether a word of a name begins so. */
function begins(s: string, w: string): boolean {
  for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) if (i === 0 || !LETTER.test(s[i - 1])) return true;
  return false;
}
/** What is looked for most by a few letters of it: a whole word is not asked of these before they come first. */
const SOUGHT = new Set<SearchType>(["Page", "Country", "State"]);

/**
 * From 0, its very name, up; -1 where it does not answer. Its name's beginning comes before a word inside it, a whole word
 * before a part of one ("Paris Agreement" before Parisi), and its name before the line under it. Several words are looked
 * for one by one, in its name, in the line under it and in what its kind is called: "france economy", "president of france".
 */
function answers(r: SearchResult, text: string, words: string[]): number {
  if (r.key === text || r.also?.includes(text)) return 0;
  const at = r.key.indexOf(text);
  const whole = at >= 0 && (text.length < 4 || SOUGHT.has(r.type) || !r.key[at + text.length] || !LETTER.test(r.key[at + text.length]));
  if (at === 0) return whole ? 1 : 1.5;
  if (at > 0 && !LETTER.test(r.key[at - 1])) return whole ? 2 : 2.2;
  if (words.length > 1) {
    let named = 0;
    let said = 0;
    const own: string[] = [];
    for (const w of words) {
      if (begins(r.key, w)) {
        named++;
        own.push(w);
      } else if (begins(r.subkey, w) || r.also?.some((x) => begins(x, w))) said++;
      else if (!begins(TYPE_WORDS[r.type], w)) return at > 0 ? 3 : -1;
    }
    // Its whole name and what it is: "gold price", "france economy", "texas state".
    if (named && named < words.length && own.join(" ") === r.key) return 1.1;
    // An office and its place, for whoever holds it now: "president of france", "governor of texas".
    if (r.now && said === words.length) return 1.2;
    if (named === words.length) return 2.5;
    // Its kind alone is no answer: one of the words must be its own.
    return named + said ? 4 - (named * 2 + said) / (words.length * 2) + 0.2 : -1;
  }
  if (at > 0) return 3;
  if (r.also?.some((x) => begins(x, text))) return 3.5;
  return begins(r.subkey, text) ? 4 : text.length > 3 && r.subkey.includes(text) ? 5 : -1;
}

/** A place and a measure in one question, in either order: the figure itself, with its year and who publishes it. */
function figuresOf(words: string[]): SearchResult[] {
  if (!asked || words.length < 2) return [];
  const { measures, rows } = asked;
  const placed = (text: string) => {
    const named = rows.filter((x) => x.key === text || x.also.includes(text));
    return named.length || text.length < 4 ? named : rows.filter((x) => x.key.startsWith(text)).slice(0, 2);
  };
  const measured = (w: string[]) => {
    const text = w.join(" ");
    return measures
      .filter((x) => w.every((one) => begins(x.words, one)))
      .map((x) => ({ m: x.m, by: x.name === text ? 0 : x.name.startsWith(text) ? 1 : 2 }))
      .sort((a, b) => a.by - b.by)
      .slice(0, 5);
  };
  const found = new Map<string, { r: SearchResult; by: number }>();
  for (let i = 1; i < words.length; i++)
    for (const [place, measure] of [[words.slice(0, i), words.slice(i)], [words.slice(i), words.slice(0, i)]]) {
      const where = placed(place.join(" "));
      if (!where.length) continue;
      for (const { m, by } of measured(measure))
        for (const { r } of where) {
          const f = m.read(r);
          const id = `figure-${m.id}-${r.id}`;
          if (!f || found.has(id)) continue;
          found.set(id, { by, r: entry({ id, label: `${r.name}: ${small(m.label)}`, sublabel: [m.show(f.v), f.y, f.s && publisher(f.s.label)].filter(Boolean).join(" · "), type: "Figure", to: `/dashboard/rankings?compare=${q(r.id)}&compareOn=${m.group}&section=compare` }) });
        }
    }
  return [...found.values()].sort((a, b) => a.by - b.by).slice(0, 6).map((x) => x.r);
}

export type Found = { /** How many answer, of each kind. */ counts: Partial<Record<GroupId, number>>; results: SearchResult[] };
/** The best answers first, of every kind or of the one kept to. */
export function searchSite(query: string, group: GroupId, limit: number): Found {
  const text = fold(query.trim().replace(/\s+/g, " "));
  if (text.length < 2) return { counts: {}, results: [] };
  const words = wordsOf(text);
  const list = all();
  const found: { r: SearchResult; score: number; at: number }[] = [];
  for (let at = 0; at < list.length; at++) {
    const score = answers(list[at], text, words);
    if (score >= 0) found.push({ r: list[at], score, at });
  }
  // The best answer first; among equals, the kind of thing, and then the list's own order - the cities are in it largest first.
  found.sort((a, b) => a.score - b.score || TYPE_ORDER[a.r.type] - TYPE_ORDER[b.r.type] || a.at - b.at);
  const counts: Found["counts"] = {};
  const results: SearchResult[] = [];
  const met = new Set<string>();
  for (const r of [...figuresOf(words), ...found.map((x) => x.r)]) {
    if (r.who) {
      if (met.has(r.who)) continue;
      met.add(r.who);
    }
    const g = GROUP_OF[r.type];
    counts[g] = (counts[g] ?? 0) + 1;
    counts.all = (counts.all ?? 0) + 1;
    if (results.length < limit && (group === "all" || g === group)) results.push(r);
  }
  return { counts, results };
}

/** The pages that read their address once, as they open: a link to one of them from itself opens it anew. */
const READS_ONCE = ["rankings", "elections", "news", "maps", "indexes", "policy"].map((p) => `/dashboard/${p}`);
export const opensAnew = (to: string, from: string) => {
  const path = to.split(/[?#]/)[0];
  return path === from && READS_ONCE.includes(path);
};
