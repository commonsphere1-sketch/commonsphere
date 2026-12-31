/**
 * The questions of the Dashboard's "How well do you know the world?" (components/WorldGuess), as asked: what Edward Bernays
 * wrote draws people in (Propaganda, 1928), made from the site's own published figures. He names rivalry, one's own group, the
 * word of a recognised authority, and news that breaks with what is taken for granted; what is left out is what he hid - no false
 * hurry, no invented figure, no question that has not its source under its answer.
 *
 *   Head to head        two countries and one figure: which has more of it? Half the pairs go against what their wealth would say.
 *   Out of 100 people   a share of the world's people, guessed, then shown with what it was ten years before.
 *   Your place          a country or a US state the reader picks, and where it stands among the others.
 *
 * Nothing in it is random: a day's questions are the same for everyone, and come in an order made from the date. Each region is
 * asked about in turn. The figures are those of the Compare page (lib/compareMeasures) and of the world's card (data/worldview);
 * the ranks and the differences are worked out here.
 */
import { countriesData } from "../data/countriesData";
import { WORLD, type WorldIndicator } from "../data/worldview";
import { MEASURES, yearIn, type Fig, type Measure } from "./compareMeasures";
import { CONTINENTS } from "./newsSubjects";
import { buildCountryRows, buildStateRows, type RankRow } from "./rankRows";

/** How many are asked before a stop. */
export const ROUND = 10;

/** A number from a few words, the same each time: what puts a day's questions in their order. */
const mark = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
};
const inOrder = <T>(list: readonly T[], key: (x: T) => string) => list.map((x) => ({ x, at: mark(key(x)) })).sort((a, b) => a.at - b.at).map(({ x }) => x);
/** The day, by universal time, so that it is one day for everyone. */
export const today = () => new Date().toISOString().slice(0, 10);

/* ── The places and their figures ── */

const COUNTRIES = buildCountryRows();
const STATES = buildStateRows();
const CONTINENT = new Map<string, string>(countriesData.map((c) => [`country-${c.id}`, c.continent]));
const MEASURE = new Map(MEASURES.map((m) => [m.id, m]));

export type Kind = RankRow["type"];
const PLACES: Record<Kind, RankRow[]> = {
  country: [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)),
  state: [...STATES].sort((a, b) => a.name.localeCompare(b.name)),
};
const PLACE = new Map([...COUNTRIES, ...STATES].map((r) => [r.id, r]));
export const placeOf = (id: string) => PLACE.get(id);
export const continentOf = (r: RankRow) => CONTINENT.get(r.id) ?? "North America";
/** Its own page on the site. */
export const pageOf = (r: RankRow) => `/dashboard/${r.type === "state" ? "states" : "countries"}?open=${encodeURIComponent(r.id.replace(/^(country|state)-/, ""))}`;

type Standing = { figs: Map<string, Fig>; sorted: number[] };
const HELD = new Map<string, Standing>();
/** Every place of a kind with a figure on a measure, and those figures from the highest. */
const standing = (m: Measure, kind: Kind): Standing => {
  const key = `${kind} ${m.id}`;
  let got = HELD.get(key);
  if (!got) {
    const figs = new Map<string, Fig>();
    for (const r of kind === "state" ? STATES : COUNTRIES) {
      const f = m.read(r);
      if (f) figs.set(r.id, f);
    }
    HELD.set(key, (got = { figs, sorted: [...figs.values()].map((f) => f.v).sort((a, b) => b - a) }));
  }
  return got;
};

/* ── Head to head ── */

/**
 * What is asked of two countries. Each is asked so that the answer is the one with the higher figure. Left out is what is not
 * counted alike from country to country, so that there is no one right answer: degrees (which kinds count as one), how evenly
 * income is shared (some surveys count what is spent, not what is earned) and spending on schools (some give the central
 * government's alone).
 */
const ASKS: [id: string, asks: string][] = [
  ["lifeExpectancy", "Where do people live longer?"],
  ["physicians", "Where are there more doctors for every 1,000 people?"],
  ["hospitalBeds", "Where are there more hospital beds for every 1,000 people?"],
  ["measles", "Where are more children vaccinated against measles?"],
  ["healthSpend", "Which spends more of its economy on health?"],
  ["homicide", "Where is homicide more common?"],
  ["roadDeaths", "Where are the roads deadlier?"],
  ["incarceration", "Which has more of its people in prison?"],
  ["military", "Which spends more of its economy on its military?"],
  ["ruleOfLaw", "Where is the rule of law stronger?"],
  ["stability", "Which is politically more stable?"],
  ["gdpPerCapita", "Which produces more for each person?"],
  ["unemployment", "Where are more people out of work?"],
  ["inflation", "Where are prices rising faster?"],
  ["research", "Which spends more of its economy on research?"],
  ["informal", "Where do more people work without a contract or cover?"],
  ["extremePoverty", "Where do more people live on under $3 a day?"],
  ["hunger", "Where do more people go without enough food?"],
  ["parliamentFemale", "Where do women hold more of parliament?"],
  ["laborFemale", "Where do more women work or look for work?"],
  ["schoolingYears", "Where have adults had more years of school?"],
  ["neet", "Where are more young people out of work, school and training?"],
  ["civil", "Where are civil liberties stronger?"],
  ["expression", "Where can people and the press speak more freely?"],
  ["cpiScore", "Which is seen as less corrupt?"],
  ["effectiveness", "Which has the more effective government?"],
  ["pm25", "Where is the air dirtier?"],
  ["co2", "Where does each person give off more carbon dioxide?"],
  ["renewables", "Which gets more of its energy from renewables?"],
  ["forest", "Which has more of its land under forest?"],
  ["safeWater", "Where do more people have safe water at home?"],
  ["internetPct", "Where are more people online?"],
  ["bankAccount", "Where do more people have a bank account?"],
  ["homeOwnershipPct", "Where do more households own their home?"],
  ["medianAge", "Where are people older?"],
  ["birthRate", "Where are more children born for every 1,000 people?"],
  ["urbanPct", "Where do more people live in towns and cities?"],
  ["population", "Where do more people live?"],
];

/** The countries asked about: the sixteen largest economies of each region, of those with half a million people or more. */
const ASKED: Record<string, RankRow[]> = Object.fromEntries(
  CONTINENTS.map((c) => [c, COUNTRIES.filter((r) => continentOf(r) === c && r.population >= 5e5 && isFinite(r.gdpTotal)).sort((a, b) => b.gdpTotal - a.gdpTotal).slice(0, 16)]),
);
const EVERY = CONTINENTS.flatMap((c) => ASKED[c]);

export type Side = { r: RankRow; f: Fig; /** Its place from the highest, among the countries with a figure. */ nth: number };
export type Duel = { id: string; asks: string; m: Measure; sides: [Side, Side]; /** Which has the higher figure. */ answer: 0 | 1; of: number; /** What makes it a surprise, where it is one. */ twist: string | null };

const sideOf = (r: RankRow, s: Standing): Side => {
  const f = s.figs.get(r.id)!;
  return { r, f, nth: s.sorted.filter((v) => v > f.v).length + 1 };
};

const DUELS = new Map<string, Duel[]>();
/** A day's pairs, as many as are asked for: each round takes the regions in turn, and no measure or country comes twice in one. */
export function duelsOf(day: string, count: number): Duel[] {
  const got = DUELS.get(day) ?? [];
  DUELS.set(day, got);
  while (got.length < count) {
    const i = got.length;
    const round = Math.floor(i / ROUND);
    const before = got.slice(round * ROUND);
    const usedPlaces = new Set(before.flatMap((d) => d.sides.map((s) => s.r.id)));
    const recent = new Set(got.slice(-Math.min(got.length, ASKS.length - 12)).map((d) => d.m.id));
    const last = got[got.length - 1]?.m.group;
    const from = inOrder(CONTINENTS, (c) => `${day} ${c}`)[i % CONTINENTS.length];
    const turned = mark(`${day} ${i} turned`) % 2 === 0;
    const asks = inOrder(ASKS.filter(([id]) => !recent.has(id)), ([id]) => `${day} ${round} ${id}`);
    asks.sort((a, b) => Number(MEASURE.get(a[0])!.group === last) - Number(MEASURE.get(b[0])!.group === last));
    let found: Duel | null = null;
    for (const strict of [true, false]) {
      for (const [id, words] of asks) {
        const m = MEASURE.get(id)!;
        const s = standing(m, "country");
        let best: { a: RankRow; b: RankRow; at: number } | null = null;
        for (const a of ASKED[from]) {
          const fa = s.figs.get(a.id);
          if (!fa || usedPlaces.has(a.id)) continue;
          for (const b of EVERY) {
            const fb = s.figs.get(b.id);
            if (!fb || a.id === b.id || usedPlaces.has(b.id)) continue;
            // Far enough apart to be told apart, close enough to be worth asking, and not of years far from each other.
            const gap = Math.abs(fa.v - fb.v) / Math.max(Math.abs(fa.v), Math.abs(fb.v));
            const spread = s.sorted[Math.floor(s.sorted.length * 0.1)] - s.sorted[Math.floor(s.sorted.length * 0.9)];
            if (gap < 0.08 || Math.abs(fa.v - fb.v) < spread * 0.06 || m.show(fa.v) === m.show(fb.v)) continue;
            if (Math.abs((yearIn(fa.y) ?? 0) - (yearIn(fb.y) ?? 0)) > 3) continue;
            if (strict && turned !== isTurned(m, a, b, fa.v, fb.v)) continue;
            const at = mark(`${day} ${i} ${a.id} ${b.id}`);
            if (!best || at < best.at) best = { a, b, at };
          }
        }
        if (!best) continue;
        const pair: [RankRow, RankRow] = mark(`${day} ${i} side`) % 2 ? [best.a, best.b] : [best.b, best.a];
        const sides: [Side, Side] = [sideOf(pair[0], s), sideOf(pair[1], s)];
        found = { id: `${day} ${i}`, asks: words, m, sides, answer: sides[0].f.v > sides[1].f.v ? 0 : 1, of: s.sorted.length, twist: twistOf(m, sides) };
        break;
      }
      if (found) break;
    }
    if (!found) break;
    got.push(found);
  }
  return got.slice(0, count);
}

const wealth = (r: RankRow) => standing(MEASURE.get("gdpPerCapita")!, "country").figs.get(r.id);
/** Whether the poorer of two, by half as much again or more, does better than the richer. */
function isTurned(m: Measure, a: RankRow, b: RankRow, va: number, vb: number) {
  if (!m.good || m.id === "gdpPerCapita") return false;
  const [ga, gb] = [wealth(a)?.v, wealth(b)?.v];
  if (!ga || !gb || Math.max(ga, gb) / Math.min(ga, gb) < 1.5) return false;
  return ga > gb !== (va > vb) === m.good > 0;
}
const usd = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;
function twistOf(m: Measure, [a, b]: [Side, Side]): string | null {
  if (!isTurned(m, a.r, b.r, a.f.v, b.f.v)) return null;
  const [poor, rich] = wealth(a.r)!.v < wealth(b.r)!.v ? [a.r, b.r] : [b.r, a.r];
  return `The poorer of the two comes out better: ${poor.name} has ${usd(wealth(poor)!.v)} of GDP for each person, ${rich.name} ${usd(wealth(rich)!.v)}.`;
}
export const wealthSource = (d: Duel) => (d.twist ? d.sides.flatMap((s) => wealth(s.r)?.s ?? []) : []);

/* ── Out of 100 people ── */

/** What is asked of the world's people: of every hundred of whom, and how many do what. */
const HUNDRED: [id: string, of: string, asks: string][] = [
  ["internet", "people", "use the internet"],
  ["electricity", "people", "have electricity at home"],
  ["water", "people", "have safe drinking water at home"],
  ["sanitation", "people", "have a toilet of their own whose waste is safely dealt with"],
  ["cleanCooking", "people", "cook mainly with clean fuels"],
  ["handwashing", "people", "can wash their hands with soap and water at home"],
  ["extremePoverty", "people", "live on less than $3 a day"],
  ["poverty830", "people", "live on less than $8.30 a day"],
  ["foodInsecure", "people", "had to cut back on food, or went without, during the year"],
  ["urban", "people", "live in towns and cities"],
  ["democracyShare", "people", "live in a democracy"],
  ["autocratizingShare", "people", "live in a country that is becoming less democratic"],
  ["under15", "people", "are under 15 years old"],
  ["aged65", "people", "are 65 or older"],
  ["christians", "people", "are Christian"],
  ["muslims", "people", "are Muslim"],
  ["unaffiliated", "people", "have no religion"],
  ["hindus", "people", "are Hindu"],
  ["literacy", "people aged 15 and over", "can read and write"],
  ["accounts", "people aged 15 and over", "have a bank or mobile-money account"],
  ["measles", "one-year-olds", "are vaccinated against measles"],
  ["stunting", "children under five", "are too short for their age from poor food or health"],
  ["primaryCompletion", "children", "finish primary school"],
  ["agEmployment", "people at work", "work in farming, forestry or fishing"],
  ["servicesEmployment", "people at work", "work in services"],
  ["wageWorkers", "people at work", "are paid a wage or a salary"],
  ["womenParliament", "members of parliament", "are women"],
  ["womenMinisters", "government ministers", "are women"],
];
export type Hundred = { id: string; of: string; asks: string; w: WorldIndicator; year: number; v: number; /** The nearest figure to ten years before, within two. */ then: { year: number; v: number } | null };
/** A day's shares, in the day's order. */
export const hundredOf = (day: string): Hundred[] =>
  inOrder(HUNDRED, ([id]) => `${day} ${id}`).flatMap(([id, of, asks]) => {
    const w = WORLD[id];
    const last = w?.series[w.series.length - 1];
    if (!last) return [];
    const was = w.series.filter(([y]) => Math.abs(last[0] - 10 - y) <= 2).sort((a, b) => Math.abs(last[0] - 10 - a[0]) - Math.abs(last[0] - 10 - b[0]))[0];
    return [{ id, of, asks, w, year: last[0], v: last[1], then: was ? { year: was[0], v: was[1] } : null }];
  });
/** How near a guess has to be to count. */
export const NEAR = 5;

/* ── Your place ── */

/**
 * What a place can be ranked on: only what is plainly better one way than the other. Falling prices, a fast year after a bad
 * one, little carbon and much firewood are often a sign of want, so none of those is asked about here.
 */
const RANKED: Record<Kind, string[]> = {
  country: ["lifeExpectancy", "childDeaths", "physicians", "outOfPocket", "homicide", "roadDeaths", "ruleOfLaw", "stability", "gdpPerCapita", "unemployment", "research", "informal", "gii", "parliamentFemale", "schoolingYears", "neet", "civil", "expression", "cpiScore", "effectiveness", "pm25", "airDeaths", "safeWater", "safeSanitation", "internetPct", "bankAccount", "hdi"],
  state: ["lifeExpectancy", "homicide", "incarceration", "gdpPerCapita", "unemployment", "medianIncome", "averageIncome", "povertyPct", "rentBurdenPct", "highSchoolPct", "bachelorsPct", "graduation", "homeOwnershipPct", "meanCommuteMin"],
};
export type Placed = {
  id: string;
  m: Measure;
  f: Fig;
  /** Its place from the best, how many are ranked, and the quarter of them it is in, from 0. */
  nth: number;
  of: number;
  quarter: number;
  best: { r: RankRow; f: Fig };
  worst: { r: RankRow; f: Fig };
};
export const QUARTERS = ["Best quarter", "Second quarter", "Third quarter", "Last quarter"] as const;
/** How many places have to have a figure for one to be ranked among them. */
const ENOUGH: Record<Kind, number> = { country: 60, state: 45 };
/** The places that can be picked: those with figures enough for half a round. The rest are counted, and said. */
export const pickable = (): { kinds: Record<Kind, RankRow[]>; left: number } => {
  const has = (r: RankRow) => RANKED[r.type].filter((id) => standing(MEASURE.get(id)!, r.type).figs.has(r.id)).length >= 5;
  const kinds = { country: PLACES.country.filter(has), state: PLACES.state.filter(has) };
  return { kinds, left: PLACES.country.length + PLACES.state.length - kinds.country.length - kinds.state.length };
};
/** What can be asked of a place, in the day's order. */
export function placedOf(day: string, id: string): Placed[] {
  const r = PLACE.get(id);
  if (!r) return [];
  return inOrder(RANKED[r.type], (m) => `${day} ${id} ${m}`).flatMap((mid) => {
    const m = MEASURE.get(mid)!;
    const { figs } = standing(m, r.type);
    const f = figs.get(id);
    if (!f || figs.size < ENOUGH[r.type]) return [];
    const order = [...figs].sort((a, b) => (b[1].v - a[1].v) * m.good);
    const ahead = order.filter(([, x]) => (x.v - f.v) * m.good > 0).length;
    // Where many read the same, no quarter can be told.
    const level = order.filter(([, x]) => m.show(x.v) === m.show(f.v)).length;
    if (level > figs.size / 8) return [];
    const at = (i: number) => ({ r: PLACE.get(order[i][0])!, f: order[i][1] });
    return [{ id: `${day} ${id} ${mid}`, m, f, nth: ahead + 1, of: figs.size, quarter: Math.min(3, Math.floor((ahead * 4) / figs.size)), best: at(0), worst: at(order.length - 1) }];
  });
}
