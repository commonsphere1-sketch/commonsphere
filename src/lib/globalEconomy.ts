/**
 * The world's economy added up, as asked: every economy the site holds a GDP for, its own latest published one, put together -
 * who makes it, region by region, the largest contributors first. The sum is the site's own and is said to be; beside it stands
 * the World Bank's own world total, which also fills in the years some economies have not published.
 *
 * Counted once each. Six places have a GDP of their own here and are inside another's as well - France's overseas departments
 * are regions of France in its accounts, and Åland one of Finland's - so they are left out of the sum and named. The places
 * nobody publishes a GDP for are named too.
 */
import { countriesData } from "../data/countriesData";
import { ECONOMY_FIGURE_SOURCES, economiesData, type Economy } from "../data/economiesData";
import { MORE_ECONOMIES_SOURCE } from "../data/economiesMore";
import { WORLD_GDP_T, WORLD_GDP_YEAR, economyCode, economyFlag, isGroup, statusOf } from "./economyFace";
import { headlineMark } from "./headlineMarks";
import { has } from "./na";

type Cite = { label: string; url: string };
export type Field = "gdpTrillions" | "gdpGrowthRate" | "gdpPerCapita" | "inflationRate" | "unemploymentRate" | "debtToGDPRatio";

/** Those whose GDP is inside another economy's, by code, and whose it is inside. */
export const WITHIN: Record<string, string> = { GF: "France", GP: "France", MQ: "France", RE: "France", YT: "France", AX: "Finland" };

const CONTINENT = new Map(countriesData.map((c) => [c.code, c.continent as string]));

/** The year an economy's figure is for: from the source it is cited to, or the card's own record. */
export const yearOf = (e: Economy, field: Field): string | undefined =>
  (ECONOMY_FIGURE_SOURCES[e.id] as Partial<Record<Field, { year: string }>> | undefined)?.[field]?.year ?? e.figureYears?.[field];

/** Who publishes an economy's GDP. */
export const citesOf = (e: Economy): Cite[] => {
  const own = ECONOMY_FIGURE_SOURCES[e.id]?.gdpTrillions;
  return own ? [{ label: own.label, url: own.url }] : (e.dataSources ?? [MORE_ECONOMIES_SOURCE.worldBank]);
};

export type Contributor = { economy: Economy; rank: number; region: string; flag: string | null; /** In trillions of US dollars. */ gdp: number; /** Of the World Bank's world total, as every economy's card has it. */ share: number; year: string | undefined };

export const REGION_COLOR = (region: string) => headlineMark(region).color;

export function globalEconomy() {
  const places = economiesData.filter((e) => !isGroup(e));
  const code = (e: Economy) => economyCode(e) ?? "";
  const counted = places.filter((e) => has(e.gdpTrillions) && !WITHIN[code(e)]);
  const list: Contributor[] = counted
    .map((e) => ({ economy: e, rank: 0, region: CONTINENT.get(code(e)) ?? "", flag: economyFlag(e)?.replace("/w640/", "/w40/") ?? null, gdp: e.gdpTrillions, share: (e.gdpTrillions / WORLD_GDP_T) * 100, year: yearOf(e, "gdpTrillions") }))
    .sort((a, b) => b.gdp - a.gdp)
    .map((c, i) => ({ ...c, rank: i + 1 }));
  const total = list.reduce((n, c) => n + c.gdp, 0);

  const regions = [...new Set(list.map((c) => c.region))]
    .map((name) => {
      const of = list.filter((c) => c.region === name);
      const gdp = of.reduce((n, c) => n + c.gdp, 0);
      return { name, count: of.length, gdp, share: (gdp / WORLD_GDP_T) * 100, color: REGION_COLOR(name) };
    })
    .sort((a, b) => b.gdp - a.gdp);

  /** The share the largest n make together. */
  const topShare = (n: number) => list.slice(0, n).reduce((t, c) => t + c.share, 0);
  let half = 0;
  while (half < list.length && topShare(half) < 50) half++;

  const latest = list.filter((c) => c.year === String(WORLD_GDP_YEAR));
  const growing = list.filter((c) => has(c.economy.gdpGrowthRate));
  const priced = list.filter((c) => statusOf(c.economy).key !== "unknown");
  const seen = new Map<string, Cite & { n: number }>();
  for (const c of list) for (const s of citesOf(c.economy)) seen.set(s.label, { label: s.label, url: s.url, n: (seen.get(s.label)?.n ?? 0) + 1 });

  return {
    list,
    total,
    regions,
    topShare,
    /** How few economies make half the world's output. */
    half,
    /** Those whose figure is for the world total's own year, and those for an earlier one. */
    ofLatest: latest.length,
    earlier: list.filter((c) => c.year !== String(WORLD_GDP_YEAR)),
    within: places.filter((e) => has(e.gdpTrillions) && WITHIN[code(e)]).map((e) => ({ economy: e, of: WITHIN[code(e)] })),
    none: places.filter((e) => !has(e.gdpTrillions)),
    grew: { n: growing.filter((c) => c.economy.gdpGrowthRate > 0).length, of: growing.length },
    priced: { of: priced.length, falling: priced.filter((c) => statusOf(c.economy).key === "falling").length, high: priced.filter((c) => statusOf(c.economy).key === "high").length },
    sources: [...seen.values()].sort((a, b) => b.n - a.n).map(({ label, url }) => ({ label, url })),
  };
}
export type GlobalEconomy = ReturnType<typeof globalEconomy>;
