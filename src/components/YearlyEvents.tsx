/**
 * The year's events, on the Dashboard under Compare, as asked: a calendar of the days the world marks - the United
 * Nations' international days, each country's own national day, and the holidays and festivals most widely kept - with
 * what each is and where it is kept. The events are the card's main block, with a small calendar to pick the day by in its
 * top right corner, as asked; a day's events are followed by those that come after it.
 *
 * The entries are static/events/yearly.json, built by build-yearly-events.cjs from the UN's list, the World Factbook's
 * national days, records of public holidays and Pew Research Center's count of them; each names its own sources. It is
 * fetched when the page comes near the card. Dates that move are worked out in the builder for the years it covers, and
 * the card goes no further than those; a festival whose date is set year by year is given only where a date has been
 * published, and the card names those it leaves out.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarStar, CaretDown, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { COUNTRY_OF } from "../data/placeIndex";
import { useTokens } from "../lib/cardTokens";
import { ROW_GLOW } from "../lib/rowGlow";
import { ChipRow } from "./ChipRow";
import { SourceLink } from "./SourceLink";
import { StyledSelect } from "./StyledSelect";

type Kind = "un" | "nat" | "hol";
interface YearlyEvent {
  id: string;
  n: string;
  k: Kind;
  /** The month and day, for one that never moves. */
  f?: [number, number];
  /** Its first day in each year, for one that does. */
  y?: Record<string, string[]>;
  /** How many days it runs. */
  len?: number;
  /** "moon": set by the sighting of the new moon; "eve": begins at sunset the evening before. */
  note?: "moon" | "eve";
  /** The countries and territories named, by code, and those of them where it is kept only in part. */
  p?: string[];
  q?: string[];
  /** How the UN set it; the site's own words; the World Factbook's; Wikipedia's, and the article's title. */
  b?: string;
  t?: string;
  h?: string;
  x?: string;
  a?: string;
  /** Where it is kept. */
  w: string;
  s: [string, string][];
}
interface Yearly {
  read: string;
  from: number;
  to: number;
  events: YearlyEvent[];
}
/** An event in one year: the first and last day it falls on. */
interface Turn {
  e: YearlyEvent;
  start: Date;
  end: Date;
}

const KINDS: { id: Kind; label: string; one: string; color: string }[] = [
  { id: "un", label: "UN days", one: "UN day", color: "#0ea5e9" },
  { id: "nat", label: "National days", one: "National day", color: "#ef4444" },
  { id: "hol", label: "Holidays and festivals", one: "Holiday or festival", color: "#f59e0b" },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k])) as Record<Kind, (typeof KINDS)[number]>;
const ORDER: Record<Kind, number> = { hol: 0, un: 1, nat: 2 };
const EVERYWHERE = "all";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat("en-GB", { month: "long" }).format(new Date(2026, i, 1)));
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
const FULL = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const NAMED = new Map(countriesData.map((c) => [c.code, c.name]));

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayAfter = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const nameOf = (cc: string) => NAMED.get(cc) ?? cc;

/** The times an event comes round in a year. */
function turns(e: YearlyEvent, year: number): Turn[] {
  const starts = e.f ? [new Date(year, e.f[0] - 1, e.f[1])] : (e.y?.[year] ?? []).map((md) => new Date(year, Number(md.slice(0, 2)) - 1, Number(md.slice(3))));
  return starts.map((start) => ({ e, start, end: dayAfter(start, (e.len ?? 1) - 1) }));
}
const span = (t: Turn) => (keyOf(t.start) === keyOf(t.end) ? SHORT.format(t.start) : `${SHORT.format(t.start)} – ${SHORT.format(t.end)}`);

/** When it is: the day it always has, or this year's and the next one's, for one that moves. */
function whenOf(t: Turn): string {
  const { e, start, end } = t;
  const days = keyOf(start) === keyOf(end) ? FULL.format(start) : `${SHORT.format(start)} – ${FULL.format(end)}`;
  if (e.f) return (e.len ?? 1) > 1 ? `Every year, from ${LONG.format(start)} to ${LONG.format(end)}.` : `Every year, on ${LONG.format(start)}.`;
  const next = turns(e, start.getFullYear() + 1)[0];
  return `${days}. The date moves from year to year${next ? `; the next ${(e.len ?? 1) > 1 ? "begins" : "is"} on ${FULL.format(next.start)}` : ""}.`;
}

function Flag({ cc }: { cc: string }) {
  return <img src={`https://flagcdn.com/w40/${cc.toLowerCase()}.png`} alt="" loading="lazy" className="h-2.5 w-auto rounded-[2px] shrink-0" />;
}

/** The countries and territories named, each a link to its window; past two rows' worth, the rest are behind a button. */
function Places({ e, first }: { e: YearlyEvent; first: string }) {
  const t = useTokens();
  const navigate = useNavigate();
  const [all, setAll] = useState(false);
  // The country chosen leads.
  const list = useMemo(() => [...(e.p ?? [])].sort((a, b) => Number(b === first) - Number(a === first)), [e, first]);
  if (!list.length) return null;
  const shown = all || list.length <= 14 ? list : list.slice(0, 12);
  return (
    <ul className="flex flex-wrap gap-1.5 mt-2" aria-label="Countries and territories">
      {shown.map((cc) => (
        <li key={cc}>
          <button
            type="button"
            onClick={() => COUNTRY_OF[cc] && navigate(`/dashboard/countries?open=${COUNTRY_OF[cc]}`)}
            disabled={!COUNTRY_OF[cc]}
            title={COUNTRY_OF[cc] ? `Open ${nameOf(cc)}` : undefined}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-border text-[10.5px] font-sans transition-colors enabled:cursor-pointer enabled:hover:bg-muted/60"
            style={{ color: t.bodyText }}
          >
            <Flag cc={cc} />
            {nameOf(cc)}
            {e.q?.includes(cc) && <span style={{ color: t.mutedText }}>in part</span>}
          </button>
        </li>
      ))}
      {list.length > 14 && (
        <li>
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            aria-expanded={all}
            className="px-2 py-0.5 rounded-full border border-dashed border-border text-[10.5px] font-semibold font-sans cursor-pointer transition-colors hover:bg-muted/60"
            style={{ color: t.headText }}
          >
            {all ? "Show fewer" : `${list.length - shown.length} more`}
          </button>
        </li>
      )}
    </ul>
  );
}

/** One event: its name, days and kind, and opened, what it is, where it is kept and its sources. */
function EventRow({ turn, open, onToggle, read, country }: { turn: Turn; open: boolean; onToggle: () => void; read: string; country: string }) {
  const t = useTokens();
  const { e } = turn;
  const kind = KIND[e.k];
  const places = e.p ?? [];
  const id = `yearly-${e.id}-${keyOf(turn.start)}`;
  const label = "text-[9px] font-mono uppercase tracking-widest";
  return (
    <li style={{ borderBottom: `1px solid ${t.gridLine}` }}>
      {/* Lit in its kind's colour when pointed at, as asked, by the site's row highlight (ROW_GLOW) with the Commodities card's
          glowing dot; and kept lit while it is open, as that card's rows are. */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className={`group w-[calc(100%+1rem)] -mx-2 px-2 my-1 py-2 rounded-[0.5rem] flex items-start gap-2.5 text-left cursor-pointer ${ROW_GLOW} ${
          open ? "bg-[color-mix(in_srgb,var(--row)_10%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--row)_35%,transparent)]" : ""
        }`}
        style={{ "--row": t.ink(kind.color) } as CSSProperties}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full mt-2 shrink-0 transition-shadow duration-200 group-hover:shadow-[0_0_6px_1px_var(--row)] ${open ? "shadow-[0_0_6px_1px_var(--row)]" : ""}`}
          style={{ background: "var(--row)" }}
          aria-hidden
        />
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-sans font-semibold leading-snug" style={{ color: t.headText }}>
            {e.n}
          </span>
          <span className="block text-[11px] font-sans leading-snug mt-0.5" style={{ color: t.mutedText }}>
            {[span(turn), kind.one, places.length === 0 ? "" : places.length <= 2 ? places.map(nameOf).join(" and ") : `${places.length} countries and territories named`].filter(Boolean).join(" · ")}
          </span>
        </span>
        {places.length > 0 && places.length <= 2 && (
          <span className="flex gap-1 mt-1 shrink-0" aria-hidden>
            {places.map((cc) => (
              <Flag key={cc} cc={cc} />
            ))}
          </span>
        )}
        <CaretDown size={11} weight="bold" aria-hidden className={`mt-1 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} style={{ color: t.mutedText }} />
      </button>
      {open && (
        <div id={id} className="pl-4 pb-4 flex flex-col gap-3">
          <div className="flex flex-col gap-2 text-[13px] font-sans leading-relaxed" style={{ color: t.bodyText }}>
            {e.t && <p>{e.t}</p>}
            {e.x && (
              <div>
                <p>{e.x}</p>
                <p className="text-[9.5px] mt-0.5" style={{ color: t.mutedText }}>
                  Shortened from Wikipedia's article “{e.a}”, read on {FULL.format(new Date(`${read}T12:00:00`))}, under{" "}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 decoration-dotted">
                    CC BY-SA 4.0
                  </a>
                  .
                </p>
              </div>
            )}
            {e.h && (
              <div>
                <p>{e.h}</p>
                <p className="text-[9.5px] mt-0.5" style={{ color: t.mutedText }}>
                  From The World Factbook's history of the country.
                </p>
              </div>
            )}
            {e.b && <p>{e.b}</p>}
          </div>
          <div>
            <h4 className={label} style={{ color: t.mutedText }}>
              When
            </h4>
            <p className="text-[13px] font-sans leading-relaxed mt-0.5" style={{ color: t.bodyText }}>
              {whenOf(turn)}
              {e.note === "moon" && " This is the date expected by the Umm al-Qura calendar, worked out here; each country goes by its own sighting of the moon, so it can be a day either side."}
              {e.note === "eve" && " It begins at sunset the evening before."}
            </p>
          </div>
          <div>
            <h4 className={label} style={{ color: t.mutedText }}>
              Where
            </h4>
            <p className="text-[13px] font-sans leading-relaxed mt-0.5" style={{ color: t.bodyText }}>
              {e.w}
            </p>
            <Places e={e} first={country} />
          </div>
          <SourceLink sources={e.s.map(([l, url]) => ({ label: l, url }))} className="!mt-0" />
        </div>
      )}
    </li>
  );
}

/** The card's two columns: the events, its main block, and a small calendar in its top right corner, as asked. */
function Calendar({ data, head }: { data: Yearly; head: ReactNode }) {
  const t = useTokens();
  const today = useMemo(() => new Date(), []);
  const clamp = (d: Date) => (d.getFullYear() < data.from ? new Date(data.from, 0, 1) : d.getFullYear() > data.to ? new Date(data.to, 11, 1) : d);
  const [month, setMonth] = useState(() => clamp(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [picked, setPicked] = useState<string | null>(() => keyOf(today));
  const [kind, setKind] = useState<Kind | "all">("all");
  const [country, setCountry] = useState(EVERYWHERE);
  /** The event opened: the first of the list until the reader opens another, or closes it (""). */
  const [open, setOpen] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  /** The day the arrow keys are on, given the focus once the month it is in is drawn. */
  const wanted = useRef<string | null>(null);

  const countryOptions = useMemo(
    () => [
      { value: EVERYWHERE, label: "Everywhere" },
      ...[...new Set(data.events.flatMap((e) => e.p ?? []))].map((cc) => ({ value: cc, label: nameOf(cc) })).sort((a, b) => a.label.localeCompare(b.label)),
    ],
    [data],
  );
  // A country's calendar is what names it; the UN's days are for every member state, and stay under their own chip.
  const kept = useMemo(
    () => data.events.filter((e) => (kind === "all" || e.k === kind) && (country === EVERYWHERE || e.p?.includes(country) || (kind === "un" && !e.p))),
    [data, kind, country],
  );
  const year = month.getFullYear();
  /** Every day of the years in view that something falls on, a run of days on each of its days; of a kind, the fullest described first. */
  const byDay = useMemo(() => {
    const m = new Map<string, Turn[]>();
    for (const e of kept)
      for (const turn of [year - 1, year, year + 1].flatMap((y) => (y < data.from || y > data.to ? [] : turns(e, y))))
        for (let d = turn.start; d <= turn.end; d = dayAfter(d, 1)) {
          const k = keyOf(d);
          const on = m.get(k);
          if (on) on.push(turn);
          else m.set(k, [turn]);
        }
    for (const list of m.values()) list.sort((a, b) => ORDER[a.e.k] - ORDER[b.e.k] || Number(!a.e.x) - Number(!b.e.x) || a.e.n.localeCompare(b.e.n));
    return m;
  }, [kept, year, data]);
  const inMonth = useMemo(() => {
    const last = new Date(year, month.getMonth() + 1, 0);
    return kept
      .flatMap((e) => [year - 1, year].flatMap((y) => (y < data.from ? [] : turns(e, y))))
      .filter((turn) => turn.end >= month && turn.start <= last)
      .sort((a, b) => a.start.getTime() - b.start.getTime() || ORDER[a.e.k] - ORDER[b.e.k] || a.e.n.localeCompare(b.e.n));
  }, [kept, month, year, data]);
  const weeks = useMemo(() => {
    const lead = (month.getDay() + 6) % 7;
    const cells = Array.from({ length: 42 }, (_, i) => new Date(year, month.getMonth(), 1 - lead + i));
    return Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  }, [month, year]);
  /** Those with no date held for the year in view. */
  const undated = kept.filter((e) => e.y && !e.y[year]?.length).map((e) => e.n);

  const list = picked ? (byDay.get(picked) ?? []) : inMonth;
  const idOf = (turn: Turn) => `${turn.e.id} ${keyOf(turn.start)}`;
  const opened = open ?? (picked && list.length ? idOf(list[0]) : "");
  /** What comes after the day picked, listed under it. */
  const later = useMemo(() => {
    if (!picked) return [];
    const y = Number(picked.slice(0, 4));
    return kept
      .flatMap((e) => [y, y + 1].flatMap((v) => (v > data.to ? [] : turns(e, v))))
      .filter((turn) => keyOf(turn.start) > picked)
      .sort((a, b) => a.start.getTime() - b.start.getTime() || ORDER[a.e.k] - ORDER[b.e.k] || a.e.n.localeCompare(b.e.n))
      .slice(0, 10);
  }, [picked, kept, data]);

  // A new day, month or filter: the list starts at its top, with its first event open.
  useEffect(() => {
    setOpen(null);
    pane.current?.scrollTo({ top: 0 });
  }, [picked, month, kind, country]);
  // An event the reader opens is brought to the top of the list, so that what it says is in view and not below its foot.
  useEffect(() => {
    const box = pane.current;
    const row = open ? box?.querySelector<HTMLElement>("button[aria-controls^='yearly-'][aria-expanded='true']") : null;
    if (!box || !row) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // By the row's own margin, so that the line above it does not double the header's.
    box.scrollBy({ top: row.getBoundingClientRect().top - box.getBoundingClientRect().top - 4, behavior: still ? "auto" : "smooth" });
  }, [open]);
  useEffect(() => {
    if (!wanted.current) return;
    grid.current?.querySelector<HTMLElement>(`[data-day="${wanted.current}"]`)?.focus();
    wanted.current = null;
  });

  const inRange = (d: Date) => d.getFullYear() >= data.from && d.getFullYear() <= data.to;
  const show = (d: Date, day: boolean) => {
    if (!inRange(d)) return;
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setPicked(day ? keyOf(d) : null);
  };
  const step = (n: number) => show(new Date(year, month.getMonth() + n, 1), false);
  // One stop for the Tab key; the arrows go a day or a week, Page Up and Down a month, Home and End to the ends of the week.
  const onKey = (ev: KeyboardEvent, d: Date) => {
    const week = (d.getDay() + 6) % 7;
    const to: Record<string, Date> = {
      ArrowLeft: dayAfter(d, -1),
      ArrowRight: dayAfter(d, 1),
      ArrowUp: dayAfter(d, -7),
      ArrowDown: dayAfter(d, 7),
      Home: dayAfter(d, -week),
      End: dayAfter(d, 6 - week),
      PageUp: new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth(), 0).getDate())),
      PageDown: new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate())),
    };
    const go = to[ev.key];
    if (!go) return;
    ev.preventDefault();
    if (!inRange(go)) return;
    wanted.current = keyOf(go);
    show(go, true);
  };
  // The day the Tab key lands on: the one picked, else today, else the first of the month.
  const inView = (k: string | null) => k !== null && k.slice(0, 7) === keyOf(month).slice(0, 7);
  const stop = inView(picked) ? picked : inView(keyOf(today)) ? keyOf(today) : keyOf(month);

  const chip = (on: boolean) =>
    `px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${on ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"}`;
  const navBtn = "w-7 h-7 rounded-full flex items-center justify-center transition-colors enabled:cursor-pointer enabled:hover:bg-muted/60 disabled:opacity-25";
  const selectBtn = "!text-sm !font-bold !text-foreground";
  const small = "text-[11px] font-sans px-2.5 py-1 rounded-full border border-border cursor-pointer transition-colors hover:bg-muted/60 shrink-0";

  const row = (turn: Turn) => {
    const id = idOf(turn);
    return <EventRow key={id} turn={turn} open={opened === id} onToggle={() => setOpen(opened === id ? "" : id)} read={data.read} country={country} />;
  };
  /** What the events are and are not: under the calendar, and on a phone at the foot of the card. */
  const about = (
    <>
      The United Nations' international days, the national day of each country and territory that has one, and the holidays and festivals most widely kept: not every public holiday of every country. Read on{" "}
      {FULL.format(new Date(`${data.read}T12:00:00`))}. Dates that move are worked out here from each one's rule, for {data.from} to {data.to}.
      {country !== EVERYWHERE && kind !== "un" && " The UN's days are for all of its member states, and are under “UN days”."}
      {undated.length > 0 && ` Not shown in ${year}, as the site has no date for that year: ${undated.join("; ")}.`}
    </>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_15.5rem] lg:grid-cols-[minmax(0,1fr)_16.5rem] md:grid-rows-[auto_minmax(0,1fr)] gap-x-7 gap-y-4 px-5 pt-3.5 pb-5">
      <div className="min-w-0">
        {head}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3.5">
          <StyledSelect value={country} onValueChange={setCountry} options={countryOptions} ariaLabel="The country whose events are shown" triggerClassName="px-3 py-1 rounded-full border border-border !text-[11px] text-foreground" />
          <ChipRow label="Which events are shown" className="basis-full sm:basis-0 flex-1 min-w-0">
            <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className={chip(kind === "all")}>
              {country === EVERYWHERE ? "All" : "All its own"}
            </button>
            {KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={`${chip(kind === k.id)} inline-flex items-center gap-1.5`}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: t.ink(k.color) }} aria-hidden />
                {k.label}
              </button>
            ))}
          </ChipRow>
        </div>
      </div>

      <div className="md:col-start-2 md:row-start-1 md:row-span-2">
        <div className="flex items-center gap-1 mb-2">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <StyledSelect
              value={String(month.getMonth())}
              onValueChange={(v) => show(new Date(year, Number(v), 1), false)}
              options={MONTHS.map((label, i) => ({ value: String(i), label }))}
              ariaLabel="Month"
              triggerClassName={selectBtn}
            />
            <StyledSelect
              value={String(year)}
              onValueChange={(v) => show(new Date(Number(v), month.getMonth(), 1), false)}
              options={Array.from({ length: data.to - data.from + 1 }, (_, i) => ({ value: String(data.from + i), label: String(data.from + i) }))}
              ariaLabel="Year"
              triggerClassName={selectBtn}
            />
          </div>
          <button type="button" onClick={() => step(-1)} disabled={!inRange(new Date(year, month.getMonth() - 1, 1))} className={navBtn} style={{ color: t.headText }} aria-label="The month before">
            <CaretLeft size={13} weight="bold" />
          </button>
          <button type="button" onClick={() => step(1)} disabled={!inRange(new Date(year, month.getMonth() + 1, 1))} className={navBtn} style={{ color: t.headText }} aria-label="The month after">
            <CaretRight size={13} weight="bold" />
          </button>
        </div>
        <div ref={grid} role="grid" aria-label={`${MONTHS[month.getMonth()]} ${year}`}>
          <div role="row" className="grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-[8.5px] font-mono uppercase pb-1" style={{ color: t.mutedText }} role="columnheader">
                {d}
              </div>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={keyOf(week[0])} role="row" className="grid grid-cols-7 gap-0.5 mb-0.5 text-center">
              {week.map((d) => {
                const k = keyOf(d);
                const on = picked === k;
                const isToday = k === keyOf(today);
                const events = byDay.get(k) ?? [];
                return (
                  <button
                    key={k}
                    type="button"
                    role="gridcell"
                    data-day={k}
                    aria-selected={on}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={`${DAY.format(d)}: ${events.length === 0 ? "no events" : `${events.length} ${events.length === 1 ? "event" : "events"}`}`}
                    tabIndex={k === stop ? 0 : -1}
                    disabled={!inRange(d)}
                    onClick={() => (on ? setPicked(null) : show(d, true))}
                    onKeyDown={(ev) => onKey(ev, d)}
                    className="relative rounded-lg h-10 md:h-8 flex flex-col items-center justify-start pt-1.5 md:pt-1 transition-colors enabled:cursor-pointer enabled:hover:bg-muted/50"
                    style={{
                      opacity: d.getMonth() === month.getMonth() ? 1 : 0.6,
                      background: on ? (t.isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)") : "transparent",
                      border: `1px solid ${isToday ? t.headText : "transparent"}`,
                    }}
                  >
                    <span className={`text-[11px] leading-[14px] font-sans tabular-nums ${isToday ? "font-bold" : ""}`} style={{ color: t.headText }}>
                      {d.getDate()}
                    </span>
                    {events.length > 0 && (
                      <span className="flex gap-0.5 mt-1 md:mt-[3px]" aria-hidden>
                        {KINDS.filter((x) => events.some((turn) => turn.e.k === x.id)).map((x) => (
                          <span key={x.id} className="w-1 h-1 rounded-full" style={{ background: t.ink(x.color) }} />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="hidden md:block text-[10px] font-sans mt-3 leading-snug" style={{ color: t.mutedText }}>
          {about}
        </p>
      </div>

      {/* Beside the calendar, the list adds no height of its own and fills what the calendar and its note leave it, so that
          its foot is level with the note's, as asked. */}
      <div className="min-w-0 flex flex-col md:h-0 md:min-h-full">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 pb-2.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
          <h3 className="flex-1 min-w-0 text-base font-bold font-sans leading-snug" style={{ color: t.headText }} aria-live="polite">
            {picked ? DAY.format(new Date(`${picked}T12:00:00`)) : `${MONTHS[month.getMonth()]} ${year}`}{" "}
            <span className="font-normal text-[11px] ml-1 whitespace-nowrap" style={{ color: t.mutedText }}>
              {list.length} {list.length === 1 ? "event" : "events"}
            </span>
          </h3>
          {picked !== keyOf(today) && (
            <button type="button" onClick={() => show(today, true)} className={small} style={{ color: t.headText }}>
              Today
            </button>
          )}
          {picked && (
            <button type="button" onClick={() => setPicked(null)} className={small} style={{ color: t.headText }}>
              Whole month
            </button>
          )}
        </div>
        {/* Wider than the column by the rows' own reach and their glow, which a scrolling box would cut off at its edge. */}
        <div ref={pane} className="-mx-3.5 px-3.5 max-h-[34rem] md:max-h-none md:flex-1 md:min-h-0 overflow-y-auto" tabIndex={-1}>
          {list.length === 0 ? (
            <p className="py-3.5 text-[12px] font-sans" style={{ color: t.mutedText }}>
              The site has no event for {picked === keyOf(today) ? "today" : picked ? "that day" : "this month"}
              {country === EVERYWHERE ? "" : ` in ${nameOf(country)}`}.
            </p>
          ) : (
            <ul>{list.map(row)}</ul>
          )}
          {later.length > 0 && (
            <>
              <h4 className="text-[10px] font-mono uppercase tracking-widest pt-4 pb-1" style={{ color: t.mutedText }}>
                {picked === keyOf(today) ? "Coming up" : "The days after"}
              </h4>
              <ul>{later.map(row)}</ul>
            </>
          )}
        </div>
        <p className="md:hidden text-[10px] font-sans mt-4 leading-snug" style={{ color: t.mutedText }}>
          {about}
        </p>
      </div>
    </div>
  );
}

export default function YearlyEvents() {
  const t = useTokens();
  const box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [data, setData] = useState<Yearly | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const watch = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "600px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || data || failed) return;
    let gone = false;
    fetch("/events/yearly.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Yearly) => !gone && setData(d))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [near, data, failed]);
  const head = (
    <div className="flex items-center gap-2.5">
      <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-muted/60 text-foreground">
        <CalendarStar size={13} weight="fill" aria-hidden />
      </div>
      <h2 id="yearly-events-title" className="text-sm font-bold font-sans" style={{ color: t.headText }}>
        Annual Events
      </h2>
      {data && <span className="text-[10px] font-mono px-2 py-0.5 rounded-full tabular-nums border border-border text-muted-foreground">{data.events.length} events</span>}
    </div>
  );
  return (
    <section ref={box} aria-labelledby="yearly-events-title" className="rounded-2xl overflow-hidden" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      {data ? (
        <Calendar data={data} head={head} />
      ) : (
        <div className="px-5 pt-3.5 pb-5 min-h-[34rem] md:min-h-[27rem] text-[11px] font-sans" style={{ color: t.mutedText }}>
          <div className="mb-3.5">{head}</div>
          {failed ? (
            <>
              <p>The events could not be loaded.</p>
              <button type="button" onClick={() => setFailed(false)} className="mt-2 px-2.5 py-1 rounded-full border border-border cursor-pointer transition-colors hover:bg-muted/60" style={{ color: t.headText }}>
                Try again
              </button>
            </>
          ) : (
            <p>Loading the year's events…</p>
          )}
        </div>
      )}
    </section>
  );
}
