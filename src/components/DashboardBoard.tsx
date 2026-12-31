/**
 * The Dashboard's cards, and a reader's own arrangement of them, as asked: with an account or without, they can move any card,
 * make it wider or taller, take it off, and place any section of the site's other pages, their cards and their notes among them. What is kept
 * of it, and for how long, is lib/dashboardLayout's.
 *
 * A reader who has changed nothing gets the standard page, the default: a plain grid with nothing measured, and at its foot the
 * way to add to it. An arrangement of the reader's own is set out by
 * hand (setOut), on a screen of any width, so that small cards stack beside a tall one; a phone has one to a row.
 *
 * A card is moved by its handle - dragged, by mouse or finger, or with the arrow keys - and shrunk or expanded from the grips on
 * its edges and corner, from the two buttons over it, or from its size menu, so nothing here needs a pointer. While the page is
 * being arranged its cards do nothing when pressed.
 */
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PointerEv, type ReactNode } from "react";
import { Plus, SlidersHorizontal } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { useNotesStore } from "../lib/notesStore";
import {
  COLS,
  GAP,
  H_MAX,
  H_MIN,
  H_STEP,
  STANDARD,
  THIN,
  WIDTH_NAMES,
  drawnWidth,
  pxOf,
  setOut,
  useDashboardLayout,
  widthsFor,
  type Block,
  type Resize,
  type SectionRef,
  type Width,
} from "../lib/dashboardLayout";
import { EDIT_BAR, blockName, type Edit } from "./dashboardEditing";

const load = () => import("./DashboardEdit");
const EditBar = lazy(() => load().then((m) => ({ default: m.EditBar })));
const TileBar = lazy(() => load().then((m) => ({ default: m.TileBar })));
const Placed = lazy(() => import("./DashboardPlaced"));

/** The columns a card takes where the page is a plain grid: written out, so that the stylesheet has them. */
const SPAN: Record<Width, string> = { 3: "lg:col-span-3", 4: "lg:col-span-4", 6: "lg:col-span-6", 8: "lg:col-span-8", 12: "lg:col-span-12" };

/**
 * Each card's own height, read as it would be with nothing drawing it taller: once before the first frame, and again
 * whenever something in it changes size. Off, nothing is watched.
 */
function useHeights(grid: React.RefObject<HTMLDivElement | null>, on: boolean, ids: string) {
  const [heights, setHeights] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    const root = grid.current;
    if (!on || !root) return;
    const bodies = () => [...root.querySelectorAll<HTMLElement>("[data-tile-body]")];
    const read = (list: HTMLElement[]) => {
      if (!list.length) return;
      for (const b of list) b.style.flex = "none";
      const got = list.map((b) => [b.dataset.tileBody!, b.offsetHeight] as const);
      for (const b of list) b.style.flex = "";
      setHeights((old) => (got.some(([id, h]) => old[id] !== h) ? { ...old, ...Object.fromEntries(got) } : old));
    };
    const sizes = new ResizeObserver((all) => mark(all.map((e) => e.target)));
    // The card and what lies directly in it: a card drawn taller than it is does not itself change when what it holds shrinks.
    const watch = (b: HTMLElement) => {
      sizes.observe(b);
      for (const c of b.children) {
        sizes.observe(c);
        for (const d of c.children) sizes.observe(d);
      }
    };
    const dirty = new Set<HTMLElement>();
    let frame = 0;
    const mark = (nodes: Iterable<Node>) => {
      for (const n of nodes) {
        const b = (n instanceof Element ? n : n.parentElement)?.closest<HTMLElement>("[data-tile-body]");
        if (b && root.contains(b)) dirty.add(b);
      }
      if (!dirty.size || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const list = [...dirty];
        dirty.clear();
        read(list.filter((b) => b.isConnected));
      });
    };
    const changes = new MutationObserver((all) => {
      const nodes = new Set(all.map((m) => m.target));
      for (const n of nodes) {
        const b = (n instanceof Element ? n : n.parentElement)?.closest<HTMLElement>("[data-tile-body]");
        if (b && root.contains(b)) watch(b);
      }
      mark(nodes);
    });
    const all = bodies();
    read(all);
    all.forEach(watch);
    changes.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
    };
  }, [grid, on, ids]);
  return heights;
}

/** The room the page has for its cards, across. */
function useAcross(grid: React.RefObject<HTMLDivElement | null>, on: boolean) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!on || !el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [grid, on]);
  return w;
}

/** A card's size in words. */
const sizeName = (b: Pick<Block, "id" | "kind" | "ref" | "w" | "h">, page: number) =>
  `${page < THIN ? "" : `${WIDTH_NAMES[drawnWidth(b, page)]} width, `}${b.h === undefined ? "as tall as what it holds" : `${b.h} pixels tall`}`;

type Over = { id: string; side: "before" | "after"; mark: CSSProperties };
type Drag = { id: string; x: number; y: number; moved: boolean; over: Over | null };
type Sizing = { id: string; w: Width; h: number | undefined };

export function DashboardBoard({ sections, head }: { /** The Dashboard's own cards, by name. */ sections: Record<SectionRef, ReactNode>; /** What stands over them: the site's mark. */ head: ReactNode }) {
  const { user, isConfigured, openAuth } = useAuth();
  const uid = user?.id ?? null;
  const { blocks: own, save, kept } = useDashboardLayout(uid);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<null | "pane" | "note">(null);
  const [past, setPast] = useState<Block[][]>([]);
  const [said, setSaid] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [sizing, setSizing] = useState<Sizing | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  // Signed in or out: nothing left open of the arranging.
  const [who, setWho] = useState(uid);
  if (who !== uid) {
    setWho(uid);
    setEditing(false);
    setAdding(null);
    setPast([]);
    setDrag(null);
    setSizing(null);
  }

  const blocks = own ?? STANDARD;
  const packed = own !== null || editing;
  const across = useAcross(grid, packed);
  const thin = across < THIN;
  const bar = editing ? EDIT_BAR : 0;
  const shown = useMemo(() => (sizing ? blocks.map((b) => (b.id === sizing.id ? { ...b, w: sizing.w, h: sizing.h } : b)) : blocks), [blocks, sizing]);
  // Read again, before the frame is drawn, whenever a card comes, goes or changes width.
  const heights = useHeights(grid, packed, `${editing}:${across}:${shown.map((b) => `${b.id}=${b.w}`).join()}`);
  const plan = useMemo(
    () => (packed && across ? setOut(shown, across, (b) => (heights[b.id] ? (b.h ?? heights[b.id]) + bar : 0)) : null),
    [packed, across, shown, heights, bar],
  );

  const notes = useNotesStore(editing || blocks.some((b) => b.kind === "note"));
  const names = useMemo(() => new Map(notes.notes.map((n) => [n.id, n.title || n.content.slice(0, 40) || "Note"])), [notes.notes]);
  const nameOf = useCallback((b: Block) => (b.kind === "note" ? `Note: ${names.get(b.ref) ?? "no longer kept"}` : blockName(b)), [names]);

  /* ── What is changed, and taken back ── */
  /** What had the keyboard before a change that moves the cards about, to give it back after. */
  const back = useRef<{ act: string; id: string } | null>(null);
  const change = useCallback(
    (next: Block[], say: string, id?: string) => {
      const act = document.activeElement?.closest<HTMLElement>("[data-act]")?.dataset.act;
      back.current = act && id ? { act, id } : null;
      setPast((p) => [...p.slice(-49), blocks]);
      save(next);
      setSaid(say);
    },
    [blocks, save],
  );
  useLayoutEffect(() => {
    const b = back.current;
    if (!b) return;
    back.current = null;
    const el = grid.current?.querySelector<HTMLElement>(`[data-act="${CSS.escape(b.act)}"]`);
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
    // Once it is where it goes.
    requestAnimationFrame(() => grid.current?.querySelector(`[data-tile="${CSS.escape(b.id)}"]`)?.scrollIntoView({ block: "nearest" }));
  }, [blocks]);

  const moveTo = useCallback(
    (id: string, to: number) => {
      const from = blocks.findIndex((b) => b.id === id);
      const at = Math.max(0, Math.min(blocks.length - 1, to));
      if (from < 0 || at === from) return;
      const next = blocks.slice();
      const [b] = next.splice(from, 1);
      next.splice(at, 0, b);
      change(next, `${nameOf(b)}: ${at + 1} of ${next.length}`, id);
    },
    [blocks, change, nameOf],
  );
  const size = useCallback(
    (id: string, to: Resize) => {
      const next = blocks.map((b) => {
        if (b.id !== id) return b;
        const h = to.h === undefined ? b.h : (to.h ?? undefined);
        const w = to.w ?? b.w;
        const is: Block = { ...b, w };
        if (h === undefined) delete is.h;
        else is.h = h;
        return is;
      });
      const was = blocks.find((b) => b.id === id);
      const is = next.find((b) => b.id === id);
      if (!was || !is || (was.w === is.w && was.h === is.h)) return;
      change(next, `${nameOf(is)}: ${sizeName(is, across)}`, id);
    },
    [blocks, change, nameOf, across],
  );
  const remove = useCallback(
    (id: string) => {
      const at = blocks.findIndex((b) => b.id === id);
      if (at < 0) return;
      const next = blocks.filter((b) => b.id !== id);
      change(next, `${nameOf(blocks[at])} taken off your Dashboard`);
      // The keyboard goes on to the card that is now where it was.
      const after = next[Math.min(at, next.length - 1)];
      if (after) back.current = { act: `handle:${after.id}`, id: after.id };
    },
    [blocks, change, nameOf],
  );
  /** A new card goes after the last one added, the first of them at the top of the page; it is brought into view when the list is closed. */
  const lastAdded = useRef<string | null>(null);
  const add = useCallback(
    (b: Block, name: string) => {
      if (blocks.some((x) => x.id === b.id)) return;
      const at = blocks.findIndex((x) => x.id === lastAdded.current) + 1;
      const next = blocks.slice();
      next.splice(at, 0, b);
      lastAdded.current = b.id;
      change(next, `${name} placed on your Dashboard`);
    },
    [blocks, change],
  );
  const showAdded = () => {
    const id = lastAdded.current;
    if (id) grid.current?.querySelector(`[data-tile="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const undo = () => {
    const before = past[past.length - 1];
    if (!before) return;
    setPast((p) => p.slice(0, -1));
    save(before);
    setSaid("Last change undone");
  };
  const done = () => {
    setEditing(false);
    setAdding(null);
    setPast([]);
    setSaid(!kept ? "This browser would not save your Dashboard: it lasts until you leave the page" : uid ? "Your Dashboard is saved" : "Your Dashboard is arranged. It lasts until you close this tab");
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };
  const begin = () => {
    lastAdded.current = null;
    void load().then(() => setEditing(true));
  };
  // Settings' button leads here to arrange the page: opened for it once who is reading is known, and the address left as it was.
  const asked = useRef(new URLSearchParams(window.location.search).has("arrange"));
  useEffect(() => {
    if (user === undefined || !asked.current) return;
    asked.current = false;
    const u = new URL(window.location.href);
    u.searchParams.delete("arrange");
    window.history.replaceState(window.history.state, "", u);
    void load().then(() => setEditing(true));
  }, [user]);
  /** From the foot of the page: the list of what can be placed, open, and what is chosen goes after the last card. */
  const beginAdding = () => {
    lastAdded.current = blocks[blocks.length - 1]?.id ?? null;
    void load().then(() => {
      setEditing(true);
      setAdding("pane");
    });
  };

  /* ── Dragging: the card is let go of before or after the one nearest the pointer ── */
  const dragRef = useRef<Drag | null>(null);
  const put = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };
  const overAt = (id: string, x: number, y: number): Over | null => {
    const root = grid.current;
    if (!root) return null;
    const page = root.getBoundingClientRect();
    let best: { el: HTMLElement; r: DOMRect; far: number } | null = null;
    for (const el of root.querySelectorAll<HTMLElement>("[data-tile]")) {
      const r = el.getBoundingClientRect();
      if (!r.height) continue;
      const far = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (!best || far < best.far) best = { el, r, far };
    }
    if (!best || best.el.dataset.tile === id) return null;
    const { r } = best;
    // A card about as wide as the page has one above and one below it; a narrower one, one at each side.
    const across_ = r.width > page.width * 0.6;
    const before = across_ ? y < r.top + r.height / 2 : x < r.left + r.width / 2;
    const left = r.left - page.left;
    const top = r.top - page.top;
    return {
      id: best.el.dataset.tile!,
      side: before ? "before" : "after",
      mark: across_ ? { left, width: r.width, height: 3, top: before ? top - 10 : top + r.height + 7 } : { top, height: r.height, width: 3, left: before ? left - 10 : left + r.width + 7 },
    };
  };
  const startDrag = (e: PointerEv<HTMLElement>, id: string) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    put({ id, x: e.clientX, y: e.clientY, moved: false, over: null });
    const from = { x: e.clientX, y: e.clientY };
    let raf = 0;
    // Near the top or the foot of the screen the page moves on under the card.
    const roll = () => {
      raf = requestAnimationFrame(roll);
      const d = dragRef.current;
      if (!d?.moved) return;
      const up = 170 - d.y;
      const down = d.y - (window.innerHeight - 110);
      const by = up > 0 ? -Math.min(26, up / 5) : down > 0 ? Math.min(26, down / 4) : 0;
      if (!by) return;
      window.scrollBy(0, by);
      put({ ...d, over: overAt(id, d.x, d.y) });
    };
    raf = requestAnimationFrame(roll);
    const move = (m: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(m.clientX - from.x, m.clientY - from.y) > 5;
      put({ id, x: m.clientX, y: m.clientY, moved, over: moved ? overAt(id, m.clientX, m.clientY) : null });
    };
    const end = (drop: boolean) => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", off);
      window.removeEventListener("keydown", esc, true);
      const d = dragRef.current;
      put(null);
      if (!drop || !d?.over) return;
      const rest = blocks.filter((b) => b.id !== id);
      const at = rest.findIndex((b) => b.id === d.over!.id);
      if (at >= 0) moveTo(id, at + (d.over.side === "after" ? 1 : 0));
    };
    const up = () => end(true);
    const off = () => end(false);
    const esc = (k: KeyboardEvent) => {
      if (k.key !== "Escape") return;
      k.preventDefault();
      k.stopPropagation();
      end(false);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", off);
    window.addEventListener("keydown", esc, true);
  };

  /* ── The grips: across to the nearest width, down to any height, and back to fitting what it holds near that height ── */
  const startSize = (e: PointerEv<HTMLElement>, b: Block, way: "across" | "down" | "both") => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    const tile = el.closest<HTMLElement>("[data-tile]");
    if (!tile) return;
    el.setPointerCapture(e.pointerId);
    const from = { x: e.clientX, y: e.clientY, w: tile.offsetWidth, h: tile.offsetHeight - EDIT_BAR };
    const px = (w: number) => pxOf(w, across);
    let now: Sizing = { id: b.id, w: b.w, h: b.h };
    const move = (m: PointerEvent) => {
      const wantW = from.w + m.clientX - from.x;
      const fits = widthsFor(b, across);
      const w = way === "down" || thin || Math.abs(m.clientX - from.x) < 8 ? b.w : fits.reduce((a, c) => (Math.abs(px(c) - wantW) < Math.abs(px(a) - wantW) ? c : a));
      const down = m.clientY - from.y;
      const wantH = Math.round((from.h + down) / H_STEP) * H_STEP;
      const natural = tile.querySelector<HTMLElement>("[data-tile-body]") ? (heights[b.id] ?? 0) : 0;
      const h = way === "across" || Math.abs(down) < 8 ? b.h : Math.abs(wantH - natural) < H_STEP ? undefined : Math.max(H_MIN, Math.min(H_MAX, wantH));
      if (w !== now.w || h !== now.h) setSizing((now = { id: b.id, w, h }));
    };
    const end = (keep: boolean) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", off);
      window.removeEventListener("keydown", esc, true);
      setSizing(null);
      if (keep) size(b.id, { w: now.w, h: now.h ?? null });
    };
    const up = () => end(true);
    const off = () => end(false);
    const esc = (k: KeyboardEvent) => {
      if (k.key !== "Escape") return;
      k.preventDefault();
      k.stopPropagation();
      end(false);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", off);
    window.addEventListener("keydown", esc, true);
  };

  const edit: Edit = { blocks, across, natural: (id) => heights[id] ?? 0, moveTo, size, remove, startDrag };
  // None where the card held has gone meanwhile, taken off in another tab.
  const held = drag?.moved ? blocks.find((b) => b.id === drag.id) : undefined;

  return (
    <>
      <div className="relative">
        {/* Once it is known who is reading: signing in closes the arranging. */}
        {user !== undefined && !editing && (
          <button
            ref={opener}
            data-tour="customize"
            type="button"
            onClick={begin}
            title="Move and resize the cards, and place any section of any page, and your notes"
            className="absolute left-0 top-0 z-10 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[11px] font-medium font-sans text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          >
            <SlidersHorizontal size={13} weight="bold" aria-hidden />
            Customize
          </button>
        )}
        {head}
      </div>

      {editing && (
        <Suspense fallback={<div className="sticky top-16 z-30 h-[3.25rem]" />}>
          <EditBar
            blocks={blocks}
            notes={notes.notes}
            notesPending={notes.isPending}
            notesError={notes.error}
            kept={kept}
            canUndo={past.length > 0}
            adding={adding}
            onAdding={(v) => {
              setAdding(v);
              if (!v) showAdded();
            }}
            onAdd={add}
            onUndo={undo}
            onStandard={() => {
              lastAdded.current = null;
              change(STANDARD, "The standard Dashboard is back");
            }}
            standard={own === null}
            visitor={!uid}
            onSignIn={!uid && isConfigured ? () => openAuth("signin") : undefined}
            onDone={done}
          />
        </Suspense>
      )}

      <div
        ref={grid}
        data-board={packed ? "own" : "plain"}
        className={packed ? "relative" : "relative grid grid-cols-1 sm:max-lg:grid-cols-2 lg:grid-cols-12 gap-4"}
        style={packed ? { height: plan?.height } : undefined}
      >
        {shown.map((b) => {
          const at = plan?.put.get(b.id);
          const natural = heights[b.id] ?? 0;
          const scrolls = packed && b.h !== undefined && natural > b.h + 1;
          const lifted = drag?.moved && drag.id === b.id;
          const style: CSSProperties | undefined = packed
            ? {
                position: "absolute",
                left: at ? `calc((100% + ${GAP}px) * ${at.x / COLS})` : 0,
                width: `calc((100% + ${GAP}px) * ${(across ? drawnWidth(b, across) : 12) / COLS} - ${GAP}px)`,
                top: at?.y ?? 0,
                height: at?.h,
                // Nothing to show, or not measured yet.
                visibility: at ? undefined : "hidden",
              }
            : undefined;
          const across2 = b.kind === "section" || b.w > 6 ? "sm:max-lg:col-span-2" : "";
          return (
            <div
              key={b.id}
              data-tile={b.id}
              role={editing ? "group" : undefined}
              aria-label={editing ? nameOf(b) : undefined}
              className={`flex flex-col min-w-0 ${packed ? "" : `${SPAN[b.w]} ${across2}`} ${
                editing
                  ? `scroll-mt-36 scroll-mb-24 rounded-2xl outline outline-1 outline-dashed outline-offset-2 ${sizing?.id === b.id ? "outline-foreground z-[1]" : "outline-foreground/35"} motion-safe:transition-[top,left,opacity] motion-safe:duration-200 ${lifted ? "opacity-40" : ""}`
                  : ""
              }`}
              style={style}
            >
              {editing && (
                <div style={{ height: EDIT_BAR }} className="shrink-0">
                  <Suspense fallback={null}>
                    <TileBar b={b} name={nameOf(b)} edit={edit} />
                  </Suspense>
                </div>
              )}
              <div
                data-tile-scroll
                // A card made shorter than what it holds is scrolled, by the keyboard too.
                {...(scrolls && !editing ? { tabIndex: 0, role: "region", "aria-label": nameOf(b) } : {})}
                // Nothing in a card is pressed, or reached by the keyboard, while the page is being arranged.
                {...(editing ? ({ inert: "" } as object) : {})}
                className={`grow min-h-0 flex flex-col ${scrolls ? "overflow-y-auto overflow-x-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" : ""}`}
              >
                <div data-tile-body={b.id} className="grow shrink-0 flex flex-col [&>*]:grow [&>*]:shrink-0">
                  {b.kind === "section" ? (
                    sections[b.ref as SectionRef]
                  ) : (
                    <Suspense fallback={<div className="modal-tile rounded-xl p-5 min-h-[12rem] text-[11px] font-sans text-muted-foreground">Loading…</div>}>
                      <Placed b={b} note={b.kind === "note" ? notes.notes.find((n) => n.id === b.ref) : undefined} notesKnown={!notes.isPending && !notes.error} notesFailed={!!notes.error} editing={editing} />
                    </Suspense>
                  )}
                </div>
              </div>
              {/* The grips lie half in the gap between the cards, so that they cover nothing. */}
              {editing && !thin && (
                <span aria-hidden onPointerDown={(e) => startSize(e, b, "across")} title="Drag to make it narrower or wider" className="group/grip absolute z-[2] -right-3 top-1/2 -translate-y-1/2 w-6 h-20 max-h-[50%] grid place-items-center cursor-ew-resize touch-none">
                  <span className={`w-1.5 h-12 max-h-full rounded-full transition-colors group-hover/grip:bg-foreground ${sizing?.id === b.id ? "bg-foreground" : "bg-muted-foreground"}`} />
                </span>
              )}
              {editing && (
                <span aria-hidden onPointerDown={(e) => startSize(e, b, "down")} title="Drag to make it shorter or taller" className="group/grip absolute z-[2] -bottom-3 left-1/2 -translate-x-1/2 h-6 w-20 grid place-items-center cursor-ns-resize touch-none">
                  <span className={`h-1.5 w-12 rounded-full transition-colors group-hover/grip:bg-foreground ${sizing?.id === b.id ? "bg-foreground" : "bg-muted-foreground"}`} />
                </span>
              )}
              {editing && !thin && (
                <span
                  aria-hidden
                  onPointerDown={(e) => startSize(e, b, "both")}
                  title="Drag to resize"
                  className="absolute z-[2] -bottom-1 -right-1 w-6 h-6 rounded-br-2xl cursor-nwse-resize touch-none border-b-[3px] border-r-[3px] border-foreground/70 hover:border-foreground"
                />
              )}
              {sizing?.id === b.id && (
                <span aria-hidden className="dropdown-glass absolute z-[3] bottom-4 right-4 rounded-full border px-3 py-1 text-[11px] font-semibold font-sans text-foreground pointer-events-none">
                  {thin ? "" : `${WIDTH_NAMES[drawnWidth(b, across)]} · `}
                  {b.h === undefined ? "fits what it holds" : `${b.h} px tall`}
                </span>
              )}
            </div>
          );
        })}
        {drag?.moved && drag.over && <div aria-hidden className="absolute z-20 rounded-full bg-foreground pointer-events-none" style={drag.over.mark} />}
      </div>

      {/* What stood here was taken off, as asked; what stands here is the reader's to choose, from any page. */}
      {user !== undefined && !editing && (
        <button
          type="button"
          onClick={beginAdding}
          className="w-full rounded-2xl border border-dashed border-border px-5 py-6 flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors hover:border-foreground/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-bold font-sans text-foreground">
            <Plus size={14} weight="bold" aria-hidden /> Add a card from any page
          </span>
          <span className="text-[11px] font-sans text-muted-foreground leading-snug max-w-xl">
            A country's economy, a map, the policy calculator, a place's history or its news. Each is the page's own section, and you can move it, size it and take it off.
          </span>
        </button>
      )}

      {drag && held && (
        <div aria-hidden className="dropdown-glass fixed z-[70] pointer-events-none rounded-full border px-3 py-1.5 text-[11px] font-semibold font-sans text-foreground max-w-[16rem] truncate" style={{ left: drag.x + 14, top: drag.y + 10 }}>
          {nameOf(held)}
        </div>
      )}
      <div role="status" aria-live="polite" className="sr-only">
        {said}
      </div>
    </>
  );
}
