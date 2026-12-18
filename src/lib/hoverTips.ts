/**
 * Every hover description of the site, drawn in the site's own glass.
 *
 * Buttons, links, icons and map shapes say what they are, or what they do, in a `title` (an SVG shape in a <title>), and
 * the browser drew those itself: a plain grey system box, late, and never for the keyboard. Rather than rewrite some
 * three hundred of them, this takes the words of the one the pointer is on, keeps the browser from drawing its own, and
 * shows them in one box for the whole site (`.cs-tip` in index.css, the glass of the site's menus). Anything given a
 * `title` from now on is shown the same way, with nothing more to do.
 *
 * - It comes a moment after the pointer rests, and at once when moving along a row of icons just read.
 * - Beside the side menu's icons; under a button, link or icon; by the pointer on anything larger, and on a map or chart.
 *   It turns over, or moves in, where the screen's edge would cut it.
 * - It is shown to the keyboard too: Tab onto an icon and its description is there.
 * - It stays while the pointer is on what it describes, or on the box itself, and goes on Escape, on a press, or when the
 *   page scrolls under it (WCAG 1.4.13). It never takes a click meant for what is under it.
 * - A finger has no hover, so touch shows none, as before.
 *
 * While a description is taken, its `title` is left empty rather than removed: the browser then draws nothing, and if the
 * page changes the words, or takes them away, that is seen here and followed. They are put back when the pointer leaves.
 * A screen reader loses nothing meanwhile: an element named by its `title` alone is given the same words as its
 * aria-label, and any other is said to be described by the box.
 *
 * A figure the reader has written a note on (lib/figureNotes.ts) shows that note the same way, in the same box, headed
 * "Your note", with the figure's own description, if it has one, under it.
 *
 * Imported once, before the app is drawn (index.tsx).
 */
import { notesOn, type FigureNote } from "./figureNotes";

const ID = "cs-tip";
/** How long the pointer rests before the box comes; and for how long after one has gone the next comes at once. */
const REST = 350;
const NEXT = 400;
/** The time allowed to cross the gap between a thing and its box. */
const CROSS = 140;
const GAP = 8;
const EDGE = 8;

type Found = {
  el: Element;
  /** Its own description: its title, or an SVG shape's <title>; empty for a figure that has only a note. */
  text: string;
  words?: [Text, string][];
  /** Whether it has a title of its own, to keep the browser from drawing and to put back. */
  titled: boolean;
  /** The reader's notes on it, if it is a figure they wrote one on. */
  notes: FigureNote[];
};
type Held = Found & {
  /** Reached with Tab, rather than by the pointer. */
  keyed: boolean;
  /** Pressed, scrolled away or put off with Escape: not shown again until the pointer has left. */
  off: boolean;
  /** The attributes lent to it for screen readers, to be taken back. */
  lent: string[];
  watch: MutationObserver;
};

let tip: HTMLDivElement | null = null;
let held: Held | null = null;
let shownAt: DOMRect | null = null;
let lastGone = -Infinity;
let showTimer = 0;
let hideTimer = 0;
let alive = 0;
let x = 0;
let y = 0;
/** Whether the keyboard was last used to move about: focus put somewhere by a press or by the page itself shows nothing. */
let tabbing = false;

/** The words of an SVG shape's own <title>, by the text they are written in. */
function svgWords(el: Element): [Text, string][] | null {
  for (const c of Array.from(el.children)) {
    if (c.localName !== "title" || !(c instanceof SVGElement)) continue;
    const words = Array.from(c.childNodes).filter((n): n is Text => n instanceof Text).map((n): [Text, string] => [n, n.data]);
    return words.some(([, w]) => w.trim()) ? words : null;
  }
  return null;
}

function read(el: Element): Found | null {
  const notes = notesOn(el);
  const t = el.getAttribute("title");
  if (t?.trim()) return { el, text: t.trim(), titled: true, notes };
  if (el instanceof SVGElement) {
    const words = svgWords(el);
    if (words) return { el, text: words.map(([, w]) => w).join("").trim(), words, titled: true, notes };
  }
  // Untitled, only the figure itself shows its note: the hover box is not drawn again for each part of it.
  return notes.length && el.hasAttribute("data-cs-note") ? { el, text: "", titled: false, notes } : null;
}

/** The box's words: a description alone; or the reader's notes, each its name and words, and the description under them. */
function fill(f: Found) {
  const b = box();
  if (!f.notes.length) {
    delete b.dataset.kind;
    b.textContent = f.text;
    return;
  }
  b.dataset.kind = "note";
  const line = (cls: string, words: string) => {
    const p = document.createElement("p");
    p.className = cls;
    // As text, never as markup: a note's words are the reader's own.
    p.textContent = words;
    return p;
  };
  const parts = [line("cs-tip-kicker", f.notes.length > 1 ? `Your notes · ${f.notes.length}` : "Your note")];
  for (const n of f.notes) {
    if (n.title) parts.push(line("cs-tip-title", n.title));
    if (n.content) parts.push(line("cs-tip-text", n.content));
    if (!n.title && !n.content) parts.push(line("cs-tip-text", "(an empty note)"));
  }
  if (f.text) parts.push(line("cs-tip-desc", f.text));
  b.replaceChildren(...parts);
}

/** The nearest thing with a description, from what the pointer is on outwards - as the browser looks for it. */
function find(from: EventTarget | null): Found | "held" | null {
  for (let el = from instanceof Element ? from : null; el; el = el.parentElement) {
    // A frame's title is its name, for screen readers: the browser shows none over it.
    if (el.localName === "iframe") return null;
    if (held?.el === el) return "held";
    const f = read(el);
    if (f) return f;
    // An empty title says there is nothing to describe here, whatever it stands in.
    if (el.hasAttribute("title")) return null;
  }
  return null;
}

function box(): HTMLDivElement {
  if (tip?.isConnected) return tip;
  tip = document.createElement("div");
  tip.id = ID;
  tip.className = "cs-tip";
  tip.setAttribute("role", "tooltip");
  document.body.append(tip);
  return tip;
}

function place() {
  if (!held || !tip) return;
  const r = held.el.getBoundingClientRect();
  shownAt = r;
  tip.style.left = "0px";
  tip.style.top = "0px";
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const W = document.documentElement.clientWidth;
  const H = window.innerHeight;
  let left: number;
  let top: number;
  if (held.el.closest(".sidebar-bar") && r.right + GAP + w + EDGE <= W) {
    left = r.right + GAP;
    top = r.top + r.height / 2 - h / 2;
  } else if (held.keyed || (!held.words && r.width <= 260 && r.height <= 64)) {
    left = r.left + r.width / 2 - w / 2;
    top = r.bottom + GAP;
    if (top + h + EDGE > H && r.top - GAP - h >= EDGE) top = r.top - GAP - h;
  } else {
    left = x - w / 2;
    top = y + 20;
    if (top + h + EDGE > H) top = y - 12 - h;
  }
  tip.style.left = `${Math.round(Math.max(EDGE, Math.min(left, W - w - EDGE)))}px`;
  tip.style.top = `${Math.round(Math.max(EDGE, Math.min(top, H - h - EDGE)))}px`;
}

function show() {
  window.clearTimeout(showTimer);
  if (!held || held.off || !held.el.isConnected) return;
  place();
  box().dataset.on = "";
  // What it describes can go without the pointer moving - a window closed, a page turned: the box goes with it.
  window.clearInterval(alive);
  alive = window.setInterval(() => {
    if (held && (!held.el.isConnected || !held.el.getClientRects().length)) release();
  }, 200);
}

function hide() {
  window.clearTimeout(showTimer);
  window.clearTimeout(hideTimer);
  window.clearInterval(alive);
  hideTimer = 0;
  if (tip && "on" in tip.dataset) {
    delete tip.dataset.on;
    lastGone = performance.now();
  }
  shownAt = null;
}

/** Hidden, and not shown again for this thing until the pointer or the keyboard has left it. */
function putOff() {
  if (!held) return;
  held.off = true;
  hide();
}

/** Keeps the browser from drawing its own. */
function quiet(f: Found) {
  if (!f.titled) return;
  if (f.words) for (const [n] of f.words) n.data = "";
  else f.el.setAttribute("title", "");
}

/** The words are put back, unless the page has itself changed them or taken them away since. */
function release() {
  hide();
  const h = held;
  held = null;
  if (!h) return;
  h.watch.disconnect();
  for (const a of h.lent) h.el.removeAttribute(a);
  if (h.words) {
    for (const [n, w] of h.words) if (n.data === "") n.data = w;
  } else if (h.titled && h.el.getAttribute("title") === "") h.el.setAttribute("title", h.text);
}

const plain = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

function lend(f: Found): string[] {
  const { el, text } = f;
  const lent: string[] = [];
  const name = el.getAttribute("aria-label") ?? "";
  const says = plain(name) || plain(el.textContent) || plain(el.getAttribute("alt"));
  if (f.titled && !says && !el.hasAttribute("aria-labelledby")) {
    el.setAttribute("aria-label", text);
    lent.push("aria-label");
    if (!f.notes.length) return lent;
  } else if (!f.notes.length && says === plain(text)) return lent;
  // The box describes it: its description, where that says more than its name, and a note on it, after the figure.
  if (el.hasAttribute("aria-describedby")) return lent;
  el.setAttribute("aria-describedby", ID);
  return [...lent, "aria-describedby"];
}

function hold(f: Found, keyed: boolean) {
  release();
  fill(f);
  quiet(f);
  const lent = lend(f);
  // The page may change the words while they are held: "Follow" pressed becomes "Following".
  const watch = new MutationObserver(() => {
    if (!held) return;
    const h = held;
    const now = h.words ? svgWords(h.el)?.map(([, w]) => w).join("") : h.el.getAttribute("title");
    if (h.words ? !now : now === "") return;
    const next = now?.trim() ? read(h.el) : null;
    if (!next) return release();
    h.text = next.text;
    h.words = next.words;
    quiet(next);
    if (h.lent.includes("aria-label")) h.el.setAttribute("aria-label", next.text);
    fill(next);
    if (shownAt) place();
  });
  if (f.words) watch.observe(f.el, { childList: true, characterData: true, subtree: true });
  else watch.observe(f.el, { attributes: true, attributeFilter: ["title"] });
  held = { ...f, keyed, off: false, lent, watch };
}

const onBox = () => {
  if (!shownAt || !tip) return false;
  const r = tip.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};

const picking = () => document.documentElement.classList.contains("cs-picking");

function onOver(e: PointerEvent) {
  if (e.pointerType === "touch") return;
  if (picking()) return release();
  x = e.clientX;
  y = e.clientY;
  const f = find(e.target);
  if (f === "held" || !f) return onMove(e);
  hold(f, false);
  showTimer = window.setTimeout(show, performance.now() - lastGone < NEXT ? 40 : REST);
}

function onMove(e: PointerEvent) {
  if (e.pointerType === "touch") return;
  x = e.clientX;
  y = e.clientY;
  if (!held || held.keyed) return;
  if (held.el.contains(e.target as Node) || onBox()) {
    window.clearTimeout(hideTimer);
    hideTimer = 0;
  } else if (!shownAt) release();
  else if (!hideTimer) hideTimer = window.setTimeout(release, CROSS);
}

if (typeof window !== "undefined" && typeof MutationObserver !== "undefined") {
  document.addEventListener("pointerover", onOver, { passive: true });
  document.addEventListener("pointermove", onMove, { passive: true });
  // Out of the page altogether, or to another window.
  document.documentElement.addEventListener("pointerleave", release);
  window.addEventListener("blur", release);
  document.addEventListener(
    "pointerdown",
    () => {
      tabbing = false;
      putOff();
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      tabbing = e.key === "Tab" || e.key.startsWith("Arrow");
      if (e.key === "Escape") putOff();
    },
    true,
  );
  document.addEventListener("focusin", (e) => {
    if (!tabbing || !(e.target instanceof Element)) return;
    const f = held?.el === e.target ? null : read(e.target);
    if (!f) return;
    hold(f, true);
    show();
  });
  document.addEventListener("focusout", () => {
    if (held?.keyed) release();
  });
  document.addEventListener(
    "scroll",
    (e) => {
      if (!held || !shownAt || !(e.target as Node).contains(held.el)) return;
      const r = held.el.getBoundingClientRect();
      if (Math.abs(r.top - shownAt.top) > 4 || Math.abs(r.left - shownAt.left) > 4) putOff();
    },
    { capture: true, passive: true },
  );
}

export {};
