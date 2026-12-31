/**
 * The sections of the site's pages that a reader can place on their Dashboard, as asked: every one that stands on a page of
 * information, by the page's name and its own (components/Pane). What a page draws one of for each place - a country's
 * economy, a state's history - is named by the place too, and is listed by components/dashboardLists.
 */
import type { Width } from "./dashboardLayout";

/** `min` is the narrowest it reads well at, in pixels. */
type Size = { w: Width; min: number };
export type PaneDef = Size & { ref: string; name: string; sub: string };
/** The pages, as the site's menu names them. */
export const PANE_PAGES = {
  worldview: "Worldview",
  states: "US States",
  countries: "Countries",
  cities: "Cities",
  economies: "Economies",
  leaders: "World Leaders",
  policy: "Policy",
  rankings: "Compare",
  indexes: "Indexes",
  news: "News",
  maps: "World Maps",
} as const;
export type PanePage = keyof typeof PANE_PAGES;

const pane = (ref: `${PanePage}/${string}`, name: string, sub: string, min = 330, w: Width = 12): PaneDef => ({ ref, name, sub, min, w });

export const PANES: PaneDef[] = [
  pane("worldview/map", "The world map", "Every country, state, county and town, with its figures beside it", 860),
  pane("worldview/status", "Current status of the world", "The latest published on it, subject by subject"),
  pane("worldview/life", "Life on Earth", "Species, ecosystems and ecological projects", 700),
  pane("worldview/headlines", "World headlines", "The last two days"),
  pane("states/tiles", "US states in figures", "How many, their people, their largest economy and unemployment", 620),
  pane("states/nation", "United States of America", "The nation's own figures", 700),
  pane("states/headlines", "US headlines and dates to watch", "National news, elections and data releases"),
  pane("countries/tiles", "Countries in figures", "How many, their output and their people", 620),
  pane("countries/snapshot", "International snapshot", "The highest and the lowest countries", 700),
  pane("countries/headlines", "Country headlines", "The last two days, the countries you follow first"),
  pane("cities/tiles", "Cities in figures", "The largest, the densest and the fastest grown", 620),
  pane("cities/headlines", "City headlines", "The last two days"),
  pane("economies/tiles", "The world economy in figures", "Output, growth, the largest market and inflation", 620),
  pane("economies/world", "Global economy", "Every economy added up, by region and by the largest contributors, with the world's prices, jobs and debt", 440),
  pane("economies/status", "Current status of the world economy", "The latest published on it, subject by subject"),
  pane("economies/converter", "Currency converter", "At the European Central Bank's reference rates", 560),
  pane("economies/headlines", "Economy headlines", "The last three days"),
  pane("economies/resources", "Global resource markets", "Every commodity's price, output and largest producer", 860),
  pane("economies/minerals", "Rare earth and critical minerals", "Who mines them, as a share of the world's output", 560),
  pane("leaders/ideas", "Ideologies, governments, philosophies and doctrines", "As cards or a list, each with a window of its own"),
  pane("leaders/tiles", "World leaders in figures", "How many are in office, and where", 620),
  pane("leaders/headlines", "Leaders in the news", "The last two days"),
  pane("policy/headlines", "Policy headlines", "The last two days"),
  pane("policy/calculator", "Policy calculator", "Move spending from one area to another", 560),
  pane("rankings/compare", "Compare countries and US states", "Up to six side by side, by figures or by system", 580),
  pane("rankings/ranking", "The ranking", "Every country and US state, by the measure you choose", 680),
  pane("rankings/headlines", "Country and state headlines", "The last two days"),
  pane("indexes/tiles", "Indexes in figures", "How many indexes, in how many fields, from how many sources", 620),
  pane("indexes/headlines", "Policy and society headlines", "The last two days"),
  pane("news/saved", "Your saved articles", "The stories you have bookmarked"),
  pane("news/relations", "Relations in the news", "Headlines naming two places or more", 330, 6),
  pane("news/yours", "Your places in the news", "Headlines about the places you follow", 330, 6),
  pane("maps/regions", "The world, region by region", "Swiped through, put together and taken apart, down to the county and the town"),
  pane("maps/world", "World map of living conditions", "Every country, with layers to turn on", 560),
  pane("maps/country", "A country's own map", "The United States, or any country you pick, by its divisions", 560),
  pane("maps/division", "A state's or province's map", "Its counties or municipalities", 560),
  pane("maps/headlines", "Headlines by place", "The last two days"),
  pane("maps/about", "Why these projections", "How the maps are drawn", 330, 6),
  pane("maps/sources", "The maps' sources", "Whose borders and outlines they are", 330, 6),
];
const NAMED = new Map(PANES.map((p) => [p.ref, p]));

/** Those named by what they are of as well: "place/FR/economy", "condition/health". */
const OF: Record<string, Size> = {
  figures: { w: 12, min: 560 },
  place: { w: 12, min: 620 },
  status: { w: 12, min: 330 },
  areas: { w: 12, min: 560 },
  events: { w: 12, min: 330 },
  governed: { w: 12, min: 480 },
  accounts: { w: 12, min: 620 },
  resource: { w: 4, min: 230 },
  condition: { w: 6, min: 330 },
  cities: { w: 4, min: 250 },
  divisions: { w: 4, min: 250 },
};
export const paneSize = (ref: string): Size => NAMED.get(ref) ?? OF[ref.split("/")[0]] ?? { w: 12, min: 330 };
export const panesOf = (page: PanePage): PaneDef[] => PANES.filter((p) => p.ref.startsWith(`${page}/`));
export const paneNamed = (ref: string) => NAMED.get(ref);
