/**
 * A place opened on the Compare page: where it stands, and every figure the
 * site may show for it, each said in words and with its source and licence.
 *
 * Asked for on 31 December 2026 as "more descriptive, with official sources for
 * commercial use". The row had a strip of bars and under it a box that stood
 * empty until one was pointed at. The box now says where the place stands best
 * and lowest, and a bar pointed at or pressed says what it measures, for which
 * year, by whom it is published and under what licence; below are the figures
 * themselves, by category, in columns of three.
 *
 * Only figures whose publisher's licence lets a site with memberships and
 * adverts use them are here (lib/openLicences.ts): one with no source, or whose
 * publisher is not on that list, is left out, bar and all.
 *
 * The ranks are worked out here, among the places with the measure that are
 * counted on one footing with this one, and nothing else is.
 *
 * Loaded when a row is opened, as the measures are read from many files.
 */
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { useTheme } from "../contexts/ThemeContext";
import { comparable, GROUPS, LOOK, nth, readAll, type View, VIEWS } from "../lib/compareLook";
import { type Fig, type Measure, MEASURES, OVERVIEW, OVERVIEW_STATES } from "../lib/compareMeasures";
import { legible } from "../lib/legible";
import { type Licence, licenceOf } from "../lib/openLicences";
import type { RankRow } from "../lib/rankRows";
import { ChipLine } from "./ChipLine";

/** Fewer places than this with a measure, and where one stands among them says little. */
const ENOUGH = 30;

interface Standing {
  /** How many places it is set against, itself among them. */
  of: number;
  /** What they are: "countries", "US states", or both. */
  kinds: string;
  /** "13th highest", from the nearer end. */
  said: string;
  /** How many others have the same figure. */
  level: number;
  /** The share of the others that do not stand above it: a bar's height. */
  ahead: number;
  /** The share of the others it is better than, and that are better than it. */
  beats: number;
  beaten: number;
  min: number;
  mid: number;
  max: number;
}
interface Held {
  m: Measure;
  f: Fig;
  s: { label: string; url: string };
  by: Licence;
  at: Standing | null;
}

/** Each measure's figures are read once for all the places, and kept for the next row opened. */
const READ = new WeakMap<RankRow[], Map<string, Map<string, Fig>>>();
function figuresOf(m: Measure, places: RankRow[]) {
  let all = READ.get(places);
  if (!all) READ.set(places, (all = new Map()));
  let figs = all.get(m.id);
  if (!figs) all.set(m.id, (figs = readAll(m.open ?? m.read, places)));
  return figs;
}

function standingOf(m: Measure, row: RankRow, v: number, places: RankRow[]): Standing | null {
  const figs = figuresOf(m, places);
  const pool = comparable(m, row, places).filter((p) => figs.has(p.id));
  if (pool.length < 2) return null;
  const vals = pool.map((p) => figs.get(p.id)!.v).sort((a, b) => a - b);
  const n = vals.length;
  const over = vals.filter((x) => x > v).length;
  const under = vals.filter((x) => x < v).length;
  const [better, worse] = m.good < 0 ? [under, over] : [over, under];
  const end = over <= under ? "highest" : "lowest";
  const place = Math.min(over, under) + 1;
  const countries = pool.some((p) => p.type === "country");
  const states = pool.some((p) => p.type === "state");
  return {
    of: n,
    kinds: countries && states ? "countries and US states" : states ? "US states" : "countries",
    said: place === 1 ? end : `${nth(place)} ${end}`,
    level: n - 1 - over - under,
    ahead: ((n - 1 - better) / (n - 1)) * 100,
    beats: worse / (n - 1),
    beaten: better / (n - 1),
    min: vals[0],
    mid: n % 2 ? vals[n >> 1] : (vals[n / 2 - 1] + vals[n / 2]) / 2,
    max: vals[n - 1],
  };
}

/** "13th highest of 194 countries, level with 2 others". */
const rankSaid = (at: Standing) => `${at.said} of ${at.of} ${at.kinds}${at.level ? `, level with ${at.level} ${at.level === 1 ? "other" : "others"}` : ""}`;

/** The three it stands best on, or lowest on: one from a category, so that they are not one subject three times over. */
function extremes(held: Held[], share: "beats" | "beaten") {
  const seen = new Set<string>();
  return held
    .filter((h) => h.m.good !== 0 && h.at && h.at.of >= ENOUGH && h.at[share] > 0.5)
    .sort((a, b) => b.at![share] - a.at![share])
    .filter((h) => !seen.has(h.m.group) && seen.add(h.m.group))
    .slice(0, 3);
}

/** How many columns the figures stand in: three, two on a narrow screen and one on a phone. */
function useColumns() {
  const read = () => (window.matchMedia("(min-width: 768px)").matches ? 3 : window.matchMedia("(min-width: 520px)").matches ? 2 : 1);
  const [n, setN] = useState<1 | 2 | 3>(read);
  useEffect(() => {
    const on = () => setN(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return n;
}
const COLUMNS = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3" };

/** Who publishes a figure and on what terms: both are links. */
function From({ h, full = false }: { h: Held; full?: boolean }) {
  const link = "underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-current";
  return (
    <p className="text-[10px] font-sans text-muted-foreground leading-snug">
      <a href={h.s.url} target="_blank" rel="noopener noreferrer" title={h.s.label} onClick={(e) => e.stopPropagation()} className={`font-semibold text-foreground/80 ${link}`}>
        {full ? h.s.label : h.by.by}
        <ArrowSquareOut size={9} weight="bold" className="inline-block ml-0.5 -mt-0.5" aria-hidden />
      </a>
      {" · "}
      {h.by.url ? (
        <a href={h.by.url} target="_blank" rel="noopener noreferrer" title={`The licence: ${h.by.name}`} onClick={(e) => e.stopPropagation()} className={link}>
          {h.by.name}
        </a>
      ) : (
        h.by.name
      )}
    </p>
  );
}

export function PlaceMeasures({ row, allRows, head, actions }: {
  row: RankRow;
  allRows: RankRow[];
  /** Its flag, name and rank, over the bars. */
  head: ReactNode;
  /** Its buttons, at the top right. */
  actions: ReactNode;
}) {
  const isLight = useTheme().theme === "light";
  const columns = useColumns();
  const [view, setView] = useState<View>("overview");
  /* The bar whose details are in the box: the one pressed, or the one pointed at while none is. */
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!tip) return;
    const off = () => setTip(null);
    window.addEventListener("scroll", off, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", off, { capture: true } as EventListenerOptions);
  }, [tip]);

  const held = useMemo(
    () =>
      MEASURES.flatMap((m): Held[] => {
        const f = (m.open ?? m.read)(row);
        const by = f?.s && licenceOf(f.s);
        return f?.s && by ? [{ m, f, s: f.s, by, at: standingOf(m, row, f.v, allRows) }] : [];
      }),
    [row, allRows],
  );
  const colorOf = (m: Measure) => LOOK[m.group].color;
  const ofId = new Map(held.map((h) => [h.m.id, h]));
  const inView = (k: View) => {
    if (k === "all") return held;
    if (k !== "overview") return held.filter((h) => h.m.group === k);
    return (row.type === "state" ? [...OVERVIEW, ...OVERVIEW_STATES] : OVERVIEW).flatMap((id) => ofId.get(id) ?? []);
  };

  if (held.length === 0)
    return (
      <div>
        <div className="flex items-start justify-between gap-4">
          {head}
          {actions}
        </div>
        <p className="text-[11px] font-sans text-muted-foreground mt-3">No figure for {row.name} is published under a licence this site may use.</p>
      </div>
    );

  const bars = held.filter((h) => h.at);
  const open = ofId.get(picked ?? hovered ?? "") ?? null;
  const best = extremes(held, "beats");
  const lowest = extremes(held, "beaten");
  const shown = view === "all" ? GROUPS.map((g) => ({ g, list: inView(g) })).filter((b) => b.list.length > 0) : [{ g: null, list: inView(view) }];
  const at = tip && ofId.get(tip.id);
  const year = (f: Fig) => (f.y ? String(f.y) : null);

  const name = (m: Measure, size: string) => (
    <span className={`${size} font-semibold font-sans text-foreground underline decoration-2 underline-offset-[3px]`} style={{ textDecorationColor: colorOf(m) }}>
      {m.label}
    </span>
  );

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3">
        <div className="min-w-0">{head}</div>
        <div className="flex justify-end">{actions}</div>

        {/* One bar for each figure, in its category's colour, as tall as the place stands on it. */}
        <div className="col-span-2 flex flex-nowrap items-end pb-1" role="group" aria-label={`${row.name}: its standing on each measure`} onMouseLeave={() => setTip(null)}>
          {bars.map((h) => {
            const faded = open ? open.m.id !== h.m.id : view !== "overview" && view !== "all" && view !== h.m.group;
            const ring = picked === h.m.id ? "ring-1 ring-foreground/50 ring-offset-1 ring-offset-background" : tip?.id === h.m.id ? "ring-1 ring-foreground" : "";
            return (
              <button
                key={h.m.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPicked((cur) => (cur === h.m.id ? null : h.m.id));
                }}
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setHovered(h.m.id);
                  setTip({ id: h.m.id, x: r.left + r.width / 2, y: r.top });
                }}
                onMouseLeave={() => {
                  setHovered(null);
                  setTip(null);
                }}
                onFocus={() => setHovered(h.m.id)}
                onBlur={() => setHovered(null)}
                aria-pressed={picked === h.m.id}
                aria-label={`${h.m.label}: ${h.m.show(h.f.v)}, ${rankSaid(h.at!)}. Press for details.`}
                className="flex-1 min-w-0 max-w-[2.5rem] h-16 flex justify-center items-end cursor-pointer bg-transparent border-0 rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-secondary/50"
              >
                <span className={`h-full bg-muted rounded-full overflow-hidden flex items-end transition-opacity ${faded ? "opacity-30" : ""} ${ring}`} style={{ width: "min(5px, 70%)" }}>
                  <span className="w-full rounded-full" style={{ height: `${Math.max(4, h.at!.ahead)}%`, background: colorOf(h.m) }} />
                </span>
              </button>
            );
          })}
        </div>

        {/* What the bar pointed at or pressed is; with none, where the place stands best and lowest. One height for both, so that the figures under it stay put. */}
        <div className="col-span-2 rounded-lg border border-border bg-background/40 px-3 py-3 md:min-h-[11.5rem]" aria-live="polite">
          {open ? (
            <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:gap-x-6">
              <div className="min-w-0 space-y-1.5">
                <p>{name(open.m, "text-xs")}</p>
                <p className="text-[11px] font-sans text-muted-foreground leading-snug">{open.m.about}</p>
                <p className="text-[11px] font-sans text-foreground/90 leading-snug">
                  {row.name}: <span className="font-mono font-bold">{open.m.show(open.f.v)}</span>
                  {year(open.f) && ` in ${year(open.f)}`}
                  {open.at && ` - the ${rankSaid(open.at)}`}.
                </p>
                <p className="text-[10px] font-sans text-muted-foreground leading-snug">
                  {open.m.good === 0 ? "Neither direction is better on this measure." : open.m.good > 0 ? "A higher figure is better." : "A lower figure is better."}
                </p>
                <From h={open} full />
                {picked && (
                  <button type="button" onClick={() => setPicked(null)} className="text-[10px] font-sans font-semibold text-foreground/80 underline hover:text-foreground cursor-pointer">
                    Let it go
                  </button>
                )}
              </div>
              {open.at && (
                <div className="min-w-0">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Where the figure falls, lowest to highest</p>
                  {/* The dot is this place, the tick the middle of them all. */}
                  <div className="relative h-1.5 rounded-full bg-muted mx-1" role="img" aria-label={`From ${open.m.show(open.at.min)} to ${open.m.show(open.at.max)}; the middle is ${open.m.show(open.at.mid)}.`}>
                    {open.at.max > open.at.min && (
                      <>
                        <span className="absolute -top-0.5 -bottom-0.5 w-0.5 -ml-px rounded-full bg-foreground opacity-60" style={{ left: `${((open.at.mid - open.at.min) / (open.at.max - open.at.min)) * 100}%` }} />
                        <span
                          className="absolute top-1/2 w-2.5 h-2.5 -mt-[5px] -ml-[5px] rounded-full ring-2 ring-background"
                          style={{ left: `${((open.f.v - open.at.min) / (open.at.max - open.at.min)) * 100}%`, background: colorOf(open.m) }}
                        />
                      </>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {([["Lowest", open.at.min, ""], ["Middle", open.at.mid, "text-center"], ["Highest", open.at.max, "text-right"]] as const).map(([label, v, side]) => (
                      <div key={label} className={side}>
                        <p className="text-[9px] font-sans text-muted-foreground">{label}</p>
                        <p className="text-[10px] font-mono font-semibold text-foreground">{open.m.show(v)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
                {(
                  [
                    ["Where it stands best", best],
                    ["Where it stands lowest", lowest],
                  ] as const
                ).map(([title, list]) => (
                  <div key={title} className="min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">{title}</p>
                    {list.length === 0 && <p className="text-[11px] font-sans text-muted-foreground">On no measure is it in the {title.endsWith("best") ? "better" : "lower"} half.</p>}
                    <ul className="space-y-2">
                      {list.map((h) => (
                        <li key={h.m.id} className="leading-snug">
                          <span className="flex items-baseline justify-between gap-3">
                            {name(h.m, "text-[12px]")}
                            <span className="font-mono text-[12px] font-bold text-foreground whitespace-nowrap">{h.m.show(h.f.v)}</span>
                          </span>
                          <span className="block text-[10px] font-sans text-muted-foreground mt-0.5">
                            {rankSaid(h.at!)}
                            {year(h.f) && ` · ${year(h.f)}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="text-[10px] font-sans text-muted-foreground mt-3">Point at a bar, or press one, for what it measures and who publishes it.</p>
            </>
          )}
        </div>
      </div>

      {/* Every figure, by category. */}
      <div className="mt-4">
        <ChipLine
          items={VIEWS.map((k) => {
            const { label, icon: Icon, color } = LOOK[k];
            const n = inView(k).length;
            return { k, label, n: k === "overview" ? undefined : n, icon: <Icon size={11} weight="fill" style={{ color }} aria-hidden />, disabled: n === 0 };
          })}
          value={view}
          onPick={setView}
          label={`${row.name}'s figures by category`}
          noun="categories"
        />
        {shown.map(({ g, list }) => (
          <section key={g ?? view} aria-label={LOOK[g ?? view].label}>
            {g && (
              <h4 className="text-[10px] font-mono uppercase tracking-widest mt-4" style={{ color: legible(LOOK[g].color, isLight) }}>
                {LOOK[g].label}
              </h4>
            )}
            <div className={`cs-figlines grid ${COLUMNS[columns]} mt-1`}>
              {list.map((h) => (
                <div key={h.m.id} className="min-w-0 py-3">
                  <p className="leading-tight">{name(h.m, "text-[12px]")}</p>
                  <p className="mt-1.5 leading-none">
                    <span className="font-mono text-base font-bold text-foreground tabular-nums">{h.m.show(h.f.v)}</span>
                    {year(h.f) && <span className="font-mono text-[10px] text-muted-foreground ml-1.5">{year(h.f)}</span>}
                  </p>
                  {h.at && (
                    <>
                      <div className="h-1 rounded-full bg-muted overflow-hidden mt-2" aria-hidden>
                        <div className="h-full rounded-full" style={{ width: `${Math.max(2, h.at.ahead)}%`, background: colorOf(h.m) }} />
                      </div>
                      <p className="text-[10px] font-sans text-foreground/80 leading-snug mt-1">{rankSaid(h.at)}</p>
                    </>
                  )}
                  <p className="text-[11px] font-sans text-muted-foreground leading-snug mt-1 mb-1.5">{h.m.about}</p>
                  <From h={h} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-3">
        A bar shows how {row.name} stands among the places with that figure, not the figure itself: the longer it is, the better the standing, or the more there is of it where
        neither direction is better. The standings are worked out by this site. The figures are their publishers', each under the licence beside its name, which allows its use on a
        commercial site.
      </p>

      {at?.at && tip &&
        createPortal(
          <div
            role="tooltip"
            className="fixed z-[60] pointer-events-none max-w-[16rem] rounded-lg border dropdown-glass px-2.5 py-1.5"
            style={{ left: Math.min(window.innerWidth - 140, Math.max(140, tip.x)), top: tip.y - 8, transform: "translate(-50%, -100%)" }}
          >
            <p>{name(at.m, "text-[11px]")}</p>
            <p className="text-[10px] text-muted-foreground leading-snug mt-1">
              {at.m.show(at.f.v)} · {rankSaid(at.at)}
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}
