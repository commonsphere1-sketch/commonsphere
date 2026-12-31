/**
 * The notes board in the Dashboard's Data Explorer, as asked: what a reader has written on it, and the charts, figures,
 * breakdowns and old notes they have put beside their writing. One board, the same whichever subject is open.
 *
 * Kept in this browser, a visitor's as their notes are, an account's under the account; deleted with the account. A chart or a
 * figure is kept by its name and not copied, so what the board shows is always the figure as the site has it now; a note by its
 * id, so its words stay where they are kept and an edit shows on the board too.
 */
import { useCallback, useSyncExternalStore } from "react";
import { LIMITS, parseStored } from "./security";
import { SUBJECT_COLOR } from "./subjectColors";
import type { SubjectId } from "./subjectFigures";

export const INKS = ["ink", "gold", "burgundy", "green"] as const;
export type Ink = (typeof INKS)[number];
/** How a text is set: its ink, and whether it is a heading. */
export type TextStyle = { ink: Ink; head?: boolean };
export type TextPiece = { id: string; kind: "text"; text: string; wide?: boolean } & TextStyle;
/** A subject's figure: its line, the figure alone, or one of its breakdowns (`table`, by its key). */
export type FigurePiece = { id: string; kind: "chart" | "figure" | "table"; subject: SubjectId; label: string; table?: string; wide?: boolean };
export type NotePiece = { id: string; kind: "note"; note: string; label: string; wide?: boolean };
export type Piece = TextPiece | FigurePiece | NotePiece;
type NoId<T> = T extends unknown ? Omit<T, "id"> : never;
/** What can be put on the board from the list beside it. */
export type Placeable = NoId<FigurePiece | NotePiece>;

/** The kind of data a piece is carried as when it is dragged. */
export const BOARD_DRAG = "application/x-cs-board";
const MAX = 60;
const key = (uid: string | null) => (uid ? `cs-board:${uid}` : "cs-board");

/** What two pieces have in common when they are the same thing put on the board. */
const same = (a: Placeable, b: Piece) => a.kind === b.kind && (a.kind === "note" ? a.note === (b as NotePiece).note : a.subject === (b as FigurePiece).subject && a.label === (b as FigurePiece).label && a.table === (b as FigurePiece).table);

/** Storage is the reader's to write in, and so is what is dropped: each field is checked on the way in. */
export function cleanPiece(x: unknown): Piece | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  const id = typeof p.id === "string" && p.id ? p.id.slice(0, 60) : crypto.randomUUID();
  const wide = p.wide === true || undefined;
  if (p.kind === "text") return typeof p.text === "string" ? { id, kind: "text", text: p.text.slice(0, LIMITS.NOTE_CONTENT), ink: INKS.find((c) => c === p.ink) ?? "ink", head: p.head === true || undefined, wide } : null;
  if (typeof p.label !== "string") return null;
  const label = p.label.slice(0, 200);
  if (p.kind === "note") return typeof p.note === "string" ? { id, kind: "note", note: p.note.slice(0, 60), label, wide } : null;
  if ((p.kind !== "chart" && p.kind !== "figure" && p.kind !== "table") || typeof p.subject !== "string" || !Object.keys(SUBJECT_COLOR).includes(p.subject)) return null;
  const table = p.kind === "table" && typeof p.table === "string" ? p.table.slice(0, 60) : undefined;
  if (p.kind === "table" && !table) return null;
  return { id, kind: p.kind, subject: p.subject as SubjectId, label, table, wide };
}

function load(uid: string | null): Piece[] | null {
  try {
    const raw = localStorage.getItem(key(uid));
    if (!raw) return null;
    const got = parseStored(raw, "[]");
    if (!Array.isArray(got)) return null;
    const ids = new Set<string>();
    return got
      .slice(0, MAX)
      .flatMap((x) => cleanPiece(x) ?? [])
      .filter((p) => !ids.has(p.id) && ids.add(p.id));
  } catch {
    return null;
  }
}

type Held = { uid: string | null; pieces: Piece[]; /** The browser would not keep the last change. */ lost: boolean };
let held: Held | null = null;
const watching = new Set<() => void>();
const tell = () => watching.forEach((f) => f());

/** Signed in with nothing on the account's own board, the one written before signing in. */
const at = (uid: string | null): Held => (held && held.uid === uid ? held : (held = { uid, pieces: load(uid) ?? (uid ? load(null) : null) ?? [], lost: false }));

function set(uid: string | null, next: (was: Piece[]) => Piece[]) {
  const was = at(uid).pieces;
  const pieces = next(was);
  if (pieces === was) return;
  let lost = false;
  try {
    // An account's empty board is kept as one, or the visitor's would come back in its place.
    if (pieces.length || uid) localStorage.setItem(key(uid), JSON.stringify(pieces));
    else localStorage.removeItem(key(uid));
  } catch {
    lost = true;
  }
  held = { uid, pieces, lost };
  tell();
}

function subscribe(f: () => void) {
  watching.add(f);
  // Written on in another tab of the site: this one shows it too.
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

/** An account deleted takes its board with it. */
export function forgetBoard(uid: string) {
  try {
    localStorage.removeItem(key(uid));
  } catch {
    /* Nothing kept there. */
  }
  if (held?.uid === uid) held = null;
  tell();
}

/** A note moved from this browser into the account has a new id there: the board keeps to it. */
export function boardNoteMoved(uid: string, from: string, to: string) {
  if (at(uid).pieces.some((p) => p.kind === "note" && p.note === from)) set(uid, (all) => all.map((p) => (p.kind === "note" && p.note === from ? { ...p, note: to } : p)));
}

const swap = (all: Piece[], id: string, make: (p: Piece) => Piece) => (all.some((p) => p.id === id) ? all.map((p) => (p.id === id ? make(p) : p)) : all);
/** Where a dropped piece goes: before or after another, or at the end. */
export type Spot = { id: string; after: boolean } | null;
function insert(all: Piece[], p: Piece, spot: Spot) {
  const i = spot ? all.findIndex((x) => x.id === spot.id) : -1;
  if (i < 0) return [...all, p];
  const to = i + (spot!.after ? 1 : 0);
  return [...all.slice(0, to), p, ...all.slice(to)];
}

/** The reader's board, and what can be done on it. */
export function useBoard(uid: string | null) {
  const { pieces, lost } = useSyncExternalStore(subscribe, () => at(uid));
  const change = useCallback((next: (was: Piece[]) => Piece[]) => set(uid, next), [uid]);
  return {
    pieces,
    lost,
    full: pieces.length >= MAX,
    has: (x: Placeable) => pieces.some((p) => same(x, p)),
    /** Put on the board, where it is not already. */
    place: (x: Placeable, spot: Spot = null) =>
      change((all) => {
        const p = cleanPiece({ ...x, id: crypto.randomUUID() });
        return !p || all.length >= MAX || all.some((q) => same(x, q)) ? all : insert(all, p, spot);
      }),
    takeOff: (x: Placeable) => change((all) => (all.some((p) => same(x, p)) ? all.filter((p) => !same(x, p)) : all)),
    /** Writes a text's words, starting it at the board's foot if it is new. */
    write: (id: string, text: string, style: TextStyle) =>
      change((all) => {
        const words = text.slice(0, LIMITS.NOTE_CONTENT);
        if (all.some((p) => p.id === id)) return swap(all, id, (p) => (p.kind === "text" ? { ...p, text: words } : p));
        return words && all.length < MAX ? [...all, { id, kind: "text", text: words, ...style, wide: true }] : all;
      }),
    style: (id: string, style: Partial<TextStyle>) => change((all) => swap(all, id, (p) => (p.kind === "text" ? { ...p, ...style } : p))),
    widen: (id: string) => change((all) => swap(all, id, (p) => ({ ...p, wide: !p.wide || undefined }))),
    erase: (id: string) => change((all) => (all.some((p) => p.id === id) ? all.filter((p) => p.id !== id) : all)),
    /** One place earlier (-1) or later (1). */
    move: (id: string, by: -1 | 1) =>
      change((all) => {
        const i = all.findIndex((p) => p.id === id);
        const j = i + by;
        if (i < 0 || j < 0 || j >= all.length) return all;
        const out = [...all];
        [out[i], out[j]] = [out[j], out[i]];
        return out;
      }),
    carry: (id: string, spot: Spot) =>
      change((all) => {
        const p = all.find((x) => x.id === id);
        return !p || spot?.id === id ? all : insert(all.filter((x) => x.id !== id), p, spot);
      }),
    /** The whole board: cleared, or what was cleared put back. */
    fill: (next: Piece[]) => change(() => next),
  };
}
export type Board = ReturnType<typeof useBoard>;
