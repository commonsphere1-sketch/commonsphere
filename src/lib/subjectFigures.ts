/**
 * The subjects of the Dashboard's Data Explorer, as asked (31 Dec 2026) in place of its countries, economies, unrest and
 * climate tabs: technology, health, education, living standards, population, safety and rights.
 *
 * Each is a list of figures for the world, by group, as cards of one kind (StatCard's): the latest reading and its move on ten
 * years before, its series, what it measures and why it matters, and how it is shared out - by region and income group where a
 * body publishes that, and the ten highest and ten lowest of every country and territory the site holds a figure for.
 *
 * Every figure is one the site already holds, its publisher named beside it. What is worked out here is said to be: a change
 * between two readings, a share of a total, and which places come first and last.
 *
 * The world's series are read at once; what each subject needs for its countries is read when its tab is opened.
 */
import type { StatCardData, StatChange, StatFact, StatTable, StatTableRow } from "../components/StatCard";
import type { StatGroup } from "../components/StatExplorer";
import { splitChange } from "../components/StatCard";
import { FRONTIER_GROUPS } from "../components/FrontierCards";
import { countriesData } from "../data/countriesData";
import { TREND_DETAILS } from "../data/trendDetails";
import { BY_INCOME, COUNTRY_FIGURES, COUNTRY_FIGURE_SOURCES, INCOME_GROUPS, WORLD, type WorldIndicator, type WorldPoint } from "../data/worldview";
import { EXPLAIN } from "../data/worldviewExplain";
import type { ConditionKey } from "../data/countryCondition";
import type { PanelField } from "../data/countryPanels";
import type { RightsIndex } from "../data/rights";

export type SubjectId = "technology" | "health" | "education" | "living" | "population" | "safety" | "rights";
type Source = { label: string; url: string };

/** A figure of the world's by its id in worldview.ts, or one of FrontierCards' by its name. */
type Ref = string | { frontier: string };
const card = (frontier: string): Ref => ({ frontier });

/** What a tab beside it already lists is not listed twice: who is governed how, what is spent on arms and who holds nuclear ones are Geopolitics'. */
export const SUBJECTS: Record<SubjectId, { /** The Compare page's category on the same subject. */ compare?: string; groups: { title: string; of: Ref[] }[] }> = {
  technology: {
    groups: [
      { title: "Getting online", of: ["internet", "mobile", "broadband", "secureServers"] },
      { title: "Artificial intelligence", of: ["aiInvestment", "genAiInvestment", "aiPublications", card("Largest AI training run"), card("Fastest supercomputer")] },
      { title: "Robots", of: ["robotInstalls", "robotStock"] },
      { title: "Research and invention", of: ["research", "researchers", "sciArticles", "patents", "ipReceipts", card("Government research budget")] },
      { title: "Space", of: [card("Orbital launches"), card("Satellites and probes working"), card("Objects launched into space")] },
      { title: "Clean technology", of: ["evSalesShare", card("Solar panel price"), card("Solar power built"), card("Wind power built")] },
      { title: "Technology sold abroad", of: ["highTechExports", "ictGoodsExports", "ictServiceExports"] },
    ],
  },
  health: {
    compare: "health",
    groups: [
      { title: "How long people live", of: ["lifeExpectancy", "healthyLifeExpectancy"] },
      { title: "Mothers and children", of: ["childMortality", "maternalMortality", "stunting", "measles"] },
      { title: "Illness and loss", of: ["hiv", "suicide"] },
      { title: "Care", of: ["healthSpend", "handwashing"] },
      { title: "Medicine", of: [card("New medicines approved"), card("Cost of a human genome"), card("MRI scanners per million"), card("CT scanners per million"), card("PET scanners per million")] },
    ],
  },
  education: {
    compare: "education",
    groups: [
      { title: "What people have learned", of: ["literacy", "schoolingYears"] },
      { title: "At school and after", of: ["primaryCompletion", "lowerSecondary", "secondaryEnrol", "tertiaryEnrol"] },
      { title: "Money and freedom", of: ["eduSpend", "academicFreedom"] },
    ],
  },
  living: {
    compare: "equality",
    groups: [
      { title: "How life is going", of: ["hdi", "ihdi", "lifeSatisfaction"] },
      { title: "Poverty", of: ["extremePoverty", "poverty420", "poverty830"] },
      { title: "Food", of: ["undernourished", "foodInsecure"] },
      { title: "At home", of: ["electricity", "cleanCooking", "water", "sanitation"] },
      { title: "Work and money", of: ["vulnerableWork", "accounts"] },
    ],
  },
  population: {
    compare: "people",
    groups: [
      { title: "How many people", of: ["population", "popGrowth", "fertility"] },
      { title: "Young and old", of: ["under15", "aged65"] },
      { title: "Where they live", of: ["urban", "migrants", "migrantShare"] },
    ],
  },
  safety: {
    compare: "safety",
    groups: [
      { title: "Killings and the roads", of: ["homicide", "roadDeaths"] },
      { title: "War and those it reaches", of: ["conflicts", "conflictDeaths", "civilianCampaigns", "civilianDeaths", "displaced"] },
      { title: "Armed forces", of: ["armedForces", "militaryGdp", card("Defence research budgets"), card("Military satellites working")] },
    ],
  },
  rights: {
    compare: "rights",
    groups: [
      { title: "Choosing a government", of: ["electoralDemocracy", "voterTurnout"] },
      { title: "Freedoms and the law", of: ["civilLiberties", "freeExpression", "freeAssociation", "physicalIntegrity", "ruleOfLaw", "equalityBeforeLaw"] },
      { title: "Women", of: ["womenCivilLiberties", "womenParliament", "womenMinisters", "workGap"] },
    ],
  },
};

/* ── Country by country ── */

/** `by`: who published it, where that is not the table's own source. */
type PlaceFigure = { name: string; code: string; v: number; y: string | number; by?: string };
type ByPlace = { rows: PlaceFigure[]; source: Source };
type Reader = () => Promise<ByPlace>;
/** A publisher's name without its edition or the way its figures came. */
const short = (label: string) => label.replace(/(,| \().*$/, "");

const each = (of: (c: (typeof countriesData)[number]) => Omit<PlaceFigure, "name" | "code"> | null | undefined) => countriesData.flatMap((c) => {
  const f = of(c);
  return f && Number.isFinite(f.v) ? [{ name: c.name, code: c.code, ...f }] : [];
});
const panel =
  (k: PanelField): Reader =>
  async () => {
    const { COUNTRY_PANELS, PANEL_SOURCES } = await import("../data/countryPanels");
    // The source most of them are from is the table's; the few from another say so.
    const count = new Map<string, number>();
    const rows = each((c) => {
      const f = COUNTRY_PANELS[c.id]?.[k];
      if (!f) return undefined;
      const s = f.s ?? "wb";
      count.set(s, (count.get(s) ?? 0) + 1);
      return { v: f.v, y: f.y, by: s };
    });
    const main = ([...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "wb") as keyof typeof PANEL_SOURCES;
    return { rows: rows.map((r) => ({ ...r, by: r.by === main ? undefined : short(PANEL_SOURCES[r.by as keyof typeof PANEL_SOURCES].label) })), source: PANEL_SOURCES[main] };
  };
const condition =
  (k: ConditionKey): Reader =>
  async () => {
    const { COUNTRY_CONDITION, COUNTRY_CONDITION_SOURCES } = await import("../data/countryCondition");
    return { rows: each((c) => { const f = COUNTRY_CONDITION[c.code]?.[k]; return f && { v: f[0], y: f[1] }; }), source: COUNTRY_CONDITION_SOURCES[k] };
  };
const harm =
  (k: "suicide" | "roadDeaths"): Reader =>
  async () => {
    const { SAFETY, COUNTRY_REPORT_SOURCES } = await import("../data/countryReports");
    return { rows: each((c) => { const f = SAFETY[c.code]?.[k]; return f && { v: f[1], y: f[0] }; }), source: COUNTRY_REPORT_SOURCES.worldBank };
  };
const vdem =
  (k: RightsIndex): Reader =>
  async () => {
    const { RIGHTS, RIGHTS_SOURCE } = await import("../data/rights");
    return { rows: each((c) => { const f = RIGHTS[c.code]?.[k]; return f && { v: f[1], y: f[0] }; }), source: RIGHTS_SOURCE };
  };

const indicator =
  (k: "population" | "lifeExpectancy", source: Source): Reader =>
  async () => {
    const { COUNTRY_INDICATORS, COUNTRY_INDICATOR_FALLBACKS } = await import("../data/countryIndicators");
    return {
      rows: each((c) => {
        const f = COUNTRY_INDICATORS[c.code]?.[k];
        return f && { v: f.v, y: f.y, by: f.s && short(COUNTRY_INDICATOR_FALLBACKS[f.s].label) };
      }),
      source,
    };
  };

/** The world figures the site holds for each country too, on the same footing. */
const BY_PLACE: Record<string, Reader> = {
  internet: panel("internetPct"),
  mobile: panel("mobilePer100"),
  broadband: panel("broadbandPer100"),
  research: condition("research"),
  lifeExpectancy: indicator("lifeExpectancy", WORLD.lifeExpectancy.source),
  childMortality: condition("childDeaths"),
  maternalMortality: panel("maternalMortality"),
  measles: condition("measles"),
  suicide: harm("suicide"),
  healthSpend: condition("healthSpend"),
  literacy: panel("literacy"),
  schoolingYears: panel("schoolingYears"),
  eduSpend: condition("schoolSpend"),
  academicFreedom: vdem("academic"),
  hdi: panel("hdi"),
  extremePoverty: condition("extremePoverty"),
  undernourished: condition("hunger"),
  electricity: panel("electricityAccess"),
  water: panel("safeWater"),
  sanitation: panel("safeSanitation"),
  accounts: condition("bankAccount"),
  population: indicator("population", WORLD.population.source),
  under15: panel("age0to14"),
  aged65: panel("age65up"),
  urban: panel("urbanPct"),
  // Saint Martin is nought in every year of the World Bank's file: a gap in it, not a count.
  migrantShare: async () => ({ rows: each((c) => { if (c.code === "MF") return undefined; const f = COUNTRY_FIGURES.migrantShare[c.code]; return f && { v: f[1], y: f[0] }; }), source: COUNTRY_FIGURE_SOURCES.migrantShare }),
  homicide: async () => {
    const { COUNTRY_CRIME, CRIME_SOURCE } = await import("../data/countryCrime");
    return { rows: each((c) => { const f = COUNTRY_CRIME[c.code.toLowerCase()]?.homicide; return f && { v: f.v, y: f.y }; }), source: CRIME_SOURCE };
  },
  roadDeaths: harm("roadDeaths"),
  militaryGdp: async () => {
    const { MILITARY_MEASURED, MILITARY_SOURCES } = await import("../data/militarySpending");
    return { rows: each((c) => { const f = MILITARY_MEASURED[c.code.toLowerCase()]?.shareOfGDP; return f && { v: f.v, y: f.y }; }), source: MILITARY_SOURCES.sipri };
  },
  civilLiberties: vdem("civil"),
  freeExpression: vdem("expression"),
  freeAssociation: vdem("association"),
  ruleOfLaw: vdem("rule"),
  womenCivilLiberties: vdem("women"),
  womenParliament: panel("parliamentFemale"),
};

/* ── Writing a figure ── */

const last = <T>(a: T[]) => a[a.length - 1];
const signed = (v: number, dp = 1) => `${v > 0 ? "+" : ""}${v.toFixed(dp)}`;
function print(ind: Pick<WorldIndicator, "format" | "dp">, v: number): string {
  if (ind.format === "pct") return `${v.toFixed(ind.dp)}%`;
  if (ind.format === "usd") return v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : `$${Math.round(v / 1e6).toLocaleString("en-US")}M`;
  if (ind.format === "count") return v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.round(v).toLocaleString("en-US");
  return v >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(ind.dp);
}
const yearIn = (y: string | number) => Number(String(y).match(/\b(?:19|20)\d\d\b/)?.[0]) || 0;
/** A place's figure from before this is left out rather than set beside those of today, as on the Compare page. */
const OLDEST = 2016;

/* ── A figure shared out ── */

const TOP = 10;
/** A reading its publisher gives that a reader should be wary of: given as published, and said. */
const ODD: Record<string, string> = {
  mobile: "Fiji's is as the World Bank publishes it, from the ITU, but it was 112 in 2022 and rose fivefold in two years: read it with care.",
};
/**
 * The highest and the lowest of every place with a figure. A list whose ten all read the same - a hundred countries where
 * everyone has electricity - says nothing of who is first, so how many there are is said instead.
 */
function placeTables(world: WorldIndicator, { rows, source }: ByPlace): StatTable[] {
  const kept = rows.filter((r) => yearIn(r.y) >= OLDEST).sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
  if (kept.length < 2) return [];
  // No more decimals than the countries' figures are published to, where the world's has more.
  const ind = { ...world, dp: Math.min(world.dp, Math.max(...kept.map((r) => (String(r.v).split(".")[1] ?? "").length))) };
  const row = (r: PlaceFigure): StatTableRow => ({ name: r.name, code: r.code, value: r.v, text: print(ind, r.v), note: [yearIn(r.y), r.by].filter(Boolean).join(" · ") });
  const same = (l: PlaceFigure[]) => l.length === TOP && print(ind, l[0].v) === print(ind, l[TOP - 1].v);
  const kicker = `${ind.unit} · each place's latest year`;
  const of = `Of the ${kept.length} countries and territories with a figure for ${OLDEST} or later.`;
  const said = [of, ODD[ind.id]].filter(Boolean).join(" ");
  if (kept.length <= 2 * TOP) return [{ key: "places", title: "Country by country", kicker, rows: kept.map(row), note: said, source }];
  const high = kept.slice(0, TOP);
  const low = kept.slice(-TOP).reverse();
  const level = (l: PlaceFigure[]) => `${kept.filter((r) => print(ind, r.v) === print(ind, l[0].v)).length} of them are at ${print(ind, l[0].v)}, so none is listed as ${l === high ? "highest" : "lowest"}.`;
  const out: StatTable[] = [];
  if (!same(high)) out.push({ key: "highest", title: "The highest", kicker, rows: high.map(row), note: same(low) ? `${said} ${level(low)}` : said, source });
  if (!same(low)) out.push({ key: "lowest", title: "The lowest", kicker, rows: low.map(row), note: `${of}${same(high) ? ` ${level(high)}` : ""} The bars are on this list's own scale.`, source });
  return out;
}

const shareText = (part: number, total: number) => {
  const p = (100 * part) / total;
  return p > 0 && p < 0.1 ? "under 0.1%" : `${p.toFixed(p < 10 ? 1 : 0)}%`;
};
/** The breakdowns kept of those trendDetails.ts holds: where in the world, by income, by kind; and, for research, who does it. */
const KEPT = new Set(["regions", "incomes", "markets", "types", "origins", "hosts"]);
const WHO: Record<string, string> = { aiInvestment: "who-models", aiPublications: "who-institutions", sciArticles: "who-institutions" };
const OF_THE_TOTAL = new Set(["types", "origins", "hosts"]);

function tablesOf(ind: WorldIndicator, places: ByPlace | null): StatTable[] {
  const out: StatTable[] = [];
  if (ind.breakdown?.length) {
    const shares = ind.breakdownUnit === "%";
    const total = last(ind.series)[1];
    const parts = ind.breakdown.filter(([label]) => !label.startsWith("Also: "));
    // Only parts that add up to the figure are given their share of it.
    const whole = !shares && Math.abs(parts.reduce((t, [, v]) => t + v, 0) - total) <= Math.abs(total) * 0.005;
    out.push({
      key: "kinds",
      title: "By kind",
      kicker: `${shares ? "%" : ind.unit} · ${ind.breakdownYear}`,
      rows: ind.breakdown.filter(([, v]) => v > 0).map(([label, v]) => {
        const apart = label.startsWith("Also: ");
        const name = apart ? label.slice(6, 7).toUpperCase() + label.slice(7) : label;
        return { name, value: v, text: shares ? `${v.toFixed(1)}%` : print(ind, v), note: apart ? "counted apart from the figure" : whole ? `${shareText(v, total)} of the total` : undefined };
      }),
      source: ind.source,
    });
  }
  const held = TREND_DETAILS[ind.id]?.tables ?? [];
  const own = held.filter((t) => (KEPT.has(t.key) || t.key === WHO[ind.id] || (t.key === "countries" && !places)) && Math.max(...[...t.kicker.matchAll(/\b20\d\d\b/g)].map((m) => Number(m[0])), 0) >= OLDEST);
  const income = !own.some((t) => t.key === "incomes") && BY_INCOME.find((x) => x.id === ind.id);
  for (const t of own)
    out.push({
      key: t.key,
      title: t.title,
      kicker: t.kicker,
      rows: t.rows.map((r) => ({
        name: r.n,
        value: r.v,
        text: t.as === "figure" ? print(ind, r.v) : t.as === "pct" ? `${r.v.toFixed(1)}%` : t.as === "usd" ? print({ format: "usd", dp: 0 }, r.v) : r.v.toLocaleString("en-US"),
        code: r.c,
        note: [t.kind === "share" && t.total ? `${shareText(r.v, t.total)} of the ${OF_THE_TOTAL.has(t.key) ? "total" : "world's"}` : "", r.d ?? ""].filter(Boolean).join(" · ") || undefined,
      })),
      note: t.note,
      source: t.source,
      section: t.key.startsWith("who-") ? ("who" as const) : undefined,
    });
  if (income) {
    const rows = INCOME_GROUPS.flatMap((g) => {
      const f = income.values[g.id];
      return f ? [{ name: g.label, value: f[1], text: print(ind, f[1]), note: String(f[0]) }] : [];
    });
    if (rows.length > 1) out.push({ key: "incomes", title: "By income group", kicker: `${ind.unit} · countries grouped by income per person`, rows, source: income.source });
  }
  if (places) out.push(...placeTables(ind, places));
  return out;
}

/* ── The cards ── */

/** The reading about ten years before the latest, where the series has one. */
function decadeBefore(s: WorldPoint[]): WorldPoint | null {
  const [ly] = last(s);
  const p = last(s.filter(([y]) => y <= ly - 10));
  return p && ly - 10 - p[0] <= 2 ? p : null;
}
function changeOf(ind: WorldIndicator): StatChange | null {
  if (ind.stated) return splitChange(ind.stated.text, ind.stated.dir);
  const prev = decadeBefore(ind.series);
  if (!prev) return null;
  const diff = last(ind.series)[1] - prev[1];
  const flat = Math.abs(diff) < 10 ** -ind.dp / 2;
  const share = (100 * diff) / prev[1];
  const dir = flat ? "flat" : diff > 0 ? "up" : "down";
  // Better or worse only where the series itself says which way is which.
  const verdict = flat || ind.upIsGood === null ? null : diff > 0 === ind.upIsGood ? "better" : "worse";
  return { chip: flat ? "level" : ind.format === "pct" ? `${signed(diff, ind.dp)} pts` : `${signed(share, Math.abs(share) < 10 ? 1 : 0)}%`, caption: `${flat ? "with" : "since"} ${prev[0]}`, dir, verdict };
}

const FRONTIER = new Map(FRONTIER_GROUPS.flatMap((g) => g.items.map((s) => [s.label, s] as const)));
/** Two figures can share a name - military spending, in dollars and as a share of output: the unit tells them apart. */
const nameOf = (id: string) => (id === "militaryGdp" ? "Military spending, share of GDP" : id === "migrantShare" ? "Migrants, share of all people" : WORLD[id].label);

function cardOf(ref: Ref, color: string, beside: { title: string; of: Ref[] }, places: Map<string, ByPlace>): StatCardData | null {
  const others: StatFact[] = beside.of.filter((x) => x !== ref).flatMap((x) => {
    if (typeof x !== "string") {
      const s = FRONTIER.get(x.frontier);
      return s ? [{ label: s.label, value: s.value, sub: s.sub }] : [];
    }
    const o = WORLD[x];
    return o?.series.length ? [{ label: nameOf(x), value: print(o, last(o.series)[1]), sub: `${o.unit} · ${last(o.series)[0]}` }] : [];
  });
  const related = others.length ? { title: beside.title.toLowerCase(), rows: others } : undefined;
  if (typeof ref !== "string") {
    const s = FRONTIER.get(ref.frontier);
    return s ? { ...s, color, related } : null;
  }
  const ind = WORLD[ref];
  if (!ind?.series.length) return null;
  const [year, v] = last(ind.series);
  const [y0, v0] = ind.series[0];
  const change = changeOf(ind);
  const moved = v - v0;
  return {
    label: nameOf(ref),
    value: print(ind, v),
    sub: `${ind.unit} · ${year}`,
    change,
    about: ind.note,
    series: ind.series,
    color,
    fmt: (x) => print(ind, x),
    source: ind.source,
    what: EXPLAIN[ref]?.what,
    why: EXPLAIN[ref]?.why,
    moreFacts:
      ind.series.length > 2 && Math.abs(moved) >= 10 ** -ind.dp / 2 && (ind.format === "pct" || v0 !== 0)
        ? [{ label: `Change since ${y0}`, value: ind.format === "pct" ? `${signed(moved, ind.dp)} pts` : `${signed((100 * moved) / Math.abs(v0), Math.abs((100 * moved) / v0) < 10 ? 1 : 0)}%`, sub: `from ${print(ind, v0)}` }]
        : [],
    tables: tablesOf(ind, places.get(ref) ?? null),
    related,
  };
}

const read = new Map<SubjectId, Promise<StatGroup[]>>();
/** A subject's figures, by group, in its tab's colour: worked out once, when the tab is first opened. */
export function subjectGroups(id: SubjectId, color: string): Promise<StatGroup[]> {
  const had = read.get(id);
  if (had) return had;
  const s = SUBJECTS[id];
  const made = (async () => {
    const ids = s.groups.flatMap((g) => g.of).filter((x): x is string => typeof x === "string" && x in BY_PLACE);
    const places = new Map(await Promise.all(ids.map(async (x) => [x, await BY_PLACE[x]()] as const)));
    return s.groups.map((g) => ({ title: g.title, color, items: g.of.flatMap((x) => cardOf(x, color, g, places) ?? []) })).filter((g) => g.items.length);
  })();
  read.set(id, made);
  // Not kept where it could not be read, so that opening the tab again tries again.
  made.catch(() => read.delete(id));
  return made;
}
