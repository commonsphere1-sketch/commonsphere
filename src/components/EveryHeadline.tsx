import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, X } from "@phosphor-icons/react";
import { FilterBar } from "./FilterBar";
import { StyledSelect } from "./StyledSelect";
import { NewsStories, type StoriesView } from "./NewsStories";
import { CategoryMark } from "./NewsCustomize";
import {
  ALL_READ,
  ALL_TOPICS,
  HeadlineCount,
  ListToggle,
  SourcesList,
  allSourcesLabel,
  backTo,
  bannerSources,
  outletList,
  placeName,
  useFollowedTags,
  useHeadlineRead,
  windowWords,
} from "./HeadlinesBanner";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { CONTINENTS, inWhere, isWhere, type Where } from "../lib/newsSubjects";
import { CONDITION_GROUPS, conditionLabel, conditionOf, isCondition, type ConditionId } from "../lib/newsConditions";
import { conditionOn, readOff, regionOn } from "../lib/newsCategories";
import { parseStored } from "../lib/security";

/**
 * Every headline the news job has read, set out as stories (NewsStories) under one bar - the place, the subject, how far back,
 * and a word to look for: the News page's own panel, and the same one on the Dashboard, as asked. What is picked in one is what
 * the other opens on.
 */

/* A country or a state, for the bar's list of places: the countries by name, then the fifty states. */
const byName = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);
/* Georgia is both: closed, the list still says which was picked. */
const COUNTRIES = new Set(countriesData.map((c) => c.name));
const PLACES = [
  { label: "Countries", options: countriesData.filter((c) => !c.uninhabited).map((c) => ({ value: `c:${c.code}`, label: c.name })).sort(byName) },
  { label: "US states", options: usStatesData.map((s) => ({ value: `s:${s.id}`, label: COUNTRIES.has(s.name) ? `${s.name} (US state)` : s.name })).sort(byName) },
];

/* ─── Remembered picks ──────────────────────────────────────────────────── */

/* The reader's last picks, kept in this browser only, so the panel opens where they left it. */
const KEY = "cs.news";
type Saved = { where: Where; subject: ConditionId | "all"; days: number; view: StoriesView; /** The categories turned off (lib/newsCategories.ts). */ off: string[] };
const DEFAULTS: Saved = { where: "global", subject: "all", days: 2, view: "stories", off: [] };
function readKept(): Saved {
  try {
    const s = parseStored(localStorage.getItem(KEY)) as Partial<Saved> | null;
    if (!s) return DEFAULTS;
    const where = isWhere(s.where) ? s.where : DEFAULTS.where;
    const subject = isCondition(s.subject) ? s.subject : "all";
    const days = s.days === 1 || s.days === 2 || s.days === 7 ? s.days : DEFAULTS.days;
    return { where, subject, days, view: s.view === "list" ? "list" : "stories", off: readOff(s.off) };
  } catch {
    return DEFAULTS;
  }
}
/** A link to the News page can name the place (?where=c:FR), as a card on a reader's Dashboard does: all of its news then, over what was last picked. */
function readAsked(kept: Saved): Saved {
  const asked = new URLSearchParams(window.location.search).get("where");
  return isWhere(asked) ? { ...kept, where: asked, subject: "all" } : kept;
}
const keptAs = ({ where, subject, days, view, off }: Omit<Saved, "off"> & { off: Iterable<string> }) => JSON.stringify({ where, subject, days, view, off: [...off] });

const DAY_OPTIONS = [
  { value: "1", label: "The last day" },
  { value: "2", label: "The last two days" },
  { value: "7", label: "The last week" },
];
export const LONGEST = Math.max(...DAY_OPTIONS.map((o) => Number(o.value)));

export const chip = (on: boolean) =>
  `px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
    on ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
  }`;
/** One of the bar's drop-downs: a pill as the chips are, its words dark once it narrows the page. */
const pick = (on: boolean) => `!text-[11px] px-3 py-1 rounded-full border whitespace-nowrap ${on ? "!text-foreground font-semibold border-foreground/50" : "border-border"}`;
const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * The headlines, and what is picked of them. `byLink`: the page's address may name the place. `enabled`: nothing is read until
 * the panel is wanted.
 */
export function useNews({ byLink = false, enabled = true }: { byLink?: boolean; enabled?: boolean } = {}) {
  const [kept] = useState(readKept);
  const [saved] = useState(() => (byLink ? readAsked(kept) : kept));
  const [where, setWhere] = useState<Where>(saved.where);
  const [subject, setSubject] = useState(saved.subject);
  const [days, setDays] = useState(saved.days);
  const [view, setView] = useState<StoriesView>(saved.view);
  const [off, setOff] = useState(() => new Set(saved.off));
  const [q, setQ] = useState("");
  // Kept once something is changed, not for having been looked at.
  const last = useRef(keptAs(kept));
  useEffect(() => {
    const now = keptAs({ where, subject, days, view, off });
    if (now === last.current) return;
    last.current = now;
    try {
      localStorage.setItem(KEY, now);
    } catch {
      /* A browser that keeps nothing opens the panel on its defaults. */
    }
  }, [where, subject, days, view, off]);
  /** The categories turned on and off. What is picked in the bar does not stay on one no longer shown. */
  const choose = (next: Set<string>) => {
    setOff(next);
    if (where.startsWith("cont:") && next.has(`region:${where.slice(5)}`)) setWhere("global");
    if (next.has(`condition:${subject}`)) setSubject("all");
  };
  // Once another place is picked, the address no longer names the one a link opened.
  useEffect(() => {
    if (!byLink) return;
    const u = new URL(window.location.href);
    if (!u.searchParams.has("where") || u.searchParams.get("where") === where) return;
    u.searchParams.delete("where");
    window.history.replaceState(window.history.state, "", u);
  }, [byLink, where]);

  const { rows, done, capped } = useHeadlineRead(ALL_TOPICS, days, ALL_READ, true, undefined, enabled);
  const followed = useFollowedTags();

  // Those about a condition the reader has on; and of them, those in a region they have on. A place picked by name is shown whatever its region.
  const about = useMemo(() => rows.filter(conditionOn(off)), [rows, off]);
  const mine = useMemo(() => about.filter(regionOn(off)), [about, off]);
  const here = useMemo(() => (where === "global" || where === "intl" ? mine : about).filter(inWhere(where)), [mine, about, where]);
  const shown = useMemo(() => (subject === "all" ? here : here.filter((h) => conditionOf(h) === subject)), [here, subject]);
  const showAll = () => {
    setWhere(DEFAULTS.where);
    setSubject(DEFAULTS.subject);
    setDays(DEFAULTS.days);
    setQ("");
  };
  return { where, setWhere, subject, setSubject, days, setDays, view, setView, off, choose, q, setQ, rows, done, capped, followed, about, mine, here, shown, showAll };
}
export type News = ReturnType<typeof useNews>;

/** The list of places, in the bar and in the heading of the News page's conditions: one choice, wherever it is made. */
export function PlacePick({ news: { where, setWhere, off, about, mine } }: { news: News }) {
  // How many each place holds, so a pick that would show nothing says so before it is pressed.
  const continentCount = useMemo(() => new Map(CONTINENTS.map((c) => [c, about.filter(inWhere(`cont:${c}`)).length])), [about]);
  const intlCount = useMemo(() => mine.filter(inWhere("intl")).length, [mine]);
  return (
    <StyledSelect
      value={where}
      onValueChange={setWhere}
      options={[
        { value: "global", label: `Everywhere · ${fmt(mine.length)}` },
        { value: "intl", label: `International · ${fmt(intlCount)}` },
      ]}
      groups={[
        {
          label: "Regions",
          options: CONTINENTS.filter((c) => !off.has(`region:${c}`) || where === `cont:${c}`).map((c) => ({
            value: `cont:${c}`,
            label: `${c} · ${fmt(continentCount.get(c) ?? 0)}`,
            icon: <CategoryMark label={c} />,
          })),
        },
        ...PLACES,
      ].filter((g) => g.options.length > 0)}
      ariaLabel="Place"
      triggerClassName={pick(where !== "global")}
    />
  );
}

/** One bar for what is shown, as asked: the place, the subject, how far back, and words to look for. A category turned off is not in its lists. */
export function NewsBar({ news, className = "" }: { news: News; className?: string }) {
  const { where, subject, setSubject, days, setDays, off, q, setQ, here, showAll } = news;
  const count = useMemo(() => {
    const m = new Map<ConditionId, number>();
    for (const h of here) m.set(conditionOf(h), (m.get(conditionOf(h)) ?? 0) + 1);
    return m;
  }, [here]);
  return (
    <FilterBar label="Which headlines are shown" className={`over-pictures mb-3 ${className}`} search={{ value: q, onChange: setQ, placeholder: "Filter by word or outlet…" }}>
      <PlacePick news={news} />
      <StyledSelect
        value={subject}
        onValueChange={(v) => setSubject(isCondition(v) ? v : "all")}
        options={[{ value: "all", label: `Every subject · ${fmt(here.length)}` }]}
        groups={CONDITION_GROUPS.map((g) => ({
          label: g.label,
          options: g.items.filter((c) => !off.has(`condition:${c.id}`)).map((c) => ({ value: c.id, label: `${c.label} · ${fmt(count.get(c.id) ?? 0)}`, icon: <CategoryMark label={c.label} /> })),
        })).filter((g) => g.options.length > 0)}
        ariaLabel="Subject"
        triggerClassName={pick(subject !== "all")}
      />
      <StyledSelect value={String(days)} onValueChange={(v) => setDays(Number(v))} options={DAY_OPTIONS} ariaLabel="How far back" triggerClassName={pick(days !== DEFAULTS.days)} />
      {(where !== "global" || subject !== "all" || days !== DEFAULTS.days || q) && (
        <button type="button" onClick={showAll} className={`inline-flex items-center gap-1 ${chip(false)}`}>
          <X size={10} weight="bold" aria-hidden /> Clear
        </button>
      )}
    </FilterBar>
  );
}

/** The headlines set out as news stories: a carousel, then a card each, as asked. `first`: how many cards before "Show more". */
export function NewsPanel({ news, id, first, brief = false }: { news: News; id: string; first?: number; /** The sources in a line, the rest of the note being on the News page. */ brief?: boolean }) {
  const { where, subject, days, view, setView, off, q, rows, done, capped, followed, shown } = news;
  const sources = useMemo(() => bannerSources(ALL_TOPICS, shown.map((h) => h.outlet)), [shown]);
  const [showSources, setShowSources] = useState(false);
  // A read that stopped short does not reach the start of the window: the list says how far back it goes.
  const reach = capped && rows.length ? backTo(rows[rows.length - 1].published_at) : null;
  const whereWords =
    where === "global"
      ? "from anywhere"
      : where === "intl"
        ? "between countries"
        : where.startsWith("cont:")
          ? `about ${where.slice(5)}`
          : `about ${placeName(where) ?? where}`;
  const subjectWords = subject === "all" ? "" : ` under “${conditionLabel(subject)}”`;
  return (
    <section aria-label="Every headline" className="bg-card border border-border rounded-2xl px-4 pb-4 pt-1">
      <NewsStories
        id={id}
        rows={shown}
        followed={followed}
        q={q}
        view={view}
        onView={setView}
        first={first}
        reading={!done}
        summary={
          <>
            <HeadlineCount n={shown.length} /> {whereWords}
            {subjectWords}{" "}
            {reach ? `among the newest ${fmt(rows.length)} read, which go back to ${reach}` : `from ${windowWords(days)}`}, newest first.
            {!done && " Reading…"}
            {done && !rows.length && " The news store gave nothing back just now."}
            {off.size > 0 && ` You have ${off.size} ${off.size === 1 ? "category" : "categories"} turned off.`}
          </>
        }
      />

      {showSources && <SourcesList {...sources} othersLabel="Also listed now:" />}
      <p className="mt-2 text-[10px] font-sans text-muted-foreground leading-snug">
        <ListToggle open={showSources} onToggle={() => setShowSources((v) => !v)} show={allSourcesLabel(sources)} hide="Hide the sources" />
        {shown.length > 0 && <> · These are from {outletList(shown)}.</>} Each headline is the outlet's own and links to it
        {brief ? (
          <>
            . Its subject is worked out from its words alone, so some will be under the wrong one. A story's picture is the flag of the
            place it names, or its subject's icon.
          </>
        ) : (
          <>
            ; the site reads the outlets' public feeds every half hour and keeps only the headline, link, outlet and time. A wire
            story run by several outlets is listed once. The places are those a headline names, as the news job tags them;
            International is a headline naming two countries or more, one of them not the United States, whose desks tag every story
            with it. A headline is under one subject, the one most of its words are about, or where they say none, its desk's. That
            is worked out from the words alone, so some will be under the wrong one. ★ marks a place you follow. A story's picture is
            the flag of the place it names, or its subject's icon: the outlets' photographs are theirs.
          </>
        )}
      </p>
    </section>
  );
}

/** The panel on the Dashboard, as asked. Read when it is nearly in view: it is well down the page. */
export default function NewsSection() {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const watch = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "600px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [near]);
  const news = useNews({ enabled: near });
  return (
    <section ref={box} aria-labelledby={id} className="min-w-0">
      <div className="flex items-center gap-3 px-1 pb-3">
        <h2 id={id} className="text-sm font-bold font-sans text-foreground">
          News stories
        </h2>
        <span className="flex-1 h-px bg-border" aria-hidden />
        <Link to="/dashboard/news" className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          News page <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
      </div>
      {/* It stays with its card here: the Dashboard has bars of its own. */}
      <NewsBar news={news} className="!static" />
      <NewsPanel news={news} id="dashboard-news" first={6} brief />
    </section>
  );
}
