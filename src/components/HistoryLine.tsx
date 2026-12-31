/**
 * The History page's main view, as asked: a place's history - the world's, a continent's, a country's or a US state's -
 * on a line across the top of the page, with a pin for each event that can be pressed, from its first societies to the
 * present day, on one line that is moved left and right: all together, or one of fifteen sorts at a time - its politics,
 * leaders, laws, rights, people, economy, science, building, culture, religion, migrations, sport, nature, wars and disasters.
 *
 * Under the line, the event chosen: when it was, what it was, in the words of its record, and where to read more. Then
 * the events in order, told side by side on a rail that is moved the same way; for a country, its laws, its politics and
 * its culture as they stand now; and its history part by part.
 *
 * The events are read from static/history (build-history-pins.cjs, which says how each is chosen, dated and placed).
 * Nothing is drawn that no record gives.
 */
import { type KeyboardEvent, type ReactNode, Suspense, lazy, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowSquareOut, Bank, Bridge, CaretDown, CaretLeft, CaretRight, CheckSquareOffset, CloudLightning, Coins, Compass, Flask, HandFist, HandsPraying, MagnifyingGlass, Palette, Scales, Sword, Tree, Trophy, User, X } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { HISTORY_INDEX, HISTORY_RETRIEVED } from "../data/historyIndex";
import { useTheme } from "../contexts/ThemeContext";
import { legible } from "../lib/legible";
import { SourceLink } from "./SourceLink";
import { StyledSelect } from "./StyledSelect";
import { HistoryPanel } from "./HistoryPanel";
import { type Tip, TipCard } from "./TipCard";

const PlaceNow = lazy(() => import("./HistoryNow"));

/** An event as its file holds it. */
type Pin = {
  k: Strand;
  t: string;
  /** The year it stands at, counted with a year nought: 0 is 1 BC. */
  y: number;
  /** Its date in words, as its record gives it. */
  w: string;
  /** The year it ended, where the record says. */
  e?: number;
  /** What its record calls it. */
  s?: string;
  /** What is told of it. */
  x?: string;
  /** Whose words those are, where they are not Wikipedia's. */
  b?: string;
  /** What another record gives, where it differs. */
  o?: string;
  /** Fought or felt elsewhere, by this country among others. */
  f?: 1;
  /** Among the best known of its age here: the highlights of a place with more than a line can be taken in by. */
  h?: 1;
  l: [string, string][];
};
type Strand = "rule" | "vote" | "law" | "rights" | "people" | "econ" | "science" | "build" | "culture" | "faith" | "move" | "sport" | "nature" | "war" | "disaster";

export const STRANDS: { id: Strand; label: string; one: string; ink: string; Icon: typeof Bank }[] = [
  { id: "rule", label: "States & politics", one: "State or politics", ink: "#2563eb", Icon: Bank },
  { id: "vote", label: "Leaders & elections", one: "Leader or election", ink: "#0369a1", Icon: CheckSquareOffset },
  { id: "law", label: "Laws & treaties", one: "Law or treaty", ink: "#b45309", Icon: Scales },
  { id: "rights", label: "Rights & movements", one: "Right or movement", ink: "#db2777", Icon: HandFist },
  { id: "people", label: "People", one: "Person", ink: "#8d6e63", Icon: User },
  { id: "econ", label: "Economy & trade", one: "Economy or trade", ink: "#15803d", Icon: Coins },
  { id: "science", label: "Science & technology", one: "Science or technology", ink: "#0e7490", Icon: Flask },
  { id: "build", label: "Building & transport", one: "Building or transport", ink: "#64748b", Icon: Bridge },
  { id: "culture", label: "Culture & ideas", one: "Culture or ideas", ink: "#c026d3", Icon: Palette },
  { id: "faith", label: "Religion & belief", one: "Religion or belief", ink: "#7c3aed", Icon: HandsPraying },
  { id: "move", label: "Exploration & migration", one: "Exploration or migration", ink: "#6366f1", Icon: Compass },
  { id: "sport", label: "Sport", one: "Sport", ink: "#a16207", Icon: Trophy },
  { id: "nature", label: "Nature & parks", one: "Nature or park", ink: "#4d7c0f", Icon: Tree },
  { id: "war", label: "Wars & upheavals", one: "War or upheaval", ink: "#dc2626", Icon: Sword },
  { id: "disaster", label: "Disasters & epidemics", one: "Disaster or epidemic", ink: "#0d9488", Icon: CloudLightning },
];
const OF = new Map(STRANDS.map((s) => [s.id, s]));

// ── The places ───────────────────────────────────────────────────────────────
export const REGIONS = [
  ["world", "World"],
  ["africa", "Africa"],
  ["asia", "Asia"],
  ["europe", "Europe"],
  ["north-america", "North America"],
  ["south-america", "South America"],
  ["oceania", "Oceania"],
] as const;
type Place = { key: string; name: string; kind: string };
export const HISTORY_PLACES: Place[] = [
  ...REGIONS.map(([key, name]) => ({ key, name: key === "world" ? "The world" : name, kind: key === "world" ? "Every land" : "Continent" })),
  ...countriesData.map((c) => ({ key: c.code, name: c.name, kind: c.continent })),
  ...usStatesData.map((s) => ({ key: `US-${s.id.toUpperCase()}`, name: s.name, kind: "US state" })),
].filter((p) => HISTORY_INDEX[p.key]);
const BY_KEY = new Map(HISTORY_PLACES.map((p) => [p.key, p]));
/** The place an address names, if the page has it: "world", "africa", "EG", "US-CA". */
export const historyPlace = (key: string | null): Place | undefined => (key ? BY_KEY.get(key) : undefined);
export const historyFlag = (key: string) =>
  /^[A-Z]{2}$/.test(key) ? `https://flagcdn.com/w80/${key.toLowerCase()}.png` : /^US-[A-Z]{2}$/.test(key) ? `https://flagcdn.com/w80/${key.toLowerCase()}.png` : null;

const files = new Map<string, Promise<Pin[]>>();
const read = (key: string) => {
  let p = files.get(key);
  if (!p) {
    p = fetch(`/history/${key}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<Pin[]>;
    });
    p.catch(() => files.delete(key));
    files.set(key, p);
  }
  return p;
};
/** A place's events, in order: undefined while they are read, null where they could not be. */
function useHistory(key: string) {
  const [held, setHeld] = useState<{ key: string; pins: Pin[] | null } | null>(null);
  useEffect(() => {
    let live = true;
    read(key).then(
      (pins) => live && setHeld({ key, pins }),
      () => live && setHeld({ key, pins: null }),
    );
    return () => {
      live = false;
    };
  }, [key]);
  return held?.key === key ? held.pins : undefined;
}

// ── The line ─────────────────────────────────────────────────────────────────
/** Where each stretch of the line begins, in the files' years. */
const STOPS = [-14000, -2999, -999, 1, 500, 1000, 1500, 1700, 1800, 1850, 1900, 1945, 1990];
const THIS_YEAR = new Date().getFullYear();
const stopWords = (y: number) => (y === 1 ? "AD 1" : y > 0 ? String(y) : `${1 - y < 10000 ? 1 - y : (1 - y).toLocaleString("en-US")} BC`);
/** The last of the stops at or before a year; the first where none is. */
const stretchOf = (stops: number[], y: number) => {
  let i = 0;
  while (i + 1 < stops.length && y >= stops[i + 1]) i++;
  return i;
};
/** An event, and its place among all of its file's. */
type Seen = { p: Pin; i: number };
type Kind = Strand | "all" | "top";
const isOf = (p: Pin, kind: Kind) => kind === "all" || (kind === "top" ? !!p.h : p.k === kind);
const seenOf = (pins: Pin[], kind: Kind): Seen[] => pins.map((p, i) => ({ p, i })).filter(({ p }) => isOf(p, kind));

const PIN = 22;
/** From one pin's middle to the next's, at the least. */
const STEP = PIN + 6;
/** The least room a stretch is given: its year's own width, and a little. */
const STRETCH = 84;
/**
 * Where each pin stands on the one line, in pixels from its left: in order of time, each stretch with the room its events
 * need side by side, so that none covers another; within its stretch a pin stands as near to its year as its neighbours
 * let it. A line shorter than the page is spread over it.
 */
function laid(pins: Seen[], room: number, until: number) {
  const first = pins[0].p.y;
  const from = stretchOf(STOPS, first);
  const stops = STOPS.slice(from).filter((y, i) => !i || y < until);
  // The first stretch begins at the thousand years before the first event, where that is later than the stretch.
  if (from === 0) stops[0] = 1 - Math.max(4000, Math.ceil((1 - first) / 1000) * 1000);
  const held: Seen[][] = stops.map(() => []);
  for (const s of pins) held[stretchOf(stops, s.p.y)].push(s);
  const need = held.map((h) => Math.max(STRETCH, h.length * STEP + 8));
  const spare = Math.max(0, room - need.reduce((a, b) => a + b, 0)) / stops.length;
  const marks: { y: number; x: number }[] = [];
  const xs: number[] = [];
  let x = 0;
  held.forEach((h, n) => {
    const wide = need[n] + spare;
    const lo = x + PIN / 2 + 6;
    const hi = x + wide - PIN / 2 - 6;
    const end = stops[n + 1] ?? Math.min(until, THIS_YEAR + 1);
    const at = h.map(({ p }) => lo + Math.min(1, Math.max(0, (p.y - stops[n]) / (end - stops[n]))) * (hi - lo));
    for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + STEP);
    for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i === at.length - 1 ? hi : at[i + 1] - STEP);
    marks.push({ y: stops[n], x });
    xs.push(...at);
    x += wide;
  });
  return { marks, xs, width: x };
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A row wider than its room, moved left and right: how much room it has, whether there is more each way, and the means to bring a place on it into sight. */
function useSideways() {
  const ref = useRef<HTMLDivElement>(null);
  const [is, setIs] = useState({ room: 0, left: false, right: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = () => {
      const room = el.clientWidth;
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + room < el.scrollWidth - 1;
      setIs((was) => (was.room === room && was.left === left && was.right === right ? was : { room, left, right }));
    };
    look();
    el.addEventListener("scroll", look, { passive: true });
    const ro = new ResizeObserver(look);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", look);
      ro.disconnect();
    };
  }, []);
  const show = useCallback((from: number, to: number) => {
    const el = ref.current;
    if (!el || (from >= el.scrollLeft && to <= el.scrollLeft + el.clientWidth)) return;
    el.scrollTo({ left: (from + to - el.clientWidth) / 2, behavior: still() ? "auto" : "smooth" });
  }, []);
  return { ref, ...is, show };
}
/** Such a row, with an arrow at each end while it is longer than its room; a finger or its scrollbar moves it too. */
function Sideways({ of, label, top, children }: { of: ReturnType<typeof useSideways>; label: string; /** The arrows level with a line at the row's top, not with its middle. */ top?: boolean; children: ReactNode }) {
  const longer = of.left || of.right;
  const step = (by: 1 | -1) => of.ref.current?.scrollBy({ left: by * of.ref.current.clientWidth * 0.8, behavior: still() ? "auto" : "smooth" });
  const arrow = (by: 1 | -1, on: boolean) => (
    <button
      type="button"
      onClick={() => step(by)}
      disabled={!on}
      aria-label={by < 0 ? "Earlier" : "Later"}
      title={by < 0 ? "Earlier" : "Later"}
      className="hidden sm:flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
    >
      {by < 0 ? <CaretLeft size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
    </button>
  );
  return (
    <div className={`flex gap-2 min-w-0 ${top ? "items-start" : "items-center"}`}>
      {longer && arrow(-1, of.left)}
      <div ref={of.ref} role="group" aria-label={label} className="overflow-x-auto flex-1 min-w-0 pb-2">
        {children}
      </div>
      {longer && arrow(1, of.right)}
    </div>
  );
}

function StrandDot({ strand, size = 9 }: { strand: Strand; size?: number }) {
  return <span className="rounded-full shrink-0 inline-block" style={{ width: size, height: size, background: OF.get(strand)!.ink }} aria-hidden />;
}

const CHIP = "px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer inline-flex items-center gap-1.5";
const chip = (on: boolean) => `${CHIP} shrink-0 whitespace-nowrap disabled:opacity-40 disabled:cursor-default ${on ? "chip-selected" : "border-border text-muted-foreground hover:text-foreground"}`;
/** The caret of a drop-down's button and the space before it, over a chip of the same words. */
const CARET = 16;
/**
 * How many of a row's chips there is room for on its one line, with the list of the others at its end. Measured on copies of
 * them all, not seen, the last of them the list's own button: so that it is known however few are shown. `picked` is the place
 * in the row of the one chosen, whose name the list's button takes when it is not among those shown.
 */
function useOneLine(count: number, picked: number) {
  const row = useRef<HTMLDivElement>(null);
  const copies = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(count);
  useLayoutEffect(() => {
    const el = row.current;
    const all = copies.current;
    if (!el || !all) return;
    const measure = () => {
      const widths = [...all.children].map((c) => c.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(all).columnGap) || 0;
      const room = el.getBoundingClientRect().width + 0.5;
      const first = (n: number) => widths.slice(0, n).reduce((sum, w) => sum + w + gap, 0);
      const beside = (button: number) => {
        let n = count - 1;
        while (n > 0 && first(n) + button > room) n--;
        return n;
      };
      if (first(count) - gap <= room) return setFit(count);
      const n = beside(widths[count]);
      setFit(picked >= n ? beside(widths[picked] + CARET) : n);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(all);
    return () => ro.disconnect();
  }, [count, picked]);
  return { row, copies, fit };
}
/** What the line shows, one at a time as asked: every event, or those of one sort. One row of them, and the rest in a list at its end, as asked. */
function Kinds({ pins, marked, has, kind, onKind }: { pins: Pin[]; /** Whether the place has highlights. */ marked: boolean; /** The sorts it has events of, in any age. */ has: Set<Strand>; kind: Kind; onKind: (k: Kind) => void }) {
  const kinds: { k: Kind; label: string; dot?: ReactNode; n: number }[] = [
    // A place whose events are few enough to be taken in at once has no highlights apart.
    ...(marked ? [{ k: "top" as const, label: "Highlights", n: pins.filter((p) => isOf(p, "top")).length }] : []),
    { k: "all", label: "All", n: pins.filter((p) => isOf(p, "all")).length },
    ...STRANDS.filter((s) => has.has(s.id)).map((s) => ({ k: s.id, label: s.label, dot: <StrandDot strand={s.id} />, n: pins.filter((p) => p.k === s.id).length })),
  ];
  const { row, copies, fit } = useOneLine(kinds.length, kinds.findIndex((o) => o.k === kind));
  const rest = kinds.slice(fit);
  const inRest = rest.some((o) => o.k === kind);
  const face = (o: (typeof kinds)[number]) => (
    <>
      {o.dot}
      {o.label}
      <span className="font-mono text-[10px] opacity-75">{o.n}</span>
    </>
  );
  return (
    <div ref={row} className="relative flex items-center gap-1.5 mb-3 min-w-0" role="group" aria-label="What the line shows">
      {kinds.slice(0, fit).map((o) => (
        <button key={o.k} type="button" onClick={() => onKind(o.k)} aria-pressed={kind === o.k} disabled={!o.n} className={chip(kind === o.k)}>
          {face(o)}
        </button>
      ))}
      {rest.length > 0 && (
        <StyledSelect
          value={inRest ? kind : ""}
          onValueChange={(v) => v && onKind(v as Kind)}
          options={rest.map((o) => ({ value: o.k, label: o.label, icon: o.dot, count: o.n, disabled: !o.n }))}
          placeholder={`${rest.length} more`}
          ariaLabel={inRest ? `More to show: ${rest.find((o) => o.k === kind)!.label}` : "More to show"}
          triggerClassName={`!text-[11px] font-medium px-3 py-1 rounded-full border shrink-0 whitespace-nowrap ${inRest ? "chip-selected !text-background" : "border-border"}`}
        />
      )}
      <div className="absolute inset-x-0 top-0 h-0 overflow-hidden invisible" aria-hidden>
        <div ref={copies} className="flex w-max gap-1.5">
          {kinds.map((o) => (
            <span key={o.k} className={chip(false)}>
              {face(o)}
            </span>
          ))}
          <span className={chip(false)}>
            {kinds.length} more
            <CaretDown size={10} weight="bold" />
          </span>
        </div>
      </div>
    </div>
  );
}

/** The one line: a pin for each event, side by side from the first to the last, each with its sort's sign and colour. */
function Line({ pins, chosen, onChoose, place, until }: { pins: Seen[]; chosen: number; onChoose: (i: number) => void; place: string; until: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const side = useSideways();
  const { room, show } = side;
  const { marks, xs, width } = useMemo(() => laid(pins, room, until), [pins, room, until]);
  // The pin chosen is kept in sight as the reader steps through.
  const x = xs[chosen];
  useEffect(() => {
    if (room) show(x - 40, x + 40);
  }, [x, room, show]);
  const point = (e: { clientX: number; clientY: number }, p: Pin) => {
    const r = box.current!.getBoundingClientRect();
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: p.t, lines: [`${p.w} · ${OF.get(p.k)!.one}`, ...(p.s ? [p.s] : [])] });
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowRight: chosen + 1, ArrowLeft: chosen - 1, Home: 0, End: pins.length - 1 }[e.key];
    if (to === undefined || !pins[to]) return;
    e.preventDefault();
    onChoose(pins[to].i);
    e.currentTarget.querySelector<HTMLElement>(`[data-n="${to}"]`)?.focus({ preventScroll: true });
  };
  return (
    <div ref={box} className="relative" onMouseLeave={() => setTip(null)}>
      <Sideways of={side} label={`${place}'s line, from the first event to the last`}>
        <div className="relative" style={{ width: room ? width : undefined, height: 58 }} onKeyDown={step}>
          {marks.map((m) => (
            <span key={m.y} className="absolute top-0 text-[10px] font-mono text-muted-foreground whitespace-nowrap leading-none" style={{ left: m.x + 2 }} aria-hidden>
              {stopWords(m.y)}
            </span>
          ))}
          <span className="absolute inset-x-0 rounded-full" style={{ top: 37, height: 2, background: "color-mix(in srgb, var(--color-foreground) 28%, transparent)" }} aria-hidden />
          {room > 0 &&
            pins.map(({ p, i }, n) => {
              const s = OF.get(p.k)!;
              return (
                <button
                  key={i}
                  type="button"
                  data-n={n}
                  tabIndex={n === chosen ? 0 : -1}
                  onClick={() => onChoose(i)}
                  onMouseMove={(e) => point(e, p)}
                  onMouseLeave={() => setTip(null)}
                  aria-pressed={n === chosen}
                  aria-label={`${p.t}, ${p.w}, ${s.one}`}
                  className="absolute rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
                  style={{
                    left: xs[n] - PIN / 2,
                    top: 38 - PIN / 2,
                    width: PIN,
                    height: PIN,
                    color: "#fff",
                    background: s.ink,
                    boxShadow: n === chosen ? "0 0 0 2px var(--color-background), 0 0 0 4px var(--color-foreground)" : "0 0 0 2px var(--color-background)",
                    zIndex: n === chosen ? 1 : undefined,
                  }}
                >
                  <s.Icon size={12} weight="fill" aria-hidden />
                </button>
              );
            })}
        </div>
      </Sideways>
      {tip && <TipCard tip={tip} room={box.current?.clientWidth ?? 600} />}
    </div>
  );
}

/** The ages the list can be read by. */
const AGES = [
  { id: "ancient", label: "Before AD 500", from: -Infinity, to: 500 },
  { id: "middle", label: "500 – 1500", from: 500, to: 1500 },
  { id: "early", label: "1500 – 1800", from: 1500, to: 1800 },
  { id: "nineteenth", label: "1800 – 1900", from: 1800, to: 1900 },
  { id: "twentieth", label: "1900 – 1990", from: 1900, to: 1990 },
  { id: "now", label: "1990 – today", from: 1990, to: Infinity },
] as const;
type Age = (typeof AGES)[number]["id"] | "all";

const Links = ({ l }: { l: Pin["l"] }) => (
  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
    {l.map(([name, url]) => (
      <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground">
        {name}
        <ArrowSquareOut size={10} className="text-muted-foreground" aria-hidden />
      </a>
    ))}
  </p>
);

/** The event chosen on the line, and the way to the one before and the one after. */
function Chosen({ p, n, of, onStep }: { p: Pin; n: number; of: number; onStep: (by: 1 | -1) => void }) {
  const { theme } = useTheme();
  const s = OF.get(p.k)!;
  const step = "w-8 h-8 rounded-full border border-border flex items-center justify-center text-foreground transition-colors cursor-pointer hover:bg-muted/60 disabled:opacity-35 disabled:cursor-default";
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 border-t border-border pt-4 mt-3" aria-live="polite">
      <span className="hidden sm:flex w-10 h-10 rounded-xl items-center justify-center shrink-0" style={{ color: legible(s.ink, theme === "light"), background: `color-mix(in srgb, ${s.ink} 14%, transparent)` }} aria-hidden>
        <s.Icon size={20} weight="fill" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-mono text-muted-foreground">
          <span className="font-semibold text-foreground">{p.w}</span> · {s.one}
          {p.f ? " · elsewhere, with this country in it" : ""}
        </p>
        <h3 className="text-lg font-semibold font-sans text-foreground leading-snug mt-0.5">{p.t}</h3>
        {(p.x || p.s) && (
          <p className="text-[12.5px] font-sans text-foreground/90 leading-relaxed mt-1 max-w-[75ch]">
            {p.x || p.s}
            {p.b && <span className="text-muted-foreground"> - {p.b}</span>}
          </p>
        )}
        {p.o && <p className="text-[11px] font-sans text-muted-foreground leading-relaxed mt-1">{p.o}</p>}
        <Links l={p.l} />
      </div>
      {/* On a phone the way on stands over the event, at one height, so that it stays under the thumb whatever the event's length. */}
      <div className="flex flex-row-reverse sm:flex-col items-center justify-between gap-1 shrink-0 order-first sm:order-none">
        <div className="flex gap-1.5">
          <button type="button" className={step} onClick={() => onStep(-1)} disabled={n === 0} aria-label="The event before">
            <ArrowLeft size={14} />
          </button>
          <button type="button" className={step} onClick={() => onStep(1)} disabled={n === of - 1} aria-label="The event after">
            <ArrowRight size={14} />
          </button>
        </div>
        <span className="text-[10px] font-mono text-muted-foreground">
          {n + 1} of {of}
        </span>
      </div>
    </div>
  );
}

/** The sort and the age chosen of a place's events, and the events that are of both. */
function useNarrowed(pins: Pin[] | null | undefined) {
  const [asked, setKind] = useState<Kind | null>(null);
  const [age, setAge] = useState<Age>("all");
  return useMemo(() => {
    const span = AGES.find((a) => a.id === age);
    const inAge = (p: Pin) => !span || (p.y >= span.from && p.y < span.to);
    // Until one is chosen, a place with many events opens on its highlights.
    const marked = (pins ?? []).some((p) => p.h);
    const kind: Kind = asked ?? (marked ? "top" : "all");
    const seen = seenOf(pins ?? [], kind);
    return { kind, marked, has: new Set((pins ?? []).map((p) => p.k)), setKind, age, setAge, seen, listed: seen.filter(({ p }) => inAge(p)), ofAge: (pins ?? []).filter(inAge), until: span ? span.to : Infinity };
  }, [pins, asked, age]);
}
type Narrowed = ReturnType<typeof useNarrowed>;

/** The ages, of which one narrows the line and the list: those the sort chosen has events of. */
function Ages({ by }: { by: Narrowed }) {
  return (
    <div className="cs-chip-row flex sm:flex-wrap items-center gap-1.5 mb-4 overflow-x-auto" role="group" aria-label="The age the line shows">
      {[{ id: "all" as const, label: "Every age", from: -Infinity, to: Infinity }, ...AGES].map((a) => (
        <button key={a.id} type="button" onClick={() => by.setAge(a.id)} aria-pressed={by.age === a.id} disabled={!by.seen.some(({ p }) => p.y >= a.from && p.y < a.to)} className={chip(by.age === a.id)}>
          {a.label}
        </button>
      ))}
    </div>
  );
}

/** The line with its buttons, and the event chosen on it. */
function OnLine({ by, chosen, onChoose, place }: { by: Narrowed; chosen: number | null; onChoose: (i: number) => void; place: string }) {
  // Until one is pressed, or where the one pressed is of another sort or age, the first on the line is told.
  const at = Math.max(0, by.listed.findIndex(({ i }) => i === chosen));
  return (
    <>
      <Kinds pins={by.ofAge} marked={by.marked} has={by.has} kind={by.kind} onKind={by.setKind} />
      <Ages by={by} />
      <Line key={`${by.kind}-${by.age}`} pins={by.listed} chosen={at} onChoose={onChoose} place={place} until={by.until} />
      <Chosen p={by.listed[at].p} n={at} of={by.listed.length} onStep={(d) => onChoose(by.listed[Math.min(by.listed.length - 1, Math.max(0, at + d))].i)} />
    </>
  );
}

/** The width of one event in the list. */
const CARD = 236;
/** The events in order, told one beside the next on a rail that is moved left and right. */
function Rail({ pins, chosen, onChoose, label }: { pins: Seen[]; chosen: number | null; onChoose: (i: number) => void; label: string }) {
  const side = useSideways();
  const { room, show } = side;
  const at = pins.findIndex(({ i }) => i === chosen);
  useEffect(() => {
    if (room && at >= 0) show(at * CARD, (at + 1) * CARD);
  }, [at, room, show]);
  return (
    <Sideways of={side} label={label} top>
      <ol className="flex pl-1.5 pt-2.5" style={{ width: pins.length * CARD + 6 }}>
        {pins.map(({ p, i }, n) => {
          const s = OF.get(p.k)!;
          return (
            <li key={i} className="relative shrink-0 pt-6 pr-6" style={{ width: CARD }}>
              {n < pins.length - 1 && <span className="absolute left-0 right-0" style={{ top: 5, height: 1, background: "color-mix(in srgb, var(--color-foreground) 28%, transparent)" }} aria-hidden />}
              <span className="absolute left-0 top-0 rounded-full" style={{ width: 11, height: 11, background: s.ink, boxShadow: i === chosen ? "0 0 0 2px var(--color-background), 0 0 0 4px var(--color-foreground)" : `0 0 0 4px color-mix(in srgb, ${s.ink} 22%, transparent)` }} aria-hidden />
              <p className="text-[10.5px] font-mono font-semibold text-foreground leading-tight">{p.w}</p>
              <p className="text-[10.5px] font-mono text-muted-foreground leading-tight mt-0.5">{s.one}</p>
              <button type="button" onClick={() => onChoose(i)} className="text-left text-[13px] font-semibold font-sans text-foreground leading-snug mt-1 underline decoration-border underline-offset-2 hover:decoration-foreground cursor-pointer">
                {p.t}
              </button>
              {(p.s || p.x) && <p className="text-[11.5px] font-sans text-muted-foreground leading-relaxed mt-0.5 line-clamp-3">{p.s ? p.s.charAt(0).toUpperCase() + p.s.slice(1) : p.x}</p>}
            </li>
          );
        })}
      </ol>
    </Sideways>
  );
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** The search for a place: the world, a continent, a country or a US state. */
function PlaceFind({ onPick }: { onPick: (key: string) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useId();
  const hits = useMemo(() => {
    const f = fold(q.trim());
    if (!f) return [];
    const starts = HISTORY_PLACES.filter((p) => fold(p.name).replace(/^the /, "").startsWith(f));
    return [...starts, ...HISTORY_PLACES.filter((p) => !starts.includes(p) && fold(p.name).includes(f))].slice(0, 10);
  }, [q]);
  useEffect(() => setAt(0), [q]);
  useEffect(() => {
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const go = (p: Place) => {
    setOpen(false);
    setQ("");
    onPick(p.key);
  };
  return (
    <div ref={box} className="relative w-full sm:w-64 shrink-0">
      <label className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5">
        <MagnifyingGlass size={13} className="text-muted-foreground shrink-0" aria-hidden />
        <input
          type="text"
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value.slice(0, 60));
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            else if (!hits.length) return;
            else if (e.key === "ArrowDown") setAt((i) => Math.min(hits.length - 1, i + 1));
            else if (e.key === "ArrowUp") setAt((i) => Math.max(0, i - 1));
            else if (e.key === "Enter") go(hits[at]);
            else return;
            e.preventDefault();
          }}
          placeholder="Search a country or a US state"
          aria-label="Choose a place to see its history"
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-controls={list}
          className="flex-1 min-w-0 bg-transparent text-[12px] font-medium font-sans text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear the search" className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer">
            <X size={11} />
          </button>
        )}
      </label>
      {open && q.trim().length > 0 && (
        <ul id={list} role="listbox" className="absolute right-0 top-full mt-1.5 w-full max-h-80 overflow-y-auto modal-glass border rounded-xl shadow-lg py-1 z-30">
          {hits.map((p, i) => (
            <li key={p.key} role="option" aria-selected={i === at}>
              <button type="button" onClick={() => go(p)} onMouseEnter={() => setAt(i)} className={`w-full text-left px-3 py-1.5 flex items-baseline gap-2 cursor-pointer ${i === at ? "bg-muted/60" : ""}`}>
                <span className="text-[12px] font-semibold font-sans text-foreground truncate">{p.name}</span>
                <span className="text-[10px] font-sans text-muted-foreground truncate flex-1 min-w-0">{p.kind}</span>
              </button>
            </li>
          ))}
          {hits.length === 0 && <li className="px-3 py-2 text-[11px] font-sans text-muted-foreground">No place by that name.</li>}
        </ul>
      )}
    </div>
  );
}

const SOURCES = [
  { label: "US National Archives — milestone documents and Electoral College results (CC0)", url: "https://www.archives.gov/milestone-documents" },
  { label: "US Department of State, Office of the Historian — recognition of each country (CC0)", url: "https://history.state.gov/countries" },
  { label: "The Nobel Prize — laureates and the committees' reasons (CC0)", url: "https://www.nobelprize.org/prizes/lists/all-nobel-prizes/" },
  { label: "German National Library — Integrated Authority File, for years (CC0)", url: "https://www.dnb.de/EN/gnd" },
  { label: "NOAA NCEI — significant earthquakes, tsunamis and eruptions (public domain)", url: "https://www.ngdc.noaa.gov/hazel/view/hazards/earthquake/search" },
  { label: "Uppsala Conflict Data Program — armed conflicts since 1946 (CC BY 4.0)", url: "https://ucdp.uu.se/downloads/" },
  { label: "UNESCO World Heritage List", url: "https://whc.unesco.org/en/list/" },
  { label: "United Nations — Member States", url: "https://www.un.org/en/about-us/member-states" },
  { label: "CIA World Factbook, final edition (public domain)", url: "https://github.com/factbook/factbook.json" },
  { label: "V-Dem — Regimes of the World, via Our World in Data", url: "https://ourworldindata.org/grapher/political-regime" },
  { label: "ParlGov — Parliaments and governments database, Release 2024 (Harvard Dataverse, CC0)", url: "https://doi.org/10.7910/DVN/2VZ5ZC" },
  { label: "Library of Congress authorities, linked", url: "https://id.loc.gov/" },
  { label: "US National Park Service, National Register of Historic Places, linked", url: "https://npgallery.nps.gov/nrhp" },
  { label: "Protected Planet, linked", url: "https://www.protectedplanet.net/" },
  { label: "legislation.gov.uk and EUR-Lex, linked", url: "https://www.legislation.gov.uk/" },
  { label: "Encyclopaedia Britannica, linked for further reading", url: "https://www.britannica.com/" },
  { label: "Wikidata (CC0)", url: "https://www.wikidata.org/" },
  { label: "Wikipedia (CC BY-SA 4.0)", url: "https://en.wikipedia.org/" },
];
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The two cards of a place's history: the line with the event chosen on it, and its events in order. */
function LineAndOrder({ place, pins }: { place: Place; pins: Pin[] | null | undefined }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const by = useNarrowed(pins);
  const { setKind, setAge } = by;
  const lineCard = useRef<HTMLElement>(null);
  useEffect(() => {
    setChosen(null);
    setKind(null);
    setAge("all");
  }, [place.key, setKind, setAge]);
  return (
    <>
      {/* While it is read it keeps the room it will fill, so that what stands below is not taken as near, and does not jump. */}
      <section ref={lineCard} aria-label={`${place.name}: its history on a line`} className={`modal-tile rounded-xl px-4 py-4 mb-4 scroll-mt-32 ${pins === undefined ? "min-h-[38rem]" : ""}`}>
        {pins === undefined && <p className="text-[12px] font-sans text-muted-foreground py-6">Reading its history…</p>}
        {pins === null && <p className="text-[12px] font-sans text-muted-foreground py-6">Its history could not be read just now. Try again in a moment.</p>}
        {pins && by.listed.length > 0 && <OnLine by={by} chosen={chosen} onChoose={setChosen} place={place.name} />}
      </section>

      {pins && pins.length > 0 && (
        <section aria-label="Its events in order" className="modal-tile rounded-xl px-4 py-4 mb-4">
          <h3 className="text-sm font-bold font-sans text-foreground mb-3">In order</h3>
          <Rail
            key={`${place.key}-${by.kind}-${by.age}`}
            label={`${place.name}: its events in order`}
            pins={by.listed}
            chosen={chosen}
            onChoose={(i) => {
              setChosen(i);
              lineCard.current?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
            }}
          />
        </section>
      )}
    </>
  );
}

/**
 * The same two cards at the foot of the Worldview page, as asked: the world's history until a place is picked on its map,
 * then that country's, or the US state's pressed in it. Read once the reader is near it.
 */
export function HistoryAtFoot({ placeKey }: { placeKey: string }) {
  const place = BY_KEY.get(placeKey);
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !box.current) return;
    const io = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && setNear(true), { rootMargin: "900px 0px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);
  const flag = place && historyFlag(place.key);
  return (
    <div ref={box} className={near ? undefined : "min-h-[36rem]"}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 pb-3">
        {flag && <img src={flag} alt="" className="w-7 h-5 rounded-[3px] object-cover border border-border shrink-0" onError={(e) => (e.currentTarget.style.display = "none")} />}
        <h2 className="text-sm font-bold font-sans text-foreground">{!place || place.key === "world" ? "The world's history" : `${place.name}: history`}</h2>
        <span className="flex-1 h-px bg-border" aria-hidden />
        <Link to={`/dashboard/elections${place && place.key !== "world" ? `?place=${place.key}` : ""}`} className="text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          History page →
        </Link>
      </div>
      {place ? near && <ReadLine place={place} /> : <p className="px-1 text-[12px] font-sans text-muted-foreground">The records hold no events for this place.</p>}
    </div>
  );
}
function ReadLine({ place }: { place: Place }) {
  return (
    <>
      <LineAndOrder place={place} pins={useHistory(place.key)} />
      <SourceLink sources={SOURCES} className="px-1" />
    </>
  );
}

/** A place's history: its line, the event chosen on it, its events in order, and how it stands now. */
export function HistoryLine({
  placeKey,
  onPlace,
  bar,
  children,
}: {
  placeKey: string;
  onPlace: (key: string) => void;
  /** The page's sticky bar, over the line: it goes down as far as the events in order, and not below them. */ bar?: ReactNode;
  /** What the page sets under the place's history, above the notes on the line. */ children?: ReactNode;
}) {
  const place = BY_KEY.get(placeKey) ?? BY_KEY.get("world")!;
  const pins = useHistory(place.key);

  const flag = historyFlag(place.key);
  const country = /^[A-Z]{2}$/.test(place.key) ? place.key : null;
  const state = /^US-/.test(place.key);

  return (
    <>
      {/* One block, for the bar to stick through it and let go at its end. */}
      <div>
        {bar}
        <section className="modal-tile rounded-xl px-4 py-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          {flag && <img src={flag} alt="" className="w-10 h-7 rounded-[3px] object-cover border border-border shrink-0" onError={(e) => (e.currentTarget.style.display = "none")} />}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold font-sans text-foreground leading-tight">{place.key === "world" ? "The world" : place.name}</h2>
            {pins && pins.length > 0 && (
              <p className="text-[11px] font-mono text-muted-foreground">
                {pins.length} {pins.length === 1 ? "event" : "events"} · the first: {pins[0].t}, {pins[0].w}
              </p>
            )}
          </div>
          <PlaceFind onPick={onPlace} />
        </section>

        <LineAndOrder place={place} pins={pins} />
      </div>

      {country && (
        <Suspense fallback={null}>
          <PlaceNow key={country} code={country} name={place.name} />
        </Suspense>
      )}

      {(country || state) && (
        <section aria-label="Its history, part by part" className="modal-tile rounded-xl px-4 py-4 mb-4">
          <h3 className="text-sm font-bold font-sans text-foreground mb-3">Its history, part by part</h3>
          <HistoryPanel key={place.key} code={place.key} name={place.name} />
        </section>
      )}

      {children}

      <div className="px-1">
        <p className="text-[10px] font-sans text-muted-foreground leading-relaxed max-w-[110ch]">
          The line is in order of time but not to scale: a crowded age is given more room than an empty one, so that no pin covers another. In each age and of each sort, the events shown are those with articles in the most
          languages of Wikipedia: a measure of how widely a thing is known, not of how much it mattered, and it favours what has been written down; the highlights are the best known of each age, a sort at a time. Dates are Wikidata's, at the precision it gives; an event whose
          own article opens with other dates is left out. A former state is listed in the countries where its capitals stand today, not in every land it held. People are those no longer living, told at the year of their birth, in the countries they were citizens of or born in, and in the US state of their birth; one that an archive, a register, a national library or the Encyclopaedia Britannica has a record of counts double, as every event does, and births before about 800 BC are reckoned, not recorded. Leaders and elections are the most widely known of each age, from the site's record of national elections and of terms of office, each term kept where the country's record and the person's agree. A treaty, or an event of several lands, is listed for a country
          only where its article's opening names that country. Independence and the constitution of today are told in the CIA World Factbook's words, membership in the United Nations', and a
          change of regime as V-Dem classes each year since 1789, where the new regime lasted ten years or stands now. Nobel prizes, the National Archives' milestone documents, the United States' recognition of each country, and NOAA's disasters of a hundred deaths or more are told from
          those records, in their words or figures, and the account says whose they are. The German National Library is linked where its years agree with those shown here, and quoted where it
          gives a person others; UCDP is linked where its first and last years are a war's own; the other registers and
          libraries are linked for their own page on a thing, and their dates were not compared. The other short accounts are the opening sentences of Wikipedia's
          articles, under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
            CC BY-SA 4.0
          </a>
          , each linked. Read on {day(HISTORY_RETRIEVED)}.
        </p>
        <SourceLink sources={SOURCES} />
      </div>
    </>
  );
}

/** On a reader's Dashboard (DashboardPlaced): a place's line and the event chosen on it, as the page has them. `gone` stands where the page holds none. */
export function HistoryPlaced({ placeKey, gone }: { placeKey: string; gone: ReactNode }) {
  const place = BY_KEY.get(placeKey);
  const pins = useHistory(place?.key ?? "world");
  const [chosen, setChosen] = useState<number | null>(null);
  const by = useNarrowed(pins);
  if (!place) return <>{gone}</>;
  const flag = historyFlag(place.key);
  return (
    <section aria-label={`${place.name}: its history on a line`} className="modal-tile rounded-xl p-4 min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-2 mb-3 border-b border-border">
        {flag && <img src={flag} alt="" className="w-9 h-6 rounded-[3px] object-cover border border-border shrink-0" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />}
        <h2 className="text-sm font-bold font-sans text-foreground min-w-0">{place.name}: history</h2>
        <Link to={`/dashboard/elections?place=${place.key}`} className="ml-auto text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          History →
        </Link>
      </div>
      {pins === undefined && <p className="text-[11px] font-sans text-muted-foreground py-2">Reading its history…</p>}
      {pins === null && <p className="text-[11px] font-sans text-muted-foreground py-2">Its history could not be read just now.</p>}
      {pins && by.listed.length > 0 && <OnLine by={by} chosen={chosen} onChoose={setChosen} place={place.name} />}
      <SourceLink sources={SOURCES} className="mt-2" />
    </section>
  );
}
