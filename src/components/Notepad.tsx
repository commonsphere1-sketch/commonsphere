/**
 * The reader's own notepad, as asked: a window to type in that is brought up from the corner button on any page, stays open as
 * they move about the site, and is theirs to set - its name, its paper, its typeface, its ink and the size of its words, and
 * where it stands and how large it is. It has pages, each of which can be saved to My Notes or to a file.
 *
 * It floats beside the page and does not hold it (data-floating): the page is read, pressed and scrolled with it open, and it is
 * drawn above the site's windows, so notes can be taken on what is in one. What is kept, and where, is lib/notepad's.
 */
import { type KeyboardEvent, type PointerEvent as Press, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowCounterClockwise, CalendarBlank, CaretDown, CaretUp, CheckSquare, Crosshair, DotsSixVertical, DownloadSimple, FloppyDisk, LinkSimple, ListBullets, NotePencil, Notebook, Plus, SlidersHorizontal, TextAa, Trash, X } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { useTokens } from "../lib/cardTokens";
import { figureSays, pickFigure } from "../lib/figureNotes";
import { sectionOf, sitePath } from "../lib/noteKinds";
import { pageTitle } from "../lib/pageTitle";
import { FACES, INKS, LEAST, NAME, PAGES_MAX, PAGE_NAME_MAX, PAPERS, PLAIN, SIZES, WORDS_MAX, setNotepadOpen, useNotepad, useNotepadOpen, type Face, type Ink, type PadPage, type Paper, type Spot } from "../lib/notepad";
import { useNoteActions } from "../lib/notesStore";
import { LIMITS, sanitizeUrl, validateNotePayload } from "../lib/security";
import { chipLook } from "./ChipLine";

/** The paper under the words, light theme and dark: the window's own glass, or a plain tone of the site's. */
const PAPER: Record<Paper, { name: string; light: string; dark: string }> = {
  glass: { name: "Glass", light: "transparent", dark: "transparent" },
  white: { name: "Plain", light: "#ffffff", dark: "#101010" },
  ivory: { name: "Ivory", light: "#faf5e8", dark: "#221d13" },
  stone: { name: "Stone", light: "#ecebe8", dark: "#282724" },
  sage: { name: "Sage", light: "#e9efe6", dark: "#18221a" },
  rose: { name: "Rose", light: "#f6eaea", dark: "#28191c" },
};
const INK: Record<Ink, { name: string; light: string; dark: string }> = {
  ink: { name: "Ink", light: "#1c1a17", dark: "#f3f1ec" },
  gold: { name: "Gold", light: "#7d580f", dark: "#dcb762" },
  burgundy: { name: "Burgundy", light: "#8f1d3c", dark: "#ee9bb0" },
  green: { name: "Green", light: "#1d6640", dark: "#8fd0a6" },
};
/** The site's own typefaces, which it already carries. */
const FACE: Record<Face, { name: string; css: string }> = {
  spectral: { name: "Spectral", css: '"Spectral", Georgia, serif' },
  playfair: { name: "Playfair", css: '"Playfair Display", Georgia, serif' },
  sans: { name: "DM Sans", css: '"DM Sans", system-ui, sans-serif' },
  mono: { name: "Plex Mono", css: '"IBM Plex Mono", monospace' },
};
const MARGIN = 16;
/** Where it opens: the bottom right, over the button that opens it, which stays in sight to close it with. */
const FOOT = 60;
const OPENS = { w: 384, h: 480 };
const PLACES: { label: string; at: (v: { w: number; h: number }) => Spot }[] = [
  { label: "Corner", at: (v) => ({ ...OPENS, x: v.w - OPENS.w - MARGIN, y: v.h - OPENS.h - FOOT }) },
  { label: "Left side", at: (v) => ({ w: OPENS.w, h: v.h - 80 - MARGIN, x: MARGIN, y: 80 }) },
  { label: "Right side", at: (v) => ({ w: OPENS.w, h: v.h - 80 - FOOT, x: v.w - OPENS.w - MARGIN, y: 80 }) },
  { label: "Large", at: (v) => ({ w: Math.min(880, v.w - 2 * MARGIN), h: v.h - 80 - FOOT, x: (v.w - Math.min(880, v.w - 2 * MARGIN)) / 2, y: 80 }) },
];
const within = (n: number, from: number, to: number) => Math.min(Math.max(n, from), Math.max(from, to));
/** Kept whole on the screen, whatever its size is now. */
const fitted = (s: Spot, v: { w: number; h: number }): Spot => {
  const w = within(s.w, LEAST.w, v.w - 16);
  const h = within(s.h, LEAST.h, v.h - 16);
  return { w, h, x: within(s.x, 8, v.w - w - 8), y: within(s.y, 8, v.h - h - 8) };
};
const screenNow = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });

const firstLine = (s: string) => s.trim().split("\n")[0].replace(/^[☐☑•]\s*/, "");
const titleOf = (p: PadPage, i: number) => p.name.trim() || firstLine(p.text).slice(0, 28) || `Page ${i + 1}`;
/** A page of the site, by the name its tab has. */
const pageName = (pathname: string) => pageTitle(pathname).split(" · ")[0];
const LINK = /https?:\/\/[^\s<>"'“”)\]]+/g;
/** The links written on a page, each once: those of the site by the page's name, others by whose they are. */
const linksIn = (text: string) =>
  [...new Set(text.match(LINK) ?? [])].flatMap((u) => {
    const url = sanitizeUrl(u.replace(/[.,;:!?]+$/, ""));
    if (!url) return [];
    const path = sitePath(url);
    const name = path ? pageName(path.split("?")[0]) : new URL(url).hostname.replace(/^www\./, "");
    return [{ url, path, name }];
  });

function Tool({ label, onClick, children, on, disabled }: { label: string; onClick: () => void; children: ReactNode; on?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35 disabled:cursor-default ${on ? "chip-selected" : "text-muted-foreground hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

const Setting = ({ label, children }: { label: string; children: ReactNode }) => (
  <div role="group" aria-label={label} className="flex items-start gap-2">
    <span className="w-14 shrink-0 pt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{label}</span>
    <div className="flex flex-wrap gap-1.5 min-w-0">{children}</div>
  </div>
);

export function Notepad() {
  const open = useNotepadOpen();
  return open ? <Pad /> : null;
}

/** Opened by a press, not by the page being loaded again with it open: then it takes the keyboard. */
let atLoad = true;
queueMicrotask(() => setTimeout(() => (atLoad = false), 3000));

function Pad() {
  const { user } = useAuth();
  const { pad, page, lost, ...does } = useNotepad(user?.id ?? null);
  const { look } = pad;
  const { isLight } = useTokens();
  const { create, mode } = useNoteActions();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  const [setting, setSetting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [gone, setGone] = useState<{ page: PadPage; i: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ of: string; text: string; ok?: boolean } | null>(null);
  const [screen, setScreen] = useState(screenNow);
  /** Where it is while it is being moved: kept once it is let go of. */
  const [moving, setMoving] = useState<Spot | null>(null);

  useEffect(() => {
    const on = () => setScreen(screenNow());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  useEffect(() => {
    if (!atLoad) {
      const el = words.current;
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(el.value.length, el.value.length);
    }
    return () => {
      // The keyboard goes back to the button that opens it, if it was left nowhere.
      requestAnimationFrame(() => {
        if (!document.activeElement || document.activeElement === document.body) document.querySelector<HTMLElement>("[data-tour='notes']")?.focus({ preventScroll: true });
      });
    };
  }, []);
  // The page open is brought into the tabs' sight.
  useLayoutEffect(() => {
    const row = tabs.current;
    const tab = row?.querySelector<HTMLElement>("[aria-selected='true']");
    if (row && tab) row.scrollLeft = within(row.scrollLeft, tab.offsetLeft + tab.offsetWidth - row.clientWidth + 8, tab.offsetLeft - 8);
  }, [page.id, pad.pages.length]);

  const phone = screen.w < 640;
  const spot = fitted(moving ?? pad.spot ?? PLACES[0].at(screen), screen);

  /* Moved by its head and sized by its corner, with the pointer or the arrow keys. */
  const drag = (size: boolean) => (e: Press<HTMLElement>) => {
    if (phone || e.button !== 0 || (!size && (e.target as Element).closest("button, input"))) return;
    e.preventDefault();
    const from = { x: e.clientX, y: e.clientY, spot };
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    let to: Spot | null = null;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - from.x;
      const dy = m.clientY - from.y;
      const s = from.spot;
      to = fitted(size ? { ...s, w: Math.min(s.w + dx, screen.w - s.x - 8), h: Math.min(s.h + dy, screen.h - s.y - 8) } : { ...s, x: s.x + dx, y: s.y + dy }, screen);
      setMoving(to);
    };
    const end = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      if (to) does.place(to);
      setMoving(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };
  const nudge = (size: boolean) => (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (!by) return;
    e.preventDefault();
    does.place(fitted(size ? { ...spot, w: spot.w + by[0], h: spot.h + by[1] } : { ...spot, x: spot.x + by[0], y: spot.y + by[1] }, screen));
  };

  /** Put in at the caret as if it were typed, so that undo takes it out again. */
  const type = (text: string, from?: number, to?: number) => {
    const el = words.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (from !== undefined) el.setSelectionRange(from, to ?? from);
    if (!document.execCommand(text ? "insertText" : "delete", false, text)) {
      el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
      does.write(page.id, { text: el.value.slice(0, WORDS_MAX) });
    }
  };
  /** On a line of its own, after what is written on the caret's. */
  const typeLine = (text: string) => {
    const el = words.current;
    if (!el) return;
    const before = el.value.slice(0, el.selectionStart);
    type(`${before && !before.endsWith("\n") ? "\n" : ""}${text}\n`);
  };
  /** The lines the caret or the selection is on, begun with a mark, or with it changed or taken off. */
  const mark = (change: (line: string) => string) => {
    const el = words.current;
    if (!el) return;
    const v = el.value;
    const a = v.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const z = v.indexOf("\n", el.selectionEnd);
    const b = z < 0 ? v.length : z;
    const was = v.slice(a, b);
    const now = was.split("\n").map(change).join("\n");
    if (now !== was || !was) type(now, a, b);
  };
  const bare = (l: string) => l.replace(/^[☐☑•] ?/, "");
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    if (el.selectionStart !== el.selectionEnd) return;
    const a = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const line = el.value.slice(a, el.selectionStart);
    const m = /^([☐☑•]) ?(.*)$/.exec(line);
    if (!m) return;
    // A list goes on to its next line; Enter on an empty one ends it.
    e.preventDefault();
    if (m[2]) type(`\n${m[1] === "•" ? "•" : "☐"} `);
    else type("", a, el.selectionStart);
  };
  /** A to-do's box is ticked by a press on it. */
  const onPress = () => {
    const el = words.current;
    if (!el || el.selectionStart !== el.selectionEnd) return;
    const at = el.selectionStart;
    const a = el.value.lastIndexOf("\n", at - 1) + 1;
    const c = el.value[a];
    if (at - a <= 1 && (c === "☐" || c === "☑") && at < el.value.length) {
      type(c === "☐" ? "☑" : "☐", a, a + 1);
      el.setSelectionRange(a + 2, a + 2);
    }
  };

  const here = sectionOf(pathname);
  const thisPage = `${pageName(pathname)}: ${window.location.origin}${window.location.pathname}${window.location.search}`;
  const figure = async () => {
    const at = words.current?.selectionStart ?? page.text.length;
    setPicking(true);
    const a = await pickFigure("Point at the figure to write down, and press it");
    const line = a && `${figureSays(a)} (${window.location.origin}${a.path}${window.location.search})`;
    // It is on the screen again before the line is written: nothing can be typed in a box that is hidden.
    flushSync(() => setPicking(false));
    words.current?.setSelectionRange(at, at);
    if (line) typeLine(line);
    else words.current?.focus({ preventScroll: true });
  };

  const links = useMemo(() => linksIn(page.text), [page.text]);
  const count = useMemo(() => page.text.replace(/[☐☑•]/g, " ").trim().split(/\s+/).filter(Boolean).length, [page.text]);
  const signature = `${page.id}:${page.name}:${page.text}`;
  const news = said?.of === signature ? said : null;
  const title = (page.name.trim() || firstLine(page.text) || look.name || NAME).slice(0, LIMITS.NOTE_TITLE);
  const save = async () => {
    const note = { title, content: page.text.trim(), links: links.map((l) => l.url).slice(0, LIMITS.NOTE_MAX_LINKS) };
    const problem = validateNotePayload(note);
    if (problem.ok === false) return setSaid({ of: signature, text: problem.message });
    setSaving(true);
    const r = await create({ ...note, entityName: here?.label ?? "Dashboard", entityType: "Page" });
    setSaving(false);
    setSaid({ of: signature, ok: r.ok, text: r.ok ? `Saved to My Notes${mode === "device" ? ", in this browser" : ""}.` : (r.message ?? "It could not be saved just now.") });
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([page.text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^\p{L}\p{N} -]+/gu, "").trim().slice(0, 60) || "notepad"}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const tone = (c: { light: string; dark: string }) => (isLight ? c.light : c.dark);
  const chip = (on: boolean) => `${chipLook(on)} !py-0.5`;

  return (
    <div
      ref={box}
      data-floating
      data-notes-panel
      role="dialog"
      aria-label={look.name || NAME}
      hidden={picking}
      onKeyDown={(e) => {
        // Escape puts the settings away, then the pad: never a window open behind it.
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        if (setting) setSetting(false);
        else setNotepadOpen(false);
      }}
      className={`cs-pad fixed z-50 rounded-xl shadow-2xl modal-glass border overflow-hidden ${picking ? "" : "flex flex-col"}`}
      style={phone ? { left: 8, right: 8, bottom: FOOT, height: small ? undefined : "min(66dvh, 34rem)" } : { left: spot.x, top: spot.y, width: spot.w, height: small ? undefined : spot.h }}
    >
      {/* Its head: held to move it. */}
      <div onPointerDown={drag(false)} className={`flex items-center gap-1 pl-2 pr-2 py-1.5 border-b border-border/50 shrink-0 select-none ${phone ? "" : "cursor-move touch-none"}`}>
        {!phone && (
          <button type="button" onPointerDown={drag(false)} onKeyDown={nudge(false)} aria-label="Move the notepad with the arrow keys" title="Drag to move; or use the arrow keys" className="w-5 h-7 rounded inline-flex items-center justify-center shrink-0 cursor-move text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <DotsSixVertical size={14} weight="bold" aria-hidden />
          </button>
        )}
        <Notebook size={17} weight="fill" className="shrink-0 text-foreground" aria-hidden />
        <span className="flex-1 min-w-0 truncate text-sm font-semibold font-sans text-foreground">{look.name || NAME}</span>
        <Tool
          label="Write a Quick Note instead"
          onClick={() => {
            setNotepadOpen(false);
            window.dispatchEvent(new CustomEvent("open-notes-popup", { detail: { keep: true } }));
          }}
        >
          <NotePencil size={15} weight="bold" />
        </Tool>
        <Tool label={setting ? "Put the settings away" : "Customise the notepad"} on={setting && !small} onClick={() => (small ? (setSmall(false), setSetting(true)) : setSetting((v) => !v))}>
          <SlidersHorizontal size={15} weight="bold" />
        </Tool>
        <Tool label={small ? "Unfold" : "Fold away"} onClick={() => setSmall((v) => !v)}>
          {small ? <CaretUp size={15} weight="bold" /> : <CaretDown size={15} weight="bold" />}
        </Tool>
        <Tool label="Close the notepad" onClick={() => setNotepadOpen(false)}>
          <X size={15} weight="bold" />
        </Tool>
      </div>

      {!small && (
        <>
          {setting && (
            <div className="px-3 py-3 flex flex-col gap-2.5 border-b border-border/50 overflow-y-auto max-h-[46%] shrink-0">
              <Setting label="Name">
                <input
                  type="text"
                  value={look.name}
                  maxLength={40}
                  onChange={(e) => does.look({ name: e.target.value })}
                  placeholder={NAME}
                  aria-label="What the notepad is called"
                  className="w-44 max-w-full px-2.5 py-1 rounded-lg border border-border bg-transparent text-[12px] font-sans text-foreground placeholder:text-muted-foreground outline-none"
                />
              </Setting>
              <Setting label="Paper">
                {PAPERS.map((p) => (
                  <button key={p} type="button" aria-pressed={look.paper === p} onClick={() => does.look({ paper: p })} className={chip(look.paper === p)}>
                    <span className="w-3 h-3 rounded-full border border-border shrink-0" style={{ background: tone(PAPER[p]) }} aria-hidden />
                    {PAPER[p].name}
                  </button>
                ))}
              </Setting>
              <Setting label="Type">
                {FACES.map((f) => (
                  <button key={f} type="button" aria-pressed={look.face === f} onClick={() => does.look({ face: f })} className={chip(look.face === f)} style={{ fontFamily: FACE[f].css }}>
                    {FACE[f].name}
                  </button>
                ))}
              </Setting>
              <Setting label="Size">
                <button type="button" className={chip(false)} disabled={look.size === SIZES[0]} onClick={() => does.look({ size: SIZES[SIZES.indexOf(look.size as (typeof SIZES)[number]) - 1] })} aria-label="Smaller words">
                  <TextAa size={11} weight="bold" aria-hidden /> Smaller
                </button>
                <span className="self-center w-10 text-center text-[11px] font-mono text-foreground" role="status">
                  {look.size} px
                </span>
                <button type="button" className={chip(false)} disabled={look.size === SIZES[SIZES.length - 1]} onClick={() => does.look({ size: SIZES[SIZES.indexOf(look.size as (typeof SIZES)[number]) + 1] })} aria-label="Larger words">
                  <TextAa size={14} weight="bold" aria-hidden /> Larger
                </button>
              </Setting>
              <Setting label="Ink">
                {INKS.map((i) => (
                  <button key={i} type="button" aria-pressed={look.ink === i} onClick={() => does.look({ ink: i })} className={chip(look.ink === i)}>
                    <span className="w-3 h-3 rounded-full border border-border/60 shrink-0" style={{ background: tone(INK[i]) }} aria-hidden />
                    {INK[i].name}
                  </button>
                ))}
              </Setting>
              {!phone && (
                <Setting label="Place">
                  {PLACES.map((p) => (
                    <button key={p.label} type="button" className={chip(false)} onClick={() => does.place(p.label === "Corner" ? null : fitted(p.at(screen), screen))}>
                      {p.label}
                    </button>
                  ))}
                </Setting>
              )}
              <button
                type="button"
                className="self-start text-[11px] font-sans font-semibold text-foreground underline underline-offset-2 cursor-pointer"
                onClick={() => {
                  does.look(PLAIN);
                  does.place(null);
                }}
              >
                Back to how it came
              </button>
            </div>
          )}

          {/* Its pages. */}
          <div className="flex items-center gap-1 px-2 pt-2 shrink-0">
            <div ref={tabs} role="tablist" aria-label="Its pages" className="relative flex-1 min-w-0 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {pad.pages.map((p, i) => (
                <button key={p.id} type="button" role="tab" aria-selected={p.id === page.id} onClick={() => does.open(p.id)} className={`${chip(p.id === page.id)} max-w-[9rem]`}>
                  <span className="truncate">{titleOf(p, i)}</span>
                </button>
              ))}
            </div>
            <Tool label={pad.pages.length >= PAGES_MAX ? `It holds ${PAGES_MAX} pages` : "Add a page"} disabled={pad.pages.length >= PAGES_MAX} onClick={() => (does.add(), requestAnimationFrame(() => words.current?.focus({ preventScroll: true })))}>
              <Plus size={14} weight="bold" />
            </Tool>
          </div>

          {/* The page. */}
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col mt-2 border-t border-border/50" style={{ background: tone(PAPER[look.paper]), color: tone(INK[look.ink]), fontFamily: FACE[look.face].css }}>
            <input
              type="text"
              value={page.name}
              maxLength={PAGE_NAME_MAX}
              onChange={(e) => does.write(page.id, { name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && words.current?.focus({ preventScroll: true })}
              placeholder="Name this page"
              aria-label="The page's name"
              className="cs-pad-words shrink-0 px-4 pt-3 pb-1 bg-transparent border-none outline-none font-bold"
              style={{ fontSize: look.size + 3 }}
            />
            <textarea
              ref={words}
              value={page.text}
              maxLength={WORDS_MAX}
              onChange={(e) => does.write(page.id, { text: e.target.value })}
              onKeyDown={onKey}
              onClick={onPress}
              placeholder="Write anything. It stays with you from page to page."
              aria-label={`${titleOf(page, pad.pages.indexOf(page))}: write here`}
              className="cs-pad-words flex-1 min-h-0 w-full px-4 pb-3 bg-transparent border-none outline-none resize-none leading-relaxed"
              style={{ fontSize: look.size }}
            />
            {links.length > 0 && !setting && (
              <div className="shrink-0 px-3 pb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="The links on this page">
                {links.slice(0, 12).map((l) =>
                  l.path ? (
                    <button key={l.url} type="button" title={l.path} onClick={() => navigate(l.path!)} className={chip(false)}>
                      <LinkSimple size={10} weight="bold" aria-hidden /> {l.name}
                    </button>
                  ) : (
                    <a key={l.url} href={l.url} title={l.url} target="_blank" rel="noopener noreferrer" className={chip(false)}>
                      <LinkSimple size={10} weight="bold" aria-hidden /> {l.name}
                    </a>
                  ),
                )}
              </div>
            )}
          </div>

          {/* What can be put on it, and what can be done with it. */}
          <div className="shrink-0 border-t border-border/50 px-2 pt-1 pb-1.5">
            <div className="flex items-center gap-0.5 flex-wrap">
              <Tool label="A to-do: press its box to tick it" onClick={() => mark((l) => (l.startsWith("☐") ? `☑ ${bare(l)}` : l.startsWith("☑") ? bare(l) : `☐ ${bare(l)}`))}>
                <CheckSquare size={15} weight="bold" />
              </Tool>
              <Tool label="A list" onClick={() => mark((l) => (l.startsWith("•") ? bare(l) : `• ${bare(l)}`))}>
                <ListBullets size={15} weight="bold" />
              </Tool>
              <Tool label="Today's date" onClick={() => type(new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }))}>
                <CalendarBlank size={15} weight="bold" />
              </Tool>
              <Tool label="A link to the page you are on" onClick={() => typeLine(thisPage)}>
                <LinkSimple size={15} weight="bold" />
              </Tool>
              <Tool label="A figure from this page: point at it and press it" onClick={() => void figure()}>
                <Crosshair size={15} weight="bold" />
              </Tool>
              <span className="flex-1" />
              {gone ? (
                <button
                  type="button"
                  className={chip(false)}
                  onClick={() => {
                    does.putBack(gone.page, gone.i);
                    setGone(null);
                  }}
                >
                  <ArrowCounterClockwise size={11} weight="bold" aria-hidden /> Put it back
                </button>
              ) : (
                <Tool
                  label="Take this page out"
                  disabled={pad.pages.length === 1 && !page.text && !page.name}
                  onClick={() => {
                    setGone(page.text.trim() || page.name.trim() ? { page, i: pad.pages.indexOf(page) } : null);
                    does.remove(page.id);
                  }}
                >
                  <Trash size={15} weight="bold" />
                </Tool>
              )}
              <Tool label="Download this page as a text file" disabled={!page.text.trim()} onClick={download}>
                <DownloadSimple size={15} weight="bold" />
              </Tool>
              <button type="button" className={`${chip(true)} ml-1`} disabled={!page.text.trim() || saving || !!news?.ok} onClick={() => void save()}>
                <FloppyDisk size={12} weight="fill" aria-hidden /> {saving ? "Saving…" : news?.ok ? "Saved" : "Save to My Notes"}
              </button>
            </div>
            <p role="status" className="px-1.5 pr-5 text-[9px] font-mono leading-snug text-muted-foreground">
              {lost ? "This browser's storage is full: what you write now will not be kept." : news ? news.text : `${count.toLocaleString("en-US")} ${count === 1 ? "word" : "words"} · kept in this browser as you type`}
              {news?.ok && (
                <button type="button" onClick={() => navigate("/dashboard/notes")} className="ml-1.5 underline underline-offset-2 cursor-pointer hover:text-foreground">
                  Open My Notes
                </button>
              )}
            </p>
          </div>
          {!phone && (
            <button
              type="button"
              onPointerDown={drag(true)}
              onKeyDown={nudge(true)}
              aria-label="Make the notepad larger or smaller with the arrow keys"
              title="Drag to resize; or use the arrow keys"
              className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize touch-none text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M14 5 5 14M14 10l-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
              </svg>
            </button>
          )}
        </>
      )}
    </div>
  );
}
