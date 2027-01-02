/**
 * Trends & Projections: where the world has been heading and where the
 * bodies that publish projections put it next - as a hero, a row of headline
 * tiles, and a section each, in the card, tile and chart language of the
 * Humanitarian and Worldview pages.
 *
 * Every figure is published. The projections are the OECD's and the World
 * Bank's outlooks (the economy, a few years out) and the UN's World Population
 * Prospects (people, to 2100), from projections.ts, built by
 * build-projections.cjs; the trends are the world series in worldview.ts.
 * In each chart the publisher's estimates of the past are a solid line and
 * its projections a dashed one, and the page says where one becomes the
 * other.
 *
 * What is not here: a probability, a "confidence", or a forecast for a
 * sector. The page this replaces gave all three, written by hand; no body
 * publishes them, so the scenarios shown are the ones a body does publish -
 * the UN's low and high variants - with no likelihood put on either.
 */
import { CsvButton } from "../components/ModalCharts";
import { PageHeader } from "../components/PageHeader";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "@/lib/charts";
import { ChartLineUp, Cpu, Factory, Globe, Leaf, Lightning, Target, TrendUp, Users } from "@phosphor-icons/react";
import { useTheme } from "../contexts/ThemeContext";
import { SourceLink } from "../components/SourceLink";
import { COUNTRY_OUTLOOK_SOURCES, WORLD_DEBT_SOURCES, WORLD_OUTLOOK_SOURCES, outlookSources } from "../lib/outlook";
import { ALL_TOPICS, HeadlinesBanner, pickWhere, useHeadlineRead } from "../components/HeadlinesBanner";
import AgendaCards, { AGENDAS } from "../components/AgendaCards";
import { DashboardDrops, type DropId } from "../components/DashboardDrops";
import InnovationPart, { INNOVATION_PARTS } from "../components/InnovationParts";
import { SectionNav, type NavSection } from "../components/SectionNav";
import { StyledSelect } from "../components/StyledSelect";
import { StatExplorer, type StatGroup } from "../components/StatExplorer";
import { EnergyOutlook } from "../components/EnergyOutlook";
import { FRONTIER_FIGURES, INDUSTRY_FIGURES, INDUSTRY_GROUPS, PROJECTION_FIGURES, TREND_GROUPS } from "../data/trendGroups";
import { FRONTIER_GROUPS } from "../components/FrontierCards";
import { CategoryCharts, TREND_CHARTS } from "../components/CategoryCharts";
import { StatCard, splitChange, type StatCardData, type StatFact, type StatTable } from "../components/StatCard";
import { usdFromBillions } from "../lib/money";
import { WORLD, WORLDVIEW_RETRIEVED, type WorldIndicator } from "../data/worldview";
import { EXPLAIN } from "../data/worldviewExplain";
import { TREND_BRIEFS, TREND_DETAILS, TREND_EXPLAIN, TREND_EXTRAS, type DetailAs } from "../data/trendDetails";
import {
  BATTERY_CELL_PRICE,
  CLEAN_ENERGY_FINANCE,
  RENEWABLES_RETRIEVED,
  
  RENEWABLE_COSTS,
  RENEWABLE_COSTS_SOURCE,
  RENEWABLE_GENERATION,
  RENEWABLE_GENERATION_SOURCE,
  RENEWABLE_GENERATORS,
  RENEWABLE_INVESTMENT,
  RENEWABLE_INVESTMENT_SOURCE,
  
  RENEWABLE_OUTLOOK,
  SOLAR_MODULE_PRICE,
  WORLD_GENERATION,
  type Leaders,
  type YearValue,
} from "../data/renewables";
import {
  AI_DEALS,
  AI_DEALS_SOURCE,
  AI_INVESTMENT_PLACES,
  AI_INVESTMENT_PLACES_SOURCE,
  AI_MODELS,
  AI_MODELS_SOURCE,
  
  
  
  
  
  
  LARGE_AI_SYSTEMS,
  MOBILE_COVERAGE,
  NVIDIA_REVENUE,
  NVIDIA_REVENUE_SOURCE,
  PEOPLE_ONLINE,
  ROBOT_INSTALLS,
  ROBOT_INSTALLS_SOURCE,
  SERVICE_ROBOTS,
  
  TECHNOLOGY_RETRIEVED,
  TECH_TAKE_UP,
  TECH_TAKE_UP_SOURCE,
  
  TSMC_REVENUE,
} from "../data/technology";
import {
  POPULATION_OUTLOOK,
  POPULATION_VARIANTS,
  PROJECTIONS_RETRIEVED,
  PROJECTION_SOURCES,
  OUTLOOK_COUNTRIES,
  OUTLOOK_GROUPS,
  type CountryOutlook,
  type Point,
} from "../data/projections";
import { figureText } from "../components/FigureText";

// ── Look ───────────────────────────────────────────────────────────────────

function useLook() {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const head = isLight ? "#0f172a" : "#f1f0ff";
  const muted = isLight ? "rgba(30,41,59,0.7)" : "rgba(255,255,255,0.66)";
  return {
    isLight,
    head,
    muted,
    card: {
      background: isLight ? "#ffffff" : "rgba(255,255,255,0.04)",
      border: isLight ? "1px solid rgba(0,0,0,0.09)" : "1px solid rgba(255,255,255,0.14)",
      boxShadow: isLight ? "var(--card-glow), 0 1px 10px rgba(0,0,0,0.07)" : "var(--card-glow)",
    },
    grid: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.12)",
    track: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.07)",
    /** The wash over the years that are projections. */
    ahead: isLight ? "rgba(99,102,241,0.07)" : "rgba(129,140,248,0.10)",
    accent: isLight ? "#2a78d6" : "#3987e5",
    tooltip: {
      contentStyle: {
        background: isLight ? "#ffffff" : "#15151a",
        border: isLight ? "1px solid rgba(0,0,0,0.1)" : "1px solid rgba(255,255,255,0.14)",
        borderRadius: 10,
        fontSize: 11,
        fontFamily: "monospace",
        color: head,
      },
      // Each line of a hover box takes its series' colour, recharts' default; the card is glass (index.css).
      labelStyle: { color: muted },
    },
  };
}
type Look = ReturnType<typeof useLook>;

/** The series of the charts, by what they are. The same in both themes. */
const SERIES = {
  world: "#6366f1",
  advanced: "#0ea5e9",
  emerging: "#f59e0b",
  low: "#10b981",
  medium: "#6366f1",
  high: "#ef4444",
  people: "#8b5cf6",
};
const PALETTE = ["#ef4444", "#f97316", "#f59e0b", "#84cc16", "#10b981", "#14b8a6", "#06b6d4", "#3b82f6", "#6366f1", "#8b5cf6", "#d946ef", "#ec4899"];

// ── Figures ────────────────────────────────────────────────────────────────

const WEO = PROJECTION_SOURCES.outlook;
const WPP = PROJECTION_SOURCES.wpp;
const THIS_YEAR = new Date().getFullYear();

const at = (s: Point[] | undefined, year: number) => s?.find(([y]) => y === year)?.[1];
const last = (s: Point[]) => s[s.length - 1];
const people = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)}bn` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.round(n).toLocaleString("en-US"));
const pct = (v: number, dp = 1) => `${v.toFixed(dp)}%`;
const signed = (v: number, dp = 1) => `${v > 0 ? "+" : ""}${v.toFixed(dp)}`;
const flagUrl = (code: string) => `https://flagcdn.com/w40/${code.toLowerCase()}.png`;

const WORLD_POP = POPULATION_OUTLOOK[0];
const POP_PEAK = WORLD_POP.population.reduce((a, b) => (b[1] > a[1] ? b : a));

/** A world series' value as its own format prints it. */
function fmtWorld(ind: WorldIndicator, v: number): string {
  if (ind.format === "pct") return `${v.toFixed(ind.dp)}%`;
  if (ind.format === "usd") return v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : `$${Math.round(v / 1e6).toLocaleString("en-US")}M`;
  if (ind.format === "count") return v >= 1e9 ? `${(v / 1e9).toFixed(2)}bn` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : Math.round(v).toLocaleString("en-US");
  return v >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(ind.dp);
}

/** A world series' reading about ten years before its latest, where it has one. */
function decadeBefore(s: Point[]): Point | null {
  const [ly] = last(s);
  const earlier = s.filter(([y]) => y <= ly - 10);
  const p = earlier[earlier.length - 1];
  return p && ly - 10 - p[0] <= 2 ? p : null;
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { card } = useLook();
  return (
    <div className={`rounded-2xl p-5 min-w-0 ${className}`} style={card}>
      {children}
    </div>
  );
}

function CardHead({ title, kicker }: { title: string; kicker: string }) {
  const { head, muted } = useLook();
  return (
    <div className="mb-4">
      <h3 className="text-sm font-bold font-sans" style={{ color: head }}>
        {title}
      </h3>
      <p className="text-[10px] font-mono uppercase tracking-widest mt-1" style={{ color: muted }}>
        {kicker}
      </p>
    </div>
  );
}

function SectionHead({ icon, color, title, kicker }: { icon: ReactNode; color: string; title: string; kicker: string }) {
  const { head, muted } = useLook();
  return (
    <div className="flex items-center gap-3">
      <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}18`, color, border: `1px solid ${color}30` }}>
        {icon}
      </span>
      <div>
        <h2 className="text-lg font-bold font-sans leading-tight" style={{ color: head }}>
          {title}
        </h2>
        <p className="text-xs font-sans" style={{ color: muted }}>
          {kicker}
        </p>
      </div>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  const { muted } = useLook();
  return (
    <p className="text-[10px] font-sans leading-relaxed mt-3 max-w-4xl" style={{ color: muted }}>
      {children}
    </p>
  );
}

function Legend({ items }: { items: { color: string; label: string; value?: string; dashed?: boolean }[] }) {
  const { head, muted } = useLook();
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-3">
      {items.map((l) => (
        <span key={l.label} className="flex items-center gap-1.5">
          <span className="w-4 h-0 border-t-2" style={{ borderColor: l.color, borderStyle: l.dashed ? "dashed" : "solid" }} aria-hidden />
          <span className="text-[10px] font-sans" style={{ color: muted }}>
            {l.label}
          </span>
          {l.value && (
            <span className="text-[10px] font-mono font-bold" style={{ color: head }}>
              {figureText(l.value)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

const axis = (look: Look) => ({ tick: { fontSize: 9, fill: look.muted, fontFamily: "monospace" }, axisLine: false, tickLine: false });

// ── Charts ─────────────────────────────────────────────────────────────────

/**
 * One series as an area, solid to where the publisher's estimates end and
 * dashed from there. Recharts cannot change a line's stroke part-way, so the
 * series is two keys; the dashed one also carries the last estimate, so the
 * two join.
 */
function SplitArea({ series, split, color, name, fmt, tick, height = 250, mark, ticks }: { series: Point[]; split: number; color: string; name: string; fmt: (v: number) => string; tick: (v: number) => string; height?: number; mark?: { year: number; label: string }; ticks?: number[] }) {
  const look = useLook();
  const data = series.map(([y, v]) => ({ year: String(y), a: y < split ? v : null, p: y >= split - 1 ? v : null }));
  const id = `fill-${name.replace(/\W+/g, "")}`;
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart aria-label={`${name}, ${series[0][0]} to ${last(series)[0]}: ${fmt(series[0][1])} to ${fmt(last(series)[1])}. Projections from ${split}.`} data={data} margin={{ top: 14, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={look.grid} vertical={false} />
          <XAxis dataKey="year" {...axis(look)} minTickGap={22} ticks={ticks?.map(String)} />
          <YAxis {...axis(look)} width={48} tickFormatter={tick} domain={[0, "auto"]} />
          <ReferenceArea x1={String(split)} x2={String(last(series)[0])} fill={look.ahead} fillOpacity={1} ifOverflow="visible" />
          {mark && <ReferenceLine x={String(mark.year)} stroke={look.muted} strokeDasharray="2 3" label={{ value: mark.label, position: "top", fontSize: 9, fill: look.muted, fontFamily: "monospace" }} />}
          <Tooltip {...look.tooltip} formatter={(v: number, k: string) => [fmt(v), k === "p" ? `${name}, projected` : name]} />
          <Area type="monotone" dataKey="a" stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} connectNulls={false} />
          <Area type="monotone" dataKey="p" stroke={color} strokeWidth={2} strokeDasharray="5 4" fill={`url(#${id})`} fillOpacity={0.5} isAnimationActive={false} connectNulls={false} />
        </AreaChart>
      </ResponsiveContainer>
      <CsvButton className="mt-1" name={name} header={["year", name, "number", "estimate or projection"]} rows={series.map(([y, v]) => [y, fmt(v), v, y < split ? "estimate" : "projection"])} />
    </div>
  );
}

type LineSpec = { key: string; label: string; color: string; series: Point[] };

/** Several series on one axis, with the projected years washed. A line is dashed over its projected years. */
function OutlookLines({ lines, split, fmt, height = 230, from, tick }: { lines: LineSpec[]; split: number; fmt: (v: number) => string; height?: number; from?: number; tick?: (v: number) => string }) {
  const look = useLook();
  const years = [...new Set(lines.flatMap((l) => l.series.map(([y]) => y)))].filter((y) => !from || y >= from).sort((a, b) => a - b);
  if (years.length < 2) return null;
  const data = years.map((y) => {
    const row: Record<string, string | number | null> = { year: String(y) };
    for (const l of lines) {
      const v = at(l.series, y) ?? null;
      row[`${l.key}A`] = y < split ? v : null;
      row[`${l.key}P`] = y >= split - 1 ? v : null;
    }
    return row;
  });
  const lastYear = years[years.length - 1];
  const nameOf = (k: string) => {
    const l = lines.find((x) => k.startsWith(x.key));
    return `${l?.label ?? k}${k.endsWith("P") ? ", projected" : ""}`;
  };
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart aria-label={`${lines.map((l) => l.label).join(", ")}, ${years[0]} to ${lastYear}. Projections from ${split}; the latest figures are in the legend below.`} data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={look.grid} vertical={false} />
          <XAxis dataKey="year" {...axis(look)} minTickGap={18} />
          <YAxis {...axis(look)} width={44} tickFormatter={(v: number) => (tick ?? fmt)(v)} />
          {lastYear >= split && <ReferenceArea x1={String(split)} x2={String(lastYear)} fill={look.ahead} fillOpacity={1} ifOverflow="visible" />}
          <ReferenceLine y={0} stroke={look.grid} />
          <Tooltip {...look.tooltip} formatter={(v: number, k: string) => [fmt(v), nameOf(k)]} />
          {lines.flatMap((l) => [
            <Line key={`${l.key}A`} type="monotone" dataKey={`${l.key}A`} stroke={l.color} strokeWidth={2} dot={false} isAnimationActive={false} />,
            <Line key={`${l.key}P`} type="monotone" dataKey={`${l.key}P`} stroke={l.color} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />,
          ])}
        </LineChart>
      </ResponsiveContainer>
      <CsvButton
        className="mt-1"
        name={lines.map((l) => l.label).join(", ")}
        header={["series", "year", "figure", "number", "estimate or projection"]}
        rows={lines.flatMap((l) => l.series.filter(([y]) => !from || y >= from).map(([y, v]) => [l.label, y, fmt(v), v, y < split ? "estimate" : "projection"]))}
      />
    </div>
  );
}

/** A row of a ranked list: a flag and a name, a bar in the row's own colour, and its figure in ink. */
function RankRow({ name, code, value, top, text, sub, color, min = 0 }: { name: string; code: string | null; value: number; top: number; text: string; sub?: string; color: string; min?: number }) {
  const { head, muted, track } = useLook();
  const width = top === min ? 0 : ((value - min) / (top - min)) * 100;
  return (
    <li className="grid grid-cols-[minmax(6.5rem,10rem)_1fr_auto] items-center gap-x-3">
      <span className="flex items-center gap-2 min-w-0">
        {code ? <img src={flagUrl(code)} alt="" width={18} height={13} loading="lazy" className="rounded-[2px] shrink-0" /> : <span className="w-[18px] shrink-0" />}
        <span className="block text-[11px] font-sans truncate" style={{ color: head }} title={name}>
          {name}
        </span>
      </span>
      <span className="h-2.5 rounded-full overflow-hidden" style={{ background: track }} aria-hidden>
        <span className="block h-full rounded-full" style={{ width: `${Math.max(1.5, Math.min(100, width))}%`, background: color }} />
      </span>
      <span className="text-right">
        <span className="text-[11px] font-mono font-bold tabular-nums" style={{ color: head }}>
          {text}
        </span>
        {sub && (
          <span className="text-[10px] font-mono tabular-nums" style={{ color: muted }}>
            {" "}
            {sub}
          </span>
        )}
      </span>
    </li>
  );
}

// ── One economy ────────────────────────────────────────────────────────────

const COUNTRY_OPTIONS = OUTLOOK_COUNTRIES.map((c) => ({ value: c.iso3, label: c.name }));

/** One economy's outlook, picked from every economy the World Bank covers: its figures for this year and the last projected, and each series as a line. */
function CountryOutlookCard() {
  const { head, muted } = useLook();
  const [iso3, setIso3] = useState("USA");
  const c: CountryOutlook = OUTLOOK_COUNTRIES.find((x) => x.iso3 === iso3) ?? OUTLOOK_COUNTRIES[0];
  const first = WEO.firstProjected;
  const end = WEO.lastYear;
  /* An axis label for an amount in billions: short enough to fit beside a small chart. */
  const shortUsd = (v: number) => (v === 0 ? "$0" : v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}T` : v >= 1 ? `$${Math.round(v)}B` : `$${Math.round(v * 1000)}M`);
  const charts: { key: keyof CountryOutlook; label: string; color: string; fmt: (v: number) => string; tick?: (v: number) => string }[] = [
    { key: "gdp", label: "GDP, current US$", color: SERIES.world, fmt: (v) => usdFromBillions(v), tick: shortUsd },
    { key: "growth", label: "Real GDP growth", color: "#10b981", fmt: (v) => pct(v) },
    { key: "inflation", label: "Inflation", color: "#f59e0b", fmt: (v) => pct(v) },
    { key: "debt", label: "Government debt, % of GDP", color: "#ef4444", fmt: (v) => pct(v) },
    { key: "unemployment", label: "Unemployment", color: "#8b5cf6", fmt: (v) => pct(v) },
  ];
  const have = charts.filter((ch) => Array.isArray(c[ch.key]) && (c[ch.key] as Point[]).length > 1);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold font-sans flex items-center gap-2" style={{ color: head }}>
            {c.code && <img src={flagUrl(c.code)} alt="" width={20} height={14} className="rounded-[2px]" />}
            {c.name}: how it stands, and what is projected
          </h3>
          <p className="text-[10px] font-mono uppercase tracking-widest mt-1" style={{ color: muted }}>
            On record to {first - 1}, projections {first}–{end} where one is published
          </p>
        </div>
        <StyledSelect value={iso3} onValueChange={setIso3} ariaLabel="Choose an economy" options={COUNTRY_OPTIONS} triggerClassName="chip-selected px-3 py-1.5 rounded-full font-medium" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-4">
        {have.map((ch) => {
          const s = c[ch.key] as Point[];
          const year = at(s, first) !== undefined ? first : last(s)[0];
          const now = at(s, year);
          const [thenYear, then] = last(s);
          return (
            <div key={ch.key} className="modal-tile rounded-xl px-3 py-2.5">
              <p className="text-[10px] font-sans uppercase tracking-wider leading-snug" style={{ color: muted }}>
                {ch.label}
              </p>
              <p className="text-base font-bold font-mono leading-tight mt-0.5" style={{ color: head }}>
                {figureText(now !== undefined ? ch.fmt(now) : "—")}
              </p>
              <p className="text-[10px] font-mono" style={{ color: muted }}>
                {thenYear > year ? `${year} → ${ch.fmt(then)} in ${thenYear}` : year}
              </p>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        {have.map((ch) => (
          <div key={ch.key} className="min-w-0">
            <p className="text-[11px] font-semibold font-sans mb-1" style={{ color: head }}>
              {ch.label}
            </p>
            <OutlookLines lines={[{ key: "v", label: ch.label, color: ch.color, series: c[ch.key] as Point[] }]} split={first} fmt={ch.fmt} tick={ch.tick} height={150} />
          </div>
        ))}
      </div>
      {have.length < charts.length && (
        <Note>
          No {charts.filter((ch) => !have.includes(ch)).map((ch) => ch.label.toLowerCase()).join(" or ")} series is published openly for {c.name}, so none is shown.
        </Note>
      )}
      <SourceLink sources={outlookSources([c], ["gdp", "growth", "inflation", "debt", "unemployment"])} className="mt-3" />
    </Card>
  );
}

// ── Trends ─────────────────────────────────────────────────────────────────

/**
 * The measures the Trends section follows, by the part of the world they
 * describe. Each is a world series in worldview.ts, with its own source.
 */

/** A trend's world series: one of the Worldview page's, or one of the two trendDetails.ts builds for this page. */
const figureOf = (id: string): WorldIndicator | undefined => WORLD[id] ?? TREND_EXTRAS[id];

const usdShort = (v: number) => (v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : `$${Math.round(v / 1e6).toLocaleString("en-US")}M`);
/** A value of a breakdown, printed as its table says: as the figure itself is, or as a percentage, a count or dollars. */
const printAs = (ind: WorldIndicator, as: DetailAs, v: number) =>
  as === "figure"
    ? fmtWorld(ind, v)
    : as === "pct"
      ? `${v.toFixed(1)}%`
      : as === "usd"
        ? usdShort(v)
        : as === "usdPerKg"
          ? `$${v.toLocaleString("en-US")}/kg`
          : as === "twh"
            ? `${v.toLocaleString("en-US")} TWh`
            : v.toLocaleString("en-US");
const shareText = (part: number, total: number) => {
  const p = (100 * part) / total;
  return p > 0 && p < 0.1 ? "under 0.1%" : `${p.toFixed(p < 10 ? 1 : 0)}%`;
};
/** Tables whose rows are parts of a total that is not the world figure on the card. */
const OF_THE_TOTAL = new Set(["types", "investment", "origins", "hosts", "people", "who-launchers"]);

/**
 * A trend's breakdowns for its window: its make-up by kind, where
 * worldview.ts has it, then the tables build-trend-details.cjs wrote - by
 * region, income group and country, by type, and the investment behind it.
 * A row says its share of the total where its table has one, and its reading
 * ten years before where the source has that.
 */
function tablesOf(ind: WorldIndicator): StatTable[] {
  const out: StatTable[] = [];
  if (ind.breakdown?.length) {
    const shares = ind.breakdownUnit === "%";
    const [, total] = last(ind.series);
    // Parts that add up to the figure are given their share of it; kinds counted apart from it are not.
    const parts = ind.breakdown.filter(([label]) => !label.startsWith("Also: "));
    const whole = !shares && Math.abs(parts.reduce((t, [, v]) => t + v, 0) - total) <= Math.abs(total) * 0.005;
    out.push({
      key: "kinds",
      title: shares ? "By source" : "By kind",
      kicker: `${shares ? "Share of the whole" : ind.unit} · ${ind.breakdownYear}`,
      rows: ind.breakdown
        .filter(([, v]) => v > 0)
        .map(([label, v]) => {
          const apart = label.startsWith("Also: ");
          return {
            name: apart ? label.slice(6, 7).toUpperCase() + label.slice(7) : label,
            value: v,
            text: shares ? `${v.toFixed(1)}%` : fmtWorld(ind, v),
            note: apart ? "counted apart from the figure" : whole ? `${shareText(v, total)} of the total` : undefined,
          };
        }),
      source: ind.source,
    });
  }
  for (const t of TREND_DETAILS[ind.id]?.tables ?? []) {
    const of = OF_THE_TOTAL.has(t.key) ? "of the total" : "of the world's";
    out.push({
      key: t.key,
      title: t.title,
      kicker: t.kicker,
      rows: t.rows.map((r) => ({
        name: r.n,
        value: r.v,
        text: printAs(ind, t.as, r.v),
        code: r.c,
        note: [t.kind === "share" && t.total ? `${shareText(r.v, t.total)} ${of}` : "", r.was ? `${printAs(ind, t.as, r.was[1])} in ${r.was[0]}` : "", r.d ?? ""].filter(Boolean).join(" · ") || undefined,
      })),
      note: t.note,
      source: t.source,
      // The tables of names - launch providers, model makers, institutions, companies, funders - have their own heading.
      section: t.key.startsWith("who-") ? "who" : undefined,
    });
  }
  return out;
}

/** A world series' latest reading as a line for another card's window. */
function relatedFact(id: string, beside: string[]): StatFact | null {
  const ind = figureOf(id);
  if (!ind || !ind.series.length) return null;
  const [year, v] = last(ind.series);
  // Two figures of a group can share a name (military spending, in dollars and as a share of GDP): the unit tells them apart.
  const twin = beside.some((x) => x !== id && figureOf(x)?.label === ind.label);
  return { label: twin ? `${ind.label}, ${ind.unit}` : ind.label, value: fmtWorld(ind, v), sub: twin ? `${year}` : `${ind.unit} · ${year}` };
}

/**
 * A world series as a card: its latest reading, its move on about ten years
 * before in its own terms, what it measures, and its line. Its window adds
 * what it measures and why it matters, its move over the whole series, its
 * breakdowns, and the other figures of its group.
 */
function trendCard(id: string, color: string, group: string, beside: string[]): StatCardData | null {
  const ind = figureOf(id);
  if (!ind || ind.series.length < 2) return null;
  const [year, v] = last(ind.series);
  const prev = decadeBefore(ind.series);
  const diff = prev ? v - prev[1] : 0;
  const flat = Math.abs(diff) < 10 ** -ind.dp / 2;
  const change = !prev
    ? null
    : splitChange(
        flat
          ? `level with ${prev[0]}`
          : ind.format === "pct"
            ? `${signed(diff, ind.dp)} points since ${prev[0]}`
            : `${signed((100 * diff) / prev[1], Math.abs((100 * diff) / prev[1]) < 10 ? 1 : 0)}% since ${prev[0]}`,
        flat ? "flat" : diff > 0 ? "up" : "down",
        // Better or worse only where the series itself says which way is which.
        flat || ind.upIsGood === null ? null : diff > 0 === ind.upIsGood ? "better" : "worse",
      );
  const detail = TREND_DETAILS[id];
  const explain = EXPLAIN[id] ?? TREND_EXPLAIN[id];
  const [y0, v0] = ind.series[0];
  const moved = v - v0;
  const moreFacts: StatFact[] = [
    ...(change ? [{ label: "Change in ten years", value: change.chip, sub: change.caption }] : []),
    ...(ind.series.length > 2 && Math.abs(moved) >= 10 ** -ind.dp / 2 && (ind.format === "pct" || v0 !== 0)
      ? [{ label: `Change since ${y0}`, value: ind.format === "pct" ? `${signed(moved, ind.dp)} pts` : `${signed((100 * moved) / Math.abs(v0), Math.abs((100 * moved) / v0) < 10 ? 1 : 0)}%`, sub: `from ${fmtWorld(ind, v0)}` }]
      : []),
    ...(detail?.facts ?? []).map((f) => ({ label: f.label, value: printAs(ind, f.as, f.v), sub: f.sub })),
  ];
  const related = beside.filter((x) => x !== id).flatMap((x) => relatedFact(x, beside) ?? []);
  return {
    label: ind.label,
    value: fmtWorld(ind, v),
    sub: `${ind.unit} · ${year}`,
    change,
    about: ind.note,
    series: ind.series,
    color,
    fmt: (x) => fmtWorld(ind, x),
    source: ind.source,
    what: explain?.what,
    why: explain?.why,
    moreFacts,
    tables: tablesOf(ind),
    briefs: TREND_BRIEFS[id],
    related: { title: `Beside it · ${group.toLowerCase()}`, rows: related },
    notes: detail?.notes,
  };
}

/** Every trend as its card's data, by group: what the cards and the explorer are both drawn from. Built once - nothing in it changes. */
const TREND_CARDS: StatGroup[] = TREND_GROUPS.map((g) => ({ title: g.title, color: g.color, items: g.ids.flatMap((id) => trendCard(id, g.color, g.title, g.ids) ?? []) }));
/** The groups whose row of cards was taken off the page, as asked: their figures are in the page's explorer, and their charts stay. */
const NO_CARDS = new Set(["trend-technology", "trend-research", "trend-industry"]);
/** The same kind of card for each series an industry is followed by: what the Industries tab of the Dashboard's explorer lists. */
const INDUSTRY_CARDS: StatGroup[] = INDUSTRY_GROUPS.map((g) => ({ title: g.title, color: g.color, items: g.ids.flatMap((id) => trendCard(id, g.color, g.title, g.ids) ?? []) }));
if (import.meta.env.DEV && INDUSTRY_CARDS.reduce((n, g) => n + g.items.length, 0) !== INDUSTRY_FIGURES) console.warn(`trendGroups.ts says ${INDUSTRY_FIGURES} industry figures; the Trends page builds ${INDUSTRY_CARDS.reduce((n, g) => n + g.items.length, 0)}.`);

/**
 * The world population chart, explained under it: the milestones on the
 * line, what the solid and dashed parts are, how the UN makes the
 * projection, what it shows and what it rests on. Every number is read off
 * the UN's series in projections.ts; the account of the method is the UN's
 * own, from World Population Prospects' methodology.
 */
function PopulationExplained() {
  const pop = WORLD_POP.population;
  const now = at(pop, THIS_YEAR) ?? 0;
  const end = at(pop, 2100) ?? 0;
  const [peakYear, peak] = POP_PEAK;
  /** The first year from now in which the projection is at or past a number. */
  const passes = (n: number) => pop.find(([y, v]) => y >= THIS_YEAR && v >= n)?.[0];
  const marks = [
    { label: `Now · ${THIS_YEAR}`, value: people(now), sub: "on the UN's medium variant" },
    ...[9e9, 10e9].flatMap((n) => {
      const y = passes(n);
      return y ? [{ label: `Passes ${n / 1e9} billion`, value: String(y), sub: `${y - THIS_YEAR} years from now` }] : [];
    }),
    { label: "Peaks", value: String(peakYear), sub: `at ${people(peak)}` },
    { label: "By 2100", value: people(end), sub: `${people(peak - end)} below the peak` },
  ];
  return (
    <div className="mt-5 pt-4 border-t border-border/40">
      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-2">The projection, explained</p>
      <dl className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {marks.map((m) => (
          <div key={m.label} className="modal-tile rounded-xl px-3 py-2.5 min-w-0">
            <dt className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground leading-snug">{m.label}</dt>
            <dd className="text-base font-bold font-mono text-foreground leading-tight mt-1">{figureText(m.value)}</dd>
            <dd className="text-[10px] font-sans text-muted-foreground leading-snug mt-0.5">{m.sub}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ── Renewable power ────────────────────────────────────────────────────────

/**
 * The colours of the kinds of power, the same wherever a kind appears. Each
 * chart's set was run through the palette validator in the order it is
 * drawn, on the light and the dark surface; every line is also named in a
 * legend with its figure, so nothing is told by colour alone.
 */
const POWER = {
  solar: "#d97706",
  hydro: "#2563eb",
  wind: "#0d9488",
  other: "#c026d3",
  bioenergy: "#65a30d",
  geothermal: "#7c3aed",
  csp: "#b45309",
  offshore: "#c026d3",
  marine: "#0e7490",
  fossil: "#64748b",
};
const KIND_COLOR: Record<string, string> = {
  solarPv: POWER.solar,
  onshoreWind: POWER.wind,
  offshoreWind: POWER.offshore,
  hydro: POWER.hydro,
  bioenergy: POWER.bioenergy,
  geothermal: POWER.geothermal,
  csp: POWER.csp,
  marine: POWER.marine,
};

const twh = (v: number) => `${Math.round(v).toLocaleString("en-US")} TWh`;
const gw = (v: number) => `${v >= 100 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? v.toFixed(1) : v.toFixed(2)} GW`;
const cents = (v: number) => `${(v * 100).toFixed(1)}¢`;
const usdBn = (v: number) => `$${v >= 100 ? Math.round(v) : v.toFixed(1)}bn`;
const lastPoint = (p: YearValue[]) => p[p.length - 1];
/** The reading ten years before a series' latest, where it has that year. */
const decadeAgo = (p: YearValue[]) => p.find(([y]) => y === lastPoint(p)[0] - 10);
/** "+63% since 2015" - or "×11 since 2015" where it has more than doubled - as a card's chip; a fall where falling is the point (a price) is for the better. */
function decadeChange(p: YearValue[], fallIsGood = false) {
  const was = decadeAgo(p);
  if (!was || was[1] === 0) return null;
  const move = (100 * (lastPoint(p)[1] - was[1])) / was[1];
  const ratio = lastPoint(p)[1] / was[1];
  const amount = ratio >= 2 ? `×${ratio >= 100 ? Math.round(ratio).toLocaleString("en-US") : ratio.toFixed(ratio >= 10 ? 0 : 1)}` : `${signed(move, Math.abs(move) < 10 ? 1 : 0)}%`;
  return splitChange(`${amount} since ${was[0]}`, move > 0 ? "up" : "down", move > 0 === !fallIsGood ? "better" : "worse");
}
/** A ranking as a table for a card's window: each country with its share of the world's. */
const leadersTable = (key: string, title: string, l: Leaders, fmt: (v: number) => string): StatTable => ({
  key,
  title,
  kicker: `Of ${l.countries} countries with a figure · ${l.year}`,
  rows: l.rows.map((r) => ({ name: r.n, code: r.c, value: r.v, text: fmt(r.v), note: `${shareText(r.v, l.total)} of the world's` })),
  source: l.source,
});

/** Several series against the years, a line each, named in the hover box. */
function MultiLine({ data, lines, fmt, tick, label, height = 250 }: { data: Record<string, number | string | null>[]; lines: { key: string; label: string; color: string }[]; fmt: (v: number) => string; tick?: (v: number) => string; label: string; height?: number }) {
  const look = useLook();
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart aria-label={label} data={data} margin={{ top: 6, right: 18, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={look.grid} vertical={false} />
          <XAxis dataKey="year" {...axis(look)} minTickGap={18} />
          <YAxis {...axis(look)} width={50} tickFormatter={(v: number) => (tick ?? fmt)(v)} />
          <Tooltip {...look.tooltip} formatter={(v: number, k: string) => [fmt(v), lines.find((l) => l.key === k)?.label ?? k]} />
          {lines.map((l) => (
            <Line key={l.key} type="monotone" dataKey={l.key} stroke={l.color} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <CsvButton
        className="mt-1"
        name={label}
        header={["series", "year", "figure", "number"]}
        rows={lines.flatMap((l) => data.flatMap((d) => (typeof d[l.key] === "number" ? [[l.label, d.year, fmt(d[l.key] as number), d[l.key]]] : [])))}
      />
    </div>
  );
}

/** A ranking of countries or organisations as bars in one colour, each with its figure and what it is a share of. */
function LeaderList({ label, rows, color }: { label: string; rows: { name: string; code?: string; value: number; text: string; sub?: string }[]; color: string }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  return (
    <>
    <CsvButton className="mb-1" name={label} header={["rank", "name", "code", "figure", "number", "of"]} rows={rows.map((r, i) => [i + 1, r.name, r.code, r.text, r.value, r.sub])} />
    <ul className="flex flex-col gap-2.5" aria-label={label}>
      {rows.map((r) => (
        <RankRow key={r.name} name={r.name} code={r.code ?? null} value={r.value} top={top} text={r.text} sub={r.sub} color={color} />
      ))}
    </ul>
    </>
  );
}

/**
 * The generation chart, explained under it: each source's latest figure and
 * its move in ten years, what the lines are, what they show, why sun and
 * wind have risen, and how the five stand against all electricity. Every
 * number is read off Ember's series or IRENA's costs in renewables.ts; a
 * multiple or a percentage between two years is worked out from the two.
 */
function GenerationExplained({ lines }: { lines: readonly { key: "solar" | "hydro" | "wind" | "other" | "bioenergy"; label: string; color: string }[] }) {
  const gen = RENEWABLE_GENERATION;
  const now = gen[gen.length - 1];
  const then = gen.find((r) => r.year === now.year - 10);
  /** "×12.3" where it has more than doubled, a percentage otherwise. */
  const moved = (a: number, b: number) => (a > 0 && b / a >= 2 ? `×${(b / a).toFixed(b / a >= 10 ? 0 : 1)}` : `${signed((100 * (b - a)) / (a || 1), 0)}%`);
  return (
    <div className="mt-5 pt-4 border-t border-border/40">
      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-2">The chart, explained</p>
      <dl className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {lines.map((l) => (
          <div key={l.key} className="modal-tile rounded-xl px-3 py-2.5 min-w-0">
            <dt className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground leading-snug flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: l.color }} aria-hidden />
              {l.label}
            </dt>
            <dd className="text-base font-bold font-mono text-foreground leading-tight mt-1">{figureText(Math.round(now[l.key]).toLocaleString("en-US"))}</dd>
            <dd className="text-[10px] font-sans text-muted-foreground leading-snug mt-0.5">
              TWh in {now.year}
              {then ? ` · ${moved(then[l.key], now[l.key])} on ${then.year}` : ""}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Renewable power: what each kind generates, how much of each is installed,
 * what each has come to cost, what is invested, what the U.S. EIA projects,
 * and the countries and companies that lead. Every figure is from
 * renewables.ts (build-renewables.cjs) or, for the companies and funders,
 * trendDetails.ts.
 */
function RenewablesSection() {
  const look = useLook();
  const { head, muted, track } = look;
  const gen = RENEWABLE_GENERATION;
  const now = gen[gen.length - 1];
  const genLines = [
    { key: "solar", label: "Solar", color: POWER.solar },
    { key: "hydro", label: "Hydropower", color: POWER.hydro },
    { key: "wind", label: "Wind", color: POWER.wind },
    { key: "other", label: "Geothermal and other", color: POWER.other },
    { key: "bioenergy", label: "Bioenergy", color: POWER.bioenergy },
  ] as const;

  const costLines = RENEWABLE_COSTS.map((c) => ({ key: c.key, label: c.name, color: KIND_COLOR[c.key] }));
  const costYears = [...new Set(RENEWABLE_COSTS.flatMap((c) => c.series.map(([y]) => y)))].sort((a, b) => a - b);
  const costData = costYears.map((y) => ({ year: String(y), ...Object.fromEntries(RENEWABLE_COSTS.map((c) => [c.key, c.series.find(([x]) => x === y)?.[1] ?? null])) }));

  const invKeys = [
    { key: "solar", label: "Solar", color: POWER.solar },
    { key: "wind", label: "Wind", color: POWER.wind },
    { key: "biofuels", label: "Biofuels", color: POWER.other },
    { key: "biomass", label: "Biomass and waste", color: POWER.bioenergy },
    { key: "other", label: "Small hydropower, geothermal and marine", color: POWER.geothermal },
  ] as const;
  const inv = RENEWABLE_INVESTMENT;
  const invLast = inv[inv.length - 1];
  const invTotal = (r: (typeof inv)[number]) => invKeys.reduce((t, k) => t + r[k.key], 0);

  const modules = SOLAR_MODULE_PRICE.series;
  const cells = BATTERY_CELL_PRICE.series;
  const fall = (p: YearValue[]) => `${signed((100 * (lastPoint(p)[1] - p[0][1])) / p[0][1], 1)}%`;
  const finance = CLEAN_ENERGY_FINANCE;
  const breakthroughs: StatCardData[] = [
    {
      label: "Price of a solar module",
      value: `$${lastPoint(modules)[1].toFixed(2)} a watt`,
      sub: `constant 2025 US$ · ${lastPoint(modules)[0]}`,
      change: decadeChange(modules, true),
      about: "The average price of the panels themselves. Global estimates to 2009, European market benchmarks from 2010.",
      series: modules,
      color: POWER.solar,
      fmt: (v) => `$${v >= 10 ? v.toFixed(0) : v.toFixed(2)}`,
      facts: [
        { label: `In ${modules[0][0]}`, value: `$${modules[0][1].toFixed(2)}`, sub: "a watt" },
        { label: `Change since ${modules[0][0]}`, value: fall(modules), sub: "worked out here" },
        { label: "Ten years before", value: `$${(decadeAgo(modules)?.[1] ?? 0).toFixed(2)}`, sub: `${decadeAgo(modules)?.[0] ?? ""}` },
      ],
      source: SOLAR_MODULE_PRICE.source,
    },
    {
      label: "Price of a battery cell",
      value: `$${lastPoint(cells)[1]} a kWh`,
      sub: `lithium-ion · constant 2024 US$ · ${lastPoint(cells)[0]}`,
      change: decadeChange(cells, true),
      about: "A representative price of lithium-ion cells across the main chemistries: what storing electricity costs to build.",
      series: cells,
      color: POWER.geothermal,
      fmt: (v) => `$${Math.round(v).toLocaleString("en-US")}`,
      facts: [
        { label: `In ${cells[0][0]}`, value: `$${cells[0][1].toLocaleString("en-US")}`, sub: "a kWh" },
        { label: `Change since ${cells[0][0]}`, value: fall(cells), sub: "worked out here" },
        { label: "Ten years before", value: `$${(decadeAgo(cells)?.[1] ?? 0).toLocaleString("en-US")}`, sub: `${decadeAgo(cells)?.[0] ?? ""}` },
      ],
      source: BATTERY_CELL_PRICE.source,
    },
    {
      label: "Public finance for clean energy",
      value: usdBn(lastPoint(finance.series)[1]),
      sub: `to developing countries · ${lastPoint(finance.series)[0]}`,
      change: decadeChange(finance.series),
      about: "International public finance to developing countries for clean energy research and development and for renewable power, at constant prices.",
      series: finance.series,
      color: POWER.wind,
      fmt: usdBn,
      tables: [leadersTable("recipients", "Who received most", finance, usdBn)],
      source: finance.source,
    },
  ];


  const out = RENEWABLE_OUTLOOK;
  const OUTLOOK_NAME: Record<string, [string, string]> = {
    solar: ["Solar", POWER.solar],
    wind: ["Wind", POWER.wind],
    hydro: ["Hydropower", POWER.hydro],
    other: ["Other renewables", POWER.other],
    nuclear: ["Nuclear", POWER.fossil],
    gas: ["Natural gas", POWER.fossil],
    coal: ["Coal", POWER.fossil],
  };
  const outTop = Math.max(...out.generation.map((g) => g.high));
  const battery = out.capacity.find((r) => r.key === "battery");
  const solarCap = out.capacity.find((r) => r.key === "solar");
  const whoOf = (key: string) => TREND_DETAILS.renewableElectricity?.tables.find((t) => t.key === key);
  const companies = whoOf("who-companies");
  const funders = whoOf("who-funders");

  return (
    <section id="renewables" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="renewables-title">
      <SectionHead icon={<Leaf size={18} weight="fill" />} color="#10b981" title="Renewables" kicker="The kinds of renewable power: what each makes, what it costs, what is invested, what is projected, and who leads" />
      <h2 id="renewables-title" className="sr-only">
        Renewables
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHead title="Electricity from each renewable source" kicker={`TWh generated in the world a year · Ember · ${gen[0].year}–${now.year}`} />
          <MultiLine
            data={gen.map((r) => ({ ...r, year: String(r.year) }))}
            lines={[...genLines]}
            fmt={twh}
            tick={(v) => `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k`}
            height={270}
            label={`Electricity generated from renewable sources, ${gen[0].year} to ${now.year}. In ${now.year}: ${genLines.map((l) => `${l.label} ${twh(now[l.key])}`).join(", ")}.`}
          />
          <Legend items={genLines.map((l) => ({ color: l.color, label: `${l.label}, ${now.year}`, value: `${twh(now[l.key])} · ${shareText(now[l.key], WORLD_GENERATION.twh)}` }))} />
          <GenerationExplained lines={genLines} />
          <SourceLink sources={[RENEWABLE_GENERATION_SOURCE, RENEWABLE_COSTS_SOURCE]} className="mt-3" />
        </Card>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
          {breakthroughs.map((b) => (
            <StatCard key={b.label} s={b} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="What a kilowatt-hour costs from a new plant" kicker={`Levelised cost, US cents at 2025 prices · IRENA · ${costYears[0]}–${costYears[costYears.length - 1]}`} />
          <MultiLine
            data={costData}
            lines={costLines}
            fmt={cents}
            tick={(v) => `${Math.round(v * 100)}¢`}
            label={`The levelised cost of electricity from new renewable plants, ${costYears[0]} to ${costYears[costYears.length - 1]}: ${RENEWABLE_COSTS.map((c) => `${c.name} from ${cents(c.series[0][1])} to ${cents(lastPoint(c.series)[1])}`).join("; ")}.`}
          />
          <Legend items={RENEWABLE_COSTS.map((c) => ({ color: KIND_COLOR[c.key], label: c.name, value: `${cents(c.series[0][1])} → ${cents(lastPoint(c.series)[1])}` }))} />
          <Note>
            The cost of building and running a plant spread over all the electricity it makes in its life, averaged over the plants that came into service in the year. Each figure is the
            cost in {costYears[0]}, then in {costYears[costYears.length - 1]}.
          </Note>
          <SourceLink sources={[RENEWABLE_COSTS_SOURCE]} className="mt-3" />
        </Card>
        <Card>
          <CardHead title={`Projected: the world's electricity in ${out.year}`} kicker={`TWh a year by type · U.S. EIA, International Energy Outlook 2023 · ${out.base} and ${out.year}`} />
          <ul className="flex flex-col gap-3" aria-label={`Electricity generation by type in ${out.base} and as projected for ${out.year}`}>
            {out.generation.map((g) => {
              const [name, color] = OUTLOOK_NAME[g.key];
              return (
                <li key={g.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-semibold font-sans" style={{ color: head }}>
                      {name}
                    </span>
                    <span className="text-[11px] font-mono" style={{ color: head }}>
                      {Math.round(g.base).toLocaleString("en-US")} <span style={{ color: muted }}>→</span> <span className="font-bold">{twh(g.ref)}</span>
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full mt-1" style={{ background: track }} aria-hidden>
                    {/* The projection, paler and behind; the year it starts from, solid; the reach of EIA's cases as a line. */}
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(100 * g.ref) / outTop}%`, background: color, opacity: 0.35 }} />
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(100 * g.base) / outTop}%`, background: color }} />
                    <span className="absolute top-1/2 h-0.5 -translate-y-1/2" style={{ left: `${(100 * g.low) / outTop}%`, width: `${(100 * (g.high - g.low)) / outTop}%`, background: head }} />
                  </div>
                  <p className="text-[9px] font-mono mt-0.5" style={{ color: muted }}>
                    {g.ref >= g.base ? `×${(g.ref / g.base).toFixed(1)}` : `${signed((100 * (g.ref - g.base)) / g.base, 0)}%`} on {out.base} · {Math.round(g.low).toLocaleString("en-US")}–{Math.round(g.high).toLocaleString("en-US")} across EIA's seven cases
                  </p>
                </li>
              );
            })}
          </ul>
          <Legend
            items={[
              { color: POWER.solar, label: `Generated in ${out.base}` },
              { color: `${POWER.solar}59`, label: `Projected for ${out.year}, Reference case` },
              { color: head, label: "Lowest to highest of the seven cases" },
            ]}
          />
          <Note>
            EIA's Reference case assumes the laws and policies in place when it was made, and its six other cases vary economic growth, oil prices and the cost of zero-carbon technology. It gives no
            likelihood to any of them, and nor does this page. This is its 2023 edition, the latest it has published.
            {battery && solarCap ? ` On the same projection battery storage grows from ${gw(battery.base)} to ${gw(battery.ref)} (${Math.round(battery.low)}–${Math.round(battery.high).toLocaleString("en-US")}), and solar capacity from ${gw(solarCap.base)} to ${gw(solarCap.ref)}.` : ""}
          </Note>
          <SourceLink sources={[out.source]} className="mt-3" />
        </Card>
      </div>

      {/* The energy panel of the Trends & Projections desk, kept when the desk was removed: the same projection to the
          figure, for what is generated and for what is installed, with the lowest and highest of EIA's cases. */}
      <EnergyOutlook id="energy-outlook" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="What was invested, by technology" kicker={`New investment in renewable power, US$ billions a year · ${inv[0].year}–${invLast.year}`} />
          <div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart aria-label={`New investment in renewable power by technology, ${inv[0].year} to ${invLast.year}. In ${invLast.year}: ${invKeys.map((k) => `${k.label} ${usdBn(invLast[k.key])}`).join(", ")}.`} data={inv.map((r) => ({ ...r, year: String(r.year) }))} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                <defs>
                  {invKeys.map((k) => k.color).map((c, i) => (
                    <linearGradient key={i} id={`tg-inv-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={c} stopOpacity={1} />
                      <stop offset="100%" stopColor={c} stopOpacity={0.5} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke={look.grid} vertical={false} />
                <XAxis dataKey="year" {...axis(look)} minTickGap={12} />
                <YAxis {...axis(look)} width={50} tickFormatter={(v: number) => `$${v}bn`} />
                <Tooltip {...look.tooltip} cursor={{ fill: look.grid }} formatter={(v: number, k: string) => [usdBn(v), invKeys.find((x) => x.key === k)?.label ?? k]} />
                {invKeys.map((k, i) => (
                  <Bar key={k.key} dataKey={k.key} stackId="inv" fill={`url(#tg-inv-${i})`} stroke={look.card.background} strokeWidth={1} maxBarSize={22} radius={i === invKeys.length - 1 ? [6, 6, 0, 0] : 0} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
            <CsvButton className="mt-1" name="New investment in renewable power, by technology" header={["year", "technology", "figure", "US$ billion"]} rows={inv.flatMap((r) => invKeys.map((k) => [r.year, k.label, usdBn(r[k.key] as number), r[k.key] as number]))} />
          </div>
          <Legend items={invKeys.map((k) => ({ color: k.color, label: `${k.label}, ${invLast.year}`, value: `${usdBn(invLast[k.key])} · ${shareText(invLast[k.key], invTotal(invLast))}` }))} />
          <Note>
            {usdBn(invTotal(invLast))} in {invLast.year}, against {usdBn(invTotal(inv[0]))} in {inv[0].year}; a share is of the technologies shown, added together here. {invLast.year} is the last year this source's
            file holds, and this page has found no later open series by technology. Of hydropower it counts small plants only.
          </Note>
          <SourceLink sources={[RENEWABLE_INVESTMENT_SOURCE]} className="mt-3" />
        </Card>
        <Card>
          <CardHead title="The countries that generate most" kicker={`TWh from the sun and from the wind · Ember · ${RENEWABLE_GENERATORS.solar.year}`} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            {(
              [
                ["Solar", RENEWABLE_GENERATORS.solar, POWER.solar],
                ["Wind", RENEWABLE_GENERATORS.wind, POWER.wind],
              ] as const
            ).map(([name, l, color]) => (
              <div key={name}>
                <p className="text-[10px] font-mono uppercase tracking-widest mb-2.5" style={{ color: muted }}>
                  {name} · world {twh(l.total)}
                </p>
                <LeaderList label={`Countries generating the most ${name.toLowerCase()} electricity`} color={color} rows={l.rows.map((r) => ({ name: r.n, code: r.c, value: r.v, text: Math.round(r.v).toLocaleString("en-US"), sub: shareText(r.v, l.total) }))} />
              </div>
            ))}
          </div>
          <Note>Each country's TWh, and its share of the world's from that source. The cards above give who has the most solar, wind and geothermal capacity installed.</Note>
          <SourceLink sources={[RENEWABLE_GENERATORS.solar.source, RENEWABLE_GENERATORS.wind.source]} className="mt-3" />
        </Card>
      </div>

      {(companies || funders) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[companies, funders].map(
            (t) =>
              t && (
                <Card key={t.key}>
                  <CardHead title={t.key === "who-companies" ? "The companies publishing most of the research" : "The funders named on most of the research"} kicker={t.kicker} />
                  <LeaderList label={t.title} color={t.key === "who-companies" ? POWER.solar : POWER.wind} rows={t.rows.map((r) => ({ name: r.n, code: r.c, value: r.v, text: r.v.toLocaleString("en-US") }))} />
                  {t.note && <Note>{t.note}</Note>}
                  <SourceLink sources={[t.source]} className="mt-3" />
                </Card>
              ),
          )}
        </div>
      )}
      <Note>
        What this section does not show, for want of an open source to read it from: investment by technology after {invLast.year}, makers of panels and turbines by what they ship, and a projection for each
        emerging kind - offshore wind, geothermal, marine - on its own. The companies above are named by the research they publish, which is what an open source counts. Figures retrieved {RENEWABLES_RETRIEVED}.
      </Note>
    </section>
  );
}

// ── Technology ─────────────────────────────────────────────────────────────

/**
 * The colours of a chart's series, in the order the palette validator passed
 * them on the light and the dark surface: a chart takes them from the first.
 * Every series is also named in a legend with its figure.
 */
const ORDERED = ["#d97706", "#2563eb", "#0d9488", "#c026d3", "#65a30d"];
const TECH_COLOR = "#8b5cf6";

/** A large count in words a card can hold: 58.2bn, 6.05bn, 77.6M. */
const big = (v: number) => (v >= 1e12 ? `${(v / 1e12).toFixed(2)}tn` : v >= 1e9 ? `${(v / 1e9).toFixed(v >= 1e10 ? 1 : 2)}bn` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.round(v).toLocaleString("en-US"));

/**
 * The take-up chart, explained under it: each line's latest reading and its
 * reading ten years before, what the lines count, what they show, how many
 * people that is, and the networks behind it. Every number is read off the
 * ITU's series in technology.ts.
 */
function TakeUpExplained({ lines }: { lines: readonly { key: "mobile" | "internet" | "broadband" | "landline"; label: string; color: string }[] }) {
  const rows = TECH_TAKE_UP;
  const now = rows[rows.length - 1];
  const then = rows.find((r) => r.year === now.year - 10);
  const v = (r: (typeof rows)[number] | undefined, k: (typeof lines)[number]["key"]) => r?.[k] ?? null;
  // The year mobile subscriptions passed landlines, the year landlines were most common, the year half the world was online.
  const mobilePast = rows.find((r) => r.mobile !== null && r.landline !== null && r.mobile > r.landline)?.year;
  const landlinePeak = rows.reduce((a, b) => ((b.landline ?? 0) > (a.landline ?? 0) ? b : a));
  const halfOnline = rows.find((r) => (r.internet ?? 0) >= 50)?.year;
  const online = PEOPLE_ONLINE;
  const [onlineYear, onlineNow] = lastPoint(online.series);
  const onlineThen = online.series.find(([y]) => y === onlineYear - 10);
  const g = (name: string) => MOBILE_COVERAGE.generations.find((x) => x.name === name)?.series;
  const g5 = g("5G");
  const g4 = g("4G");
  const points: { title: string; text: ReactNode }[] = [
    {
      title: "What the lines are",
      text: (
        <>
          Each line is a count for every 100 people in the world, from the International Telecommunication Union's figures. Mobile, broadband and landline are subscriptions, so a person with two SIM
          cards is counted twice - which is how mobile passes 100. Internet is people: those who used it at all in the last three months.
        </>
      ),
    },
    {
      title: "What it shows",
      text: (
        <>
          {mobilePast ? `Mobile subscriptions passed landlines in ${mobilePast}. ` : ""}Landlines were most common in {landlinePeak.year}, at {landlinePeak.landline} for every 100 people, and have fallen to{" "}
          {now.landline}.{halfOnline ? ` Half the world was online by ${halfOnline}; ` : " "}
          {now.internet} in every 100 are now{then ? `, against ${then.internet} in ${then.year}` : ""}. Fixed broadband, which needs a cable to the home, has spread far more slowly than the phone in the pocket.
        </>
      ),
    },
    {
      title: "How many people",
      text: (
        <>
          {big(onlineNow)} people used the internet in {onlineYear}
          {onlineThen ? `, against ${big(onlineThen[1])} in ${onlineThen[0]}` : ""}. In {online.year}, the latest year countries report, {online.rows[0].n} had {big(online.rows[0].v)} of them, {online.rows[1].n}{" "}
          {big(online.rows[1].v)} and {online.rows[2].n} {big(online.rows[2].v)}.
        </>
      ),
    },
    {
      title: "The networks behind it",
      text: (
        <>
          {g4 && g5
            ? `In ${lastPoint(g5)[0]}, ${lastPoint(g4)[1]}% of the world's people lived within range of a 4G network and ${lastPoint(g5)[1]}% within range of 5G, whether or not they had a phone to use it; 5G reached ${g5[0][1]}% in ${g5[0][0]}.`
            : ""}{" "}
          The cards below take up 5G and the other emerging kinds one by one.
        </>
      ),
    },
  ];
  return (
    <div className="mt-5 pt-4 border-t border-border/40">
      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-2">The chart, explained</p>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {lines.map((l) => (
          <div key={l.key} className="modal-tile rounded-xl px-3 py-2.5 min-w-0">
            <dt className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground leading-snug flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: l.color }} aria-hidden />
              {l.label}
            </dt>
            <dd className="text-base font-bold font-mono text-foreground leading-tight mt-1">{figureText(v(now, l.key))}</dd>
            <dd className="text-[10px] font-sans text-muted-foreground leading-snug mt-0.5">
              per 100 people in {now.year}
              {v(then, l.key) !== null ? ` · ${v(then, l.key)} in ${then?.year}` : ""}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
        {points.map((p) => (
          <div key={p.title} className="modal-tile rounded-xl p-3">
            <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">{p.title}</p>
            <p className="text-[12px] font-sans leading-relaxed text-foreground/90">{p.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Technology in charts: how far communication technology has spread, what
 * computing has come to do and cost, the emerging kinds as cards, where the
 * money for AI goes, the robots, and the countries and companies behind them.
 * Every figure is from technology.ts (build-technology.cjs) or, for the
 * makers of AI models and the companies publishing research, trendDetails.ts.
 */
function TechnologySection() {
  const look = useLook();
  const { muted } = look;

  const takeUpLines = [
    { key: "mobile", label: "Mobile subscriptions", color: ORDERED[0] },
    { key: "internet", label: "People using the internet", color: ORDERED[1] },
    { key: "broadband", label: "Fixed broadband", color: ORDERED[2] },
    { key: "landline", label: "Landlines", color: ORDERED[3] },
  ] as const;
  const takeUpNow = TECH_TAKE_UP[TECH_TAKE_UP.length - 1];


  const modelsNow = AI_MODELS[AI_MODELS.length - 1];
  const modelKinds = [
    { key: "industry", label: "Industry", color: ORDERED[0] },
    { key: "collaboration", label: "Industry and academia together", color: ORDERED[1] },
    { key: "academia", label: "Academia", color: ORDERED[2] },
    { key: "other", label: "Other and not specified", color: ORDERED[3] },
  ] as const;
  const modelTotal = (r: (typeof AI_MODELS)[number]) => modelKinds.reduce((t, k) => t + r[k.key], 0);
  const large = LARGE_AI_SYSTEMS;

  const places = [
    { key: "china", label: "China", color: ORDERED[0] },
    { key: "us", label: "United States", color: ORDERED[1] },
    { key: "europe", label: "Europe (EU and UK)", color: ORDERED[2] },
  ] as const;
  const inv = AI_INVESTMENT_PLACES;
  const invNow = inv[inv.length - 1];
  const dealKinds = [
    { key: "private", label: "Private investment", color: ORDERED[0] },
    { key: "merger", label: "Mergers and acquisitions", color: ORDERED[1] },
    { key: "minority", label: "Minority stakes", color: ORDERED[2] },
    { key: "offering", label: "Public offerings", color: ORDERED[3] },
  ] as const;
  const dealNow = AI_DEALS[AI_DEALS.length - 1];
  const makers = [
    { key: "china", label: "China", color: ORDERED[0] },
    { key: "japan", label: "Japan", color: ORDERED[1] },
    { key: "us", label: "United States", color: ORDERED[2] },
    { key: "korea", label: "South Korea", color: ORDERED[3] },
    { key: "germany", label: "Germany", color: ORDERED[4] },
  ] as const;
  const robotsNow = ROBOT_INSTALLS[ROBOT_INSTALLS.length - 1];
  const nvNow = NVIDIA_REVENUE[NVIDIA_REVENUE.length - 1];
  const nvFirst = NVIDIA_REVENUE[0];
  const tsmc = TSMC_REVENUE.series;
  const whoOf = (key: string) => TREND_DETAILS.aiInvestment?.tables.find((t) => t.key === key);
  const stack = (i: number, n: number): [number, number, number, number] | number => (i === n - 1 ? [4, 4, 0, 0] : 0);

  return (
    <section id="emerging-tech" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="emerging-tech-title">
      <SectionHead icon={<Cpu size={18} weight="fill" />} color={TECH_COLOR} title="Technology in charts" kicker="How far it has spread, what computing can do and costs, the emerging kinds, the money, the robots, and who leads" />
      <h2 id="emerging-tech-title" className="sr-only">
        Technology in charts
      </h2>

      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardHead title="The spread of communication technology" kicker={`For every 100 people in the world · ITU · ${TECH_TAKE_UP[0].year}–${takeUpNow.year}`} />
          <MultiLine
            data={TECH_TAKE_UP.map((r) => ({ ...r, year: String(r.year) }))}
            lines={[...takeUpLines]}
            fmt={(v) => `${v.toFixed(1)} per 100`}
            tick={(v) => String(Math.round(v))}
            height={270}
            label={`Communication technology for every 100 people in the world, ${TECH_TAKE_UP[0].year} to ${takeUpNow.year}. In ${takeUpNow.year}: ${takeUpLines.map((l) => `${l.label} ${takeUpNow[l.key]}`).join(", ")}.`}
          />
          <Legend items={takeUpLines.map((l) => ({ color: l.color, label: `${l.label}, ${takeUpNow.year}`, value: `${takeUpNow[l.key]} per 100` }))} />
          <TakeUpExplained lines={takeUpLines} />
          <SourceLink sources={[TECH_TAKE_UP_SOURCE, PEOPLE_ONLINE.source, MOBILE_COVERAGE.source]} className="mt-3" />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="Where the money for AI goes" kicker={`Private investment in AI, US$ billions at 2021 prices · Quid, via the AI Index · ${inv[0].year}–${invNow.year}`} />
          <MultiLine
            data={inv.map((r) => ({ ...r, year: String(r.year) }))}
            lines={[...places]}
            fmt={usdBn}
            tick={(v) => `$${Math.round(v)}bn`}
            label={`Private investment in AI by place, ${inv[0].year} to ${invNow.year}. In ${invNow.year}: ${places.map((p) => `${p.label} ${usdBn(invNow[p.key])}`).join(", ")}, of ${usdBn(invNow.world)} in the world.`}
          />
          <Legend items={places.map((p) => ({ color: p.color, label: `${p.label}, ${invNow.year}`, value: `${usdBn(invNow[p.key])} · ${shareText(invNow[p.key], invNow.world)}` }))} />
          <Note>
            Of {usdBn(invNow.world)} invested in the world in {invNow.year}, against {usdBn(inv[0].world)} in {inv[0].year}; each share is of the world's. Private investment is money put into AI companies by venture
            capital and other private investors - not what companies spend on their own AI.
          </Note>
          <SourceLink sources={[AI_INVESTMENT_PLACES_SOURCE]} className="mt-3" />
        </Card>
        <Card>
          <CardHead title="The deals behind AI, by type" kicker={`Corporate deals involving AI companies, US$ billions at 2021 prices · ${AI_DEALS[0].year}–${dealNow.year}`} />
          <div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart aria-label={`Corporate deals involving AI companies by type, ${AI_DEALS[0].year} to ${dealNow.year}. In ${dealNow.year}: ${dealKinds.map((k) => `${k.label} ${usdBn(dealNow[k.key])}`).join(", ")}.`} data={AI_DEALS.map((r) => ({ ...r, year: String(r.year) }))} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                <defs>
                  {dealKinds.map((k) => k.color).map((c, i) => (
                    <linearGradient key={i} id={`tg-deals-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={c} stopOpacity={1} />
                      <stop offset="100%" stopColor={c} stopOpacity={0.5} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke={look.grid} vertical={false} />
                <XAxis dataKey="year" {...axis(look)} minTickGap={12} />
                <YAxis {...axis(look)} width={50} tickFormatter={(v: number) => `$${v}bn`} />
                <Tooltip {...look.tooltip} cursor={{ fill: look.grid }} formatter={(v: number, k: string) => [usdBn(v), dealKinds.find((x) => x.key === k)?.label ?? k]} />
                {dealKinds.map((k, i) => (
                  <Bar key={k.key} dataKey={k.key} stackId="deals" fill={`url(#tg-deals-${i})`} maxBarSize={22} stroke={look.card.background} strokeWidth={1} radius={stack(i, dealKinds.length)} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
            <CsvButton className="mt-1" name="Corporate deals involving AI companies, by type" header={["year", "type", "figure", "US$ billion, 2021 prices"]} rows={AI_DEALS.flatMap((r) => dealKinds.map((k) => [r.year, k.label, usdBn(r[k.key] as number), r[k.key] as number]))} />
          </div>
          <Legend items={dealKinds.map((k) => ({ color: k.color, label: `${k.label}, ${dealNow.year}`, value: `${usdBn(dealNow[k.key])} · ${shareText(dealNow[k.key], dealNow.total)}` }))} />
          <Note>
            {usdBn(dealNow.total)} in {dealNow.year}, against {usdBn(AI_DEALS[0].total)} in {AI_DEALS[0].year}. Private investment here is the same figure as in the chart beside this one; the rest is companies
            buying AI companies, taking stakes in them, and AI companies listing their shares.
          </Note>
          <SourceLink sources={[AI_DEALS_SOURCE]} className="mt-3" />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="Industrial robots installed, by country" kicker={`Robots installed in the year · International Federation of Robotics · ${ROBOT_INSTALLS[0].year}–${robotsNow.year}`} />
          <MultiLine
            data={ROBOT_INSTALLS.map((r) => ({ ...r, year: String(r.year) }))}
            lines={[...makers]}
            fmt={(v) => `${Math.round(v).toLocaleString("en-US")} robots`}
            tick={(v) => (v === 0 ? "0" : `${Math.round(v / 1000)}k`)}
            label={`Industrial robots installed by country, ${ROBOT_INSTALLS[0].year} to ${robotsNow.year}. In ${robotsNow.year}: ${makers.map((m) => `${m.label} ${(robotsNow[m.key] ?? 0).toLocaleString("en-US")}`).join(", ")}.`}
          />
          <Legend items={makers.map((m) => ({ color: m.color, label: `${m.label}, ${robotsNow.year}`, value: `${(robotsNow[m.key] ?? 0).toLocaleString("en-US")} · ${shareText(robotsNow[m.key] ?? 0, robotsNow.world ?? 1)}` }))} />
          <Note>
            Of {(robotsNow.world ?? 0).toLocaleString("en-US")} installed in the world in {robotsNow.year}; each share is of the world's. These five are the countries the source's file gives.
          </Note>
          <SourceLink sources={[ROBOT_INSTALLS_SOURCE]} className="mt-3" />
        </Card>
        <Card>
          <CardHead title="Service robots, by what they do" kicker={`Professional service robots installed in the year · International Federation of Robotics · ${SERVICE_ROBOTS.year}`} />
          <LeaderList
            label="Professional service robots installed, by application"
            color={TECH_COLOR}
            rows={SERVICE_ROBOTS.rows.map((r) => ({ name: r.n, value: r.v, text: r.v.toLocaleString("en-US"), sub: r.was ? `${r.was[1].toLocaleString("en-US")} in ${r.was[0]}` : undefined }))}
          />
          <Note>
            Robots sold to do a job outside a factory: moving goods in warehouses, serving in restaurants and hotels, cleaning, farming, and work in hospitals. The figure beside each is {SERVICE_ROBOTS.year}'s, then
            the first year the source gives.
          </Note>
          <SourceLink sources={[SERVICE_ROBOTS.source]} className="mt-3" />
          <p className="text-[10px] font-mono uppercase tracking-widest mt-5 mb-2.5" style={{ color: muted }}>
            The countries with most people online · {PEOPLE_ONLINE.year}
          </p>
          <LeaderList
            label="Countries with the most people using the internet"
            color={ORDERED[1]}
            rows={PEOPLE_ONLINE.rows.slice(0, 6).map((r) => ({ name: r.n, code: r.c, value: r.v, text: big(r.v), sub: shareText(r.v, PEOPLE_ONLINE.total) }))}
          />
          <SourceLink sources={[PEOPLE_ONLINE.source]} className="mt-3" />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="The chips behind AI: NVIDIA's revenue" kicker={`US$ billions a quarter, as the company reports it · ${nvFirst.quarter} to ${nvNow.quarter}`} />
          <div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart aria-label={`NVIDIA's quarterly revenue, ${nvFirst.quarter} to ${nvNow.quarter}. In ${nvNow.quarter}: ${usdBn(nvNow.dataCentres)} from data centres and AI and ${usdBn(nvNow.other)} from everything else.`} data={NVIDIA_REVENUE} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
                <defs>
                  {[ORDERED[0], ORDERED[1]].map((c, i) => (
                    <linearGradient key={i} id={`tg-nv-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={c} stopOpacity={1} />
                      <stop offset="100%" stopColor={c} stopOpacity={0.5} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke={look.grid} vertical={false} />
                <XAxis dataKey="quarter" {...axis(look)} minTickGap={28} tickFormatter={(q: string) => q.slice(0, 4)} />
                <YAxis {...axis(look)} width={50} tickFormatter={(v: number) => `$${v}bn`} />
                <Tooltip {...look.tooltip} cursor={{ fill: look.grid }} formatter={(v: number, k: string) => [usdBn(v), k === "dataCentres" ? "Data centres and AI" : "Everything else"]} />
                <Bar dataKey="dataCentres" stackId="nv" fill="url(#tg-nv-0)" maxBarSize={18} stroke={look.card.background} strokeWidth={1} isAnimationActive={false} />
                <Bar dataKey="other" stackId="nv" fill="url(#tg-nv-1)" maxBarSize={18} stroke={look.card.background} strokeWidth={1} radius={[5, 5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
            <CsvButton className="mt-1" name="NVIDIA quarterly revenue" header={["quarter", "data centres and AI, US$ billion", "everything else, US$ billion"]} rows={NVIDIA_REVENUE.map((r) => [r.quarter, r.dataCentres, r.other])} />
          </div>
          <Legend
            items={[
              { color: ORDERED[0], label: `Data centres and AI, ${nvNow.quarter}`, value: `${usdBn(nvNow.dataCentres)} · ${shareText(nvNow.dataCentres, nvNow.dataCentres + nvNow.other)}` },
              { color: ORDERED[1], label: "Everything else", value: usdBn(nvNow.other) },
            ]}
          />
          <Note>
            NVIDIA designs chips that AI systems are trained and run on. In {nvFirst.quarter} its data-centre segment brought in {usdBn(nvFirst.dataCentres)} of {usdBn(nvFirst.dataCentres + nvFirst.other)}. "Everything
            else" is its total less that segment, worked out here. TSMC, which manufactures chips for NVIDIA and other designers, reported {usdBn(lastPoint(tsmc)[1])} of revenue in {lastPoint(tsmc)[0]}
            {decadeAgo(tsmc) ? `, against ${usdBn(decadeAgo(tsmc)?.[1] ?? 0)} in ${decadeAgo(tsmc)?.[0]}` : ""}.
          </Note>
          <SourceLink sources={[NVIDIA_REVENUE_SOURCE, TSMC_REVENUE.source]} className="mt-3" />
        </Card>
        <Card>
          <CardHead title="Who builds AI systems: industry and academia" kicker={`Notable AI systems published in the year, by who built them · Epoch AI · ${AI_MODELS[0].year}–${modelsNow.year}`} />
          <div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart aria-label={`Notable AI systems by who built them, ${AI_MODELS[0].year} to ${modelsNow.year}. In ${modelsNow.year}: ${modelKinds.map((k) => `${k.label} ${modelsNow[k.key]}`).join(", ")}.`} data={AI_MODELS.map((r) => ({ ...r, year: String(r.year) }))} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                <defs>
                  {modelKinds.map((k) => k.color).map((c, i) => (
                    <linearGradient key={i} id={`tg-models-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={c} stopOpacity={1} />
                      <stop offset="100%" stopColor={c} stopOpacity={0.5} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke={look.grid} vertical={false} />
                <XAxis dataKey="year" {...axis(look)} minTickGap={12} />
                <YAxis {...axis(look)} width={36} allowDecimals={false} />
                <Tooltip {...look.tooltip} cursor={{ fill: look.grid }} formatter={(v: number, k: string) => [String(v), modelKinds.find((x) => x.key === k)?.label ?? k]} />
                {modelKinds.map((k, i) => (
                  <Bar key={k.key} dataKey={k.key} stackId="models" fill={`url(#tg-models-${i})`} maxBarSize={22} stroke={look.card.background} strokeWidth={1} radius={stack(i, modelKinds.length)} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
            <CsvButton className="mt-1" name="Notable AI systems by who built them" header={["year", "built by", "systems"]} rows={AI_MODELS.flatMap((r) => modelKinds.map((k) => [r.year, k.label, r[k.key] as number]))} />
          </div>
          <Legend items={modelKinds.map((k) => ({ color: k.color, label: `${k.label}, ${modelsNow.year}`, value: `${modelsNow[k.key]} · ${shareText(modelsNow[k.key], modelTotal(modelsNow))}` }))} />
          <Note>
            {modelTotal(modelsNow)} notable systems in {modelsNow.year}, against {modelTotal(AI_MODELS[0])} in {AI_MODELS[0].year}. Epoch AI's list is its own judgement of what is notable, and recent years fill in as it adds
            to it.
          </Note>
          <SourceLink sources={[AI_MODELS_SOURCE]} className="mt-3" />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHead title="Where the largest AI systems are built" kicker={`Systems trained with over 10²³ operations, since 2019 · Epoch AI · to ${large.year}`} />
          <LeaderList label="Large-scale AI systems by country" color={ORDERED[4]} rows={large.rows.map((r) => ({ name: r.n, code: r.c, value: r.v, text: String(r.v), sub: shareText(r.v, large.total) }))} />
          <Note>
            Of {large.total} in all, by where the organisation that built each is based.
          </Note>
          <SourceLink sources={[large.source]} className="mt-3" />
        </Card>
        {[whoOf("who-models"), whoOf("who-companies")].map(
          (t) =>
            t && (
              <Card key={t.key}>
                <CardHead title={t.title} kicker={t.kicker} />
                <LeaderList label={t.title} color={t.key === "who-models" ? ORDERED[0] : ORDERED[1]} rows={t.rows.slice(0, 8).map((r) => ({ name: r.n, code: r.c, value: r.v, text: r.v.toLocaleString("en-US") }))} />
                {t.note && <Note>{t.note}</Note>}
                <SourceLink sources={[t.source]} className="mt-3" />
              </Card>
            ),
        )}
      </div>
      <Note>
        What this section does not show, for want of an open source to read it from: a projection for any of these - no body publishes one openly, as the OECD and the UN do for the economy and for people -
        and companies ranked by what they sell or spend on research. The companies here are named by their own reported revenue, by the AI systems they have built, and by the research they publish. Figures
        retrieved {TECHNOLOGY_RETRIEVED}.
      </Note>
    </section>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

/* ── The fields of the Developments page ─────────────────────────────────── */

/** How regimes are counted and which way countries are moving: V-Dem's world series, as cards, for the Political field. */
const REGIME_IDS = ["democracies", "democracyShare", "liberalDemocracyShare", "electoralAutocracyShare", "closedAutocracyShare", "autocratizing", "democratizing"];
const REGIME_CARDS: StatCardData[] = REGIME_IDS.flatMap((id) => trendCard(id, "#8b5cf6", "Regimes", REGIME_IDS) ?? []);

/** Headlines whose own words name a field. Whole words, any case; picked by the words alone, which the banner says. */
const named = (re: RegExp) => pickWhere((h) => re.test(h.title));
type Field = {
  id: string;
  label: string;
  /** Its headlines: the banner's heading, which headlines are its, and what the line under it says of them. */
  news: { label: string; pick: ReturnType<typeof pickWhere> | undefined; note: string };
  /** Its published figures, a part at a time. */
  parts: { id: string; label: string }[];
};
const FIELDS: Field[] = [
  {
    id: "overview",
    label: "Overview",
    news: { label: "Developments this week", pick: undefined, note: "The last week's headlines from every desk the site reads, five at most from one outlet." },
    parts: [],
  },
  {
    id: "space",
    label: "Space",
    news: {
      label: "Space",
      pick: named(/\b(space|spacecraft|rockets?|launch(es|ed)?|satellites?|orbit(al)?|astronauts?|cosmonauts?|NASA|ESA|SpaceX|Starship|Falcon|Blue Origin|Rocket Lab|Roscosmos|CNSA|ISRO|JAXA|Moon|lunar|Mars|Artemis|telescope)\b/i),
      note: "The last week's headlines whose words name space - rockets, launches, satellites, the space agencies and companies, the Moon and Mars.",
    },
    parts: [
      { id: "space-race", label: "The space race" },
      { id: "satellites", label: "Satellites" },
      { id: "telescopes", label: "Telescopes" },
    ],
  },
  {
    id: "technological",
    label: "Technology",
    news: {
      label: "Technological developments",
      pick: named(/\b(tech|technology|AI|artificial intelligence|digital|cyber|cyberattacks?|chips?|semiconductors?|robots?|robotics|software|satellites?|quantum|data cent(er|re)s?|electric vehicles?|EVs?|batter(y|ies)|drones?|5G|spacecraft|rockets?)\b/i),
      note: "The last week's headlines whose words name a technology - AI, chips, satellites, batteries, drones and the like.",
    },
    parts: [
      { id: "ai", label: "Artificial intelligence" },
      { id: "robots-computing", label: "Robots and computing" },
      { id: "trend-technology", label: "Take-up" },
      { id: "emerging-tech", label: "Tech in charts" },
    ],
  },
  // Energy had a chip of its own on the bar, was folded into Technological, and was asked back.
  {
    id: "energy",
    label: "Energy & fusion",
    news: {
      label: "Energy developments",
      pick: named(/\b(fusion|ITER|tokamak|energy|oil|crude|gas|LNG|electricity|power (plants?|grid|cuts?|outages?)|blackouts?|nuclear|reactors?|renewables?|solar|wind (farms?|power|turbines?)|hydropower|coal|fuel|OPEC|pipelines?|refiner(y|ies))\b/i),
      note: "The last week's headlines whose words name energy - oil, gas, electricity, nuclear, coal, the sun and the wind.",
    },
    parts: [
      { id: "fusion", label: "Fusion" },
      { id: "clean-energy", label: "Clean energy" },
      { id: "trend-energy", label: "Energy" },
      { id: "renewables", label: "Renewables" },
    ],
  },
  {
    id: "breakthroughs",
    label: "Science & breakthroughs",
    news: {
      label: "Breakthroughs",
      pick: named(/\b(breakthroughs?|discover(y|ies|ed|s)|first[- ]ever|world[- ]first|for the first time|milestones?|pioneering|cure[sd]?|vaccines?|new (drug|treatment|therapy|species|material))\b/i),
      note: "The last week's headlines whose own words claim a breakthrough, a discovery, a first or a cure. No body keeps a list of the world's breakthroughs, so none is given: these are what the headlines themselves call one.",
    },
    parts: [
      { id: "nobel", label: "Nobel Prizes" },
      { id: "budgets", label: "Research budgets" },
      { id: "physics", label: "Physics" },
      { id: "materials", label: "Materials science" },
      { id: "science-output", label: "Science and invention" },
      { id: "trend-research", label: "Research & development" },
    ],
  },
  {
    id: "medicine",
    label: "Medicine & biology",
    news: {
      label: "Medicine and biology",
      pick: named(/\b(medicines?|drugs?|vaccines?|clinical trials?|FDA|EMA|approv(al|ed)|therap(y|ies)|treatments?|cancer|gene(tic|s)?|genom(e|ics)|CRISPR|biotech|antibiotics?|stem cells?|disease|virus(es)?|pandemic)\b/i),
      note: "The last week's headlines whose words name medicine or biology - drugs, vaccines, trials, genes, diseases.",
    },
    parts: [
      { id: "medicine", label: "New medicines and genomes" },
      { id: "scanners", label: "Scanners" },
      { id: "brain-mapping", label: "Brain mapping" },
      { id: "engineered-life", label: "Engineered life" },
    ],
  },
  {
    id: "defence",
    label: "Military technology",
    news: {
      label: "Military technology",
      pick: named(/\b(military|missiles?|drones?|hypersonic|warships?|submarines?|fighter jets?|nuclear weapons?|warheads?|defen[cs]e (ministry|budget|contract|technology)|air defen[cs]e|armed forces)\b/i),
      note: "The last week's headlines whose words name military technology - missiles, drones, warships, aircraft, nuclear weapons.",
    },
    parts: [
      { id: "military-ai", label: "Drones, weapons and AI" },
      { id: "military", label: "Nuclear arsenals" },
    ],
  },
  {
    id: "projects",
    label: "Great projects",
    news: {
      label: "The great projects",
      pick: named(/\b(ITER|CERN|collider|International Space Station|ISS|James Webb|telescope|Artemis|megaprojects?|observatory|particle physics)\b/i),
      note: "The last week's headlines whose words name one of the great projects of science and space.",
    },
    parts: [{ id: "projects", label: "The great projects" }],
  },
  // Industries was the last field; it was taken off, as asked. Its sections (the world economy's outlook, countries, industry and trade) stay in the code, unshown.
];
/** The Dashboard's drop-down cards, placed here as asked, each in the field it belongs to. They stay on the Dashboard too. */
const FIELD_DROPS: Partial<Record<string, DropId[]>> = { technological: ["funding"], breakthroughs: ["research"] };
/** The bar's chips: a field each. */
const SECTIONS: NavSection[] = FIELDS.map((f) => ({ id: f.id, label: f.label }));

/**
 * The headline projections as cards: the OECD's for the economy, the UN's for
 * people. Built once - nothing in them changes - for the page's own cards and
 * for the explorer.
 */
function projectionCards(): StatCardData[] {
  const first = WEO.firstProjected;
  const end = WEO.lastYear;
  const w = OUTLOOK_GROUPS.world;
  /* The ten largest economies by the latest year of their GDP:
     the countries a world figure is mostly made of. */
  const largest = [...OUTLOOK_COUNTRIES].sort((a, b) => (at(b.gdp, first - 1) ?? 0) - (at(a.gdp, first - 1) ?? 0)).slice(0, 10);
  const halves: [string, typeof w][] = [
    ["The OECD's members", OUTLOOK_GROUPS.oecd],
    ["Every other economy", OUTLOOK_GROUPS.others],
  ];
  /* One of the measures for the OECD's members and the rest, and for the
     ten largest economies, in the year named, each with the year before's. */
  const weoTables = (key: "growth" | "inflation" | "debt", fmt: (v: number) => string, year: number): StatTable[] => {
    const row = (name: string, o: { growth?: Point[]; inflation?: Point[]; debt?: Point[] }, code?: string | null) => {
      const v = at(o[key], year);
      const was = at(o[key], year - 1);
      return v === undefined ? [] : [{ name, value: v, text: fmt(v), code: code ?? undefined, note: was === undefined ? undefined : `${fmt(was)} in ${year - 1}` }];
    };
    return [
      { key: "halves", title: "The OECD's members and the rest", kicker: `Each group of economies together · ${year}`, rows: halves.flatMap(([name, o]) => row(name, o)), source: key === "debt" ? PROJECTION_SOURCES.debt : PROJECTION_SOURCES.oecd },
      {
        key: "largest",
        title: "In the ten largest economies",
        kicker: `By the size of their economy in ${first - 1} · ${year}`,
        rows: largest.flatMap((c) => row(c.name, c, c.code)).sort((a, b) => b.value - a.value),
        source: year < first ? (key === "debt" ? PROJECTION_SOURCES.debt : PROJECTION_SOURCES.past) : PROJECTION_SOURCES.oecd,
      },
    ].filter((t) => t.rows.length > 1);
  };
  /* One of the UN's measures by region in a year, each with this year's. */
  const regionTable = (key: "population" | "medianAge" | "lifeExpectancy", fmt: (v: number) => string, year: number, total?: number): StatTable[] => {
    const rows = POPULATION_OUTLOOK.slice(1).flatMap((r) => {
      const v = at(r[key], year);
      const now = at(r[key], THIS_YEAR);
      if (v === undefined) return [];
      const share = total ? `${((100 * v) / total).toFixed(1)}% of the world's` : "";
      return [{ name: r.name, value: v, text: fmt(v), note: [share, now === undefined ? "" : `${fmt(now)} in ${THIS_YEAR}`].filter(Boolean).join(" · ") || undefined }];
    });
    return rows.length > 1 ? [{ key: `regions-${year}`, title: `By region in ${year}`, kicker: `The UN's regions, medium variant · ${year}`, rows: rows.sort((a, b) => b.value - a.value), source: WPP }] : [];
  };
  /* One of the world's series as a card: this year's projection where there is
     one, else the last year on record; its move on the year before; and where
     it stands at the end. */
  const line = (key: "growth" | "inflation" | "debt", label: string, fmt: (v: number) => string, about: string, color: string, upIsGood: boolean): StatCardData => {
    const series = w[key];
    const ahead = at(series, first) !== undefined;
    const year = ahead ? first : first - 1;
    const now = at(series, year) ?? 0;
    const before = at(series, year - 1) ?? 0;
    const source = ahead ? PROJECTION_SOURCES.oecd : key === "debt" ? PROJECTION_SOURCES.debt : PROJECTION_SOURCES.past;
    const diff = now - before;
    return {
      label,
      value: fmt(now),
      sub: ahead ? `OECD projection · ${year}` : `${year}`,
      change: {
        chip: Math.abs(diff) < 0.05 ? "level" : `${signed(diff)} pts`,
        caption: `on ${year - 1}`,
        dir: Math.abs(diff) < 0.05 ? "flat" : diff > 0 ? "up" : "down",
        verdict: Math.abs(diff) < 0.05 ? null : diff > 0 === upIsGood ? "better" : "worse",
      },
      about,
      series,
      split: first,
      color,
      fmt,
      source,
      moreFacts: ahead ? [{ label: `Projected for ${end}`, value: fmt(at(series, end) ?? 0), sub: `${end}` }] : [],
      tables: weoTables(key, fmt, year),
      notes: [
        ahead
          ? "A projection, not a forecast with a probability: the OECD's central case, which it revises twice a year."
          : key === "debt"
            ? "Worked out here: what each government owes, added up, over what their economies make. No projection of it for the world is published openly."
            : "The World Bank's figure for the world is the middle one of its economies. No projection of it for the world is published openly.",
      ],
    };
  };
  const pop = WORLD_POP.population;
  const age = WORLD_POP.medianAge;
  const lex = WORLD_POP.lifeExpectancy;
  const years = (v: number) => `${v.toFixed(1)} years`;
  const popNow = at(pop, THIS_YEAR) ?? 0;
  // The world's output ends with the record: no projection of it in current dollars is published openly.
  const [gdpYear, gdpThen] = last(w.gdp ?? [[first - 1, 0]]);
  const gdpFrom = gdpYear - 10;
  const gdpNow = at(w.gdp, gdpFrom) ?? 0;
  return [
    {
      label: `World GDP in ${gdpYear}`,
      value: usdFromBillions(gdpThen),
      sub: `World Bank · ${gdpYear}`,
      change: { chip: `${signed(((gdpThen - gdpNow) / (gdpNow || 1)) * 100, 0)}%`, caption: `on ${gdpFrom}`, dir: "up", verdict: null },
      about: "Everything the world's economies produce in a year, in current US dollars, so it includes price rises.",
      series: w.gdp,
      split: first,
      color: SERIES.world,
      fmt: (v) => usdFromBillions(v),
      source: PROJECTION_SOURCES.past,
      tables: [
        {
          key: "halves",
          title: "The OECD's members and the rest",
          kicker: `Each group of economies together · ${gdpYear}`,
          rows: halves.flatMap(([name, o]) => {
            const v = at(o.gdp, gdpYear);
            const was = at(o.gdp, gdpFrom);
            return v === undefined ? [] : [{ name, value: v, text: usdFromBillions(v), note: `${((100 * v) / (gdpThen || 1)).toFixed(1)}% of the world's${was === undefined ? "" : ` · ${usdFromBillions(was)} in ${gdpFrom}`}` }];
          }),
          source: PROJECTION_SOURCES.past,
        },
        {
          key: "largest",
          title: `The largest economies in ${end}`,
          kicker: `GDP in current US dollars · projected by the OECD, the World Bank or the country · ${end}`,
          rows: [...OUTLOOK_COUNTRIES]
            .flatMap((c) => {
              const v = at(c.gdp, end);
              const was = at(c.gdp, first - 1);
              return v === undefined ? [] : [{ name: c.name, value: v, text: usdFromBillions(v), code: c.code ?? undefined, note: was === undefined ? undefined : `${usdFromBillions(was)} in ${first - 1}` }];
            })
            .sort((a, b) => b.value - a.value)
            .slice(0, 10),
          source: PROJECTION_SOURCES.oecd,
        },
      ],
      notes: ["Current dollars include price rises and the year's exchange rates. The projections by country are central cases, not forecasts with a probability."],
    },
    line("growth", "Real growth", (v) => pct(v), "How much more the world produces than the year before, with price rises taken out.", "#10b981", true),
    line("inflation", "Inflation", (v) => pct(v), "The rise in consumer prices over the year, for the world's economies.", "#f59e0b", false),
    line("debt", "Government debt, % of GDP", (v) => pct(v), "What the world's governments owe, against the size of the world economy.", "#ef4444", false),
    {
      label: "World population in 2050",
      value: people(at(pop, 2050) ?? 0),
      sub: "UN medium variant · 2050",
      change: { chip: `${signed((((at(pop, 2050) ?? 0) - popNow) / (popNow || 1)) * 100, 0)}%`, caption: `on ${THIS_YEAR}`, dir: "up", verdict: null },
      about: "People alive on 1 July, on the UN's central projection of births, deaths and migration.",
      series: pop.filter(([y]) => y >= 1990 && y <= 2060),
      split: WPP.firstProjected,
      color: SERIES.people,
      fmt: people,
      facts: [
        { label: "Now", value: people(popNow), sub: `${THIS_YEAR}` },
        { label: "Projected", value: people(at(pop, 2050) ?? 0), sub: "2050" },
        { label: "By the century's end", value: people(at(pop, 2100) ?? 0), sub: "2100" },
      ],
      source: WPP,
      tables: regionTable("population", people, 2050, at(pop, 2050)),
    },
    {
      label: "Population peaks",
      value: String(POP_PEAK[0]),
      sub: `UN medium variant · at ${people(POP_PEAK[1])}`,
      change: null,
      about: "The year the world's population is projected to be at its largest, before it begins to fall.",
      series: pop.filter(([y]) => y >= 2000),
      split: WPP.firstProjected,
      color: SERIES.people,
      fmt: people,
      facts: [
        { label: "Now", value: people(popNow), sub: `${THIS_YEAR}` },
        { label: "At its peak", value: people(POP_PEAK[1]), sub: `${POP_PEAK[0]}` },
        { label: "By the century's end", value: people(at(pop, 2100) ?? 0), sub: "2100" },
      ],
      source: WPP,
      tables: regionTable("population", people, 2100, at(pop, 2100)),
    },
    {
      label: "Median age in 2050",
      value: years(at(age, 2050) ?? 0),
      sub: "UN medium variant · 2050",
      change: { chip: `${signed((at(age, 2050) ?? 0) - (at(age, THIS_YEAR) ?? 0))} years`, caption: `on ${THIS_YEAR}`, dir: "up", verdict: null },
      about: "Half the world's people are older than this and half younger.",
      series: age,
      split: WPP.firstProjected,
      color: "#06b6d4",
      fmt: years,
      facts: [
        { label: "Now", value: years(at(age, THIS_YEAR) ?? 0), sub: `${THIS_YEAR}` },
        { label: "Projected", value: years(at(age, 2050) ?? 0), sub: "2050" },
        { label: "By the century's end", value: years(at(age, 2100) ?? 0), sub: "2100" },
      ],
      source: WPP,
      tables: regionTable("medianAge", years, 2050),
    },
    {
      label: "Life expectancy in 2050",
      value: years(at(lex, 2050) ?? 0),
      sub: "UN medium variant · 2050",
      change: { chip: `${signed((at(lex, 2050) ?? 0) - (at(lex, THIS_YEAR) ?? 0))} years`, caption: `on ${THIS_YEAR}`, dir: "up", verdict: "better" },
      about: "The years a child born in that year would live if its death rates held for life.",
      series: lex,
      split: WPP.firstProjected,
      color: "#10b981",
      fmt: years,
      facts: [
        { label: "Now", value: years(at(lex, THIS_YEAR) ?? 0), sub: `${THIS_YEAR}` },
        { label: "Projected", value: years(at(lex, 2050) ?? 0), sub: "2050" },
        { label: "By the century's end", value: years(at(lex, 2100) ?? 0), sub: "2100" },
      ],
      source: WPP,
      tables: regionTable("lifeExpectancy", years, 2050),
    },
  ];
}
const PROJECTION_CARDS = projectionCards();
if (import.meta.env.DEV && PROJECTION_CARDS.length !== PROJECTION_FIGURES) console.warn(`trendGroups.ts says ${PROJECTION_FIGURES} projections; the Trends page builds ${PROJECTION_CARDS.length}.`);
const FRONTIER_COUNT = FRONTIER_GROUPS.reduce((n, g) => n + g.items.length, 0);
if (import.meta.env.DEV && FRONTIER_COUNT !== FRONTIER_FIGURES) console.warn(`trendGroups.ts says ${FRONTIER_FIGURES} frontier figures; FrontierCards.ts builds ${FRONTIER_COUNT}.`);

/**
 * The explorer of the page's own figures: its fields first - space, AI and
 * computing, clean energy, research budgets, medicine, military technology -
 * then each group of trends, then the projections. The page has it under its headlines; the Dashboard's explorer has it
 * as its Trends tab, without the card and heading of its own.
 */
export function TrendsExplorer({ embedded = false, action }: { embedded?: boolean; action?: { label: string; onClick: () => void } }) {
  return (
    <StatExplorer
      title="Developments in figures"
      icon={<ChartLineUp size={12} weight="fill" aria-hidden />}
      color="#6366f1"
      noun="figures"
      groups={[...FRONTIER_GROUPS, ...TREND_CARDS, { title: "Projections", color: "#6366f1", items: PROJECTION_CARDS }]}
      embedded={embedded}
      action={action}
    />
  );
}

/**
 * The industries explorer: the world series the site holds for each industry
 * - manufacturing, energy, technology, services, farming, defence, finance
 * and trade - a list beside each one's detail, drawn from the same cards as
 * the trends. It is the Industries tab of the Dashboard's explorer, where the
 * Policies tab stood.
 */
export function IndustriesExplorer({ embedded = false, action }: { embedded?: boolean; action?: { label: string; onClick: () => void } }) {
  return <StatExplorer title="Industries" icon={<Factory size={12} weight="fill" aria-hidden />} color="#06b6d4" noun="figures" groups={INDUSTRY_CARDS} embedded={embedded} action={action} />;
}

export function TrendsPage() {
  const look = useLook();
  /* The Developments page, as asked: social, political, technological, research, breakthroughs and agendas, with the
     economy after them - every field on the one page, one under another, and the bar goes to each. A field's figures are
     still a part at a time, picked from the chips under its headlines: set out in full they ran to thirty screens. A
     link to a field or to a part of one (#renewables) opens on it. */
  const [parts, setParts] = useState<Record<string, string>>(() => {
    const asked = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    const field = FIELDS.find((f) => f.parts.some((p) => p.id === asked));
    return field ? { [field.id]: asked } : {};
  });
  useEffect(() => {
    const asked = window.location.hash.slice(1);
    const field = FIELDS.find((f) => f.id === asked) ?? FIELDS.find((f) => f.parts.some((p) => p.id === asked));
    if (field && field !== FIELDS[0]) document.getElementById(field.id)?.scrollIntoView({ block: "start" });
  }, []);
  // The week's headlines are read once, here; every field's banner then finds them already in the store.
  const news = useHeadlineRead(ALL_TOPICS, 7, 400, true);
  const { head, muted } = look;
  const first = WEO.firstProjected;
  const end = WEO.lastYear;
  const { world, oecd, others } = OUTLOOK_GROUPS;
  const gdp = world.gdp ?? [];
  const gdpBase = at(gdp, first - 1) ?? 0;


  /* The largest economies in the last projected year, with where each stands now. */
  const largest = useMemo(
    () =>
      OUTLOOK_COUNTRIES.map((c) => ({ c, now: at(c.gdp, first - 1), then: at(c.gdp, end) }))
        .filter((r): r is { c: CountryOutlook; now: number; then: number } => r.now !== undefined && r.then !== undefined)
        .sort((a, b) => b.then - a.then)
        .slice(0, 15),
    [first, end],
  );
  /* Growth projected for the first projected year, both ends of the list. */
  const growth = useMemo(() => {
    const all = OUTLOOK_COUNTRIES.map((c) => ({ c, v: at(c.growth, first) }))
      .filter((r): r is { c: CountryOutlook; v: number } => r.v !== undefined)
      .sort((a, b) => b.v - a.v);
    return { fastest: all.slice(0, 10), slowest: all.slice(-10).reverse(), of: all.length };
  }, [first]);

  const regions = POPULATION_OUTLOOK.slice(1);
  const regionTop = Math.max(...regions.flatMap((r) => [at(r.population, THIS_YEAR) ?? 0, at(r.population, 2050) ?? 0, at(r.population, 2100) ?? 0]));
  const med = WORLD_POP.population.filter(([y]) => y >= WPP.firstProjected);
  const variantRows = [
    { key: "low", label: "Low variant", color: SERIES.low, series: POPULATION_VARIANTS.low },
    { key: "medium", label: "Medium variant", color: SERIES.medium, series: med },
    { key: "high", label: "High variant", color: SERIES.high, series: POPULATION_VARIANTS.high },
  ];

  /** The figures of one part, by its id: the charts and cards that were a section of the page. */
  const figures = (part: string) => {
    const onTrends = TREND_GROUPS.some((g) => g.id === part);
    return (
      <>
        {/* ══ The innovation sections: space, science, medicine, fusion, the great projects ══ */}
        {(INNOVATION_PARTS as readonly string[]).includes(part) && <InnovationPart part={part} />}
        {/* ══ Political: how the world is ruled ══ */}
        {part === "regimes" && (
          <section id="regimes" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="regimes-title">
            <SectionHead icon={<Globe size={18} weight="fill" />} color="#8b5cf6" title="Regimes" kicker="How many countries are democracies, who lives under which kind of rule, and which way countries are moving" />
            <h2 id="regimes-title" className="sr-only">
              Regimes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {REGIME_CARDS.map((s) => (
                <StatCard key={`${s.label}·${s.sub}`} s={s} more="Regions, types, names and the full series" />
              ))}
            </div>
            <SourceLink sources={REGIME_IDS.flatMap((id) => figureOf(id)?.source ?? [])} />
          </section>
        )}

        {/* ══ Agendas: what each body says it is working on ══ */}
        {part === "agendas-bodies" && (
          <section id="agendas-bodies" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="agendas-title">
            <SectionHead icon={<Target size={18} weight="fill" />} color="#0ea5e9" title="What the world's bodies are working on" kicker={`The agenda of each alliance, bloc and agency, as its own page gives it · ${AGENDAS.length} bodies`} />
            <h2 id="agendas-title" className="sr-only">
              Agendas
            </h2>
            {/* A card for each body, three across, opening a window with its agenda in full: as the site's other cards do. */}
            <AgendaCards />
            <Note>Each body's agenda is what its own page says it is working on, checked on the day its window gives; a body that states none is not listed.</Note>
          </section>
        )}

        {/* ══ Overview ══ */}
        {/* ══ World economy ══ */}
        {part === "economy" && (
          <section id="economy" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="economy-title">
            <SectionHead icon={<TrendUp size={18} weight="fill" />} color="#6366f1" title="World economy" kicker={`Output, growth, prices and debt: on record to ${first - 1}, and the OECD's outlook to ${end}`} />
            <h2 id="economy-title" className="sr-only">
              World economy
            </h2>
            <Card>
              <CardHead title="World GDP" kicker={`Current US dollars · World Bank · ${gdp[0]?.[0]}–${first - 1}`} />
              <SplitArea series={gdp} split={first} color={SERIES.world} name="World GDP" fmt={(v) => usdFromBillions(v)} tick={(v) => `$${Math.round(v / 1000)}T`} />
              <Legend
                items={[{ color: SERIES.world, label: `${first - 1}`, value: usdFromBillions(gdpBase) }]}
              />
              <Note>
                In current dollars, so the rise is part growth and part price rises and exchange rates. No projection of the world's total in current dollars is published openly.
              </Note>
              <SourceLink sources={[PROJECTION_SOURCES.past]} className="mt-3" />
            </Card>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {(
                [
                  { key: "growth", title: "Real GDP growth", kicker: "% a year" },
                  { key: "inflation", title: "Inflation", kicker: "Consumer prices, % a year" },
                  { key: "debt", title: "Government debt", kicker: "% of GDP" },
                ] as const
              ).map((m) => {
                const lines: LineSpec[] = [
                  { key: "w", label: "World", color: SERIES.world, series: world[m.key] ?? [] },
                  { key: "a", label: "The OECD's members", color: SERIES.advanced, series: oecd[m.key] ?? [] },
                  { key: "e", label: "Every other economy", color: SERIES.emerging, series: others[m.key] ?? [] },
                ].filter((l) => l.series.length > 1);
                return (
                  <Card key={m.key}>
                    <CardHead title={m.title} kicker={m.kicker} />
                    <OutlookLines lines={lines} split={first} fmt={(v) => pct(v, m.key === "debt" ? 0 : 1)} from={2015} />
                    <Legend items={lines.map((l) => ({ color: l.color, label: `${l.label}, ${at(l.series, first) !== undefined ? first : last(l.series)[0]}`, value: pct(at(l.series, first) ?? last(l.series)[1]) }))} />
                    <SourceLink sources={m.key === "debt" ? WORLD_DEBT_SOURCES : WORLD_OUTLOOK_SOURCES} className="mt-3" />
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* ══ Countries ══ */}
        {part === "countries" && (
          <section id="countries" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="countries-title">
            <SectionHead icon={<Globe size={18} weight="fill" />} color="#3b82f6" title="Countries" kicker={`${OUTLOOK_COUNTRIES.length} economies: how each stands, and what is projected`} />
            <h2 id="countries-title" className="sr-only">
              Countries
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHead title={`The fifteen largest economies in ${end}`} kicker={`GDP, current US dollars · projected · with the change on ${first - 1}`} />
                <ul className="flex flex-col gap-2.5" aria-label={`Largest economies projected for ${end}`}>
                  {largest.map(({ c, now, then }, i) => (
                    <RankRow key={c.iso3} name={c.name} code={c.code} value={then} top={largest[0].then} text={usdFromBillions(then)} sub={`${signed(((then - now) / now) * 100, 0)}%`} color={PALETTE[i % PALETTE.length]} />
                  ))}
                </ul>
                <Note>
                  The percentage is the change in current dollars from the World Bank's {first - 1} figure to the OECD's or the World Bank's projection for {end} - growth, price rises and exchange rates together -
                  worked out here. Taiwan's own office projects to {end - 1}, so it is not in the list.
                </Note>
                <SourceLink sources={COUNTRY_OUTLOOK_SOURCES} className="mt-3" />
              </Card>
              <Card>
                <CardHead title={`Growth projected for ${first}`} kicker={`Real GDP, % · the ten fastest and ten slowest of ${growth.of}`} />
                <p className="text-[10px] font-mono uppercase tracking-widest mb-2" style={{ color: muted }}>
                  Fastest
                </p>
                <ul className="flex flex-col gap-2" aria-label="Fastest growth projected">
                  {growth.fastest.map(({ c, v }) => (
                    <RankRow key={c.iso3} name={c.name} code={c.code} value={v} top={growth.fastest[0].v} text={`${signed(v)}%`} color="#10b981" />
                  ))}
                </ul>
                <p className="text-[10px] font-mono uppercase tracking-widest mt-4 mb-2" style={{ color: muted }}>
                  Slowest
                </p>
                <ul className="flex flex-col gap-2" aria-label="Slowest growth projected">
                  {growth.slowest.map(({ c, v }) => (
                    <RankRow key={c.iso3} name={c.name} code={c.code} value={Math.abs(v)} top={Math.max(...growth.slowest.map((r) => Math.abs(r.v)), 1)} text={`${signed(v)}%`} color={v < 0 ? "#ef4444" : "#f59e0b"} />
                  ))}
                </ul>
                <Note>Small economies lead both ends: one mine, one harvest or one conflict moves a small economy's year a long way.</Note>
                <SourceLink sources={COUNTRY_OUTLOOK_SOURCES} className="mt-3" />
              </Card>
            </div>
            <CountryOutlookCard />
          </section>
        )}

        {/* ══ Population ══ */}
        {part === "population" && (
          <section id="population" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="population-title">
            <SectionHead icon={<Users size={18} weight="fill" />} color="#8b5cf6" title="Population" kicker="The UN's medium variant to 2100: how many people, how old, and where" />
            <h2 id="population-title" className="sr-only">
              Population
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="lg:col-span-2">
                <CardHead title="World population, 1950 to 2100" kicker={`People on 1 July · UN World Population Prospects ${WPP.revision}, medium variant`} />
                <SplitArea
                  series={WORLD_POP.population}
                  split={WPP.firstProjected}
                  color={SERIES.people}
                  name="World population"
                  fmt={people}
                  tick={(v) => `${(v / 1e9).toFixed(0)}bn`}
                  height={280}
                  ticks={[1950, 1975, 2000, 2025, 2050, 2075, 2100]}
                  mark={{ year: POP_PEAK[0], label: `peak ${POP_PEAK[0]}` }}
                />
                <Legend
                  items={[
                    { color: SERIES.people, label: `Now, ${THIS_YEAR}`, value: people(at(WORLD_POP.population, THIS_YEAR) ?? 0) },
                    { color: SERIES.people, label: `Peak, ${POP_PEAK[0]}`, value: people(POP_PEAK[1]), dashed: true },
                    { color: SERIES.people, label: "2100", value: people(at(WORLD_POP.population, 2100) ?? 0), dashed: true },
                  ]}
                />
                <PopulationExplained />
                <SourceLink sources={[WPP]} className="mt-3" />
              </Card>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
                {[
                  { label: "Median age", s: WORLD_POP.medianAge, fmt: (v: number) => `${v.toFixed(1)} years`, about: "Half the world is older than this." },
                  { label: "Births per woman", s: WORLD_POP.fertility, fmt: (v: number) => v.toFixed(2), about: "About 2.1 keeps a population level over time." },
                  { label: "Life expectancy", s: WORLD_POP.lifeExpectancy, fmt: (v: number) => `${v.toFixed(1)} years`, about: "At birth, for the year's death rates." },
                ].map((m) => (
                  <StatCard
                    key={m.label}
                    s={{
                      label: m.label,
                      value: m.fmt(at(m.s, THIS_YEAR) ?? 0),
                      sub: `UN · ${THIS_YEAR}`,
                      about: m.about,
                      series: m.s,
                      split: WPP.firstProjected,
                      color: SERIES.people,
                      fmt: m.fmt,
                      facts: [
                        { label: "Projected", value: m.fmt(at(m.s, 2050) ?? 0), sub: "2050" },
                        { label: "By the century's end", value: m.fmt(at(m.s, 2100) ?? 0), sub: "2100" },
                      ],
                      source: WPP,
                    }}
                  />
                ))}
              </div>
            </div>
            <Card>
              <CardHead title="Where the people will be" kicker={`Population by region · UN medium variant · ${THIS_YEAR}, 2050 and 2100`} />
              <ul className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-4" aria-label="Population by region">
                {regions.map((r, i) => {
                  const pts = [THIS_YEAR, 2050, 2100].map((y) => ({ y, v: at(r.population, y) ?? 0 }));
                  const color = PALETTE[(i * 2) % PALETTE.length];
                  return (
                    <li key={r.name}>
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <span className="text-[12px] font-semibold font-sans" style={{ color: head }}>
                          {r.name}
                        </span>
                        <span className="text-[10px] font-mono" style={{ color: muted }}>
                          {signed(((pts[2].v - pts[0].v) / (pts[0].v || 1)) * 100, 0)}% by 2100
                        </span>
                      </div>
                      {pts.map((p, k) => (
                        <div key={p.y} className="grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-x-2 mb-1">
                          <span className="text-[10px] font-mono" style={{ color: muted }}>
                            {p.y}
                          </span>
                          <span className="h-2 rounded-full overflow-hidden" style={{ background: look.track }}>
                            <span className="block h-full rounded-full" style={{ width: `${Math.max(1, (100 * p.v) / regionTop)}%`, background: color, opacity: k === 0 ? 1 : k === 1 ? 0.7 : 0.45 }} />
                          </span>
                          <span className="text-[11px] font-mono font-bold text-right tabular-nums" style={{ color: head }}>
                            {people(p.v)}
                          </span>
                        </div>
                      ))}
                    </li>
                  );
                })}
              </ul>
              <Note>A region's three bars are on one scale across all six, so they can be compared; the lighter the bar, the further ahead the year.</Note>
              <SourceLink sources={[WPP]} className="mt-3" />
            </Card>
          </section>
        )}

        {/* ══ Scenarios ══ */}
        {part === "scenarios" && (
          <section id="scenarios" className="scroll-mt-36 flex flex-col gap-6" aria-labelledby="scenarios-title">
            <SectionHead icon={<Target size={18} weight="fill" />} color="#f97316" title="Scenarios" kicker="The UN's own: what the world's population does if families are a little smaller or larger" />
            <h2 id="scenarios-title" className="sr-only">
              Scenarios
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="lg:col-span-2">
                <CardHead title="Three variants of the world's population" kicker={`People on 1 July · UN World Population Prospects ${WPP.revision} · ${WPP.firstProjected}–2100`} />
                <OutlookLines lines={variantRows.map((v) => ({ key: v.key, label: v.label, color: v.color, series: v.series }))} split={WPP.firstProjected} fmt={(v) => `${(v / 1e9).toFixed(1)}bn`} height={280} />
                <Legend items={variantRows.map((v) => ({ color: v.color, label: `${v.label}, 2100`, value: people(at(v.series, 2100) ?? 0), dashed: true }))} />
                <Note>
                  The low and high variants assume half a child fewer or more per woman than the medium, everywhere and throughout. The UN gives neither a likelihood, and
                  nor does this page: they mark out how much rests on fertility, which is the least certain part of the projection.
                </Note>
                <SourceLink sources={[WPP]} className="mt-3" />
              </Card>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
                {variantRows.map((v) => (
                  <div key={v.key} className="modal-tile rounded-xl px-3 py-2.5">
                    <p className="text-[10px] font-sans uppercase tracking-wider flex items-center gap-1.5" style={{ color: muted }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: v.color }} aria-hidden />
                      {v.label}
                    </p>
                    <p className="text-xl font-bold font-mono leading-tight mt-0.5" style={{ color: head }}>
                      {figureText(people(at(v.series, 2100) ?? 0))}
                    </p>
                    <p className="text-[10px] font-mono" style={{ color: muted }}>
                      in 2100 · {people(at(v.series, 2050) ?? 0)} in 2050
                    </p>
                    <p className="text-[11px] font-sans leading-snug mt-1" style={{ color: muted }}>
                      {v.key === "low" ? "Half a child fewer per woman than the medium." : v.key === "high" ? "Half a child more per woman than the medium." : "The UN's central projection, used everywhere else on this page."}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ══ Renewables ══ */}
        {part === "renewables" && <RenewablesSection />}

        {/* ══ Technology in charts ══ */}
        {part === "emerging-tech" && <TechnologySection />}

        {/* ══ Trends ══ */}
        {onTrends && (
          <section id={`figures-${part}`} className="scroll-mt-36 flex flex-col gap-6" aria-labelledby={`${part}-title`}>
            <SectionHead icon={<Lightning size={18} weight="fill" />} color="#10b981" title="Trends" kicker="What has been moving: the latest reading of each measure, and its change on about ten years before" />
            <h2 id={`${part}-title`} className="sr-only">
              Trends
            </h2>
            {TREND_GROUPS.filter((g) => g.id === part).map((g) => (
              <div key={g.title} id={g.id} className="scroll-mt-36 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: g.color }} aria-hidden />
                  <span className="text-[10px] font-bold font-sans uppercase tracking-widest" style={{ color: head }}>
                    {g.title}
                  </span>
                  <span className="text-[10px] font-sans hidden sm:inline" style={{ color: muted }}>
                    {g.kicker}
                  </span>
                  <div className="flex-1 h-px" style={{ background: look.grid }} />
                </div>
                {!NO_CARDS.has(g.id) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {(TREND_CARDS.find((c) => c.title === g.title)?.items ?? []).map((s) => (
                      <StatCard key={`${s.label}·${s.sub}`} s={s} more="Regions, types, names and the full series" />
                    ))}
                  </div>
                )}
                <SourceLink sources={g.ids.flatMap((id) => figureOf(id)?.source ?? [])} />
                {/* The group in charts: its lead figures by region, year by year. */}
                {TREND_CHARTS[g.id] && <CategoryCharts charts={TREND_CHARTS[g.id]} frame="card" />}
              </div>
            ))}
            <Note>These are measured, not projected: each is a published world series to its latest year. The Worldview page has all of them, with what each means.</Note>
          </section>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen w-full animate-fade-in" style={{ background: "var(--color-background)" }}>
      <div className="max-w-screen-2xl mx-auto px-6 py-8 flex flex-col gap-6">
        {/* ── Header: the plain one every page has (PageHeader). ── */}
        <PageHeader
          title="Developments"
          aside={
            <>
              OECD Economic Outlook · UN World Population Prospects {WPP.revision} · World Bank · V-Dem
              <br />
              figures retrieved {PROJECTIONS_RETRIEVED} · headlines refreshed every half hour
            </>
          }
        >
          What the world is inventing and building — the space race and its companies, science and its breakthroughs, technology, medicine and biology,
          energy and fusion, and the great international projects: the week's headlines in each, and under them the published figures
        </PageHeader>

        <SectionNav label="Fields of development" sections={SECTIONS} />

        {/* Every field, one under another: its name, the week's headlines that name it, then its figures - a part at a time,
            from the chips under the headlines. A field with no figures of its own (breakthroughs) opens its headlines as a
            list. */}
        {FIELDS.map((field) => {
          const part = parts[field.id] ?? field.parts[0]?.id ?? "";
          return (
            <section key={field.id} id={field.id} aria-label={field.label} className="scroll-mt-36 flex flex-col gap-4 pt-4">
              <div className="flex items-center gap-4">
                <h2 className="text-xl sm:text-2xl font-bold font-sans leading-tight" style={{ color: head }}>
                  {field.label}
                </h2>
                <div className="flex-1 h-px" style={{ background: look.grid }} />
              </div>
              {/* Shown once the page's one read of the week's headlines is in, so that eight banners do not each ask for it. */}
              {news.done && (
                <HeadlinesBanner
                  label={field.news.label}
                  topics={ALL_TOPICS}
                  days={7}
                  read={400}
                  untagged
                  pick={field.news.pick}
                  open={field.parts.length === 0 && field.id !== "overview"}
                  note={(outlets) => (
                    <>
                      {field.news.note}
                      {field.news.pick ? " They are picked by the words in the headline alone, so a few will be off the subject." : ""} From {outlets}, refreshed every half
                      hour; the tag is the place a story is about. Each links to its source.
                    </>
                  )}
                />
              )}
              {field.parts.length > 1 && (
                <div role="tablist" aria-label={`${field.label}: the figures behind it`} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest mr-1" style={{ color: muted }}>
                    The figures
                  </span>
                  {field.parts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={part === p.id}
                      onClick={() => setParts((w) => ({ ...w, [field.id]: p.id }))}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer ${
                        part === p.id ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
              {/* ── Explorer: every figure of the page, by group, beside its detail - as the
                  Countries and Economies pages have their own ── */}
              {/* Every kind of advancement, innovation and technology the page follows, as asked: field by field, each pressed to open its figures. */}
              {field.id === "overview" && (
                <section aria-labelledby="dev-kinds" className="rounded-2xl p-4" style={look.card}>
                  <div className="flex items-baseline gap-3 pb-3">
                    <h3 id="dev-kinds" className="text-sm font-bold font-sans" style={{ color: head }}>
                      Every kind of development here
                    </h3>
                    <span className="text-[10px] font-sans" style={{ color: muted }}>
                      the advancements, innovations and technologies the page follows - press one for its figures
                    </span>
                  </div>
                  <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                    {FIELDS.filter((f) => f.id !== "overview" && f.parts.length).map((f) => (
                      <div key={f.id} className="min-w-0">
                        <p className="text-[10px] font-mono uppercase tracking-widest mb-1.5" style={{ color: muted }}>
                          {f.label}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {f.parts.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setParts((w) => ({ ...w, [f.id]: p.id }));
                                requestAnimationFrame(() => document.getElementById(f.id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
                              }}
                              className="px-2.5 py-1 rounded-full text-[11px] font-medium font-sans border border-border text-foreground/85 hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {field.id === "overview" && <TrendsExplorer />}
              {/* The Dashboard's drop-down card for the field, under its headlines and over its figures. */}
              {FIELD_DROPS[field.id] && <div className="flex flex-col gap-4">{<DashboardDrops only={FIELD_DROPS[field.id]} />}</div>}
              {part && <div className="flex flex-col gap-6">{figures(part)}</div>}
            </section>
          );
        })}

        <p className="text-[10px] font-sans leading-relaxed max-w-4xl px-1" style={{ color: muted }}>
          Every projection on this page is its publisher's own: the economy from the OECD's and the World Bank's outlooks (projections{" "}
          {first}–{end}, after a record to {first - 1}) and people from the UN's World Population Prospects {WPP.revision} (projections from {WPP.firstProjected}), retrieved {PROJECTIONS_RETRIEVED}.
          The trends are world series retrieved {WORLDVIEW_RETRIEVED}. The page gives no probabilities, confidence scores or sector forecasts, because no body publishes
          them; a change given as a percentage between two years is worked out here from the two published figures.
        </p>
      </div>
    </div>
  );
}
