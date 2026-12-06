/**
 * A day chosen from a month in the site's glass, as asked. The browser's own date picker is drawn by the operating system
 * and takes no styling, so it did not match the site. This is laid out as the site's calendar is (CalendarPopup):
 * - Monday first, with the days of the months either side faded;
 * - today ringed, and the day chosen filled as a chosen chip is;
 * - the month changed with the carets, or brought back to today's.
 * Days before `min` or after `max` cannot be chosen. Days are YYYY-MM-DD, counted as calendar days, with no time of day.
 */
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { CalendarBlank, CaretLeft, CaretRight } from "@phosphor-icons/react";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHOWN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A day's noon in UTC, so that no time zone moves it to the day before or after. */
const at = (day: string) => new Date(`${day}T12:00:00Z`);
const keyOf = (d: Date) => d.toISOString().slice(0, 10);

export function DatePick({
  value,
  onChange,
  today,
  min,
  max,
  placeholder = "Choose a day",
  onClear,
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (day: string) => void;
  /** Today, as the caller counts it (the banners count it in Maryland). */
  today: string;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Given, the month offers to clear the day chosen. */
  onClear?: () => void;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value || min || today).slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1, 12)).getUTCDay() + 6) % 7;
  // From the Monday on or before the first, six weeks: every month fits.
  const cells = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(y, m - 1, 1 - lead + i, 12)));
  const step = (n: number) => setMonth(keyOf(new Date(Date.UTC(y, m - 1 + n, 1, 12))).slice(0, 7));
  const out = (k: string) => (min !== undefined && k < min) || (max !== undefined && k > max);
  const navBtn = "w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-muted/60 text-foreground disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent";

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        // Opened, it shows the month of the day chosen, or of the first day that can be.
        if (o) setMonth((value || (min && min > today ? min : today)).slice(0, 7));
        setOpen(o);
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" aria-label={ariaLabel} className={`flex items-center justify-between gap-2 text-left cursor-pointer ${className}`}>
          <span className={value ? "" : "text-muted-foreground"}>{value ? SHOWN.format(at(value)) : placeholder}</span>
          <CalendarBlank size={15} className="text-muted-foreground shrink-0" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={8} collisionPadding={12} className="dropdown-glass z-50 rounded-xl border p-3 w-[18rem] max-w-[calc(100vw-1.5rem)] animate-fade-in focus:outline-none">
          <div className="flex items-center gap-2 mb-2">
            <p className="text-sm font-bold font-sans text-foreground flex-1">{MONTH.format(at(`${month}-01`))}</p>
            <button type="button" onClick={() => step(-1)} disabled={min !== undefined && month <= min.slice(0, 7)} className={navBtn} aria-label="The month before">
              <CaretLeft size={13} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setMonth(today.slice(0, 7))}
              className="text-[11px] font-sans px-2.5 py-1 rounded-full border border-border text-foreground cursor-pointer hover:bg-muted/60 transition-colors"
            >
              Today
            </button>
            <button type="button" onClick={() => step(1)} disabled={max !== undefined && month >= max.slice(0, 7)} className={navBtn} aria-label="The month after">
              <CaretRight size={13} weight="bold" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={MONTH.format(at(`${month}-01`))}>
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-[9px] font-mono uppercase tracking-wider pb-1 text-muted-foreground" role="columnheader">
                {d}
              </div>
            ))}
            {cells.map((d) => {
              const k = keyOf(d);
              const on = k === value;
              const isToday = k === today;
              const here = k.slice(0, 7) === month;
              const closed = out(k);
              return (
                <button
                  key={k}
                  type="button"
                  role="gridcell"
                  aria-selected={on}
                  aria-label={LONG.format(d)}
                  disabled={closed}
                  onClick={() => {
                    onChange(k);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-[12px] font-sans border transition-colors ${
                    on ? "chip-selected font-semibold" : `${isToday ? "border-foreground font-bold" : "border-transparent"} text-foreground ${closed ? "" : "hover:bg-muted/50"}`
                  } ${closed ? "opacity-25 cursor-not-allowed" : here ? "cursor-pointer" : "opacity-40 cursor-pointer"}`}
                >
                  {d.getUTCDate()}
                </button>
              );
            })}
          </div>
          {onClear && value && (
            <div className="flex justify-end mt-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  onClear();
                  setOpen(false);
                }}
                className="text-[11px] font-sans px-2.5 py-1 rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
