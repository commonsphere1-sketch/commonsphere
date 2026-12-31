/**
 * A reader's own Dashboard, as asked: which of its cards are on it, in what order, how wide and how tall each is, and the
 * cards of the site's other pages - a country's, a leader's, a city's, a place's news - and the notes they have placed among them.
 *
 * Anyone can arrange it, with an account or without. Only what they chose is kept - a list of names and sizes; a note by its
 * id alone, its words staying in the reader's notes.
 *   An account's   in this browser under the account's own id, so that another account on the same browser has its own; it
 *                  comes back at each sign-in, and goes when the account is deleted.
 *   A visitor's    for the visit: until the tab is closed. Signing in takes it into an account that has none of its own.
 *
 * The standard page is the default, and signing out sets the page back to it. It is short, as asked: a place to pick,
 * everything the reader has saved and bookmarked, the world region by region on a map, the most developed countries' cards from every region, the news from everywhere, the largest economies' cards, and questions on the world's figures, to guess before they are shown. The cards that stood among and under those, and any section of the
 * site's pages of information, are a reader's to place (dashboardPanes).
 */
import { useCallback, useEffect, useState } from "react";
import { paneSize } from "./dashboardPanes";
import { parseStored } from "./security";

/** The widths a card can have, in twelfths of the page: a quarter, a third, a half, two thirds, the whole. */
export const WIDTHS = [3, 4, 6, 8, 12] as const;
export type Width = (typeof WIDTHS)[number];
export const WIDTH_NAMES: Record<Width, string> = { 3: "Quarter", 4: "Third", 6: "Half", 8: "Two thirds", 12: "Full" };

export type BlockKind = "section" | PlacedKind;
/**
 * One card of the Dashboard. `h` is its height in pixels where the reader set one; without it, it is as tall as what it holds.
 * `n` is its name, for its bar, where the data that names it is a page's own and not already here.
 */
export type Block = { id: string; kind: BlockKind; ref: string; w: Width; h?: number; n?: string };

/** The Dashboard's own cards: those of the standard page first, then those a reader can add, which stood there. `min` is the narrowest each reads well at, in pixels - measured. */
export const SECTIONS = [
  { ref: "focus", name: "Pick a place", w: 12, min: 340 },
  { ref: "saved", name: "Saved and bookmarked", w: 12, min: 330 },
  { ref: "regions", name: "The world, region by region", w: 12, min: 330 },
  { ref: "developed", name: "The most developed countries", w: 12, min: 330 },
  { ref: "economies", name: "The largest economies", w: 12, min: 330 },
  { ref: "guess", name: "How well do you know the world?", w: 12, min: 330 },
  { ref: "news", name: "News stories", w: 12, min: 580 },
  { ref: "industries", name: "Up-and-coming Industries", w: 12, min: 330 },
  { ref: "funding", name: "Funding Raised", w: 12, min: 330 },
  { ref: "alliances", name: "Alliances", w: 12, min: 330 },
  { ref: "research", name: "R&D Breakthroughs", w: 12, min: 330 },
  { ref: "compare", name: "Compare", w: 12, min: 580 },
  { ref: "events", name: "Annual Events", w: 12, min: 580 },
  { ref: "sectors", name: "Sector Outlook", w: 6, min: 340 },
  { ref: "commodities", name: "Commodity prices", w: 6, min: 340 },
  { ref: "leaders", name: "Countries ranked", w: 12, min: 680 },
  { ref: "countries", name: "Countries carousel", w: 12, min: 330 },
  { ref: "climate", name: "Climate", w: 12, min: 780 },
  { ref: "living", name: "How the world lives", w: 12, min: 780 },
  { ref: "energy", name: "Energy to 2050", w: 12, min: 580 },
  { ref: "states", name: "US States carousel", w: 12, min: 330 },
  { ref: "analytics", name: "Global & Geopolitical Analytics", w: 12, min: 580 },
  { ref: "world", name: "The World", w: 12, min: 580 },
] as const satisfies readonly { ref: string; name: string; w: Width; min: number }[];
export type SectionRef = (typeof SECTIONS)[number]["ref"];
/** The cards of the standard page, as asked: the carousel, all that is saved, the map of the regions, the most developed countries, the news, the largest economies from everywhere, and the questions on the world's figures. The rest were taken off it, and are a reader's to add. */
const ON_PAGE: SectionRef[] = ["focus", "saved", "regions", "developed", "news", "economies", "guess"];
const SECTION = new Map<string, (typeof SECTIONS)[number]>(SECTIONS.map((s) => [s.ref, s]));
export const sectionName = (ref: string) => SECTION.get(ref)?.name ?? ref;

/** What a placed card starts at, the narrowest it reads well at, and what it is called where its own name is not known. */
const PLACED = {
  country: { w: 4, min: 250, what: "A country" },
  state: { w: 4, min: 250, what: "A state" },
  division: { w: 4, min: 250, what: "A state or province" },
  city: { w: 4, min: 250, what: "A city" },
  economy: { w: 6, min: 440, what: "An economy" },
  leader: { w: 4, min: 290, what: "A leader" },
  monarch: { w: 4, min: 290, what: "A monarch" },
  alliance: { w: 6, min: 300, what: "An alliance" },
  poll: { w: 8, min: 560, what: "A poll" },
  history: { w: 12, min: 400, what: "A place's history" },
  elections: { w: 6, min: 330, what: "A country's elections" },
  timeline: { w: 12, min: 720, what: "A country's political timeline" },
  policy: { w: 12, min: 560, what: "A place's policy" },
  world: { w: 12, min: 560, what: "The world" },
  ranking: { w: 4, min: 270, what: "A ranking" },
  index: { w: 6, min: 330, what: "Indexes" },
  news: { w: 6, min: 330, what: "News" },
  map: { w: 6, min: 320, what: "A map" },
  pane: { w: 12, min: 330, what: "A section of a page" },
  note: { w: 4, min: 200, what: "Note" },
} as const satisfies Record<string, { w: Width; min: number; what: string }>;
export type PlacedKind = keyof typeof PLACED;
export const kindName = (kind: PlacedKind): string => PLACED[kind].what;
export const minPx = (b: Pick<Block, "kind" | "ref">) => (b.kind === "section" ? (SECTION.get(b.ref)?.min ?? 330) : b.kind === "pane" ? paneSize(b.ref).min : PLACED[b.kind].min);
/** The width a card starts at. */
const startWidth = (kind: BlockKind, ref: string): Width => (kind === "section" ? SECTION.get(ref)!.w : kind === "pane" ? paneSize(ref).w : PLACED[kind].w);

/** The heights offered by name, and the shortest and tallest one drawn by hand can be. */
export const HEIGHTS = [
  { name: "Short", h: 240 },
  { name: "Medium", h: 400 },
  { name: "Tall", h: 640 },
] as const;
export const H_MIN = 120;
export const H_MAX = 1600;
export const H_STEP = 20;

/** The most cards of a reader's own. */
export const MOST_PLACED = 60;

export const blockId = (kind: BlockKind, ref: string) => `${kind}:${ref}`;
/** The longest name kept with a card. */
const NAME_MAX = 90;
export const placedBlock = (kind: PlacedKind, ref: string, n?: string): Block => ({ id: blockId(kind, ref), kind, ref, w: startWidth(kind, ref), ...(n ? { n: n.slice(0, NAME_MAX) } : {}) });
export const sectionBlock = (ref: SectionRef): Block => ({ id: blockId("section", ref), kind: "section", ref, w: startWidth("section", ref) });
export const STANDARD: Block[] = ON_PAGE.map(sectionBlock);

/**
 * What is kept: the cards, and which of the standard page's existed when it was saved, so that one added to the site since can
 * be told from one the reader took off. The first form was kept while the standard page had nineteen cards: the sixteen since
 * taken off it are in it because they stood there, not because the reader placed them, and are left out when it is read.
 */
type Saved = { v: 1 | 2; known: string[]; blocks: Block[] };

const KINDS = new Set<unknown>(["section", ...Object.keys(PLACED)]);
const isKind = (k: unknown): k is BlockKind => KINDS.has(k);

/** A kept layout made good: storage is the reader's to write to, so every field is checked, and anything not understood is dropped. Null where there is none. */
export function readLayout(raw: unknown): Block[] | null {
  const s = raw as Partial<Saved> | null;
  if (!s || typeof s !== "object" || (s.v !== 1 && s.v !== 2) || !Array.isArray(s.blocks)) return null;
  const seen = new Set<string>();
  const out: Block[] = [];
  let placed = 0;
  for (const b of s.blocks as Partial<Block>[]) {
    if (!b || typeof b !== "object" || typeof b.ref !== "string" || b.ref.length > 80 || !isKind(b.kind)) continue;
    const kind = b.kind;
    const id = blockId(kind, b.ref);
    if (seen.has(id) || (kind === "section" && (!SECTION.has(b.ref) || (s.v === 1 && !ON_PAGE.includes(b.ref as SectionRef))))) continue;
    if (kind !== "section" && ++placed > MOST_PLACED) continue;
    seen.add(id);
    const w = WIDTHS.includes(b.w as Width) ? (b.w as Width) : startWidth(kind, b.ref);
    const h = typeof b.h === "number" && Number.isFinite(b.h) ? Math.round(Math.min(H_MAX, Math.max(H_MIN, b.h))) : undefined;
    const n = kind !== "section" && typeof b.n === "string" ? b.n.trim().slice(0, NAME_MAX) : "";
    out.push({ id, kind, ref: b.ref, w, ...(h ? { h } : {}), ...(n ? { n } : {}) });
  }
  // A card the standard page has gained since is put where the standard page has it: after the nearest of those before it that is still here.
  const known = new Set(Array.isArray(s.known) ? s.known : []);
  ON_PAGE.forEach((ref, i) => {
    if (known.has(ref) || seen.has(blockId("section", ref))) return;
    let at = 0;
    for (let k = i - 1; k >= 0; k--) {
      const j = out.findIndex((b) => b.kind === "section" && b.ref === ON_PAGE[k]);
      if (j >= 0) {
        at = j + 1;
        break;
      }
    }
    out.splice(at, 0, sectionBlock(ref));
  });
  return out;
}

export const keptLayout = (blocks: Block[]): Saved => ({ v: 2, known: ON_PAGE, blocks });

export const isStandard = (blocks: Block[]) =>
  blocks.length === STANDARD.length && blocks.every((b, i) => b.id === STANDARD[i].id && b.w === STANDARD[i].w && b.h === undefined);

/* ── Kept in this browser: an account's under its id, a visitor's in the tab ── */
const key = (uid: string | null) => (uid ? `cs_dashboard:${uid}` : "cs_dashboard");
/** Asked for only where a refusal is caught: a browser can bar a page from its storage altogether. */
const keep = (uid: string | null) => (uid ? localStorage : sessionStorage);
const CHANGED = "cs-dashboard-changed";
const changed = () => window.dispatchEvent(new Event(CHANGED));

function load(uid: string | null): Block[] | null {
  try {
    const raw = keep(uid).getItem(key(uid));
    return raw ? readLayout(parseStored(raw)) : null;
  } catch {
    return null;
  }
}

/** Kept, or forgotten where it is the standard page again. False where the browser would not keep it. */
function store(uid: string | null, blocks: Block[]): boolean {
  try {
    if (isStandard(blocks)) keep(uid).removeItem(key(uid));
    else keep(uid).setItem(key(uid), JSON.stringify(keptLayout(blocks)));
    return true;
  } catch {
    return false;
  }
}

function forget(uid: string | null) {
  try {
    keep(uid).removeItem(key(uid));
  } catch {
    /* nothing kept */
  }
  changed();
}

/** With the account, when it is deleted. */
export const forgetDashboard = (uid: string) => forget(uid);
/** At sign-out: whoever is at the browser next starts from the standard page. */
export const forgetVisit = () => forget(null);

/** At sign-in: what was arranged as a visitor is the account's, unless it has an arrangement of its own. */
export function takeVisit(uid: string) {
  const visit = load(null);
  if (!visit) return;
  // Left with the visit where the browser will not keep it for the account.
  if (load(uid) || store(uid, visit)) forget(null);
}

/** A note moved from this browser into the account has a new id there: its card follows it. */
export function noteMoved(uid: string, from: string, to: string) {
  const blocks = load(uid);
  if (!blocks?.some((b) => b.kind === "note" && b.ref === from)) return;
  store(
    uid,
    blocks.map((b) => (b.kind === "note" && b.ref === from ? { ...b, id: blockId("note", to), ref: to } : b)),
  );
  changed();
}

/** A saved article taken back out of the reader's notes: its note's card goes with it. */
export function noteGone(uid: string | null, id: string) {
  const blocks = read(uid);
  const left = blocks?.filter((b) => !(b.kind === "note" && b.ref === id));
  if (!blocks || !left || left.length === blocks.length) return;
  store(uid, left);
  changed();
}

/** What an account sees: its own, or what was arranged a moment ago as a visitor and is about to be its own (takeVisit). */
const read = (uid: string | null) => load(uid) ?? (uid ? load(null) : null);

/** The reader's layout - null for the standard page - and how to change it: it is kept at each change. A visitor has no `uid`. */
export function useDashboardLayout(uid: string | null) {
  const [held, setHeld] = useState<{ uid: string | null; blocks: Block[] | null }>(() => ({ uid, blocks: read(uid) }));
  const [kept, setKept] = useState(true);
  // Another account, or none: its own layout at once, never a frame of the last one's.
  if (held.uid !== uid) setHeld({ uid, blocks: uid ? read(uid) : null });
  useEffect(() => {
    const again = (e: Event) => {
      if (e instanceof StorageEvent && (!uid || (e.key !== null && e.key !== key(uid)))) return;
      setHeld({ uid, blocks: read(uid) });
    };
    window.addEventListener("storage", again);
    window.addEventListener(CHANGED, again);
    return () => {
      window.removeEventListener("storage", again);
      window.removeEventListener(CHANGED, again);
    };
  }, [uid]);
  const save = useCallback(
    (blocks: Block[]) => {
      setHeld({ uid, blocks: isStandard(blocks) ? null : blocks });
      const ok = store(uid, blocks);
      setKept(ok);
      // Said to whatever else on the page reads it: the saved articles place their own on it.
      if (ok) changed();
    },
    [uid],
  );
  return { blocks: held.uid === uid ? held.blocks : null, save, kept };
}

/* ── Where each card goes ── */
export const COLS = 12;
export const GAP = 16;

/** A page narrower than this, in pixels, has one card to a row: a phone's. */
export const THIN = 480;
/** A width in pixels, on a page this wide. */
export const pxOf = (w: number, page: number) => ((page + GAP) * w) / COLS - GAP;
/** The widths a card can be drawn at on this page and still be read. The whole page always is one. */
export const widthsFor = (b: Block, page: number): Width[] => (page < THIN ? [12] : WIDTHS.filter((w) => w === 12 || pxOf(w, page) >= minPx(b)));

/** The width a card is drawn at: the one chosen, or the next up that it reads well at - but not two thirds, which would leave a third of the row bare. */
export function drawnWidth(b: Block, page: number): Width {
  const fits = widthsFor(b, page);
  return fits.includes(b.w) ? b.w : (fits.find((w) => w > b.w && w !== 8) ?? 12);
}

/** What changes of a card's size: a height of null is "as tall as what it holds". */
export type Resize = { w?: Width; h?: number | null };

/** A card one step smaller: the next width down it reads well at, and past the narrowest, shorter. Null at its smallest. `natural` is the height of what it holds. */
export function smaller(b: Block, page: number, natural: number): Resize | null {
  if (b.h !== undefined && b.h > natural) return { h: null };
  const at = drawnWidth(b, page);
  const w = widthsFor(b, page)
    .filter((x) => x < at)
    .pop();
  if (w) return { w };
  const to = [...HEIGHTS].reverse().find((x) => x.h < (b.h ?? natural) - H_STEP);
  return to ? { h: to.h } : null;
}

/** And one step larger, the same way back: taller until all it holds shows, then wider. Null at its largest. */
export function larger(b: Block, page: number, natural: number): Resize | null {
  if (b.h !== undefined && b.h < natural) return { h: HEIGHTS.find((x) => x.h > b.h! && x.h < natural - H_STEP)?.h ?? null };
  const at = drawnWidth(b, page);
  const w = widthsFor(b, page).find((x) => x > at);
  return w ? { w } : null;
}

export type Put = { x: number; w: Width; y: number; h: number };

/**
 * The cards set out, in their order: side by side while they fit across the page, then in a new row. A card that no longer
 * fits beside the others goes under a shorter one of the same row, where most of it has room there - so small cards stack
 * beside a tall one and leave no hole. A card is then drawn down to the one under it, or to the foot of its row, as the cards
 * of a row always were, where that is not far: further, it would be mostly empty. One with a height set never is.
 *
 * `of` gives a card's own height; one with nothing to show has none, and takes no room.
 */
export function setOut(blocks: Block[], page: number, of: (b: Block) => number): { put: Map<string, Put>; height: number } {
  type Row = { b: Block; x: number; w: Width; y: number; h: number; row: number };
  const rows: Row[] = [];
  const floor: number[] = new Array(COLS).fill(0);
  const feet: number[] = [];
  let top = 0;
  let foot = 0;
  let x = 0;
  let last = 0;
  const lay = (b: Block, w: Width, h: number, at: number, y: number) => {
    rows.push({ b, x: at, w, y, h, row: feet.length });
    for (let i = at; i < at + w; i++) floor[i] = y + h + GAP;
    foot = Math.max(foot, y + h + GAP);
    last = y;
  };
  for (const b of blocks) {
    const h = of(b);
    if (h <= 0) continue;
    const w = drawnWidth(b, page);
    if (x + w <= COLS) {
      lay(b, w, h, x, top);
      x += w;
      continue;
    }
    let best: { at: number; y: number } | null = null;
    for (let at = 0; at + w <= COLS; at++) {
      const y = Math.max(last, ...floor.slice(at, at + w));
      if (foot - GAP - y >= h * 0.6 && (!best || y < best.y - 1)) best = { at, y };
    }
    if (best) {
      lay(b, w, h, best.at, best.y);
      x = COLS;
      continue;
    }
    feet.push(foot);
    top = last = foot;
    floor.fill(top);
    x = 0;
    lay(b, w, h, 0, top);
    x = w;
  }
  feet.push(foot);
  const put = new Map<string, Put>();
  for (const r of rows) {
    let h = r.h;
    if (r.b.h === undefined) {
      const under = rows.filter((o) => o.row === r.row && o.y > r.y && o.x < r.x + r.w && r.x < o.x + o.w).map((o) => o.y);
      const room = Math.min(feet[r.row], ...under) - GAP - r.y;
      if (room > h && room - h <= Math.max(48, h * (r.b.kind === "section" ? 0.5 : 0.3))) h = room;
    }
    put.set(r.b.id, { x: r.x, w: r.w, y: r.y, h });
  }
  return { put, height: Math.max(0, foot - GAP) };
}
