/**
 * The ideas of how people should live and be governed that the site holds, for the World Leaders page's section of them (IdeasLibrary)
 * and the window each opens in (IdeaWindow): the political theories, forms of government, philosophies and doctrines that
 * more than one work of reference has an entry for (politicalTheories.ts), and the political ideas added to them for the
 * compass (compassMoreIdeas.ts). Together 492.
 *
 * Nothing about an idea is worked out here but its ties to the others: one it names in its own description, or that its
 * sidebar in Wikipedia lists among its variants and principles, and one that names it so.
 */
import { Bank, BookOpen, Lightbulb, Scroll, type Icon } from "@phosphor-icons/react";
import { COMPASS_MORE_IDEAS } from "../data/compassMoreIdeas";
import { POLITICAL_IDEAS, type PoliticalIdea } from "../data/politicalTheories";

export type IdeaKind = PoliticalIdea["kind"];
export type Idea = PoliticalIdea & { /** Its address: "theory:Socialism". */ key: string };

/** The four kinds, in the order the section gives them. The theories have the colour the History page's line gives the ideologies. */
export const IDEA_KINDS: Record<IdeaKind, { label: string; one: string; color: string; Icon: Icon }> = {
  theory: { label: "Political theories", one: "Political theory", color: "#86198f", Icon: Lightbulb },
  governance: { label: "Governments", one: "Form of government", color: "#0f766e", Icon: Bank },
  philosophy: { label: "Philosophies", one: "Philosophy", color: "#a16207", Icon: BookOpen },
  doctrine: { label: "Doctrines", one: "Doctrine", color: "#9f1239", Icon: Scroll },
};

/** Those of the second list whose own article calls them a way of governing; the rest of it is of political and economic theories. */
const GOVERNING = new Set(["Absolute monarchy", "Autocracy", "Plutocracy", "Enlightened absolutism"]);

export const IDEAS: Idea[] = [
  ...POLITICAL_IDEAS,
  ...COMPASS_MORE_IDEAS.map((x): PoliticalIdea => ({ kind: GOVERNING.has(x.name) ? "governance" : "theory", classed: GOVERNING.has(x.name) ? "form of government" : "political idea", name: x.name, said: x.said, sources: x.sources })),
].map((p) => ({ ...p, key: `${p.kind}:${p.name}` }));

const BY_KEY = new Map(IDEAS.map((p) => [p.key, p]));
/** By its address, or by its name alone, as the History page's line links to it. */
export const ideaAt = (key: string | null | undefined) => (key ? (BY_KEY.get(key) ?? ideaNamed(key)) : undefined);
/** The address's own words with another idea named in them, or none. From the address itself: a page may have changed it without the router being told. */
export const withIdea = (key?: string) => {
  const q = new URLSearchParams(window.location.search);
  if (key) q.set("idea", key);
  else q.delete("idea");
  return q;
};
/** Where an idea's window is opened from anywhere: the World Leaders page, at whose top they stand. */
export const ideaPath = (p: Pick<Idea, "kind" | "name">) => `/dashboard/world-leaders?idea=${encodeURIComponent(`${p.kind}:${p.name}`)}`;
/** "Aggregation (philosophy)" → "Aggregation". */
export const shortName = (p: Pick<Idea, "name">) => p.name.replace(/ \([^)]*\)$/, "");

/* ── Ties ── */
const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[–—]/g, "-");
const BY_NAME = new Map<string, Idea>();
for (const p of IDEAS) for (const n of [p.name, shortName(p)]) if (!BY_NAME.has(plain(n))) BY_NAME.set(plain(n), p);
export const ideaNamed = (name: string) => BY_NAME.get(plain(name));

/** Every idea's name in one search, the longer before the shorter, so that "social democracy" is not read as "democracy". */
const NAMES = new RegExp(
  `(?<![\\p{L}-])(${[...BY_NAME.keys()]
    .filter((n) => n.length > 3)
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})(?![\\p{L}-])`,
  "giu",
);
/** Words the descriptions write small, as "republic": written large inside a sentence they are part of a name of something else, as in "Weimar Republic" or "National Socialism". */
let small: Set<string> | null = null;
const isName = (text: string, at: number, word: string) => {
  if (!/^\p{Lu}[^\s–-]*$/u.test(word) || !at || /[.!?]["”)]?\s+$/.test(text.slice(0, at))) return false;
  small ??= new Set(IDEAS.flatMap((p) => p.said.match(/(?<![\p{L}-])\p{Ll}{4,}(?![\p{L}-])/gu) ?? []));
  return small.has(word.toLowerCase());
};
/** A description cut where it names another idea: words, and ideas. Each idea is marked where it is first named. */
export function namedIn(text: string, self: Idea): (string | { text: string; idea: Idea })[] {
  const out: (string | { text: string; idea: Idea })[] = [];
  const seen = new Set<Idea>([self]);
  let at = 0;
  // The same length as the text, so that places in the one are places in the other.
  for (const m of plain(text).matchAll(NAMES)) {
    const idea = BY_NAME.get(m[1])!;
    if (seen.has(idea) || isName(text, m.index, text.slice(m.index, m.index + m[1].length))) continue;
    seen.add(idea);
    out.push(text.slice(at, m.index), { text: text.slice(m.index, m.index + m[1].length), idea });
    at = m.index + m[1].length;
  }
  return [...out, text.slice(at)].filter((x) => x !== "");
}

let ties: Map<Idea, Set<Idea>> | null = null;
/** The ideas an idea is tied to, by name. Worked out for all of them at once, when the first is asked for. */
export function tiedTo(p: Idea): Idea[] {
  if (!ties) {
    ties = new Map(IDEAS.map((x) => [x, new Set<Idea>()]));
    for (const x of IDEAS) {
      const named = [
        ...namedIn(x.said, x).flatMap((w) => (typeof w === "string" ? [] : [w.idea])),
        ...(x.guide?.parts ?? []).filter((g) => g.kind === "variants" || g.kind === "ideas").flatMap((g) => g.items.flatMap((i) => ideaNamed(i) ?? [])),
      ];
      for (const y of named) {
        if (y === x) continue;
        ties.get(x)!.add(y);
        ties.get(y)!.add(x);
      }
    }
  }
  return [...ties.get(p)!].sort((a, b) => a.name.localeCompare(b.name));
}

/* ── When each began ── */
export type Began = [year: number, words: string, of: string];
let dates: Promise<Record<string, Began>> | null = null;
/** The dates the History page's line gives them, each with what it is the date of (build-history-ideas.cjs): 192 of them have one. */
export const loadBegan = () =>
  (dates ??= fetch("/ideas/began.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, Began>>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => {
      dates = null;
      return {};
    }));
