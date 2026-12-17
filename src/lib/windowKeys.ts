/**
 * Every window of the site, for the keyboard and for screen readers.
 *
 * The site's windows (a place, a leader, a chart's detail, About, ...) are each built by hand, but all the same way: a
 * `.modal-glass` panel on a fixed backdrop that covers the screen. Few of them moved the keyboard into the window when it
 * opened, kept it there, or handed it back on closing, so a keyboard user who opened one went on tabbing through the
 * page hidden behind it (WCAG 2.1.2, 2.4.3), and five could not be closed with Escape. Rather than repeat the same code
 * in thirty-five files, this watches for a window to appear and gives it what a dialog needs:
 *
 * - it is named as a dialog (role="dialog", aria-modal), after its first heading, unless it already says what it is;
 * - the keyboard moves into it (onto the panel itself, so a screen reader reads its name first), unless something in it
 *   already took focus;
 * - Tab and Shift+Tab go round inside the window that is on top, and cannot leave it;
 * - Escape closes the window on top, if the window did not close itself (by its close button, or, failing that, by the
 *   click on its backdrop that every window already answers);
 * - on closing, the keyboard goes back to what opened the window;
 * - while it is open, everything outside it is made inert: a screen reader reading on, or jumping by heading, stays in
 *   the window rather than wandering into the page behind it (aria-modal alone is not honoured by every screen reader
 *   in every browser), and nothing behind it can be clicked or focused. A message the site announces (an aria-live
 *   region at the top of the page) is left alone, so it is still read; so are the tools that float over every page
 *   (`data-floating`: the notes, drawn above a window, and the calendar), which keep their own keys (panelFocus.ts).
 *
 * Imported once, before the app is drawn (index.tsx).
 */

type Open = { panel: HTMLElement; before: Element | null; hid: Element[] };

const open: Open[] = [];

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, summary, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

function isWindow(el: Element): el is HTMLElement {
  return el instanceof HTMLElement && el.classList.contains("modal-glass") && !!el.parentElement?.closest(".fixed.inset-0");
}

const shown = (el: HTMLElement) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== "hidden";

const focusables = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => shown(el) && !el.closest("[inert]"));

let ids = 0;

/** The last few things the keyboard was on, newest last: a window that moves focus into itself as it opens (the sign-in
 * window focuses its first field) has done so before it is seen here, so what opened it is found among these. */
const recent: Element[] = [];

/** Everything beside the window's path to the page's body, made inert; returns what this window changed, to undo. */
function hideAround(panel: HTMLElement): Element[] {
  const hid: Element[] = [];
  let el: Element | null = panel.parentElement?.closest(".fixed.inset-0") ?? panel;
  while (el && el !== document.body && el.parentElement) {
    for (const sib of Array.from(el.parentElement.children)) {
      if (sib === el || sib.hasAttribute("inert")) continue;
      if (sib.matches("script, style, link, [aria-live], [role='alert'], [role='status'], [data-floating]")) continue;
      sib.setAttribute("inert", "");
      hid.push(sib);
    }
    el = el.parentElement;
  }
  return hid;
}

function adopt(panel: HTMLElement) {
  if (open.some((o) => o.panel === panel)) return;
  if (!panel.hasAttribute("role")) {
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
  }
  if (!panel.hasAttribute("aria-label") && !panel.hasAttribute("aria-labelledby")) {
    const head = panel.querySelector<HTMLElement>("h1, h2, h3");
    if (head) {
      if (!head.id) head.id = `cs-window-${++ids}`;
      panel.setAttribute("aria-labelledby", head.id);
    }
  }
  const now = document.activeElement;
  const before =
    now && now !== document.body && !panel.contains(now)
      ? now
      : ([...recent].reverse().find((el) => el.isConnected && !panel.contains(el)) ?? null);
  open.push({ panel, before, hid: hideAround(panel) });
  // After the window has drawn its contents: a window that focused something of its own keeps that.
  requestAnimationFrame(() => {
    if (!panel.isConnected || panel.contains(document.activeElement)) return;
    if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
    panel.style.outline = "none";
    panel.focus({ preventScroll: true });
  });
}

function release() {
  for (let i = open.length - 1; i >= 0; i--) {
    const o = open[i];
    if (o.panel.isConnected) continue;
    open.splice(i, 1);
    for (const el of o.hid) el.removeAttribute("inert");
    // Back to what opened it, if that is still on the page and nothing else has taken the keyboard since.
    const back = o.before;
    if (back instanceof HTMLElement && back.isConnected && (document.activeElement === document.body || !document.activeElement)) {
      back.focus({ preventScroll: true });
    }
  }
}

function scan(node: Node) {
  if (!(node instanceof HTMLElement)) return;
  if (isWindow(node)) adopt(node);
  for (const el of Array.from(node.getElementsByClassName("modal-glass"))) if (isWindow(el)) adopt(el);
}

function top(): HTMLElement | null {
  for (let i = open.length - 1; i >= 0; i--) if (open[i].panel.isConnected) return open[i].panel;
  return null;
}

function onKey(e: KeyboardEvent) {
  const panel = top();
  if (!panel) return;
  // In a floating tool (the notes, the calendar) the keys are its own: Tab moves through it, Escape closes it.
  if (document.activeElement?.closest("[data-floating]")) return;
  if (e.key === "Tab") {
    const list = focusables(panel);
    if (!list.length) {
      e.preventDefault();
      panel.focus({ preventScroll: true });
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const at = document.activeElement;
    if (!panel.contains(at)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && (at === first || at === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  } else if (e.key === "Escape") {
    // A menu or list open inside the window closes first: it stops the key itself.
    if (e.defaultPrevented) return;
    // Most windows close themselves on Escape; give them the moment to, and close only one that did not.
    setTimeout(() => {
      if (!panel.isConnected || top() !== panel) return;
      const close = panel.querySelector<HTMLElement>(
        'button[aria-label^="Close" i], button[aria-label*="close" i], button[title^="Close" i]',
      );
      if (close && shown(close)) {
        close.click();
        return;
      }
      const backdrop = panel.parentElement?.closest<HTMLElement>(".fixed.inset-0");
      backdrop?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    }, 0);
  }
}

if (typeof window !== "undefined" && typeof MutationObserver !== "undefined") {
  const watch = new MutationObserver((records) => {
    let removed = false;
    for (const r of records) {
      r.addedNodes.forEach(scan);
      if (r.removedNodes.length) removed = true;
    }
    if (removed && open.length) release();
  });
  const start = () => watch.observe(document.body, { childList: true, subtree: true });
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
  document.addEventListener("keydown", onKey);
  document.addEventListener("focusin", (e) => {
    if (!(e.target instanceof Element)) return;
    recent.push(e.target);
    if (recent.length > 8) recent.shift();
  });
}

export {};
