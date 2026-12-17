import { useEffect, useState, type ReactNode } from "react";
import { ArrowSquareOut, Spinner } from "@phosphor-icons/react";
import {
  articleLead,
  articleStory,
  placeArticle,
  placeHistory,
  placeHistoryQuery,
  savedPath,
  storyKey,
  wikiUrl,
  type History,
  type Page,
  type Saved,
} from "../lib/wikiHistory";

/**
 * History in Wikipedia's words, two ways.
 *
 * HistoryPanel: a country's or US state's history - its "History of …"
 * article, found through Wikidata's link from the place (property P2184,
 * "history of topic"), looked up by ISO code - "FR" for a country (ISO
 * 3166-1), "US-TX" for a state (ISO 3166-2) - so no article name is guessed
 * ("History of Georgia (U.S. state)" is not the country's). For a place with
 * no such article (Bouvet Island, Tokelau), the History section of its own
 * article.
 *
 * ArticlePanel: the story of a person, a family or an organisation from its
 * own article, named by title (data/wikiArticles.ts, where each title was
 * found and checked by build-wiki-articles.cjs). A person's is their life:
 * the article's opening, then each part of the biography. An organisation's
 * or a family's is the article's History section where it has one, else its
 * parts.
 *
 * Shown either way: the opening, then each part with its first paragraph,
 * each linking to the full section (lib/wikiHistory.ts cuts it).
 *
 * Saved on the site, as asked: every history whose article the site's data
 * names - each country's and state's, each city's, province's and county's,
 * and each life and history on the World Leaders page and in the officials'
 * profiles - is read from Wikipedia by build-histories.cjs and served from
 * static/wiki/, so it opens at once and does not wait on Wikipedia or
 * Wikidata. A window that opens a place starts reading its saved copy then
 * (preloadStory), before its History tab is pressed. A history the site has
 * no saved copy of - an article found by a search as its window opens - is
 * read from Wikipedia as before. The text is Wikipedia's, under CC BY-SA
 * 4.0, and says so with a link to the article and the day it was read.
 */

type State = { status: "loading" } | { status: "error" } | { status: "none" } | { status: "ok"; history: History };

/** What was read this visit, saved copy or live: undefined not yet read, null where there is none to show. */
const cache = new Map<string, History | null>();
/** The saved copies being read, so a window's preload and its tab share one request. */
const reading = new Map<string, Promise<History | null | undefined>>();

/** A key's saved copy: the history, null where the site saved that Wikipedia had none, undefined where nothing is saved. */
function readSaved(key: string): Promise<History | null | undefined> {
  let p = reading.get(key);
  if (!p) {
    p = fetch(savedPath(key))
      .then((r) => (r.ok ? (r.json() as Promise<Saved>) : undefined))
      // A path that is not a file comes back as the site's own page, which is not JSON: nothing saved.
      .catch(() => undefined)
      .then((s) => (s && s.key === key ? (s.history ? { ...s.history, read: s.read } : null) : undefined));
    reading.set(key, p);
  }
  return p;
}

/** Starts reading a saved history before it is shown, so its tab opens with it. */
export function preloadStory(key: string): void {
  if (cache.has(key)) return;
  void readSaved(key).then((h) => {
    if (h !== undefined && !cache.has(key)) cache.set(key, h);
  });
}

/** An article's plain text, by title, following redirects. */
async function getPage(article: string): Promise<Page> {
  const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&origin=*&titles=${encodeURIComponent(article)}`;
  const wr = await fetch(api);
  if (!wr.ok) throw new Error(`Wikipedia ${wr.status}`);
  const pages = ((await wr.json()) as { query?: { pages?: Record<string, { title?: string; extract?: string }> } }).query?.pages ?? {};
  const page = Object.values(pages)[0];
  return page?.extract ? { title: page.title ?? article, extract: page.extract } : null;
}

async function loadHistory(code: string): Promise<History | null> {
  const q = placeHistoryQuery(code);
  if (!q) return null;
  const res = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  const rows = ((await res.json()) as { results: { bindings: Record<string, { value: string } | undefined>[] } }).results.bindings;
  return placeHistory(rows, getPage);
}

/**
 * Loads once per key and keeps the answer for the visit: the saved copy where
 * the site has one (`saved`), else Wikipedia's article as it stands.
 */
function useLoaded(key: string, load: () => Promise<History | null>, saved = true): State {
  const [state, setState] = useState<State>(() => {
    const hit = cache.get(key);
    return hit === undefined ? { status: "loading" } : hit ? { status: "ok", history: hit } : { status: "none" };
  });

  useEffect(() => {
    const hit = cache.get(key);
    if (hit !== undefined) {
      setState(hit ? { status: "ok", history: hit } : { status: "none" });
      return;
    }
    let live = true;
    setState({ status: "loading" });
    (saved ? readSaved(key) : Promise.resolve(undefined))
      .then((s) => (s !== undefined ? s : load()))
      .then((h) => {
        cache.set(key, h);
        if (live) setState(h ? { status: "ok", history: h } : { status: "none" });
      })
      .catch(() => {
        if (live) setState({ status: "error" });
      });
    return () => {
      live = false;
    };
    // The key says what is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** The opening, then each part with its first paragraph, then where it is from. */
function HistoryView({ state, what, none, note }: { state: State; what: string; none: string; note: (h: History) => ReactNode }) {
  if (state.status === "loading")
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Spinner size={16} className="animate-spin" />
        <span className="text-xs font-sans">Opening {what}…</span>
      </div>
    );
  if (state.status === "error")
    return <p className="text-xs font-sans text-destructive py-4">This could not be loaded from Wikipedia. Try again in a moment.</p>;
  if (state.status === "none") return <p className="text-xs font-sans text-muted-foreground py-6 text-center leading-relaxed">{none}</p>;

  const { history } = state;
  return (
    <div className="animate-fade-in space-y-4">
      {history.lead.length > 0 && (
        <div className="modal-tile rounded-xl p-4 space-y-2">
          {history.lead.map((p) => (
            <p key={p.slice(0, 40)} className="text-[12px] font-sans text-foreground/90 leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      )}

      {history.eras.length > 0 && (
        // The rail and its dots are drawn in the text's own colour, so they show on a dark window as on a light one. The dot
        // was filled with "bg-foreground/70", which this site's colour tokens cannot take an opacity on - it came out with
        // no fill at all - and ringed in the page's ground, which is black on a dark page: nothing was left to see.
        <ol className="relative border-l ml-2 space-y-4" style={{ borderColor: "color-mix(in srgb, var(--color-foreground) 30%, transparent)" }}>
          {history.eras.map((era) => (
            <li key={era.title} className="pl-5 relative">
              <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-foreground" style={{ boxShadow: "0 0 0 4px color-mix(in srgb, var(--color-foreground) 20%, transparent)" }} aria-hidden />
              <a
                href={wikiUrl(history.article, era.title)}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 text-[13px] font-semibold font-sans text-foreground hover:underline"
              >
                {era.title}
                <ArrowSquareOut size={11} className="text-muted-foreground group-hover:text-foreground" />
              </a>
              <p className="mt-1 text-[11.5px] font-sans text-muted-foreground leading-relaxed">{era.text}</p>
            </li>
          ))}
        </ol>
      )}

      <p className="text-[10px] font-sans text-muted-foreground leading-snug">
        {note(history)}
        {history.read ? <> Saved on this site as Wikipedia had it on {day(history.read)}; the article itself may have changed since.</> : null} Text under{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
          CC BY-SA 4.0
        </a>
        .
      </p>
    </div>
  );
}

const articleLink = (h: History) => {
  const section = h.fromSection ? "History" : undefined;
  return (
    <a href={wikiUrl(h.article, section)} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
      {h.article}
      {section ? ` (its ${section} section)` : ""}
    </a>
  );
};

export function HistoryPanel({ code, name }: { code: string; name: string }) {
  const state = useLoaded(storyKey.place(code), () => loadHistory(code));
  return (
    <HistoryView
      state={state}
      what="the history"
      none={`Wikipedia has no history of ${name} to show here.`}
      note={(h) => (
        <>
          From Wikipedia's article {articleLink(h)}, the one Wikidata links to {name}, shortened to each part's opening; the full article has
          more.
        </>
      )}
    />
  );
}

/** A description of a place from the opening of its Wikipedia article, named by title. */
export function ArticleLead({ title, name }: { title: string; name: string }) {
  const state = useLoaded(storyKey.lead(title), async () => articleLead(await getPage(title)));
  return (
    <HistoryView
      state={state}
      what="the description"
      none={`Wikipedia's article on ${name} has no opening to show here.`}
      note={(h) => <>The opening of Wikipedia's article {articleLink(h)}.</>}
    />
  );
}

/**
 * The story of a person, a family or an organisation from its Wikipedia
 * article: a `life` as the biography's parts, a `history` as the article's
 * History section where it has one. `title` is the article, as
 * data/wikiArticles.ts names it.
 */
export function ArticlePanel({ title, name, mode }: { title: string; name: string; mode: "life" | "history" }) {
  const state = useLoaded(storyKey.article(title, mode), async () => articleStory(await getPage(title), mode));
  return (
    <HistoryView
      state={state}
      what={mode === "life" ? "the biography" : "the history"}
      none={`Wikipedia's article on ${name} has nothing to show here.`}
      note={(h) => (
        <>
          From Wikipedia's article {articleLink(h)}, shortened to each part's opening; the full article has more.
        </>
      )}
    />
  );
}

/**
 * The English Wikipedia article of the place a GeoNames record is for: the one Wikidata links to the item that carries
 * that GeoNames id. Looked up by the id, so no article is guessed from a name - Springfield is not found by
 * "Springfield". Null where no one item carries the id or it has no English article.
 */
async function articleOfPlace(geonames: number): Promise<string | null> {
  if (!Number.isInteger(geonames) || geonames <= 0) return null;
  const found = await fetch(`https://www.wikidata.org/w/api.php?action=query&list=search&srsearch=haswbstatement:P1566=${geonames}&srlimit=2&format=json&origin=*`);
  if (!found.ok) throw new Error(`Wikidata ${found.status}`);
  const hits = ((await found.json()) as { query?: { search?: { title: string }[] } }).query?.search ?? [];
  // Two items with one GeoNames id: which is the place cannot be told from here, so neither is used.
  if (hits.length !== 1 || !/^Q\d+$/.test(hits[0].title)) return null;
  const item = await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${hits[0].title}&props=sitelinks&sitefilter=enwiki&format=json&origin=*`);
  if (!item.ok) throw new Error(`Wikidata ${item.status}`);
  const entity = ((await item.json()) as { entities?: Record<string, { sitelinks?: { enwiki?: { title?: string } } }> }).entities?.[hits[0].title];
  return entity?.sitelinks?.enwiki?.title ?? null;
}

/**
 * A place in Wikipedia's words: what it is, then each part of its article - its history, its geography, its people
 * and what they speak, its culture. The article is the one named, or the one Wikidata links to the place's GeoNames
 * record. Fetched when the panel is shown, and kept for the visit; where no article is linked, it says so. The places
 * reached this way are any town a reader picks, so none is saved on the site.
 */
export function PlacePanel({ geonames, title, name }: { /** The place's GeoNames id, or 0. */ geonames: number; /** Its article, where that is already known. */ title?: string; name: string }) {
  const state = useLoaded(
    `town:${title || geonames}`,
    async () => {
      const article = title || (await articleOfPlace(geonames));
      return article ? placeArticle(await getPage(article)) : null;
    },
    false,
  );
  return (
    <HistoryView
      state={state}
      what="the description"
      none={`No English Wikipedia article is linked to ${name}'s record, so its history and culture are not shown; none is guessed from the name.`}
      note={(h) => (
        <>
          From Wikipedia's article {articleLink(h)}, shortened to each part's opening; the full article has more.
        </>
      )}
    />
  );
}
