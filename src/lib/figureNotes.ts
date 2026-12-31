import { parseStored } from "./security";
/**
 * Notes on a figure, as asked: a reader picks a figure on a page or in a window, writes a note on it, and from then on
 * the figure is marked, and the pointer on it shows the note (lib/hoverTips.ts draws it, in the site's glass).
 *
 * What a note is on is kept with the note itself, as one of its links (`note_links`, or this browser's notes): the page
 * the figure is on, so the link opens it again, and after a `#cs-figure=` the words that find the figure there - nothing
 * new in the database. A figure is found by:
 *
 * - the page it is on (its path), and the window it is in, by the window's name ("Sudan"), or the page itself;
 * - its name: the first words in it with no number in them ("Life expectancy") - a figure's value and year change with
 *   each refresh of the data, its name does not. A figure is the whole card or row the pointer is on: from the words or
 *   number under it, out to the first box that sits among others like it (one card of a grid, one row of a list);
 * - how far up from those words the figure's box is, and what kind of element it is;
 * - and, where the same name is in that place more than once, which of them it was.
 *
 * So the note stays on the figure as its value changes. If the page is redrawn so that the figure is no longer found
 * there, the note is not lost: it is in My Notes, with a link to the page.
 *
 * Only the reader's own notes are used, read where they are kept (NotesFigures in DashboardLayout), and shown to no one
 * else.
 */

export const FIGURE_KIND = "Figure";
const HASH = "cs-figure=";

/** Where a figure is: see above. */
export type FigureAnchor = { path: string; within: string; label: string; up: number; tag: string; n: number };
export type FigureNote = { id: string; title: string; content: string; anchor: FigureAnchor };

// ── The anchor, kept as a link ──────────────────────────────────────────────

/** The link a note keeps for its figure: the page, opened as it was (its query, as ?open=), and the anchor after a #. */
export function figureLink(a: FigureAnchor, search = window.location.search): string {
  const data = JSON.stringify({ w: a.within, l: a.label, u: a.up, t: a.tag, n: a.n });
  return `${window.location.origin}${a.path}${search}#${HASH}${encodeURIComponent(data)}`;
}

/** The anchor in a note's link, or null for any other link. Every field is checked: a link can be typed by hand. */
export function anchorOf(link: string): FigureAnchor | null {
  try {
    const u = new URL(link);
    if (u.origin !== window.location.origin || !u.hash.startsWith(`#${HASH}`)) return null;
    const d = parseStored(decodeURIComponent(u.hash.slice(HASH.length + 1))) as Record<string, unknown>;
    const s = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
    const i = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
    const label = s(d.l, 120);
    const within = s(d.w, 200);
    const up = i(d.u, 12);
    const n = i(d.n, 500);
    const tag = s(d.t, 20);
    if (!label || within === null || up === null || n === null || !tag || !/^[a-z][a-z0-9-]*$/.test(tag)) return null;
    return { path: u.pathname, within, label, up, tag, n };
  } catch {
    return null;
  }
}

export const isFigureLink = (link: string) => anchorOf(link) !== null;

// ── Finding a figure ────────────────────────────────────────────────────────

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Words that can name a figure: letters, no number, short. */
const isName = (s: string) => s.length >= 2 && s.length <= 120 && /\p{L}/u.test(s) && !/\d/.test(s);

/** Not read by anyone looking: the tables kept for screen readers, and anything not drawn. */
function unseen(el: Element | null): boolean {
  if (!el) return true;
  if (el.closest(".sr-only, [aria-hidden='true'], [hidden], #cs-tip, .cs-pick-bar")) return true;
  return !el.getClientRects().length;
}

const WINDOW = ".modal-glass";

/** What a window is called: the name it is given, else its first heading. */
function windowName(panel: Element): string {
  const named = panel.getAttribute("aria-label");
  if (named) return clean(named);
  const by = panel.getAttribute("aria-labelledby");
  const head = (by && document.getElementById(by.split(" ")[0])) || panel.querySelector("h1, h2, h3");
  return clean(head?.textContent);
}

/** A window, as windowKeys.ts sees one: the glass panel on its backdrop. */
const isWindow = (el: Element) => el.matches(WINDOW) && !!el.parentElement?.closest(".fixed.inset-0");

/** The window a thing is in, or null if it is on the page itself. */
function windowOf(el: Element): Element | null {
  for (let p = el.closest(WINDOW); p; p = p.parentElement?.closest(WINDOW) ?? null) if (isWindow(p)) return p;
  return null;
}

/** Where to look: the windows with this name, or the page with its windows left out. */
function roots(within: string): Element[] {
  if (within) return Array.from(document.querySelectorAll(WINDOW)).filter((p) => isWindow(p) && windowName(p) === within);
  const main = document.getElementById("main-content");
  return main ? [main] : [];
}

type Shape = Pick<FigureAnchor, "label" | "up" | "tag">;
const shapeKey = (a: Shape) => `${a.up}\u0000${a.tag}\u0000${a.label}`;

/** Every box in a place that answers to each shape asked for, in the page's order: one walk of the place for them all. */
function matchAll(within: string, shapes: Shape[]): Map<string, Element[]> {
  const found = new Map<string, Element[]>(shapes.map((s) => [shapeKey(s), []]));
  const byLabel = new Map<string, Shape[]>();
  for (const s of shapes) byLabel.set(s.label, [...(byLabel.get(s.label) ?? []), s]);
  for (const root of roots(within)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const asked = byLabel.get(clean(t.nodeValue));
      if (!asked || unseen(t.parentElement)) continue;
      for (const s of asked) {
        let el = t.parentElement;
        for (let k = 0; k < s.up && el; k++) el = el.parentElement;
        if (!el || el.localName !== s.tag || !/\d/.test(el.textContent ?? "")) continue;
        // On the page itself, a figure in a window is not this one.
        if (!within && windowOf(el)) continue;
        const list = found.get(shapeKey(s))!;
        if (!list.includes(el)) list.push(el);
      }
    }
  }
  return found;
}

const matches = (a: Shape & { within: string }) => matchAll(a.within, [a]).get(shapeKey(a)) ?? [];

// ── Picking a figure ────────────────────────────────────────────────────────

/** The first words in a box that can name it. */
function nameIn(box: Element): Text | null {
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
    if (isName(clean(t.data)) && !unseen(t.parentElement)) return t;
  }
  return null;
}

/** Where picking stops: the page, a window, or anything too big to be one figure. */
function edge(el: Element): boolean {
  if (el.id === "main-content" || el === document.body || el.matches(".fixed.inset-0") || isWindow(el)) return true;
  const r = el.getBoundingClientRect();
  return r.width > 720 || r.height > 520;
}

/** One of a set: beside it, another box of the same kind and look - a card in a grid, a row in a list or a table. */
function oneOfMany(el: Element): boolean {
  const cls = el.getAttribute("class") ?? "";
  for (const s of Array.from(el.parentElement?.children ?? [])) {
    if (s !== el && s.localName === el.localName && (s.getAttribute("class") ?? "") === cls) return true;
  }
  return false;
}

/**
 * The figure under the pointer: the first box round it with a number in it and words that name it; then out from
 * there, while staying under the size of a figure, to the first box that is one of a set - so pointing at a card's
 * number, its name or its words picks the card, and pointing at a row picks the row.
 */
function figureAt(target: EventTarget | null): { el: Element; name: Text } | null {
  let el = target instanceof Element ? target : null;
  // Not the notes or the calendar, the header, the side menu, or the bar of followed places.
  if (!el || el.closest("[data-floating], header, .sidebar-bar, .cs-pick-bar, #cs-tip")) return null;
  for (; el; el = el.parentElement) {
    if (edge(el)) return null;
    if (/\d/.test(el.textContent ?? "") && nameIn(el)) break;
  }
  if (!el) return null;
  while (!oneOfMany(el) && el.parentElement && !edge(el.parentElement)) el = el.parentElement;
  const name = nameIn(el);
  return name ? { el, name } : null;
}

function anchorFor(el: Element, name: Text): FigureAnchor {
  let up = 0;
  for (let p = name.parentElement; p && p !== el; p = p.parentElement) up++;
  const win = windowOf(el);
  const a = { path: window.location.pathname, within: win ? windowName(win) : "", label: clean(name.data), up, tag: el.localName };
  return { ...a, n: Math.max(0, matches(a).indexOf(el)) };
}

/** What a picked figure is called in the note: its name, and the window or page it is in. */
export function figureName(a: FigureAnchor): string {
  const page = a.within || clean(document.querySelector("#main-content h1")?.textContent) || "this page";
  return `${a.label} · ${page}`.slice(0, 120);
}

/** What a picked figure says on the page now, in one line, for the notepad: its name, its number and its year as they are printed. */
export function figureSays(a: FigureAnchor): string {
  const el = matches(a)[a.n] as HTMLElement | undefined;
  const lines = (el?.innerText ?? "").split("\n").map(clean).filter(Boolean);
  return lines.filter((x, i) => x !== lines[i - 1]).join(" · ").slice(0, 300) || a.label;
}

let picking: Promise<FigureAnchor | null> | null = null;

/**
 * Lets the reader point at a figure and press it. The figure under the pointer is outlined; a bar at the top says what
 * to do. A press picks it; Escape, or Stop, gives up. Nothing on the page answers a press while it lasts, so picking a
 * figure in a window does not close the window. The keyboard can pick too: Tab to something in the figure, then Enter.
 */
export function pickFigure(ask = "Point at the figure your note is on, and press it"): Promise<FigureAnchor | null> {
  if (picking) return picking;
  picking = new Promise((resolve) => {
    const html = document.documentElement;
    html.classList.add("cs-picking");
    const frame = document.createElement("div");
    frame.className = "cs-pick-frame";
    const bar = document.createElement("div");
    bar.className = "cs-pick-bar";
    bar.setAttribute("role", "status");
    const words = document.createElement("span");
    words.textContent = ask;
    const stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = "Stop";
    bar.append(words, stop);
    document.body.append(frame, bar);

    let at: { el: Element; name: Text } | null = null;
    const draw = () => {
      if (!at || !at.el.isConnected) {
        frame.removeAttribute("data-on");
        return;
      }
      const r = at.el.getBoundingClientRect();
      Object.assign(frame.style, { left: `${r.left - 3}px`, top: `${r.top - 3}px`, width: `${r.width + 6}px`, height: `${r.height + 6}px` });
      frame.dataset.on = "";
      frame.dataset.name = clean(at.name.data);
    };
    const onBar = (e: Event) => bar.contains(e.target as Node);
    const block = (e: Event) => {
      if (onBar(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    const move = (e: PointerEvent) => {
      if (onBar(e)) return;
      at = figureAt(e.target);
      draw();
    };
    const choose = (found: { el: Element; name: Text } | null) => {
      if (!found) {
        words.textContent = "That has no figure with a name in it: point at another";
        return;
      }
      finish(anchorFor(found.el, found.name));
    };
    const press = (e: MouseEvent) => {
      if (onBar(e)) return;
      block(e);
      choose(figureAt(e.target));
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        block(e);
        finish(null);
      } else if (e.key === "Enter" && !onBar(e)) {
        block(e);
        choose(figureAt(document.activeElement));
      } else if (e.key === "Tab") {
        // Moving by keyboard outlines what the keyboard is on.
        setTimeout(() => {
          at = figureAt(document.activeElement);
          draw();
        }, 0);
      }
    };
    const scrolled = () => draw();
    const opts = { capture: true } as const;
    const finish = (a: FigureAnchor | null) => {
      window.removeEventListener("pointermove", move, opts);
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "contextmenu", "auxclick"] as const) window.removeEventListener(t, block, opts);
      window.removeEventListener("click", press, opts);
      window.removeEventListener("keydown", key, opts);
      window.removeEventListener("scroll", scrolled, opts);
      frame.remove();
      bar.remove();
      html.classList.remove("cs-picking");
      picking = null;
      resolve(a);
    };
    stop.addEventListener("click", () => finish(null));
    window.addEventListener("pointermove", move, opts);
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "dblclick", "contextmenu", "auxclick"] as const) window.addEventListener(t, block, opts);
    window.addEventListener("click", press, opts);
    window.addEventListener("keydown", key, opts);
    window.addEventListener("scroll", scrolled, { capture: true, passive: true });
  });
  return picking;
}

// ── Marking the figures that have notes ─────────────────────────────────────

const MARK = "data-cs-note";
let notes: FigureNote[] = [];
const byId = new Map<string, FigureNote>();
let marked = new Set<Element>();
let timer = 0;
let last = 0;
let watching: MutationObserver | null = null;

function mark() {
  timer = 0;
  last = performance.now();
  const next = new Map<Element, string[]>();
  const here = notes.filter((n) => n.anchor.path === window.location.pathname);
  for (const within of new Set(here.map((n) => n.anchor.within))) {
    const group = here.filter((n) => n.anchor.within === within);
    const found = matchAll(within, group.map((n) => n.anchor));
    for (const note of group) {
      const list = found.get(shapeKey(note.anchor)) ?? [];
      const el = list[note.anchor.n] ?? (list.length === 1 ? list[0] : null);
      if (el) next.set(el, [...(next.get(el) ?? []), note.id]);
    }
  }
  for (const el of marked) if (!next.has(el)) el.removeAttribute(MARK);
  for (const [el, ids] of next) if (el.getAttribute(MARK) !== ids.join(" ")) el.setAttribute(MARK, ids.join(" "));
  marked = new Set(next.keys());
}

/** At most every half second while the page is changing: a page with a clock in it changes all the time. */
function soon() {
  if (timer) return;
  timer = window.setTimeout(mark, Math.max(60, 500 - (performance.now() - last)));
}

/** The reader's notes on figures, as they are now: the figures are marked again. */
export function setFigureNotes(list: FigureNote[]) {
  notes = list;
  byId.clear();
  for (const n of list) byId.set(n.id, n);
  if (list.length && !watching) {
    watching = new MutationObserver((records) => {
      if (records.some((r) => !(r.target instanceof Element && r.target.closest("#cs-tip, .cs-pick-bar")))) soon();
    });
    watching.observe(document.body, { childList: true, subtree: true });
  } else if (!list.length && watching) {
    watching.disconnect();
    watching = null;
  }
  soon();
}

/** The notes on a figure, for the hover box, whether the pointer is on the figure or on something in it. */
export function notesOn(el: Element): FigureNote[] {
  const ids = el.closest(`[${MARK}]`)?.getAttribute(MARK);
  if (!ids) return [];
  return ids.split(" ").flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}
