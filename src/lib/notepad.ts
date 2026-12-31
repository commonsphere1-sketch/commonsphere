/**
 * The reader's own notepad, as asked: a window to type in that can be brought up on any page and stays as they move about the
 * site (Notepad). Here is what is kept of it: its pages of words, how the reader has set it, and where they have put it.
 *
 * All of it is kept in this browser, a visitor's as their notes are, an account's under the account; deleted with the account.
 * Nothing written in it is sent anywhere until the reader saves a page to My Notes.
 */
import { useCallback, useSyncExternalStore } from "react";
import { LIMITS, parseStored } from "./security";

export const PAPERS = ["glass", "white", "ivory", "stone", "sage", "rose"] as const;
export const FACES = ["spectral", "playfair", "sans", "mono"] as const;
export const INKS = ["ink", "gold", "burgundy", "green"] as const;
export type Paper = (typeof PAPERS)[number];
export type Face = (typeof FACES)[number];
export type Ink = (typeof INKS)[number];
export const SIZES = [12, 13, 14, 15, 16, 18, 20, 22, 24] as const;

export type Look = { /** What the reader calls it. */ name: string; paper: Paper; face: Face; ink: Ink; size: number };
export type PadPage = { id: string; name: string; text: string };
/** Where it stands on the screen and how large it is; where it opens, until it is moved. */
export type Spot = { x: number; y: number; w: number; h: number };
export type Pad = { pages: PadPage[]; /** The page open. */ at: string; look: Look; spot: Spot | null };

export const NAME = "My notepad";
export const PLAIN: Look = { name: NAME, paper: "glass", face: "spectral", ink: "ink", size: 15 };
export const PAGES_MAX = 20;
/** As much as a note in My Notes holds, so that any page can be saved as one. */
export const WORDS_MAX = LIMITS.NOTE_CONTENT;
export const PAGE_NAME_MAX = 60;
export const LEAST = { w: 280, h: 240 };

const key = (uid: string | null) => (uid ? `cs-notepad:${uid}` : "cs-notepad");
/** Where the notes board that came before it kept its words. */
const boardKey = (uid: string | null) => (uid ? `cs-board:${uid}` : "cs-board");

export const newPage = (name = "", text = ""): PadPage => ({ id: crypto.randomUUID(), name, text });
const one = <T extends string>(of: readonly T[], x: unknown, or: T): T => of.find((v) => v === x) ?? or;
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const fresh = (pages: PadPage[] = [newPage()]): Pad => ({ pages, at: pages[0].id, look: PLAIN, spot: null });

/** Storage is the reader's to write in: each field is checked on the way in. */
function clean(x: unknown): Pad | null {
  if (!x || typeof x !== "object" || !Array.isArray((x as Pad).pages)) return null;
  const p = x as Record<string, unknown>;
  const ids = new Set<string>();
  const pages = (p.pages as unknown[]).slice(0, PAGES_MAX).flatMap((y): PadPage[] => {
    const q = y as Record<string, unknown> | null;
    if (!q || typeof q !== "object" || typeof q.text !== "string") return [];
    const id = typeof q.id === "string" && q.id && !ids.has(q.id) ? q.id.slice(0, 60) : crypto.randomUUID();
    ids.add(id);
    return [{ id, name: typeof q.name === "string" ? q.name.slice(0, PAGE_NAME_MAX) : "", text: q.text.slice(0, WORDS_MAX) }];
  });
  if (!pages.length) return null;
  const l = (p.look && typeof p.look === "object" ? p.look : {}) as Record<string, unknown>;
  const s = p.spot as Record<string, unknown> | null;
  return {
    pages,
    at: pages.some((q) => q.id === p.at) ? (p.at as string) : pages[0].id,
    look: {
      name: typeof l.name === "string" ? l.name.slice(0, 40) : NAME,
      paper: one(PAPERS, l.paper, PLAIN.paper),
      face: one(FACES, l.face, PLAIN.face),
      ink: one(INKS, l.ink, PLAIN.ink),
      size: SIZES.find((n) => n === l.size) ?? PLAIN.size,
    },
    spot: s && typeof s === "object" && num(s.x) && num(s.y) && num(s.w) && num(s.h) ? { x: s.x, y: s.y, w: s.w, h: s.h } : null,
  };
}

/** What was written on the notes board, as the pad's first page: the writing itself, and each figure and note that stood beside it by its name. */
function fromBoard(uid: string | null): Pad | null {
  const got = parseStored(localStorage.getItem(boardKey(uid)), "[]");
  if (!Array.isArray(got)) return null;
  const words = got.flatMap((x) => {
    const p = x as Record<string, unknown> | null;
    const w = p && typeof p === "object" ? (typeof p.text === "string" ? p.text : p.label) : null;
    return typeof w === "string" && w.trim() ? [w.trim()] : [];
  });
  return words.length ? fresh([newPage("Notes board", words.join("\n\n").slice(0, WORDS_MAX))]) : null;
}

function load(uid: string | null): Pad | null {
  try {
    return clean(parseStored(localStorage.getItem(key(uid)))) ?? fromBoard(uid);
  } catch {
    return null;
  }
}

type Held = { uid: string | null; pad: Pad; /** The browser would not keep the last change. */ lost: boolean };
let held: Held | null = null;
const watching = new Set<() => void>();
const tell = () => watching.forEach((f) => f());

/** Signed in with no pad of the account's own, the one written before signing in. */
const now = (uid: string | null): Held => (held && held.uid === uid ? held : (held = { uid, pad: load(uid) ?? (uid ? load(null) : null) ?? fresh(), lost: false }));

function set(uid: string | null, next: (was: Pad) => Pad) {
  const was = now(uid).pad;
  const pad = next(was);
  if (pad === was) return;
  let lost = false;
  try {
    localStorage.setItem(key(uid), JSON.stringify(pad));
    // The board's words are the pad's now.
    localStorage.removeItem(boardKey(uid));
  } catch {
    lost = true;
  }
  held = { uid, pad, lost };
  tell();
}

function subscribe(f: () => void) {
  watching.add(f);
  // Written in on another tab of the site: this one shows it too.
  const onStorage = (e: StorageEvent) => {
    if (!held || (e.key !== null && e.key !== key(held.uid))) return;
    held = null;
    f();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    watching.delete(f);
    window.removeEventListener("storage", onStorage);
  };
}

/** An account deleted takes its notepad with it. */
export function forgetNotepad(uid: string) {
  try {
    localStorage.removeItem(key(uid));
    localStorage.removeItem(boardKey(uid));
  } catch {
    /* Nothing kept there. */
  }
  if (held?.uid === uid) held = null;
  tell();
}

/** The reader's notepad, and what can be done with it. */
export function useNotepad(uid: string | null) {
  const { pad, lost } = useSyncExternalStore(subscribe, () => now(uid));
  const change = useCallback((next: (was: Pad) => Pad) => set(uid, next), [uid]);
  return {
    pad,
    lost,
    page: pad.pages.find((p) => p.id === pad.at) ?? pad.pages[0],
    /** Another page's words or name, or both. */
    write: (id: string, to: Partial<Omit<PadPage, "id">>) => change((p) => ({ ...p, pages: p.pages.map((q) => (q.id === id ? { ...q, ...to } : q)) })),
    open: (id: string) => change((p) => (p.at === id || !p.pages.some((q) => q.id === id) ? p : { ...p, at: id })),
    add: () =>
      change((p) => {
        if (p.pages.length >= PAGES_MAX) return p;
        const q = newPage();
        return { ...p, pages: [...p.pages, q], at: q.id };
      }),
    /** Takes a page out; the last one leaves an empty one in its place. */
    remove: (id: string) =>
      change((p) => {
        const i = p.pages.findIndex((q) => q.id === id);
        if (i < 0) return p;
        const pages = p.pages.filter((q) => q.id !== id);
        if (!pages.length) pages.push(newPage());
        return { ...p, pages, at: p.at === id ? pages[Math.min(i, pages.length - 1)].id : p.at };
      }),
    /** A page taken out, put back where it was. */
    putBack: (q: PadPage, i: number) => change((p) => (p.pages.some((x) => x.id === q.id) || p.pages.length >= PAGES_MAX ? p : { ...p, pages: [...p.pages.slice(0, i), q, ...p.pages.slice(i)], at: q.id })),
    look: (l: Partial<Look>) => change((p) => ({ ...p, look: { ...p.look, ...l } })),
    place: (spot: Spot | null) => change((p) => ({ ...p, spot })),
  };
}

/* ── Whether it is open ── the same on every page, and after a reload, until the tab is closed. */
const OPEN = "cs-notepad-open";
let open: boolean | null = null;
const readOpen = () => {
  if (open === null) {
    try {
      open = sessionStorage.getItem(OPEN) === "1";
    } catch {
      open = false;
    }
  }
  return open;
};
const openWatching = new Set<() => void>();
export function setNotepadOpen(v: boolean) {
  if (readOpen() === v) return;
  open = v;
  try {
    if (v) sessionStorage.setItem(OPEN, "1");
    else sessionStorage.removeItem(OPEN);
  } catch {
    // A browser that keeps nothing: it holds until the page is loaded again.
  }
  openWatching.forEach((f) => f());
}
export const useNotepadOpen = () =>
  useSyncExternalStore((f) => {
    openWatching.add(f);
    return () => openWatching.delete(f);
  }, readOpen);
