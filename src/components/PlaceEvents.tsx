/**
 * What is happening in a place, in its window: what official bodies have
 * published about it lately - disaster alerts (GDACS), significant
 * earthquakes (USGS), the US and UK travel advisories, the CDC's travel
 * health notices and US presidential documents (the Federal Register) - newest
 * first.
 *
 * The refresh-data Edge Function reads those feeds every hour into
 * place_events (supabase/functions/refresh-data/events.ts), each row tagged
 * with the countries and US states it concerns: "c:DE" for a country, "s:oh"
 * for a state. Every row is its publisher's: the title, the line it gives,
 * its level, its date and the link to it. The site adds nothing but the
 * places, read from the publisher's own country fields or from the names in
 * its title. An event that concerns other places too names them, so what
 * passes between two countries shows in both their windows.
 *
 * A place with nothing listed has nothing from these six bodies in the time
 * the site keeps, which is not a finding that nothing is happening there.
 */
import { useEffect, useState } from "react";
import { Pulse } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { ChipRow } from "./ChipRow";
import { SourceLink } from "./SourceLink";
import { namesTag, placeName } from "./HeadlinesBanner";

type Row = {
  id: string;
  kind: string;
  title: string;
  summary: string | null;
  level: string | null;
  happened_at: string;
  places: string[];
  source: string;
  source_url: string;
};

/** How long the events job keeps an event (EVENTS_KEEP_DAYS in events.ts). */
const KEEP_DAYS = 120;

/** Each body, as the row names it. */
const BODY: Record<string, string> = {
  gdacs: "GDACS",
  usgs: "USGS",
  "state-dept": "US State Department",
  cdc: "US CDC",
  fcdo: "UK FCDO",
  "federal-register": "Federal Register",
};

/** The chips: what kind of notice, grouped by the bodies that issue it. */
type Group = "hazard" | "travel" | "health" | "federal";
const GROUP_OF: Record<string, Group> = {
  gdacs: "hazard",
  usgs: "hazard",
  "state-dept": "travel",
  fcdo: "travel",
  cdc: "health",
  "federal-register": "federal",
};
const GROUP: Record<Group, string> = {
  hazard: "Disasters and earthquakes",
  travel: "Travel advice",
  health: "Health notices",
  federal: "US presidential documents",
};
const ORDER: Group[] = ["hazard", "travel", "health", "federal"];

const SOURCES = [
  { label: "GDACS - disaster alerts (CC BY 4.0)", url: "https://www.gdacs.org/" },
  { label: "USGS - significant earthquakes", url: "https://earthquake.usgs.gov/earthquakes/map/" },
  { label: "US State Department - travel advisories", url: "https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html" },
  { label: "US CDC - travel health notices", url: "https://wwwnc.cdc.gov/travel/notices" },
  { label: "UK FCDO - foreign travel advice (Open Government Licence v3.0)", url: "https://www.gov.uk/foreign-travel-advice" },
  { label: "Federal Register - presidential documents", url: "https://www.federalregister.gov/presidential-documents" },
];

/** A level's colour, 1 the mildest and 4 the gravest: the bodies' own four steps, and their orange and red (as the status report had them). */
const LEVEL = ["#16a34a", "#d97706", "#ea580c", "#e11d48"];
/** The step a body's own level stands on, or none: "Level 3" of the State Department's or CDC's four, GDACS's orange and red, PAGER's green to red. */
function step(level: string | null): number | null {
  if (!level) return null;
  const n = /^Level ([1-4])$/.exec(level);
  if (n) return Number(n[1]);
  const c = /\b(green|yellow|orange|red)\b/i.exec(level);
  return c ? ["green", "yellow", "orange", "red"].indexOf(c[1].toLowerCase()) + 1 : null;
}

/** The day, as the publisher dates it: a notice's day is its whole precision, so no "hours ago". */
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const cache = new Map<string, { at: number; rows: Row[] }>();

/** The events that concern a place, newest first. */
function usePlaceEvents(tag: string): { rows: Row[]; done: boolean } {
  const [rows, setRows] = useState<Row[]>(() => cache.get(tag)?.rows ?? []);
  const [done, setDone] = useState(() => cache.has(tag));
  useEffect(() => {
    const db = supabase;
    const hit = cache.get(tag);
    if (!db || (hit && Date.now() - hit.at < 10 * 60_000)) {
      setRows(hit?.rows ?? []);
      setDone(true);
      return;
    }
    let live = true;
    setDone(false);
    db.from("place_events")
      .select("id, kind, title, summary, level, happened_at, places, source, source_url")
      .contains("places", [tag])
      .order("happened_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        const clean = (error || !data ? [] : (data as Row[])).filter((r) => typeof r.title === "string" && /^https:\/\//.test(r.source_url) && r.source in BODY);
        if (!error) cache.set(tag, { at: Date.now(), rows: clean });
        if (live) {
          setRows(clean);
          setDone(true);
        }
      });
    return () => {
      live = false;
    };
  }, [tag]);
  return { rows, done };
}

export function PlaceEvents({ tag, name, className = "mb-4" }: { /** The place's tag: "c:DE", "s:oh". */ tag: string; name: string; className?: string }) {
  const { rows, done } = usePlaceEvents(tag);
  const [group, setGroup] = useState<Group | "all">("all");
  const [all, setAll] = useState(false);
  const groups = ORDER.map((g) => ({ g, n: rows.filter((r) => GROUP_OF[r.source] === g).length })).filter((x) => x.n > 0);
  const shown = group === "all" ? rows : rows.filter((r) => GROUP_OF[r.source] === group);
  const list = all ? shown : shown.slice(0, 8);
  const chip = (on: boolean) =>
    `text-[11px] font-sans font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${on ? "chip-selected" : "border-border text-foreground hover:bg-muted/60"}`;
  return (
    <div className={`modal-tile rounded-lg p-4 ${className}`}>
      <div className="flex items-start gap-2 mb-3">
        <div className="p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0">
          <Pulse size={13} weight="bold" />
        </div>
        <div className="min-w-0">
          <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest">What's Happening</h3>
          <p className="text-[10px] text-muted-foreground font-sans mt-0.5">
            What official bodies have published about {name} lately · disaster alerts, earthquakes, travel advisories, health notices and US presidential documents, newest first
          </p>
        </div>
      </div>

      {!done ? (
        <p className="text-[11px] font-sans text-muted-foreground">Reading the official feeds…</p>
      ) : rows.length === 0 ? (
        <>
          <p className="text-[11px] font-sans text-muted-foreground leading-relaxed">
            None of the six bodies the site reads has published anything about {name} in the last {KEEP_DAYS} days that the site keeps. That is what their feeds hold, not a
            finding that nothing is happening there.
          </p>
          <SourceLink sources={SOURCES} className="mt-2" />
        </>
      ) : (
        <>
          <ChipRow className="mb-3" label="Show one kind of notice">
            <button type="button" onClick={() => setGroup("all")} aria-pressed={group === "all"} className={chip(group === "all")}>
              All <span className="font-mono font-normal opacity-70">{rows.length}</span>
            </button>
            {groups.map((x) => (
              <button key={x.g} type="button" onClick={() => setGroup(x.g)} aria-pressed={group === x.g} className={chip(group === x.g)}>
                {GROUP[x.g]} <span className="font-mono font-normal opacity-70">{x.n}</span>
              </button>
            ))}
          </ChipRow>
          <ul className="flex flex-col">
            {list.map((r) => {
              const s = step(r.level);
              // The other places it concerns: what passes between this place and them. A state and the
              // United States are one within the other, not two parties, so neither is named in the other's window.
              const within = (p: string) => (tag.startsWith("s:") && p === "c:US") || (tag === "c:US" && p.startsWith("s:"));
              const others = r.places.filter((p) => p !== tag && !within(p)).map(placeName).filter((n): n is string => !!n);
              const also = namesTag(others);
              const level = r.level && !r.title.includes(r.level) ? r.level : null;
              return (
                <li key={r.id} className="border-b border-border last:border-b-0">
                  <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="group block py-2">
                    <span className="flex items-start gap-1.5">
                      {s && <span aria-hidden className="inline-block w-2 h-2 rounded-full shrink-0 mt-[5px]" style={{ background: LEVEL[s - 1] }} />}
                      <span className="block text-[12px] font-sans text-foreground leading-snug group-hover:underline">{r.title}</span>
                    </span>
                    {r.summary && <span className="block text-[11px] font-sans text-muted-foreground leading-snug mt-0.5">{r.summary}</span>}
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] font-mono text-muted-foreground mt-1">
                      <span>
                        {BODY[r.source]} · {r.kind} · {day(r.happened_at)}
                        {level ? ` · ${level}` : ""}
                      </span>
                      {also && (
                        <span title={`Also concerns ${others.join(", ")}`} className={`text-[9px] font-sans font-semibold px-1.5 py-px rounded-full ${also.tone}`}>
                          with {also.text}
                        </span>
                      )}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          {shown.length > 8 && (
            <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="show-more mt-2 text-[11px] font-semibold font-sans text-secondary hover:opacity-70 transition-opacity cursor-pointer">
              {all ? "Show the newest eight" : `Show all ${shown.length}`}
            </button>
          )}
          <p className="text-[10px] font-sans text-muted-foreground leading-relaxed mt-3">
            Each item is its body's own - its title, its line, its level and its date - and links to it; the site reads the six feeds every hour and keeps {KEEP_DAYS} days. The
            dot is the body's own level, green the mildest and red the gravest. An item that concerns other places names them, so what passes between two countries shows
            in both their windows. Contains public sector information licensed under the Open Government Licence v3.0.
          </p>
          <SourceLink sources={SOURCES} className="mt-1" />
        </>
      )}
    </div>
  );
}
