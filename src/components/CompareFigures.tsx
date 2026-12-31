/**
 * The Compare page's chart: the pinned places side by side on their figures.
 *
 * One line of categories stands over it, as asked (30 Dec 2026: "more
 * categories that pertain to the site's purpose"). It opens on an overview -
 * the Dashboard's ten measures, then the condition of each place at a glance -
 * and every category holds the measures of its subject; "All" is every one of
 * them under its category's name.
 *
 * A row is drawn only where one of the places pinned has a figure for it. The
 * best of those pinned is in the measure's colour with a mark, the one behind
 * them all in grey, and neither where the figures are not on one footing, read
 * the same, or the figure is one of the old ones. The years the figures are for stand under the measure's name,
 * and under a figure that is three or more years behind the newest beside it;
 * a figure's own year, rank and source are in its tooltip.
 *
 * The places' names stay in sight as their figures are scrolled, as asked: held
 * under the site's bar as far down as the figures go, and not below them.
 */
import { type ElementType, useMemo, useRef } from "react";
import { BookOpen, Heart, House, Leaf, ListBullets, Megaphone, Scales, ShieldCheck, SquaresFour, TrendUp, Users } from "@phosphor-icons/react";
import { useTheme } from "../contexts/ThemeContext";
import { type Fig, type GroupId, type Measure, MEASURES, OVERVIEW, OVERVIEW_STATES, STANDOUTS, OLDEST, yearIn } from "../lib/compareMeasures";
import { legible } from "../lib/legible";
import type { RankRow } from "../pages/RankingsPage";
import { ChipLine } from "./ChipLine";
import { SourceLink } from "./SourceLink";

type View = GroupId | "all";

/** Each category's name, icon and colour: the colours the Policy page gives the same subjects. */
const LOOK: Record<View, { label: string; icon: ElementType; color: string }> = {
  overview: { label: "Overview", icon: SquaresFour, color: "#f59e0b" },
  all: { label: "All", icon: ListBullets, color: "#737373" },
  economy: { label: "Economy", icon: TrendUp, color: "#a855f7" },
  equality: { label: "Poverty & equality", icon: Scales, color: "#f43f5e" },
  health: { label: "Health", icon: Heart, color: "#ec4899" },
  education: { label: "Education", icon: BookOpen, color: "#eab308" },
  safety: { label: "Safety & justice", icon: ShieldCheck, color: "#a9713f" },
  rights: { label: "Rights & government", icon: Megaphone, color: "#f97316" },
  environment: { label: "Environment", icon: Leaf, color: "#10b981" },
  daily: { label: "Daily life", icon: House, color: "#14b8a6" },
  people: { label: "People", icon: Users, color: "#84cc16" },
};
const VIEWS = Object.keys(LOOK) as View[];
const GROUPS = VIEWS.filter((k): k is Measure["group"] => k !== "overview" && k !== "all");
const BY_ID = new Map(MEASURES.map((m) => [m.id, m]));

const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** Every place's figure on a measure. */
function readAll(m: Measure, places: RankRow[]) {
  const figs = new Map<string, Fig>();
  for (const r of places) {
    const f = m.read(r);
    if (f) figs.set(r.id, f);
  }
  return figs;
}

/** The places a figure can be fairly set against: all of them, or those of its own kind, or none. */
const comparable = (m: Measure, r: RankRow, places: RankRow[]) => (!m.alike ? places : m.alike === "states" && r.type !== "state" ? [] : places.filter((p) => p.type === r.type));

export function CompareFigures({
  selected,
  allRows,
  on,
  onPick,
  letters,
  where,
}: {
  selected: RankRow[];
  allRows: RankRow[];
  on: View;
  onPick: (k: View) => void;
  /** A place's two letters, which stand large over its column. */
  letters: (r: RankRow) => string;
  /** What stands under its name: its continent, or that it is a US state. */
  where: (r: RankRow) => string;
}) {
  const isLight = useTheme().theme === "light";
  const line = `1px solid ${isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)"}`;
  const view: View = on in LOOK ? on : "overview";

  const data = useMemo(() => new Map(MEASURES.map((m) => [m.id, readAll(m, allRows)])), [allRows]);
  const held = useMemo(() => new Set(MEASURES.filter((m) => selected.some((r) => data.get(m.id)!.has(r.id))).map((m) => m.id)), [data, selected]);

  const statesOnly = selected.every((r) => r.type === "state");
  const overview = (statesOnly ? [...OVERVIEW, ...OVERVIEW_STATES] : OVERVIEW).filter((id) => held.has(id)).map((id) => BY_ID.get(id)!);
  const inGroup = (g: Measure["group"]) => MEASURES.filter((m) => m.group === g && held.has(m.id));
  /** What is drawn: one list, or with "All" each category's under its name. */
  const blocks = (view === "all" ? GROUPS.map((g) => ({ head: g, rows: inGroup(g) })) : [{ head: null, rows: view === "overview" ? overview : inGroup(view) }]).filter((b) => b.rows.length > 0);
  const colorOf = (m: Measure) => (view === "overview" && m.color) || LOOK[m.group].color;

  /** The newest year among the pinned places' figures on a measure, and whether a figure is three or more years behind it. */
  const newestOf = (m: Measure) => Math.max(...selected.flatMap((r) => yearIn(data.get(m.id)!.get(r.id)?.y) ?? []));
  const isOld = (f: Fig | undefined, newest: number) => {
    const y = yearIn(f?.y);
    return y !== undefined && y <= newest - 3;
  };

  /** The one place that leads the pinned ones on a measure, and the one behind them all; none where they read the same, are not on one footing, or the figure is an old one. */
  const endsOf = (m: Measure): { first?: string; last?: string } => {
    const figs = data.get(m.id)!;
    const with_ = selected.filter((r) => figs.has(r.id));
    if (with_.length < 2 || with_.some((r) => comparable(m, r, with_).length !== with_.length)) return {};
    const v = (r: RankRow) => figs.get(r.id)!.v;
    const s = [...with_].sort((a, b) => (m.good < 0 ? v(a) - v(b) : v(b) - v(a)));
    const same = (a: RankRow, b: RankRow) => m.show(v(a)) === m.show(v(b));
    const n = s.length;
    const newest = newestOf(m);
    const told = (r: RankRow, next: RankRow) => (same(r, next) || isOld(figs.get(r.id), newest) ? undefined : r.id);
    return { first: told(s[0], s[1]), last: told(s[n - 1], s[n - 2]) };
  };

  /** Which kinds of place a measure is held for. */
  const kindsOf = (m: Measure) => {
    const ids = [...data.get(m.id)!.keys()];
    return { country: ids.some((id) => id.startsWith("country-")), state: ids.some((id) => id.startsWith("state-")) };
  };
  const rankSaid = (m: Measure, r: RankRow, f: Fig) => {
    const pool = comparable(m, r, allRows).flatMap((p) => data.get(m.id)!.get(p.id)?.v ?? []);
    if (pool.length < 2) return "";
    const ahead = pool.filter((v) => (m.good < 0 ? v < f.v : v > f.v)).length;
    const by = kindsOf(m);
    const kinds = !m.alike && by.country && by.state ? "countries and US states" : r.type === "state" ? "US states" : "countries";
    return `${ahead ? `${nth(ahead + 1)} ` : ""}${m.good === 0 ? "highest" : "best"} of ${pool.length} ${kinds}`;
  };

  const standouts = view === "all" ? [] : STANDOUTS[view]
    .flatMap(([id, says]) => {
      const m = BY_ID.get(id)!;
      const first = held.has(id) ? endsOf(m).first : undefined;
      const place = first && selected.find((r) => r.id === first);
      return place ? [{ m, says, place }] : [];
    })
    .slice(0, 4);

  const sources = blocks.flatMap((b) => b.rows.flatMap((m) => selected.flatMap((r) => data.get(m.id)!.get(r.id)?.s ?? [])));
  const wide = `${118 + selected.length * 88}px`;
  const cols = `clamp(118px, 28%, 220px) repeat(${selected.length}, minmax(5.5rem, 1fr))`;
  const long = view === "all";
  /** Room kept for the figures' scrollbar over the names as well, so that each stands over its own column. */
  const gutter = long ? "[scrollbar-gutter:stable]" : "";

  /** The names stand apart from the figures so as to be held under the site's bar; on a narrow screen they are moved sideways with them. */
  const names = useRef<HTMLDivElement>(null);

  const row = (m: Measure, top: boolean) => {
    const { first, last } = endsOf(m);
    const figs = data.get(m.id)!;
    const years = selected.flatMap((r) => yearIn(figs.get(r.id)?.y) ?? []);
    const newest = newestOf(m);
    const oldest = Math.min(...years);
    const color = colorOf(m);
    return (
      <div key={m.id} role="row" className="grid" style={{ gridTemplateColumns: cols, borderTop: top ? undefined : line }}>
        <div
          role="rowheader"
          className="compare-head sticky left-0 z-[5] px-3 py-2.5 flex items-center gap-2 min-w-0"
          style={{ borderRight: line }}
          title={`${m.about} ${m.good === 0 ? "Neither end is better." : m.good > 0 ? "Higher is better." : "Lower is better."}`}
        >
          <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} aria-hidden />
          <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-muted-foreground leading-snug min-w-0">
            {m.label}
            {years.length > 0 && <span className="block text-[9px] font-normal tracking-normal">{oldest === newest ? newest : `${oldest} to ${newest}`}</span>}
          </span>
        </div>
        {selected.map((r) => {
          const f = figs.get(r.id);
          const leads = r.id === first;
          return (
            <div
              key={r.id}
              role="cell"
              className="px-2 py-2 flex flex-col items-center justify-center min-w-0"
              title={f ? [f.y, rankSaid(m, r, f), f.s?.label].filter(Boolean).join(" · ") : kindsOf(m)[r.type] ? `No figure since ${OLDEST} for ${r.name}` : `Held for ${r.type === "state" ? "countries" : "US states"} only`}
            >
              <span
                className={`text-[12px] font-mono font-bold leading-tight text-center ${f && r.id !== last ? "text-foreground" : "text-muted-foreground"}`}
                style={leads ? { color: legible(color, isLight) } : undefined}
              >
                {f ? m.show(f.v) : "N/A"}
                {leads && (
                  <span className="ml-0.5 text-[8px]" role="img" aria-label={m.good === 0 ? "highest of those pinned" : "best of those pinned"}>
                    ▲
                  </span>
                )}
              </span>
              {isOld(f, newest) && <span className="text-[9px] font-mono text-muted-foreground leading-tight">{yearIn(f?.y)}</span>}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <ChipLine
        items={VIEWS.map((k) => {
          const { label, icon: Icon, color } = LOOK[k];
          return { k, label, icon: <Icon size={11} weight="fill" style={{ color }} aria-hidden />, disabled: k !== "overview" && k !== "all" && !inGroup(k).length };
        })}
        value={view}
        onPick={onPick}
        label="What the places are compared on"
        noun="categories"
      />

      {blocks.length === 0 ? (
        <p className="text-[12px] font-sans text-muted-foreground px-3 py-6 text-center">None of the pinned places has a figure in this category. Another category, or another place, will have.</p>
      ) : (
        <div role="table" aria-label={`The pinned places: ${LOOK[view].label.toLowerCase()}`}>
          <div ref={names} className={`compare-head sticky top-16 z-20 overflow-hidden ${gutter}`} style={{ borderBottom: line }}>
            <div role="row" className="grid" style={{ gridTemplateColumns: cols, minWidth: wide }}>
              <div role="columnheader" className="compare-head sticky left-0 z-[5] px-3 py-2.5 flex items-center">
                <span className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground">Metric</span>
              </div>
              {selected.map((r) => (
                <div key={r.id} role="columnheader" className="px-2 py-2.5 text-center flex flex-col items-center gap-0.5 min-w-0">
                  <span className="text-lg leading-none text-foreground">{letters(r)}</span>
                  <p className="text-[10px] font-bold font-sans truncate w-full text-center text-foreground" title={r.name}>
                    {r.name}
                  </p>
                  <span className="text-[9px] font-mono text-muted-foreground">{where(r)}</span>
                </div>
              ))}
            </div>
          </div>
          {/* With every category open the figures scroll in their own space, so that the rest of the page is not far below them. */}
          <div
            className={`${long ? "overflow-auto max-h-[70vh]" : "overflow-x-auto"} ${gutter}`}
            tabIndex={0}
            role="group"
            aria-label="Their figures"
            onScroll={(e) => {
              if (names.current) names.current.scrollLeft = e.currentTarget.scrollLeft;
            }}
          >
            <div style={{ minWidth: wide }}>
              {blocks.map(({ head, rows }, bi) => {
                const Icon = head && LOOK[head].icon;
                return (
                  <div key={head ?? "only"} role="rowgroup">
                    {head && Icon && (
                      <div role="row" className="bg-muted/50" style={{ borderTop: bi ? line : undefined }}>
                        <div role="columnheader" className="sticky left-0 w-fit px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-bold font-sans text-foreground">
                          <Icon size={12} weight="fill" style={{ color: LOOK[head].color }} aria-hidden />
                          {LOOK[head].label}
                        </div>
                      </div>
                    )}
                    {rows.map((m, i) => row(m, !head && i === 0))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {standouts.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {standouts.map(({ m, says, place }) => {
            const color = colorOf(m);
            return (
              <div key={m.id} className="rounded-xl px-3 py-2.5 flex items-center gap-2 min-w-0" style={{ background: color + "10", border: `1px solid ${color}20` }}>
                <span className="text-xl leading-none shrink-0 text-foreground">{letters(place)}</span>
                <div className="min-w-0">
                  <p className="text-[9px] font-mono uppercase tracking-wide" style={{ color: legible(color, isLight) }}>
                    {says}
                  </p>
                  <p className="text-[11px] font-bold font-sans truncate text-foreground" title={place.name}>
                    {place.name}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {blocks.length > 0 && (
        <div>
          <p className="text-[10px] font-sans text-muted-foreground leading-snug">
            {selected.length > 1 ? "▲ marks the best of those pinned or, where neither end is better, the highest; grey is the other end. " : ""}A year under a figure means it is three or more years behind the newest beside it, and so is not marked. Point at a figure for its rank and source, and at a measure for what it is.
          </p>
          <SourceLink sources={sources} />
        </div>
      )}
    </>
  );
}
