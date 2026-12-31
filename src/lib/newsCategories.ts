import { placeName, type Headline } from "./headlineBasics";
import { CONDITION_GROUPS, conditionLabel, conditionOf, type ConditionId } from "./newsConditions";
import { CONTINENTS, inWhere } from "./newsSubjects";
import { parseStored } from "./security";

/**
 * The categories of news a reader can turn off on the News page, as asked: regions, the conditions a headline can be about, and
 * the banners of leaders, cities and relations. Those turned off are what is kept, so that a category the site gains later shows
 * until it is turned off too.
 *
 * A headline is about one condition (lib/newsConditions.ts), but can be in several regions: it is shown while its condition is on
 * and any one of its regions is. One that names no place has a switch of its own.
 */

/** The banners by who and what a headline names (NewsDesks), by key. */
export const DESK_LABELS = {
  leaders: "Leaders in the news",
  cities: "City headlines",
  relations: "Relations in the news",
  yours: "Your places in the news",
} as const;
export type DeskKey = keyof typeof DESK_LABELS;

const NO_PLACE = "region:none";
export type Category = { id: string; label: string };
const REGIONS: Category[] = CONTINENTS.map((c) => ({ id: `region:${c}`, label: c }));

export const CATEGORY_GROUPS: { label: string; about: string; items: Category[] }[] = [
  { label: "Regions", about: "by the places a headline names", items: [...REGIONS, { id: NO_PLACE, label: "No place named" }] },
  ...CONDITION_GROUPS.map((g) => ({ label: g.label, about: "by what a headline is about", items: g.items.map((c) => ({ id: `condition:${c.id}`, label: c.label })) })),
  { label: "Leaders, cities and relations", about: "the banners by who and what a headline names", items: Object.entries(DESK_LABELS).map(([k, label]) => ({ id: `desk:${k}`, label })) },
];
const KNOWN = new Set(CATEGORY_GROUPS.flatMap((g) => g.items.map((c) => c.id)));

/** What was kept, made good: storage is the reader's to write to. */
export const readOff = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter((id): id is string => KNOWN.has(id as string)))] : []);

/** Where the News panel keeps the reader's picks, in this browser (components/EveryHeadline). */
export const NEWS_KEY = "cs.news";
/** How many categories there are, and how many of them the reader has turned off: for Settings. */
export const CATEGORY_COUNT = KNOWN.size;
export function countOff(): number {
  try {
    return readOff((parseStored(localStorage.getItem(NEWS_KEY)) as { off?: unknown } | null)?.off).length;
  } catch {
    return 0;
  }
}

/** Whether a headline is in a region that is on. */
export function regionOn(off: Set<string>): (h: Headline) => boolean {
  if (!off.has(NO_PLACE) && !REGIONS.some((r) => off.has(r.id))) return () => true;
  const tests = CONTINENTS.map((c) => ({ on: !off.has(`region:${c}`), is: inWhere(`cont:${c}`) }));
  return (h) => {
    const its = tests.filter((t) => t.is(h));
    return its.length ? its.some((t) => t.on) : !off.has(NO_PLACE);
  };
}
/** What a bar of the News page is narrowed to: one subject, or all. */
export type Subject = ConditionId | "all";
/** Whether a headline is about a subject and holds the words: its own, its outlet's, its places' and its subject's. */
export function fits(subject: Subject, q: string): (h: Headline) => boolean {
  const needle = q.trim().toLowerCase();
  return (h) => {
    const about = conditionOf(h);
    if (subject !== "all" && about !== subject) return false;
    return !needle || `${h.title} ${h.outlet} ${h.places.map((p) => placeName(p) ?? "").join(" ")} ${conditionLabel(about)}`.toLowerCase().includes(needle);
  };
}
/** Whether what a headline is about is on. */
export const conditionOn =
  (off: Set<string>) =>
  (h: Headline): boolean =>
    !off.has(`condition:${conditionOf(h)}`);
