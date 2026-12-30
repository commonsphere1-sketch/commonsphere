import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { countriesData } from "@/data/countriesData";
import { usStatesData } from "@/data/statesData";
import { noteGone } from "./dashboardLayout";
import { placeName, type Headline } from "./headlineBasics";
import { ARTICLE_KIND } from "./noteKinds";
import { readImages } from "./noteImages";
import { NOTES_CHANGED, readNotes, removeNote, saveNote, type Note } from "./notesStore";
import { LIMITS, sanitizeUrl } from "./security";

/**
 * The news articles a reader saves, as asked: each is a note of theirs, of the kind "Article" - so it is in My Notes, can be
 * written on, and can be placed on their Dashboard as any note can - and is shown at the top of the News page.
 *
 * A note keeps what the site keeps of a headline and no more: its words, its link, its outlet and its day, and the places it
 * names. Where notes live, an account or this browser, is notesStore's.
 */

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/* A place by the name a note gives it. Georgia is both a country and a state: the state says so. */
const COUNTRY_NAMES = new Set(countriesData.map((c) => c.name));
const label = (p: string): string | null => {
  const name = placeName(p);
  return name && p.startsWith("s:") && COUNTRY_NAMES.has(name) ? `${name} (US state)` : name;
};
const PLACE_OF = new Map([...countriesData.map((c) => `c:${c.code}`), ...usStatesData.map((s) => `s:${s.id}`)].map((p) => [label(p)!, p]));
const JOIN = " · ";

/** An address as a note holds it, so that a headline and its note are known for the same article. */
const keyOf = (url: string) => sanitizeUrl(url) ?? url;

/** What a saved headline's note says. One longer than a note's title has its whole words under it. */
function asNote(h: Headline) {
  const words = h.title.trim();
  const long = words.length > LIMITS.NOTE_TITLE;
  const places = h.places.map(label).filter((n): n is string => !!n);
  return {
    title: long ? `${words.slice(0, LIMITS.NOTE_TITLE - 1).trimEnd()}…` : words,
    content: [`${h.outlet}${JOIN}${DAY.format(new Date(h.published_at))}`, ...(long ? [words] : [])].join("\n"),
    links: [h.url],
    // What it is about: the places it names, two at most, or its outlet where it names none.
    entityName: places.slice(0, 2).join(JOIN) || h.outlet,
    entityType: ARTICLE_KIND as string,
  };
}

/** A saved article read back from its note: the headline as a story's card draws it, and its outlet and day as the note has them. */
export type SavedArticle = { note: Note; h: Headline; said: string };
function fromNote(note: Note): SavedArticle | null {
  const url = note.links[0];
  if (note.entityType !== ARTICLE_KIND || !url) return null;
  const [said = "", whole = ""] = note.content.split("\n");
  const cut = note.title.endsWith("…") ? note.title.slice(0, -1) : null;
  const title = cut && whole.startsWith(cut) ? whole : note.title;
  const places = (note.entityName ?? "").split(JOIN).flatMap((n) => PLACE_OF.get(n) ?? []);
  return { note, said, h: { url, title, outlet: said.split(JOIN)[0], published_at: note.createdAt, places } };
}

/** Whether a note is still only what saving wrote: a reader's own words, links or recording in it are never deleted from a story's card. */
function untouched(n: Note): boolean {
  const [said, ...more] = n.content.split("\n");
  return n.links.length === 1 && !n.voicePath && / · \d{1,2} \p{L}+ \d{4}$/u.test(said) && (!more.length || (more.length === 1 && n.title.endsWith("…") && more[0].startsWith(n.title.slice(0, -1))));
}

/* ── Read once for the page, however many cards ask ── */
type Held = { uid: string | null | undefined; articles: SavedArticle[]; byUrl: Map<string, SavedArticle>; pending: boolean; error: string | null };
const NONE: Held = { uid: undefined, articles: [], byUrl: new Map(), pending: true, error: null };
let held = NONE;
let asked = 0;
const hearers = new Set<() => void>();
function set(next: Held) {
  held = next;
  hearers.forEach((f) => f());
}
async function read(uid: string | null) {
  const mine = ++asked;
  if (held.uid !== uid) set({ ...NONE, uid });
  try {
    const notes = await readNotes(uid);
    if (mine !== asked) return;
    const articles = notes.flatMap((n) => fromNote(n) ?? []);
    set({ uid, articles, byUrl: new Map(articles.map((a) => [keyOf(a.h.url), a])), pending: false, error: null });
  } catch (e) {
    if (mine === asked) set({ ...held, pending: false, error: e instanceof Error ? e.message : "Your saved articles could not be read." });
  }
}
const again = () => void (held.uid !== undefined && read(held.uid));
function hear(f: () => void) {
  if (!hearers.size) window.addEventListener(NOTES_CHANGED, again);
  hearers.add(f);
  return () => {
    hearers.delete(f);
    if (hearers.size) return;
    window.removeEventListener(NOTES_CHANGED, again);
    // Nobody is listening for a change now, so what was read, or is being read, is read again the next time.
    asked++;
    held = NONE;
  };
}

type Done = { ok: boolean; message?: string };

export function useSavedArticles() {
  const { user, isConfigured, isPending } = useAuth();
  const uid = isConfigured && user ? user.id : null;
  const now = useSyncExternalStore(hear, () => held);
  useEffect(() => {
    if (!isPending && held.uid !== uid) void read(uid);
  }, [uid, isPending]);
  // Another reader's are never shown for the moment between signing in or out and the new ones' coming.
  const mine = now.uid === uid ? now : NONE;
  const articleOf = useCallback((url: string) => mine.byUrl.get(keyOf(url)), [mine.byUrl]);
  const save = useCallback((h: Headline): Promise<Done> => saveNote(uid, asNote(h)), [uid]);
  const remove = useCallback(
    async (a: SavedArticle): Promise<Done> => {
      if (!untouched(a.note) || (await readImages(a.note.id)).length > 0) return { ok: false, message: "You have added to this note, so it is kept. Delete it in My Notes." };
      const r = await removeNote(a.note);
      if (r.ok) noteGone(uid, a.note.id);
      return r;
    },
    [uid],
  );
  return { uid, articles: mine.articles, pending: mine.pending, error: mine.error, articleOf, save, remove };
}
