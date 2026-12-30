/**
 * The History page's main view, as asked: a place's history - the world's, a continent's, a country's or a US state's -
 * on a line across the top of the page, with a pin for each event that can be pressed, from its first societies to the
 * present day; its laws, its politics and its culture beside its wars and its disasters, each in a row of its own.
 *
 * Under the line, the event chosen: when it was, what it was, in the words of its record, and where to read more. Then
 * the events in order, on a rail, as the place windows' History tab has them; for a country, its laws, its politics and
 * its culture as they stand now; and its history part by part.
 *
 * The events are read from static/history (build-history-pins.cjs, which says how each is chosen, dated and placed).
 * Nothing is drawn that no record gives.
 */
import { type ReactNode, Suspense, lazy, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowSquareOut, Bank, CloudLightning, MagnifyingGlass, Palette, Scales, Sword, X } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { HISTORY_INDEX, HISTORY_RETRIEVED } from "../data/historyIndex";
import { useTheme } from "../contexts/ThemeContext";
import { legible } from "../lib/legible";
import { SourceLink } from "./SourceLink";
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
  /** Fought or felt elsewhere, by this country among others. */
  f?: 1;
  l: [string, string][];
};
type Strand = "rule" | "law" | "culture" | "war" | "disaster";

export const STRANDS: { id: Strand; label: string; one: string; ink: string; Icon: typeof Bank }[] = [
  { id: "rule", label: "States & politics", one: "State or politics", ink: "#2563eb", Icon: Bank },
  { id: "law", label: "Laws & treaties", one: "Law or treaty", ink: "#b45309", Icon: Scales },
  { id: "culture", label: "Culture & ideas", one: "Culture or ideas", ink: "#a21caf", Icon: Palette },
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

// ── The line's scale ─────────────────────────────────────────────────────────
/** Where each stretch of the line begins, in the files' years. Each is drawn as wide as the next, so that the centuries
 *  with most in the records are not crushed into the line's last inch; the line says so. */
const STOPS = [-14000, -2999, -999, 1, 500, 1000, 1500, 1700, 1800, 1850, 1900, 1945, 1990];
const THIS_YEAR = new Date().getFullYear();
const yearWords = (y: number) => (y <= 0 ? `${(1 - y).toLocaleString("en-US")} BC` : String(y));
const stopWords = (y: number) => (y === -2999 ? "3000 BC" : y === -999 ? "1000 BC" : y === 1 ? "AD 1" : String(y));
/** The last of the stops at or before a year; the first where none is. */
const stretchOf = (stops: number[], y: number) => {
  let i = 0;
  while (i + 1 < stops.length && y >= stops[i + 1]) i++;
  return i;
};
type Scale = { stops: number[]; ends: number[]; at: (y: number) => number };
/** The stretches a place's events fall in, from the first that has one, and where a year stands along them, 0 to 1. */
function scaleOf(pins: Pin[]): Scale {
  const first = Math.min(...pins.map((p) => p.y));
  const from = stretchOf(STOPS, first);
  const stops = STOPS.slice(from);
  // The first stretch begins at the thousand years before the first event, where that is later than the stretch.
  if (from === 0) stops[0] = 1 - Math.max(4000, Math.ceil((1 - first) / 1000) * 1000);
  const ends = [...stops.slice(1), THIS_YEAR + 1];
  return {
    stops,
    ends,
    at: (y) => {
      const i = stretchOf(stops, y);
      return (i + Math.min(1, Math.max(0, (y - stops[i]) / (ends[i] - stops[i])))) / stops.length;
    },
  };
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

const PIN = 13;
const LANE_PAD = 9;
/** Each pin's place in its row: across by its year, and down a step where the one before it is too near. */
function stack(pins: { p: Pin; i: number }[], width: number, at: Scale["at"]) {
  const rows: number[] = [];
  const out = pins.map(({ p, i }) => {
    const x = Math.min(width - PIN / 2, Math.max(PIN / 2, at(p.y) * width));
    let r = rows.findIndex((last) => x - last >= PIN + 1);
    if (r < 0) r = rows.length;
    rows[r] = x;
    return { p, i, x, r };
  });
  return { out, rows: Math.max(1, rows.length) };
}

function StrandDot({ strand, size = 9 }: { strand: Strand; size?: number }) {
  return <span className="rounded-full shrink-0 inline-block" style={{ width: size, height: size, background: OF.get(strand)!.ink }} aria-hidden />;
}

/** The line itself. */
function Line({ pins, on, chosen, onChoose, place }: { pins: Pin[]; on: Set<Strand>; chosen: number | null; onChoose: (i: number) => void; place: string }) {
  const box = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const { theme } = useTheme();
  const [tip, setTip] = useState<Tip | null>(null);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const measure = () => setRoom(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = useMemo(() => scaleOf(pins), [pins]);
  // Room for a pin's width of each stretch's events; a narrow page scrolls it sideways.
  const width = Math.max(room, scale.stops.length * 52);
  const lanes = useMemo(
    () => STRANDS.filter((s) => on.has(s.id)).map((s) => ({ s, ...stack(pins.map((p, i) => ({ p, i })).filter(({ p }) => p.k === s.id), width, scale.at) })),
    [pins, on, width, scale],
  );
  // The pin chosen is kept in sight as the reader steps through.
  useEffect(() => {
    const el = scroll.current;
    if (!el || chosen === null || width <= room) return;
    const x = scale.at(pins[chosen].y) * width;
    if (x < el.scrollLeft + 30 || x > el.scrollLeft + room - 30) el.scrollTo({ left: x - room / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [chosen, width, room, scale, pins]);
  const point = (e: { clientX: number; clientY: number }, p: Pin) => {
    const r = box.current!.getBoundingClientRect();
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: p.t, lines: [`${p.w} · ${OF.get(p.k)!.one}`, ...(p.s ? [p.s] : [])] });
  };
  return (
    <div ref={box} className="relative flex" onMouseLeave={() => setTip(null)}>
      {/* Each row's sign, kept in place while the line is scrolled: no row is told by its colour alone. */}
      <div className="w-6 shrink-0 pt-5" aria-hidden>
        {lanes.map(({ s, rows }) => (
          <span key={s.id} title={s.label} className="block" style={{ height: rows * (PIN + 2) + LANE_PAD * 2, paddingTop: LANE_PAD - 1, color: legible(s.ink, theme === "light") }}>
            <s.Icon size={15} weight="fill" />
          </span>
        ))}
      </div>
      <div ref={scroll} className="overflow-x-auto pb-1 flex-1 min-w-0" tabIndex={width > room ? 0 : -1} aria-label={width > room ? `${place}'s line: scrolls sideways` : undefined}>
        {room > 0 && (
          <div className="relative" style={{ width }}>
            {/* The stretches, each a faint band every other, with the year each begins. */}
            <div className="relative h-5" aria-hidden>
              {scale.stops.map((s, i) => (
                <span key={s} className="absolute top-0 text-[9.5px] font-mono text-muted-foreground whitespace-nowrap pl-1" style={{ left: `${(i / scale.stops.length) * 100}%` }}>
                  {i === 0 ? yearWords(s) : stopWords(s)}
                </span>
              ))}
            </div>
            <div className="relative">
              {scale.stops.map((s, i) => (
                <span key={s} className={`absolute inset-y-0 border-l border-border/70 ${i % 2 ? "bg-foreground/[0.025]" : ""}`} style={{ left: `${(i / scale.stops.length) * 100}%`, width: `${100 / scale.stops.length}%` }} aria-hidden />
              ))}
              {lanes.map(({ s, out, rows }, n) => {
                const h = rows * (PIN + 2) + LANE_PAD * 2;
                return (
                  <div key={s.id} role="group" aria-label={`${s.label}: ${out.length} ${out.length === 1 ? "event" : "events"}`} className={`relative ${n ? "border-t border-border/50" : ""}`} style={{ height: h }}>
                    {/* The line the pins stand on. */}
                    <span className="absolute inset-x-0 h-px" style={{ top: LANE_PAD + PIN / 2, background: `color-mix(in srgb, ${s.ink} 45%, transparent)` }} aria-hidden />
                    {out.map(({ p, i, x, r }) => {
                      const picked = i === chosen;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => onChoose(i)}
                          onMouseMove={(e) => point(e, p)}
                          onMouseLeave={() => setTip(null)}
                          aria-pressed={picked}
                          aria-label={`${p.t}, ${p.w}`}
                          className="absolute rounded-full cursor-pointer transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                          style={{
                            left: x - PIN / 2,
                            top: LANE_PAD + r * (PIN + 2),
                            width: PIN,
                            height: PIN,
                            zIndex: picked ? 2 : 1,
                            background: s.ink,
                            boxShadow: picked ? "0 0 0 2px var(--color-background), 0 0 0 4.5px var(--color-foreground)" : "0 0 0 1.5px var(--color-background)",
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {tip && <TipCard tip={tip} room={box.current?.clientWidth ?? 600} />}
    </div>
  );
}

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
        {(p.x || p.s) && <p className="text-[12.5px] font-sans text-foreground/90 leading-relaxed mt-1 max-w-[75ch]">{p.x || p.s}</p>}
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

/** How many of the list's events are shown before "Show all". */
const FIRST = 12;
/** The events in order, on a rail, as the place windows' History tab has theirs. */
function Rail({ pins, chosen, onChoose }: { pins: { p: Pin; i: number }[]; chosen: number | null; onChoose: (i: number) => void }) {
  const [all, setAll] = useState(false);
  const shown = all || pins.length <= FIRST + 2 ? pins : pins.slice(0, FIRST);
  return (
    <>
      <ol className="md:columns-2 gap-x-8">
        {shown.map(({ p, i }) => (
          <li key={i} className="relative pl-5 pb-4 break-inside-avoid border-l ml-1.5" style={{ borderColor: "color-mix(in srgb, var(--color-foreground) 25%, transparent)" }}>
            <span className="absolute -left-[5.5px] top-1 w-2.5 h-2.5 rounded-full" style={{ background: OF.get(p.k)!.ink, boxShadow: `0 0 0 ${i === chosen ? "3px var(--color-foreground)" : `4px color-mix(in srgb, ${OF.get(p.k)!.ink} 22%, transparent)`}` }} aria-hidden />
            <p className="text-[10.5px] font-mono text-muted-foreground leading-tight">
              {p.w} · {OF.get(p.k)!.one}
            </p>
            <button type="button" onClick={() => onChoose(i)} className="text-left text-[13px] font-semibold font-sans text-foreground leading-snug mt-0.5 underline decoration-border underline-offset-2 hover:decoration-foreground cursor-pointer">
              {p.t}
            </button>
            {(p.s || p.x) && <p className="text-[11.5px] font-sans text-muted-foreground leading-relaxed mt-0.5">{p.s ? p.s.charAt(0).toUpperCase() + p.s.slice(1) : p.x}</p>}
          </li>
        ))}
      </ol>
      {shown.length < pins.length && (
        <button type="button" onClick={() => setAll(true)} className="text-[12px] font-semibold font-sans text-foreground underline underline-offset-2 cursor-pointer">
          Show all {pins.length}
        </button>
      )}
    </>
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
      <label className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 transition-colors focus-within:border-foreground/40">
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
  { label: "Wikidata (CC0)", url: "https://www.wikidata.org/" },
  { label: "CIA World Factbook, final edition (public domain)", url: "https://github.com/factbook/factbook.json" },
  { label: "V-Dem — Regimes of the World, via Our World in Data", url: "https://ourworldindata.org/grapher/political-regime" },
  { label: "United Nations — Member States", url: "https://www.un.org/en/about-us/member-states" },
  { label: "UNESCO World Heritage List", url: "https://whc.unesco.org/en/list/" },
  { label: "Encyclopaedia Britannica, linked for further reading", url: "https://www.britannica.com/" },
  { label: "Wikipedia (CC BY-SA 4.0)", url: "https://en.wikipedia.org/" },
];
const CHIP = "px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer inline-flex items-center gap-1.5";
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A place's history: its line, the event chosen on it, its events in order, and how it stands now. */
export function HistoryLine({ placeKey, onPlace }: { placeKey: string; onPlace: (key: string) => void }) {
  const place = BY_KEY.get(placeKey) ?? BY_KEY.get("world")!;
  const pins = useHistory(place.key);
  const [on, setOn] = useState<Set<Strand>>(() => new Set(STRANDS.map((s) => s.id)));
  const [chosen, setChosen] = useState<number | null>(null);
  const [age, setAge] = useState<(typeof AGES)[number]["id"] | "all">("all");
  const lineCard = useRef<HTMLElement>(null);
  useEffect(() => {
    setChosen(null);
    setAge("all");
  }, [place.key]);

  const seen = useMemo(() => (pins ?? []).map((p, i) => ({ p, i })).filter(({ p }) => on.has(p.k)), [pins, on]);
  // Until one is pressed, the first on the line is told.
  const at = seen.findIndex(({ i }) => i === chosen);
  const now = seen[at < 0 ? 0 : at];
  const listed = useMemo(() => {
    const a = AGES.find((x) => x.id === age);
    return a ? seen.filter(({ p }) => p.y >= a.from && p.y < a.to) : seen;
  }, [seen, age]);
  const count = (id: Strand) => (pins ?? []).filter((p) => p.k === id).length;
  const toggle = (id: Strand) =>
    setOn((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      // The last one pressed off brings them all back, so the line is never empty.
      return next.size ? next : new Set(STRANDS.map((s) => s.id));
    });
  const flag = historyFlag(place.key);
  const country = /^[A-Z]{2}$/.test(place.key) ? place.key : null;
  const state = /^US-/.test(place.key);
  const within = place.key === "world" ? "the world" : place.name;

  return (
    <>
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

      <section ref={lineCard} aria-label={`${place.name}: its history on a line`} className="modal-tile rounded-xl px-4 py-4 mb-4 scroll-mt-32">
        <div className="flex flex-wrap items-center gap-1.5 mb-3" role="group" aria-label="What the line shows">
          {STRANDS.map((s) => {
            const n = count(s.id);
            return (
              <button key={s.id} type="button" onClick={() => toggle(s.id)} aria-pressed={on.has(s.id)} disabled={pins !== undefined && !n} className={`${CHIP} disabled:opacity-40 disabled:cursor-default ${on.has(s.id) && n ? "border-foreground/40 text-foreground bg-foreground/[0.05]" : "border-border text-muted-foreground hover:text-foreground"}`}>
                <span className={on.has(s.id) ? "" : "opacity-35"}>
                  <StrandDot strand={s.id} />
                </span>
                {s.label}
                {n > 0 && <span className="font-mono text-[10px] text-muted-foreground">{n}</span>}
              </button>
            );
          })}
        </div>
        {pins === undefined && <p className="text-[12px] font-sans text-muted-foreground py-6">Reading its history…</p>}
        {pins === null && <p className="text-[12px] font-sans text-muted-foreground py-6">Its history could not be read just now. Try again in a moment.</p>}
        {pins && pins.length > 0 && now && (
          <>
            <Line pins={pins} on={on} chosen={chosen === null ? null : now.i} onChoose={setChosen} place={place.name} />
            <Chosen p={now.p} n={at < 0 ? 0 : at} of={seen.length} onStep={(by) => setChosen(seen[Math.min(seen.length - 1, Math.max(0, (at < 0 ? 0 : at) + by))].i)} />
          </>
        )}
      </section>

      {pins && pins.length > 0 && (
        <section aria-label="Its events in order" className="modal-tile rounded-xl px-4 py-4 mb-4">
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            <h3 className="text-sm font-bold font-sans text-foreground mr-2">In order</h3>
            {[{ id: "all" as const, label: "Every age", from: -Infinity, to: Infinity }, ...AGES]
              .filter((a) => a.id === "all" || seen.some(({ p }) => p.y >= a.from && p.y < a.to))
              .map((a) => (
                <button key={a.id} type="button" onClick={() => setAge(a.id)} aria-pressed={age === a.id} className={`${CHIP} ${age === a.id ? "chip-selected" : "border-border text-muted-foreground hover:text-foreground"}`}>
                  {a.label}
                </button>
              ))}
          </div>
          {listed.length ? (
            <Rail
              key={`${place.key}-${age}`}
              pins={listed}
              chosen={chosen}
              onChoose={(i) => {
                setChosen(i);
                lineCard.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}
            />
          ) : (
            <p className="text-[12px] font-sans text-muted-foreground">Nothing of this age is held for {within}.</p>
          )}
        </section>
      )}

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

      <div className="px-1">
        <p className="text-[10px] font-sans text-muted-foreground leading-relaxed max-w-[110ch]">
          Each stretch of the line is drawn as wide as the next, whatever its length in years, so that recent centuries are not crushed together. In each stretch and each row, the events shown are those with articles in the
          most languages of Wikipedia: a measure of how widely a thing is known, not of how much it mattered, and it favours what has been written down. Dates are Wikidata's, at the precision it gives; an event whose
          own article opens with other dates is left out. A former state is listed in the countries where its capitals stand today, not in every land it held. A treaty, or an event of several lands, is listed for a country
          only where its article's opening names that country. Independence and the constitution of today are told in the CIA World Factbook's words, membership in the United Nations', and a
          change of regime as V-Dem classes each year since 1789, where the new regime lasted ten years or stands now. The short accounts are the opening sentences of Wikipedia's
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
  const [chosen, setChosen] = useState(0);
  const every = useMemo(() => new Set(STRANDS.map((s) => s.id)), []);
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
      {pins && pins.length > 0 && (
        <>
          <Line pins={pins} on={every} chosen={chosen} onChoose={setChosen} place={place.name} />
          <Chosen p={pins[chosen]} n={chosen} of={pins.length} onStep={(by) => setChosen((i) => Math.min(pins.length - 1, Math.max(0, i + by)))} />
        </>
      )}
      <SourceLink sources={SOURCES} className="mt-2" />
    </section>
  );
}
