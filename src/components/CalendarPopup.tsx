/**
 * The calendar button: at the top right of every page, below the header,
 * the way the notes button sits at the bottom right. Pressed, it opens a
 * panel with a full calendar - a month at a time, today marked, and the
 * scheduled conferences and events the site holds (calendar2026.ts) on their
 * days - and under it the quarter tracker that was the Dashboard's card.
 *
 * Every entry is the convening body's own, with its page as its source; a
 * month-only entry is set on its month and not on a day nobody has
 * confirmed. It can be set to an area - everywhere, the international meetings,
 * a country or a US state - and then holds that area's elections and city council
 * meetings too (calendarArea.ts); the default area is chosen in Settings.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarBlank, CaretDown, CaretLeft, CaretRight, NavigationArrow, X } from "@phosphor-icons/react";
import { CALENDAR_CHECKED } from "../data/calendar2026";
import { CIVIC_ELECTIONS, COUNCIL_CITIES, COUNCIL_RETRIEVED } from "../data/civicCalendar";

/** Whether the general election of 3 November 2026 is still among the dates held: after it, the note says it has passed. */
const US_GENERAL_HELD = CIVIC_ELECTIONS.some((e) => e.cc === "US");
import { AREA_OPTIONS, CALENDAR_ENTRIES, areaLabel, inArea, useCalendarArea, type CalendarEntry, type EntryKind } from "../lib/calendarArea";
import { StyledSelect } from "./StyledSelect";
import { useTokens } from "./DataExplorer";
import { QuarterTracker } from "./QuarterTracker";
import { SourceLink } from "./SourceLink";
import { useFloatingButton } from "../lib/floatingButtons";
import { usePanelFocus } from "../lib/panelFocus";

const KIND_COLOR: Record<EntryKind, string> = { Political: "#6366f1", Economic: "#f59e0b", Social: "#10b981", Election: "#ef4444", Council: "#0ea5e9", Quarter: "#64748b" };

/**
 * The quarter tracker's quarters on the calendar, as asked: the first and the last day of each calendar quarter of a
 * year, with the US federal fiscal quarter it is - the fiscal year runs from 1 October and is named for the year it
 * ends in. Worked out from the date, as the tracker's are, so they hold for any year and every area.
 */
function quarterEntries(year: number): CalendarEntry[] {
  const out: CalendarEntry[] = [];
  const range = ["1 Jan – 31 Mar", "1 Apr – 30 Jun", "1 Jul – 30 Sept", "1 Oct – 31 Dec"];
  for (let i = 0; i < 4; i++) {
    const fy = i === 3 ? year + 1 : year;
    const fq = ((i + 1) % 4) + 1;
    const last = new Date(year, i * 3 + 3, 0);
    const base = { kind: "Quarter" as const, place: "", org: "", sources: [], cc: "" };
    out.push({
      ...base,
      id: `q-${year}-${i + 1}-begins`,
      name: `Q${i + 1} ${year} begins${i === 3 ? ` · US federal fiscal year ${fy} begins` : ""}`,
      start: keyOf(new Date(year, i * 3, 1)),
      what: `Calendar quarter Q${i + 1}, ${range[i]}; US federal fiscal year ${fy}, Q${fq}.`,
    });
    out.push({
      ...base,
      id: `q-${year}-${i + 1}-ends`,
      name: `Q${i + 1} ${year} ends${i === 2 ? ` · US federal fiscal year ${year} ends` : ""}`,
      start: keyOf(last),
      what: `The last day of calendar Q${i + 1} and of fiscal Q${fq}; Q${((i + 1) % 4) + 1} begins the next day.`,
    });
  }
  return out;
}
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** A local date's key, yyyy-mm-dd. */
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** The days an entry runs on, by key: none for a month-only entry, which is shown on its month. */
function daysOf(e: CalendarEntry): string[] {
  if (e.monthOnly) return [];
  const out: string[] = [];
  const end = fromKey(e.end ?? e.start);
  for (let d = fromKey(e.start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.push(keyOf(d));
  return out;
}
const when = (e: CalendarEntry) =>
  e.monthOnly ? `${new Intl.DateTimeFormat("en-GB", { month: "long" }).format(fromKey(e.start))}, days not yet published` : e.end && e.end !== e.start ? `${SHORT.format(fromKey(e.start))} – ${SHORT.format(fromKey(e.end))}` : SHORT.format(fromKey(e.start));

/** The month, a day to a cell, for the area chosen: everywhere, the international meetings, a country or a US state. */
function MonthCalendar({ wide = false }: { wide?: boolean } = {}) {
  const t = useTokens();
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState<string | null>(null);
  const [area, setArea] = useCalendarArea();
  // The area's entries, and the quarters of the years in view, which belong to every area.
  const entries = useMemo(
    () => [...CALENDAR_ENTRIES.filter((e) => inArea(e, area)), ...[month.getFullYear() - 1, month.getFullYear(), month.getFullYear() + 1].flatMap(quarterEntries)],
    [area, month],
  );
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEntry[]>();
    for (const e of entries) for (const k of daysOf(e)) m.set(k, [...(m.get(k) ?? []), e]);
    return m;
  }, [entries]);
  const cells = useMemo(() => {
    // From the Monday on or before the first, six weeks: every month fits.
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i));
  }, [month]);
  const monthOnly = entries.filter((e) => e.monthOnly && fromKey(e.start).getMonth() === month.getMonth() && fromKey(e.start).getFullYear() === month.getFullYear());
  const inMonth = entries.filter((e) => {
    const s = fromKey(e.start);
    const end = fromKey(e.end ?? e.start);
    return !e.monthOnly && end >= new Date(month.getFullYear(), month.getMonth(), 1) && s < new Date(month.getFullYear(), month.getMonth() + 1, 1);
  });
  const list = picked ? (byDay.get(picked) ?? []) : inMonth;
  const kinds = [...new Set(entries.map((e) => e.kind))] as EntryKind[];
  const step = (n: number) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
    setPicked(null);
  };
  const navBtn = "w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-muted/60";
  return (
    <section className="rounded-2xl p-4" style={{ background: t.cardBg, border: t.cardBorder }} aria-label="Calendar">
      <div className="flex items-center gap-2 mb-2">
        <h3 className="text-sm font-bold font-sans flex-1" style={{ color: t.headText }}>
          {MONTH.format(month)}
        </h3>
        <button type="button" onClick={() => step(-1)} className={navBtn} style={{ color: t.headText }} aria-label="The month before">
          <CaretLeft size={13} weight="bold" />
        </button>
        <button
          type="button"
          onClick={() => {
            setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            setPicked(keyOf(today));
          }}
          className="text-[11px] font-sans px-2.5 py-1 rounded-full border border-border cursor-pointer hover:bg-muted/60"
          style={{ color: t.headText }}
        >
          Today
        </button>
        <button type="button" onClick={() => step(1)} className={navBtn} style={{ color: t.headText }} aria-label="The month after">
          <CaretRight size={13} weight="bold" />
        </button>
      </div>
      {/* The area, as asked: everywhere, the international meetings, a country or a US state - the default is set in Settings. */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: t.mutedText }}>
          Showing
        </span>
        <StyledSelect
          value={area}
          onValueChange={(v) => {
            setArea(v);
            setPicked(null);
          }}
          options={AREA_OPTIONS}
          ariaLabel="The area the calendar shows"
          triggerClassName="px-2.5 py-1 rounded-full border border-border text-foreground"
        />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={MONTH.format(month)}>
        {WEEKDAYS.map((d) => (
          <div key={d} className="text-[9px] font-mono uppercase tracking-wider pb-1" style={{ color: t.mutedText }} role="columnheader">
            {d}
          </div>
        ))}
        {cells.map((d) => {
          const k = keyOf(d);
          const here = d.getMonth() === month.getMonth();
          const events = byDay.get(k) ?? [];
          const isToday = k === keyOf(today);
          const on = picked === k;
          return (
            <button
              key={k}
              type="button"
              role="gridcell"
              aria-selected={on}
              aria-label={`${DAY.format(d)}${events.length ? `: ${events.length} ${events.length === 1 ? "entry" : "entries"}` : ""}`}
              onClick={() => setPicked(on ? null : k)}
              className={`relative rounded-lg ${wide ? "h-16 lg:h-20" : "h-9"} flex flex-col items-center justify-start pt-1 cursor-pointer transition-colors hover:bg-muted/50`}
              style={{
                opacity: here ? 1 : 0.35,
                background: on ? (t.isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)") : "transparent",
                border: isToday ? `1px solid ${t.headText}` : `1px solid transparent`,
              }}
            >
              <span className={`text-[12px] font-sans ${isToday ? "font-bold" : ""}`} style={{ color: t.headText }}>
                {d.getDate()}
              </span>
              {events.length > 0 && (
                <span className="flex gap-0.5 mt-1" aria-hidden>
                  {[...new Set(events.map((e) => e.kind))].slice(0, 3).map((kd) => (
                    <span key={kd} className="w-1.5 h-1.5 rounded-full" style={{ background: KIND_COLOR[kd] }} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3">
        {kinds.map((kd) => (
          <span key={kd} className="inline-flex items-center gap-1.5 text-[10px] font-sans" style={{ color: t.mutedText }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: KIND_COLOR[kd] }} aria-hidden />
            {kd === "Council" ? "City council" : kd === "Quarter" ? "Quarter begins or ends" : kd}
          </span>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t" style={{ borderColor: t.gridLine }}>
        <p className="text-[10px] font-mono uppercase tracking-widest mb-2" style={{ color: t.mutedText }}>
          {picked ? DAY.format(fromKey(picked)) : `${MONTH.format(month)} · ${areaLabel(area)} · ${inMonth.filter((e) => e.kind !== "Quarter").length + monthOnly.length} scheduled`}
        </p>
        {list.length === 0 && (picked || monthOnly.length === 0) ? (
          <p className="text-[11px] font-sans" style={{ color: t.mutedText }}>
            Nothing the site holds for {areaLabel(area)} is scheduled {picked ? "that day" : "this month"}.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {[...list, ...(picked ? [] : monthOnly)].map((e) => (
              <li key={e.id} className="flex gap-2.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: KIND_COLOR[e.kind] }} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[12px] font-sans font-semibold leading-snug" style={{ color: t.headText }}>
                    {e.name}
                  </p>
                  <p className="text-[10.5px] font-sans leading-snug" style={{ color: t.mutedText }}>
                    {[when(e), e.place, e.org].filter(Boolean).join(" · ")}
                  </p>
                  {e.what && (
                    <p className="text-[11px] font-sans leading-snug mt-0.5" style={{ color: t.bodyText }}>
                      {e.what}
                    </p>
                  )}
                  {/* Directions to where it is held, as asked: a maps search for its street address or its city, opened in a new tab. */}
                  {e.directions && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.directions)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Directions to ${e.directions}, on Google Maps`}
                      className="inline-flex items-center gap-1 mt-1.5 mr-1.5 px-2 h-5 rounded-full border border-border/70 bg-background/40 text-[9px] font-mono uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors align-top"
                    >
                      <NavigationArrow size={9} weight="fill" aria-hidden />
                      Directions
                    </a>
                  )}
                  {e.sources.length > 0 && <SourceLink sources={e.sources} className="mt-1" />}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[10px] font-sans mt-3 leading-snug" style={{ color: t.mutedText }}>
          Meetings and conferences are taken from the convening body's own page, checked on {CALENDAR_CHECKED}. Elections outside the United States are Wikidata's, kept where a date
          cites a page, which is listed first;{" "}
          {US_GENERAL_HELD
            ? "US elections are the general election of 3 November 2026 in every state, with its ballot from the Senate's and the National Governors Association's records - special elections for appointed seats are not given."
            : "the US general election of 3 November 2026 has passed, and special elections for appointed seats are not given."}{" "}
          City council meetings are those {COUNCIL_CITIES.length} US cities listed on {COUNCIL_RETRIEVED}; the
          city's own page is the record. Town halls are not listed: no open source gathers them. Scheduled dates can move. The quarters are the quarter tracker's, worked out from the date: the calendar year's, and the US federal fiscal year's, which begins on 1 October.
        </p>
      </div>
    </section>
  );
}

export function CalendarPopup() {
  const t = useTokens();
  const [open, setOpen] = useState(false);
  const [shown] = useFloatingButton("calendar");
  /* Opened, the window starts at its top, so that the whole month is in view, as asked. */
  const windowRef = useRef<HTMLDivElement>(null);
  /* The quarter tracker, under the calendar: the button in the title goes straight to it, as asked. */
  const trackerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) windowRef.current?.scrollTo({ top: 0 });
  }, [open]);
  /* The window has no full-screen button: it was taken off, as asked. */
  const wide = false;
  usePanelFocus(open, windowRef, "[data-tour='calendar']");
  // Escape closes it from anywhere on the page while no window is open; from inside it, see its onKeyDown below.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (windowRef.current?.contains(document.activeElement) || document.querySelector("[aria-modal='true']")) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // The button, unless the reader has taken it off in Settings, as asked - there alone, not on the button itself.
  if (!open)
    return shown ? (
      <button data-tour="calendar" onClick={() => setOpen(true)} className="notes-fab fixed top-20 right-4 z-40 w-9 h-9 rounded-full flex items-center justify-center hover:scale-105" aria-label="Open the calendar" title="Calendar and quarter tracker">
        <CalendarBlank size={16} weight="fill" />
      </button>
    ) : null;

  return (
    <div
      ref={windowRef}
      data-floating
      role="dialog"
      aria-label="Calendar and quarter tracker"
      tabIndex={-1}
      onKeyDown={(e) => {
        // Escape inside it closes it, and not a window open behind it; a list open inside it closes first.
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          setOpen(false);
        }
      }}
      className={`focus:outline-none fixed z-50 rounded-2xl shadow-2xl modal-glass border overflow-y-auto transition-all duration-300 ${wide ? "inset-4 top-20" : "top-20 right-4 w-[min(44rem,calc(100vw-2rem))] max-h-[calc(100vh-6rem)]"}`}
    >
      <div className="p-6">
        <div className="window-title">
          <div className="flex items-baseline gap-x-3 flex-wrap min-w-0 flex-1 py-1">
            <h2 className="text-xl font-bold font-sans text-foreground leading-tight inline-flex items-center gap-2">
              <CalendarBlank size={18} weight="fill" aria-hidden /> Calendar
            </h2>
            <span className="text-xs font-medium font-sans text-foreground/80">and the quarter tracker</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => trackerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans px-3 py-1.5 rounded-full border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              Quarter tracker
              <CaretDown size={11} weight="bold" aria-hidden />
            </button>
            <button onClick={() => setOpen(false)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close the calendar">
              <X size={18} />
            </button>
          </div>
        </div>
        {/* Full screen, the calendar takes the wide column and the quarter tracker the narrow one beside it, as asked. */}
        <div className={`grid gap-4 ${wide ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] items-start" : "grid-cols-1"}`}>
          <MonthCalendar wide={wide} />
          <div ref={trackerRef} className="scroll-mt-4">
            <QuarterTracker isLight={t.isLight} cardBg={t.cardBg} cardBorder={t.cardBorder} headText={t.headText} mutedText={t.mutedText} gridLine={t.gridLine} />
          </div>
        </div>
      </div>
    </div>
  );
}
