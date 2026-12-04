/**
 * How a history is read from a Wikipedia article - the opening, then each
 * part with its first paragraph - shared by the History panels
 * (components/HistoryPanel.tsx) and the build that saves every history on
 * the site (build-histories.cjs), so the saved copy and a live reading are
 * cut the same way.
 *
 * Everything here works on the article's plain text: nothing fetches. The
 * panel and the build each bring their own way to read an article.
 */

export type Era = { title: string; text: string };
export type History = {
  article: string;
  fromSection: boolean;
  lead: string[];
  eras: Era[];
  /** The day the saved copy was read from Wikipedia (YYYY-MM-DD); absent when it was read live. */
  read?: string;
};
export type Page = { title: string; extract: string } | null;
/** Reads an article's plain text by title, following redirects. */
export type GetPage = (title: string) => Promise<Page>;

/** Sections that are the article's apparatus, not its history. */
const APPARATUS = /^(see also|references|notes|citations|sources|bibliography|further reading|external links|footnotes|works cited|historiography|general and cited references|explanatory notes|notes and references)$/i;

/** Sections of a biography or an organisation's article that are lists and honours, not its story. */
const NOT_STORY =
  /^(honou?rs|awards|awards and honou?rs|honou?rs and awards|titles.*|arms|ancestry|issue|family tree|electoral history|publications|selected works|works|writings|filmography|discography|gallery|in popular culture|members|member states|membership|list of .*|organi[sz]ation|structure|organi[sz]ational structure|summits|secretaries[- ]general|leadership)$/i;

/** Parts of a place's article that are lists, not a description of the place. */
const NOT_PLACE =
  /^(notable (people|residents|natives|persons|inhabitants|individuals).*|notable.*|famous.*|people|personalities|gallery|images?|twin towns.*|sister cit.*|twinning.*|town twinning|international relations|partner (cities|towns).*|in popular culture|climate data|panorama.*)$/i;
/** Parts below an article's main ones that say what the people of a place speak, believe and keep. */
const PEOPLE_AND_CULTURE = /language|dialect|religio|ethnic|cultur|cuisine|tradition|festival|music|architecture|heritage|etymolog|toponym/i;

export const wikiUrl = (title: string, section?: string) =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}${section ? `#${encodeURIComponent(section.replace(/ /g, "_"))}` : ""}`;

/** The opening sentences of a paragraph, to about `max` characters, ending where a sentence does. */
function opening(p: string, max = 480): string {
  if (p.length <= max) return p;
  const cut = p.slice(0, max);
  const end = [...cut.matchAll(/[.!?]["”’)]?(?=\s)/g)].pop();
  return end?.index !== undefined && end.index > max * 0.4 ? cut.slice(0, end.index + end[0].length) : `${cut.replace(/\s+\S*$/, "")}…`;
}

type Section = { level: number; title: string; paras: string[] };

/** A plain-text extract with "== Heading ==" lines, split into its opening and its sections. */
function split(text: string): { lead: string[]; sections: Section[] } {
  const lead: string[] = [];
  const sections: Section[] = [];
  let cur: Section | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const h = /^(={2,6})\s*(.+?)\s*\1$/.exec(line);
    if (h) {
      cur = { level: h[1].length, title: h[2], paras: [] };
      sections.push(cur);
    } else if (line) (cur ? cur.paras : lead).push(line);
  }
  return { lead, sections };
}

/** Each section at `level` with the first paragraph found in it or its subsections. */
function eras(sections: Section[], level: number, skip?: RegExp): Era[] {
  const out: Era[] = [];
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (s.level !== level || APPARATUS.test(s.title) || skip?.test(s.title)) continue;
    let text = s.paras[0];
    for (let j = i + 1; !text && j < sections.length && sections[j].level > level; j++) text = sections[j].paras[0];
    if (text) out.push({ title: s.title, text: opening(text) });
  }
  return out;
}

/** The History section of an article, its subsections as eras; null where it has none. */
function historySection(title: string, sections: Section[]): History | null {
  const at = sections.findIndex((s) => s.level === 2 && /^history/i.test(s.title));
  if (at < 0) return null;
  let end = at + 1;
  while (end < sections.length && sections[end].level > 2) end++;
  const part = sections.slice(at + 1, end);
  const lead = sections[at].paras.slice(0, 2).map((p) => opening(p, 640));
  const parts = eras(part, 3);
  return lead.length || parts.length ? { article: title, fromSection: true, lead, eras: parts } : null;
}

type Binding = Record<string, { value: string } | undefined>;

/**
 * The Wikidata query for a country's or US state's history: its English
 * article and that of its "history of topic" (P2184), by ISO code - "FR" for a
 * country (ISO 3166-1), "US-TX" for a state (ISO 3166-2). Null for any other
 * code, so nothing else reaches the query.
 */
export function placeHistoryQuery(code: string): string | null {
  const prop = /^[A-Z]{2}$/.test(code) ? "P297" : /^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(code) ? "P300" : null;
  if (!prop) return null;
  return `SELECT ?hist ?main WHERE {
    ?item wdt:${prop} "${code}" .
    OPTIONAL { ?item wdt:P2184 ?h . ?hist schema:about ?h ; schema:isPartOf <https://en.wikipedia.org/> . }
    OPTIONAL { ?main schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
  }`;
}

/**
 * A country's or state's history, from the query's answer: its "History of …"
 * article, or, for a place with no such article (Bouvet Island, Tokelau), the
 * History section of its own.
 */
export async function placeHistory(rows: Binding[], getPage: GetPage): Promise<History | null> {
  const title = (url?: string) => (url ? decodeURIComponent(url.split("/wiki/")[1] ?? "").replace(/_/g, " ") : "");
  const main = title(rows.find((b) => b.main)?.main?.value);
  const histories = [...new Set(rows.map((b) => title(b.hist?.value)).filter(Boolean))];
  // "History of France" over "History of Ivory Coast (1960–1999)": the one named for the place, else the shortest.
  const history =
    histories.find((t) => t === `History of ${main}` || t === `History of the ${main}`) ??
    [...histories].sort((a, b) => a.length - b.length)[0];
  const article = history || main;
  if (!article) return null;

  const page = await getPage(article);
  if (!page) return null;
  const { lead, sections } = split(page.extract);

  if (history) {
    const whole: History = { article: page.title, fromSection: false, lead: lead.slice(0, 2).map((p) => opening(p, 640)), eras: eras(sections, 2) };
    // A history article with no parts of its own is an index of others: "History of California" names its two halves
    // and stops. The place's own article has a History section, and that is read instead where it has more to tell.
    if (whole.eras.length >= 2 || !main || main === article) return whole;
    const own = await getPage(main);
    const section = own ? historySection(own.title, split(own.extract).sections) : null;
    return section && section.eras.length > whole.eras.length ? section : whole;
  }

  // No history article: the History section of the place's own article, its subsections as eras.
  return historySection(page.title, sections);
}

/**
 * An article's story. A life: its opening and each part of the biography.
 * A history: its History section where it has one, else its opening and its
 * parts.
 */
export function articleStory(page: Page, mode: "life" | "history"): History | null {
  if (!page) return null;
  const { lead, sections } = split(page.extract);
  if (mode === "history") {
    const h = historySection(page.title, sections);
    if (h) return h;
  }
  const parts = eras(sections, 2, NOT_STORY);
  const open = lead.slice(0, 2).map((p) => opening(p, 640));
  return open.length || parts.length ? { article: page.title, fromSection: false, lead: open, eras: parts } : null;
}

/** The opening of an article and nothing else: what a place is, in Wikipedia's words. */
export function articleLead(page: Page): History | null {
  if (!page) return null;
  const open = split(page.extract).lead.slice(0, 2).map((p) => opening(p, 640));
  return open.length ? { article: page.title, fromSection: false, lead: open, eras: [] } : null;
}

/** A place's article as its opening and its parts: history, geography, people, and what they speak, believe and keep. */
export function placeArticle(page: Page): History | null {
  if (!page) return null;
  const { lead, sections } = split(page.extract);
  const parts: Era[] = [];
  let skipping = false;
  sections.forEach((s, i) => {
    if (s.level === 2) {
      skipping = APPARATUS.test(s.title) || NOT_PLACE.test(s.title);
      if (skipping) return;
      let text = s.paras[0];
      for (let j = i + 1; !text && j < sections.length && sections[j].level > 2; j++) text = sections[j].paras[0];
      if (text) parts.push({ title: s.title, text: opening(text) });
    } else if (!skipping && s.level === 3 && PEOPLE_AND_CULTURE.test(s.title) && s.paras[0]) {
      // Not the paragraph its main part has already opened with.
      const text = opening(s.paras[0]);
      if (!parts.some((p) => p.text === text)) parts.push({ title: s.title, text });
    }
  });
  const open = lead.slice(0, 2).map((p) => opening(p, 640));
  return open.length || parts.length ? { article: page.title, fromSection: false, lead: open, eras: parts.slice(0, 14) } : null;
}

// ── The saved copies ─────────────────────────────────────────────────────────────────────────────────────────────────

/** What a saved history is filed under: a country's or state's by its code, an article's by how it is read and its title. */
export const storyKey = {
  place: (code: string) => `code:${code}`,
  article: (title: string, mode: "life" | "history") => `${mode}:${title}`,
  lead: (title: string) => `lead:${title}`,
};

/** A saved history, as static/wiki/ holds it: null where Wikipedia had none to show. */
export type Saved = { key: string; read: string; history: History | null };

/** cyrb53: a 53-bit hash of a string, the same in the build and the browser. */
function hash53(s: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Where a key's saved copy is served: /wiki/<hash>.json. The file names its key, so a clash is caught when it is read. */
export const savedPath = (key: string) => `/wiki/${hash53(key).toString(36)}.json`;
