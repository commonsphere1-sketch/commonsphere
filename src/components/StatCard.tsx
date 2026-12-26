import { WindowTitle } from "./WindowTitle";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Area, AreaChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "@/lib/charts";
import { ArrowRight, ArrowsIn, ArrowsOut, Minus, TrendDown, TrendUp, X } from "@phosphor-icons/react";
import { useTheme } from "../contexts/ThemeContext";
import { SourceLink } from "./SourceLink";
import { SLIM_TRACK, slimFill } from "./SlimBars";
import { figureText } from "./FigureText";

/**
 * A figure as a card, the way the Economies page shows a commodity: what it
 * is, the figure, how it has moved (as a chip, with an arrow), a line or two
 * saying what it measures, its series as a filled line in the card's own
 * colour, two or three facts read off that series, and - where there is a
 * series - a window behind it with the full chart and the facts in full:
 * what the figure measures and why it matters, the figure by region, group,
 * country and type where the page has those, and the figures beside it.
 *
 * Shared by the Trends, Humanitarian and Worldview pages, whose tiles were
 * three copies of one plainer design. Nothing here computes a figure the page
 * did not give it, except to read the highest, the lowest and the reading ten
 * years back off the series it is handed.
 */

export type StatPoint = [year: number, value: number];

export interface StatFact {
  label: string;
  value: string;
  sub?: string;
}

/** A row of a breakdown: a region, a group, a country or a type, with its figure as printed and the length of its bar. */
export interface StatTableRow {
  name: string;
  /** What the bar is drawn from; the longest row fills the track. */
  value: number;
  text: string;
  /** Its share of the total, its reading ten years before, or what sets it apart. */
  note?: string;
  /** ISO2, for a country's flag. */
  code?: string;
}

/** The figure broken down one way: by region, by income group, by country, by type. */
export interface StatTable {
  key: string;
  title: string;
  kicker?: string;
  rows: StatTableRow[];
  note?: string;
  source?: { label: string; url: string };
  /** "who": a table of organisations by name - companies, institutions, agencies - shown under its own heading. */
  section?: "who";
}

/** How a figure has moved: the amount for the chip, what it is measured against, and whether that is for the better. */
export interface StatChange {
  chip: string;
  caption?: string;
  dir: "up" | "down" | "flat";
  verdict?: "better" | "worse" | null;
}

export interface StatCardData {
  label: string;
  value: string;
  /** Whose figure it is and for when: "World Bank · 2025". */
  sub: string;
  change?: StatChange | null;
  /** What the figure measures. */
  about?: string;
  /** What its series shows, where the page says so. */
  story?: string;
  series?: StatPoint[];
  /** The first year of the series that is a projection; drawn dashed from there. */
  split?: number;
  /** The card's colour: its dot and its line. The figures stay in ink. */
  color?: string;
  /** A value of the series, printed as the figure is. Needed for facts read off the series. */
  fmt?: (v: number) => string;
  /** Facts to show in place of those read off the series. */
  facts?: StatFact[];
  source?: { label: string; url: string } | { label: string; url: string }[];
  // ── For the window only ──
  /** What the figure counts and how it is measured, at length. */
  what?: string;
  /** Why it matters. */
  why?: string;
  /** Facts beside those read off the series. */
  moreFacts?: StatFact[];
  /** The figure broken down: by region, group, country, type. */
  tables?: StatTable[];
  /** What a body says of its own programme, recorded from its page: a title, its account, and where it is from. */
  briefs?: { title: string; text: string; source?: { label: string; url: string }; checked?: string }[];
  /** The figures that sit beside this one on the page. */
  related?: { title: string; rows: StatFact[] };
  notes?: string[];
}

const DEFAULT_COLOR = "#3987e5";
const lastOf = (s: StatPoint[]) => s[s.length - 1];

/** "+10.8 points since 2015" as a chip ("+10.8 pts") and what it is measured against ("since 2015"). */
export function splitChange(text: string, dir: StatChange["dir"], verdict?: StatChange["verdict"]): StatChange {
  const m = /^(.*?)\s+(since|on|from)\s+(.+)$/.exec(text);
  if (!m) return { chip: text, dir, verdict };
  return { chip: m[1].replace(/ points$/, " pts"), caption: `${m[2]} ${m[3]}`, dir, verdict };
}

/** The reading about ten years before the latest, where the series has one. */
function decadeBefore(s: StatPoint[]): StatPoint | null {
  const [ly] = lastOf(s);
  const earlier = s.filter(([y]) => y <= ly - 10);
  const p = earlier[earlier.length - 1];
  return p && ly - 10 - p[0] <= 2 ? p : null;
}

/** Facts read off the series: for a measured series, ten years back and its high and low; for a projected one, where the estimates end and where the projection does. */
export function statFacts(s: StatCardData, full = false): StatFact[] {
  const { series, fmt, split } = s;
  if (!series || series.length < 3 || !fmt) return [];
  const [ly, lv] = lastOf(series);
  const hi = series.reduce((a, b) => (b[1] > a[1] ? b : a));
  const lo = series.reduce((a, b) => (b[1] < a[1] ? b : a));
  const out: StatFact[] = [];
  if (split && split <= ly) {
    const est = series.filter(([y]) => y < split).pop();
    if (est) out.push({ label: "Latest estimate", value: fmt(est[1]), sub: `${est[0]}` });
    out.push({ label: "Projected", value: fmt(lv), sub: `${ly}` });
    if (hi[0] !== ly && hi[0] !== est?.[0]) out.push({ label: hi[0] >= split ? "Projected peak" : "Highest", value: fmt(hi[1]), sub: `${hi[0]}` });
  } else {
    const prev = decadeBefore(series);
    if (full) out.push({ label: "Latest", value: fmt(lv), sub: `${ly}` });
    if (prev) out.push({ label: "Ten years before", value: fmt(prev[1]), sub: `${prev[0]}` });
    out.push({ label: "Highest", value: fmt(hi[1]), sub: `${hi[0]}` }, { label: "Lowest", value: fmt(lo[1]), sub: `${lo[0]}` });
  }
  if (full) out.push({ label: "Years covered", value: `${series[0][0]}–${ly}`, sub: `${series.length} readings` });
  return out;
}

/** The change as a chip: an arrow and the amount, green where the move is for the better, red where for the worse, plain where neither is said. Each a shade off the theme's own, to read at 4.5:1 on its tint. */
function ChangeChip({ c }: { c: StatChange }) {
  const Icon = c.dir === "up" ? TrendUp : c.dir === "down" ? TrendDown : Minus;
  const tone =
    c.verdict === "better"
      ? "bg-success/10 text-success dark:text-[#36a67d] border-success/20"
      : c.verdict === "worse"
        ? "bg-destructive/10 text-[#b91c1c] dark:text-red-400 border-destructive/20"
        : "bg-muted text-foreground border-border";
  return (
    <span className="flex flex-col items-end gap-0.5 shrink-0 max-w-[55%]">
      <span className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full border ${tone}`} title={c.verdict ? `For the ${c.verdict}` : undefined}>
        <Icon size={10} weight="bold" aria-hidden />
        <span className="truncate">{c.chip}</span>
      </span>
      {c.caption && <span className="text-[9px] font-sans text-muted-foreground text-right leading-tight">{c.caption}</span>}
    </span>
  );
}

/** A series as a filled line in the card's colour: solid over what has happened, dashed over what is projected, its last point marked. */
export function StatSparkline({ series, color, split, height = "h-9" }: { series: StatPoint[]; color: string; split?: number; height?: string }) {
  if (series.length < 3) return null;
  const x0 = series[0][0];
  const x1 = lastOf(series)[0];
  const ys = series.map(([, v]) => v);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const px = (x: number) => 2 + ((x - x0) / (x1 - x0 || 1)) * 96;
  const py = (y: number) => 90 - ((y - lo) / (hi - lo || 1)) * 80;
  const path = (pts: StatPoint[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${px(x).toFixed(1)},${py(y).toFixed(1)}`).join("");
  const past = split ? series.filter(([y]) => y < split) : series;
  const ahead = split ? series.filter(([y]) => y >= split - 1) : [];
  const [lx, ly] = lastOf(series);
  return (
    <span className={`relative block ${height} w-full`} aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d={`${path(series)}L${px(x1).toFixed(1)},100L${px(x0).toFixed(1)},100Z`} fill={color} fillOpacity={0.14} />
        {past.length > 1 && <path d={path(past)} fill="none" stroke={color} strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
        {ahead.length > 1 && <path d={path(ahead)} fill="none" stroke={color} strokeWidth={1.75} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      </svg>
      <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: `${px(lx)}%`, top: `${py(ly)}%`, background: color }} />
    </span>
  );
}

const flagUrl = (code: string) => `https://flagcdn.com/w40/${code.toLowerCase()}.png`;

/**
 * A breakdown as bars: each row's name and its figure in ink, a bar against
 * the longest row in the card's colour, and under it the row's share or its
 * reading ten years before. One colour throughout - the bars show size, and
 * the names say which is which.
 */
function TableCard({ t, color, wide }: { t: StatTable; color: string; wide: boolean }) {
  const top = Math.max(...t.rows.map((r) => r.value), 0) || 1;
  return (
    <div className={`modal-tile rounded-xl p-3 min-w-0 flex flex-col ${wide ? "md:col-span-2" : ""}`}>
      <p className="text-[12px] font-bold font-sans text-foreground leading-snug">{t.title}</p>
      {t.kicker && <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground mt-0.5 leading-snug">{t.kicker}</p>}
      <ul className={`mt-2.5 grid gap-x-5 gap-y-2 ${wide ? "sm:grid-cols-2" : ""}`} aria-label={t.title}>
        {t.rows.map((r) => (
          <li key={r.name} className="min-w-0">
            <span className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                {r.code && <img src={flagUrl(r.code)} alt="" width={16} height={12} loading="lazy" className="rounded-[2px] shrink-0 self-center" />}
                <span className="text-[11px] font-sans text-foreground truncate" title={r.name}>
                  {r.name}
                </span>
              </span>
              <span className="text-[11px] font-mono font-semibold text-foreground shrink-0">{r.text}</span>
            </span>
            <span className="block h-1.5 rounded-full overflow-hidden mt-1" style={{ background: SLIM_TRACK }} aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${Math.max(1.5, (100 * Math.max(0, r.value)) / top)}%`, background: slimFill(color) }} />
            </span>
            {r.note && <span className="block text-[9px] font-mono text-muted-foreground mt-0.5 leading-snug">{r.note}</span>}
          </li>
        ))}
      </ul>
      {t.note && <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2.5">{t.note}</p>}
      {t.source && <SourceLink sources={t.source} className="mt-auto pt-2" />}
    </div>
  );
}

function FactRow({ f }: { f: StatFact }) {
  return (
    <span className="flex justify-between items-baseline gap-2">
      <span className="text-[10px] text-muted-foreground font-sans shrink-0">{f.label}</span>
      <span className="text-[10px] font-semibold font-mono text-foreground text-right truncate">
        {figureText(f.value)}
        {f.sub && <span className="font-normal text-muted-foreground"> · {f.sub}</span>}
      </span>
    </span>
  );
}

/**
 * The card. With `onOpen` it opens whatever the page opens (the Worldview
 * page's own window); without it, a card that has a series opens the window
 * below; a card with neither is not a button.
 */
export function StatCard({ s, onOpen, more }: { s: StatCardData; onOpen?: () => void; more?: string }) {
  const [open, setOpen] = useState(false);
  const color = s.color ?? DEFAULT_COLOR;
  const facts = (s.facts ?? statFacts(s)).slice(0, 3);
  const hasWindow = Boolean((s.series && s.series.length > 2) || s.tables?.length);
  const act = onOpen ?? (hasWindow ? () => setOpen(true) : undefined);
  const body: ReactNode = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="flex items-start gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full shrink-0 mt-[3px]" style={{ background: color }} aria-hidden />
          <span className="text-[10px] font-sans uppercase tracking-wider leading-snug text-muted-foreground">{s.label}</span>
        </span>
        {s.change && <ChangeChip c={s.change} />}
      </span>
      <span className="block text-xl font-bold font-mono leading-tight text-foreground mt-1">{figureText(s.value)}</span>
      <span className="block text-[10px] font-mono leading-snug text-muted-foreground">{s.sub}</span>
      {(s.about || s.story) && (
        <span className="block text-[11px] font-sans leading-snug mt-1.5 line-clamp-4">
          {s.about && <span className="text-muted-foreground">{s.about} </span>}
          {s.story && <span className="text-foreground/85">{s.story}</span>}
        </span>
      )}
      <span className="mt-auto block w-full">
        {s.series && s.series.length > 2 && (
          <span className="block pt-2">
            <StatSparkline series={s.series} color={color} split={s.split} />
            <span className="flex justify-between text-[9px] font-mono text-muted-foreground mt-0.5">
              <span>{s.series[0][0]}</span>
              {s.split && s.split <= lastOf(s.series)[0] && <span>projected from {s.split}</span>}
              <span>{lastOf(s.series)[0]}</span>
            </span>
          </span>
        )}
        {facts.length > 0 && (
          <span className="mt-2 pt-2 border-t border-border/40 flex flex-col gap-1">
            {facts.map((f) => (
              <FactRow key={f.label} f={f} />
            ))}
          </span>
        )}
        {act && (
          <span className="flex items-center gap-1 text-[10px] font-sans text-secondary mt-2">
            {more ?? "The full series and its figures"}
            <ArrowRight size={10} weight="bold" aria-hidden />
          </span>
        )}
      </span>
    </>
  );
  const shell = "modal-tile h-full w-full rounded-xl px-3 py-2.5 flex flex-col text-left";
  return (
    <>
      {act ? (
        <button type="button" onClick={act} aria-haspopup="dialog" className={`${shell} cursor-pointer transition-colors hover:border-secondary/60`}>
          {body}
        </button>
      ) : (
        <div className={shell}>{body}</div>
      )}
      {open && createPortal(<StatWindow s={s} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/**
 * The window behind a card: the figure, what it measures and why it matters,
 * its series as a chart with its axes, the facts in full, the figure broken
 * down by region, group, country and type, the figures beside it, and its
 * sources.
 */
export function StatWindow({ s, onClose }: { s: StatCardData; onClose: () => void }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const [isExpanded, setIsExpanded] = useState(false);
  const id = useId().replace(/:/g, "");
  const color = s.color ?? DEFAULT_COLOR;
  const series = s.series ?? [];
  const fmt = s.fmt ?? ((v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  const split = s.split && series.length && s.split <= lastOf(series)[0] ? s.split : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const muted = isLight ? "rgba(30,41,59,0.7)" : "rgba(255,255,255,0.66)";
  const ink = isLight ? "#0f172a" : "#f1f0ff";
  const data = series.map(([y, v]) => ({ year: String(y), a: !split || y < split ? v : null, p: split && y >= split - 1 ? v : null }));
  const given = [...(s.facts ?? []), ...(s.moreFacts ?? [])];
  const facts = s.facts && s.facts.length > 3 ? given : [...(s.facts ?? []), ...statFacts(s, true).filter((f) => !given.some((x) => x.label === f.label)), ...(s.moreFacts ?? [])];
  const tables = s.tables ?? [];
  // The figure's own source, then each breakdown's, once each.
  const briefs = s.briefs ?? [];
  const sources = [...(s.source ? (Array.isArray(s.source) ? s.source : [s.source]) : []), ...tables.flatMap((t) => (t.source ? [t.source] : [])), ...briefs.flatMap((b) => (b.source ? [b.source] : []))].filter(
    (x, i, all) => all.findIndex((o) => o.label === x.label && o.url === x.url) === i,
  );
  const worked = tables.some((t) => t.rows.some((r) => r.note?.includes("% of")));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${s.label} in detail`}
    >
      <div className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${isExpanded ? "max-w-full max-h-full m-0" : `${tables.length ? "max-w-4xl" : "max-w-2xl"} max-h-[90vh]`}`}>
        <div className="p-6">
          {/* Its name and the window's buttons: one bar across the top of the window, in sight as it is scrolled - the same in every window of the site. */}
          <WindowTitle title={<span className="inline-flex items-center gap-2 min-w-0"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} aria-hidden />{s.label}</span>}>
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={isExpanded ? "Collapse modal" : "Expand modal to full screen"}
              title={isExpanded ? "Collapse" : "Expand to full screen"}
            >
              {isExpanded ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
              <X size={18} />
            </button>
          </WindowTitle>
          <div className="relative flex items-start justify-between -mx-6 -mt-4 px-6 pt-5 pb-5 overflow-hidden">
            <div className="absolute inset-0 pointer-events-none" style={{ background: `linear-gradient(90deg, ${color}33, ${color}14, ${color}26)` }} />
            <div className="relative min-w-0">
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="text-2xl font-bold font-mono text-foreground leading-none">{figureText(s.value)}</span>
                {s.change && <ChangeChip c={s.change} />}
              </div>
              <p className="text-[11px] font-sans text-muted-foreground mt-1.5">{s.sub}</p>
            </div>
          </div>

          {(s.about || s.story) && (
            <p className="text-[13px] font-sans leading-relaxed mt-5">
              {s.about && <span className="text-muted-foreground">{s.about} </span>}
              {s.story && <span className="text-foreground/90">{s.story}</span>}
            </p>
          )}

          {(s.what || s.why) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
              {s.what && (
                <div className="modal-tile rounded-xl p-3">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">What it measures</p>
                  <p className="text-[12px] font-sans leading-relaxed text-foreground/90">{s.what}</p>
                </div>
              )}
              {s.why && (
                <div className="modal-tile rounded-xl p-3">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">Why it matters</p>
                  <p className="text-[12px] font-sans leading-relaxed text-foreground/90">{s.why}</p>
                </div>
              )}
            </div>
          )}

          {series.length > 2 && (
            <>
              <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mt-6 mb-2">
                The series · {series[0][0]}–{lastOf(series)[0]}
                {split ? ` · projected from ${split}` : ""}
              </p>
              <div className="modal-tile rounded-xl p-3">
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart aria-label={`${s.label}, ${series[0][0]} to ${lastOf(series)[0]}: ${fmt(series[0][1])} to ${fmt(lastOf(series)[1])}.`} data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`stat-${id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.1)"} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 9, fill: muted, fontFamily: "monospace" }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis width={56} tick={{ fontSize: 9, fill: muted, fontFamily: "monospace" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmt(v)} domain={["auto", "auto"]} />
                    {split && <ReferenceArea x1={String(split)} x2={String(lastOf(series)[0])} fill={isLight ? "rgba(99,102,241,0.07)" : "rgba(129,140,248,0.10)"} fillOpacity={1} ifOverflow="visible" />}
                    <Tooltip
                      contentStyle={{ background: isLight ? "#ffffff" : "#15151a", border: isLight ? "1px solid rgba(0,0,0,0.1)" : "1px solid rgba(255,255,255,0.14)", borderRadius: 10, fontSize: 11, fontFamily: "monospace", color: ink }}
                      labelStyle={{ color: muted }}
                      formatter={(v: number, k: string) => [fmt(v), k === "p" ? `${s.label}, projected` : s.label]}
                    />
                    <Area type="monotone" dataKey="a" stroke={color} strokeWidth={2} fill={`url(#stat-${id})`} isAnimationActive={false} />
                    <Area type="monotone" dataKey="p" stroke={color} strokeWidth={2} strokeDasharray="5 4" fill={`url(#stat-${id})`} fillOpacity={0.5} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {facts.length > 0 && (
            <>
              <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mt-6 mb-2">In figures</p>
              <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2 ${tables.length ? "md:grid-cols-4" : ""}`}>
                {facts.map((f) => (
                  <div key={f.label} className="modal-tile rounded-xl p-3 min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1">{f.label}</p>
                    <p className="text-sm font-bold font-mono text-foreground leading-tight break-words">{figureText(f.value)}</p>
                    {f.sub && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{f.sub}</p>}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* The figure broken down, then who is behind it by name: each a grid of tables. */}
          {[
            { label: "Broken down", list: tables.filter((t) => t.section !== "who") },
            { label: "Who is behind it · companies, institutions and agencies by name", list: tables.filter((t) => t.section === "who") },
          ].map(
            (g) =>
              g.list.length > 0 && (
                <div key={g.label}>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mt-6 mb-2">
                    {g.label === "Broken down" ? `Broken down · ${g.list.map((t) => t.title.toLowerCase()).join(" · ")}` : g.label}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {g.list.map((t, i) => (
                      // An odd one out takes the full width, its rows in two columns.
                      <TableCard key={t.key} t={t} color={color} wide={g.list.length % 2 === 1 && i === 0} />
                    ))}
                  </div>
                </div>
              ),
          )}

          {briefs.length > 0 && (
            <>
              <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mt-6 mb-2">In the programme's own account</p>
              <div className={`grid grid-cols-1 gap-3 ${briefs.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
                {briefs.map((b) => (
                  <div key={b.title} className="modal-tile rounded-xl p-3 flex flex-col">
                    <p className="text-[12px] font-bold font-sans text-foreground leading-snug mb-1.5">{b.title}</p>
                    <p className="text-[12px] font-sans leading-relaxed text-foreground/90">{b.text}</p>
                    {b.source && (
                      <p className="text-[9px] font-mono text-muted-foreground mt-auto pt-2 leading-snug">
                        {b.source.label}
                        {b.checked ? ` · read ${b.checked}` : ""}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {s.related && s.related.rows.length > 0 && (
            <>
              <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mt-6 mb-2">{s.related.title}</p>
              <div className="modal-tile rounded-xl px-3 py-2.5 flex flex-col divide-y divide-border/40 [&>*]:py-1.5">
                {s.related.rows.map((f) => (
                  <FactRow key={f.label} f={f} />
                ))}
              </div>
            </>
          )}

          <div className="text-[9px] font-sans text-muted-foreground mt-5 pt-3 border-t border-border/40 space-y-1 leading-relaxed">
            {(s.notes ?? []).map((n) => (
              <p key={n}>{n}</p>
            ))}
            <p>
              The highest, the lowest and the reading ten years back are read off the series shown
              {worked ? "; a share is a part over its source's total for the same year" : ""}. Nothing else here is worked out.
            </p>
          </div>
          {sources.length > 0 && <SourceLink sources={sources} className="mt-1" />}
        </div>
      </div>
    </div>
  );
}

/** A category of figures: its name, a line on what it covers, its colour and mark, and the figures in it. */
export interface StatCategoryData {
  key: string;
  title: string;
  kicker: string;
  color: string;
  icon?: ReactNode;
  stats: StatCardData[];
}

/** A figure's move as an arrow and an amount, in the colour of its verdict: for a line of a category card. */
function MoveMark({ c }: { c: StatChange }) {
  const Icon = c.dir === "up" ? TrendUp : c.dir === "down" ? TrendDown : Minus;
  const tone = c.verdict === "better" ? "text-success dark:text-[#36a67d]" : c.verdict === "worse" ? "text-[#b91c1c] dark:text-red-400" : "text-muted-foreground";
  return (
    <span className={`inline-flex items-center gap-0.5 text-[9px] font-mono font-bold shrink-0 ${tone}`} title={c.verdict ? `For the ${c.verdict}${c.caption ? `, ${c.caption}` : ""}` : c.caption}>
      <Icon size={9} weight="bold" aria-hidden />
      {c.chip}
    </span>
  );
}

/**
 * A category as one card in place of a row of figure cards: its name and what
 * it covers, each figure on a line - its name, how it has moved, the figure -
 * and a window behind it where every figure is described and drawn, as a
 * state's or a country's window does for a place. `wide` lays the lines out
 * in columns, for a card that spans its section.
 */
export function StatCategoryCard({ c, wide = false, lead }: { c: StatCategoryData; wide?: boolean; /** How many figures the card lists; all of them when left out. */ lead?: number }) {
  const [open, setOpen] = useState(false);
  const shown = lead ? c.stats.slice(0, lead) : c.stats;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="modal-tile h-full w-full rounded-xl px-4 py-3.5 flex flex-col text-left cursor-pointer transition-colors hover:border-secondary/60">
        <span className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${c.color}18`, color: c.color, border: `1px solid ${c.color}30` }} aria-hidden>
            {c.icon ?? <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold font-sans text-foreground leading-tight">{c.title}</span>
            <span className="block text-[11px] font-sans text-muted-foreground leading-snug mt-0.5">{c.kicker}</span>
          </span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full shrink-0 self-start" style={{ background: `${c.color}18`, color: c.color }}>
            {c.stats.length} figures
          </span>
        </span>
        <span className={`mt-3 pt-2.5 border-t border-border/40 grid gap-x-6 ${wide ? "sm:grid-cols-2 xl:grid-cols-4" : ""}`}>
          {shown.map((s) => (
            <span key={s.label} className="flex items-baseline justify-between gap-2 py-1 border-b border-border/30 min-w-0">
              <span className="text-[11px] font-sans text-muted-foreground min-w-0 truncate" title={s.label}>
                {s.label}
              </span>
              <span className="flex items-baseline gap-2 shrink-0">
                {s.change && <MoveMark c={s.change} />}
                <span className="text-[12px] font-mono font-bold text-foreground">{figureText(s.value)}</span>
              </span>
            </span>
          ))}
        </span>
        <span className="mt-auto pt-2.5 flex items-center gap-1 text-[10px] font-sans text-secondary">
          {shown.length < c.stats.length ? `All ${c.stats.length} figures, each described and drawn` : "Each figure described and drawn"}
          <ArrowRight size={10} weight="bold" aria-hidden />
        </span>
      </button>
      {open && createPortal(<StatCategoryWindow c={c} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/**
 * The window behind a category card, in the shell of a place's window: the
 * category and what it covers, then each figure in turn - the figure and how
 * it has moved, what it measures and why it matters, its series, the facts
 * read off it, its source - and a way on to the figure's own full chart.
 */
export function StatCategoryWindow({ c, onClose }: { c: StatCategoryData; onClose: () => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  // The figure whose own window is open on top of this one.
  const [inner, setInner] = useState<StatCardData | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A figure's window on top closes itself first.
      if (e.key === "Escape" && !e.defaultPrevented && !inner) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, inner]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${c.title}: the figures in detail`}
    >
      <div className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${isExpanded ? "max-w-full max-h-full m-0" : "max-w-3xl max-h-[90vh]"}`}>
        <div className="p-6">
          {/* Its name and the window's buttons: one bar across the top of the window, in sight as it is scrolled - the same in every window of the site. */}
          <WindowTitle title={c.title}>
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={isExpanded ? "Collapse modal" : "Expand modal to full screen"}
              title={isExpanded ? "Collapse" : "Expand to full screen"}
            >
              {isExpanded ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
              <X size={18} />
            </button>
          </WindowTitle>
          <div className="relative flex items-start justify-between -mx-6 -mt-4 px-6 pt-5 pb-5 overflow-hidden">
            <div className="absolute inset-0 pointer-events-none" style={{ background: `linear-gradient(90deg, ${c.color}33, ${c.color}14, ${c.color}26)` }} />
            <div className="relative flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${c.color}22`, color: c.color, border: `1px solid ${c.color}40` }} aria-hidden>
                {c.icon ?? <span className="w-3 h-3 rounded-full" style={{ background: c.color }} />}
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-sans text-muted-foreground mt-1">{c.kicker}</p>
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mt-1.5">{c.stats.length} figures</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 mt-5">
            {c.stats.map((s) => {
              const color = s.color ?? c.color;
              const facts = s.facts ?? statFacts(s, true);
              const sources = s.source ? (Array.isArray(s.source) ? s.source : [s.source]) : [];
              const hasWindow = Boolean((s.series && s.series.length > 2) || s.tables?.length);
              return (
                <section key={s.label} className="modal-tile rounded-xl p-4 min-w-0" aria-label={s.label}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1.5 text-[11px] font-sans font-bold uppercase tracking-wider text-foreground">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} aria-hidden />
                        {s.label}
                      </h3>
                      <p className="text-2xl font-bold font-mono text-foreground leading-tight mt-1">{figureText(s.value)}</p>
                      <p className="text-[10px] font-mono text-muted-foreground leading-snug">{s.sub}</p>
                    </div>
                    {s.change && <ChangeChip c={s.change} />}
                  </div>
                  {(s.about || s.story) && (
                    <p className="text-[12px] font-sans leading-relaxed text-foreground/90 mt-2.5">
                      {s.about} {s.story}
                    </p>
                  )}
                  {(s.what || s.why) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 mt-3">
                      {s.what && (
                        <div>
                          <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1">What it measures</p>
                          <p className="text-[11px] font-sans leading-relaxed text-muted-foreground">{s.what}</p>
                        </div>
                      )}
                      {s.why && (
                        <div>
                          <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Why it matters</p>
                          <p className="text-[11px] font-sans leading-relaxed text-muted-foreground">{s.why}</p>
                        </div>
                      )}
                    </div>
                  )}
                  {s.series && s.series.length > 2 && (
                    <div className="mt-3">
                      <StatSparkline series={s.series} color={color} split={s.split} height="h-16" />
                      <span className="flex justify-between text-[9px] font-mono text-muted-foreground mt-0.5">
                        <span>{s.series[0][0]}</span>
                        {s.split && s.split <= lastOf(s.series)[0] && <span>projected from {s.split}</span>}
                        <span>{lastOf(s.series)[0]}</span>
                      </span>
                    </div>
                  )}
                  {facts.length > 0 && (
                    <div className="mt-2.5 pt-2.5 border-t border-border/40 grid sm:grid-cols-2 gap-x-6 gap-y-1">
                      {facts.map((f) => (
                        <FactRow key={f.label} f={f} />
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mt-2.5">
                    {sources.length > 0 && <SourceLink sources={sources} />}
                    {hasWindow && (
                      <button type="button" onClick={() => setInner(s)} aria-haspopup="dialog" className="inline-flex items-center gap-1 text-[10px] font-sans text-secondary cursor-pointer hover:underline">
                        The full series and its figures
                        <ArrowRight size={10} weight="bold" aria-hidden />
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
      {inner && createPortal(<StatWindow s={inner} onClose={() => setInner(null)} />, document.body)}
    </div>
  );
}
