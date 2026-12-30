import { countriesData } from "@/data/countriesData";
import { usStatesData } from "@/data/statesData";
import { TONE } from "@/lib/chipTone";

/**
 * What a headline is, and the words the site says of one - its places, its age, its day - in a file of their own, so that the
 * banners (components/HeadlinesBanner.tsx), the story cards (components/StoryCard.tsx) and the News page's subjects
 * (lib/newsSubjects.ts) can each read them. HeadlinesBanner passes them on, for the pages that take them from there.
 */

/** The pages a desk serves, as news.ts tags them. */
export type Topic = "world" | "us" | "economy" | "policy" | "humanitarian" | "climate" | "crime";
/** Every desk, for a banner that draws on all of them. */
export const ALL_TOPICS: Topic[] = ["world", "us", "economy", "policy", "humanitarian", "climate", "crime"];
/** `topics` are those of the desk it came from; `viaSubject` marks a headline from another desk, taken because its words are about the page's subject. */
export type Headline = { url: string; title: string; outlet: string; published_at: string; places: string[]; topics?: string[]; viaSubject?: boolean };

/**
 * The words that make a headline about a page's subject, for topping up a
 * banner whose own desks are quiet. Whole words, any case; the ambiguous are
 * left out ("relief" is also tax relief, "shares" also a verb).
 */
export const SUBJECT = {
  humanitarian:
    /\b(humanitarian|refugees?|asylum|displaced|displacement|famine|starvation|hunger|malnutrition|aid (workers?|convoys?|agencies)|food aid|evacuat(e|ed|ion|ions)|cholera|UNHCR|UNICEF|WFP|OCHA|Red Cross|Red Crescent|MSF|civilians?|human rights|rights (groups?|abuses?|violations?|defenders?)|war crimes?|crimes against humanity|genocide|torture|political prisoners?|death penalty)\b/i,
  economy:
    /\b(econom(y|ic|ies|ists?)|inflation|recession|GDP|tariffs?|trade (war|deal|talks|deficit|surplus)|stock markets?|stocks|central bank|interest rates?|Federal Reserve|ECB|budget|debt|unemployment|jobs report|wages?|oil prices?|currency|exports?|imports?|investment|bonds?|markets)\b/i,
  climate:
    /\b(climate|emissions?|carbon|CO2|greenhouse|heatwaves?|heat wave|wildfires?|bushfires?|droughts?|floods?|flooding|glaciers?|sea[- ]level|global warming|renewables?|solar (power|energy|farms?)|wind (power|farms?|energy)|fossil fuels?|coal|net[- ]zero|COP\d+|El Niño|La Niña|hurricanes?|typhoons?|cyclones?)\b/i,
} as const;
export type HeadlineTag = { text: string; tone: string };
const COUNTRY_NAME = new Map(countriesData.map((c) => [`c:${c.code}`, c.name]));
const STATE_NAME = new Map(usStatesData.map((s) => [`s:${s.id}`, s.name]));
/** "c:JP" is Japan, "s:tx" is Texas. */
export const placeName = (p: string): string | null => COUNTRY_NAME.get(p) ?? STATE_NAME.get(p) ?? null;

/** A chip naming places: blue for one, cyan for more than one (a story about their relations) - the two of the headlines' own wash. */
export function namesTag(names: string[]): HeadlineTag | null {
  if (!names.length) return null;
  const text = names.length > 2 ? `${names.slice(0, 2).join(" · ")} +${names.length - 2}` : names.join(" · ");
  return { text, tone: names.length > 1 ? TONE.cyan : TONE.blue };
}

/** The places a headline names or its desk covers; no chip when it names none. */
export const placeTag = (places: string[]): HeadlineTag | null =>
  namesTag(places.map(placeName).filter((n): n is string => !!n));

export function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/** "c:JP" → "jp", "s:tx" → "us-tx": the place's flag, as flagcdn.com files it. */
export const flagOfPlace = (p: string): string => (p.startsWith("s:") ? `us-${p.slice(2).toLowerCase()}` : p.slice(2).toLowerCase());

/** Names a country other than the United States - the US desks tag every story with the US. */
export const namesAbroad = (h: Headline) => h.places.some((p) => p.startsWith("c:") && p !== "c:US" && placeName(p) !== null);

/** "Today", "Yesterday", "Mon 28 Sept": the reader's own day. */
export function dayLabel(d: Date): string {
  const now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
