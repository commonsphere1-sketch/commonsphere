import { useEffect, useMemo, useState } from "react";
import { PageName } from "../components/PageName";
import { FilterBar } from "../components/FilterBar";
import { StyledSelect } from "../components/StyledSelect";
import { NewsDesks } from "../components/NewsDesks";
import { NewsHistory } from "../components/NewsHistory";
import { NewsStories, type StoriesView } from "../components/NewsStories";
import { NewsBanners } from "../components/NewsBanners";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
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
} from "../components/HeadlinesBanner";
import { CONTINENTS, EVENTS, SUBJECTS, inWhere, isWhere, labelOf, wordsOf, type SubjectId, type Where } from "../lib/newsSubjects";
import { parseStored } from "../lib/security";

/**
 * The News page, as asked: every headline the news job has read from the
 * outlets' public feeds (supabase/functions/refresh-data/news.ts), for the
 * whole world, for stories between countries, or for one continent, country
 * or US state - by subject, or by the kind of event it reports - set out as
 * news stories (NewsStories), then every banner on the site (NewsDesks), then
 * moving by region, and by event and subject (NewsBanners), and, below them, the
 * historic accounts of those events by country (NewsHistory). Nothing here is
 * written by the site: each headline is the outlet's own, linking to it.
 * The places and subjects are set out in lib/newsSubjects.ts.
 */

/* A country or a state, for the picker: the countries by name, then the fifty states. */
const PLACE_OPTIONS = [
  { value: "none", label: "A country or US state" },
  ...countriesData
    .filter((c) => !c.uninhabited)
    .map((c) => ({ value: `c:${c.code}`, label: c.name }))
    .sort((a, b) => a.label.localeCompare(b.label)),
  ...usStatesData.map((s) => ({ value: `s:${s.id}`, label: `${s.name} (US state)` })).sort((a, b) => a.label.localeCompare(b.label)),
];

/* ─── Remembered picks ──────────────────────────────────────────────────── */

/* The reader's last picks, kept in this browser only, so the page opens where they left it. */
const KEY = "cs.news";
type Saved = { where: Where; subject: SubjectId; days: number; view: StoriesView };
const DEFAULTS: Saved = { where: "global", subject: "all", days: 2, view: "stories" };
/** A link can name the place (?where=c:FR), as a card on a reader's Dashboard does: all of its news then, over what was last picked. */
function readSaved(): Saved {
  const kept = readKept();
  const asked = new URLSearchParams(window.location.search).get("where");
  return isWhere(asked) ? { ...kept, where: asked, subject: "all" } : kept;
}
function readKept(): Saved {
  try {
    const s = parseStored(localStorage.getItem(KEY)) as Partial<Saved> | null;
    if (!s) return DEFAULTS;
    const where = isWhere(s.where) ? s.where : DEFAULTS.where;
    const subject = s.subject && wordsOf(s.subject) ? s.subject : "all";
    const days = s.days === 1 || s.days === 2 || s.days === 7 ? s.days : DEFAULTS.days;
    return { where, subject, days, view: s.view === "list" ? "list" : "stories" };
  } catch {
    return DEFAULTS;
  }
}

const DAY_OPTIONS = [
  { value: "1", label: "The last day" },
  { value: "2", label: "The last two days" },
  { value: "7", label: "The last week" },
];

const chip = (on: boolean) =>
  `px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
    on ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
  }`;
const fmt = (n: number) => n.toLocaleString("en-US");

export function NewsPage() {
  const [saved] = useState(readSaved);
  const [where, setWhere] = useState<Where>(saved.where);
  const [subject, setSubject] = useState<SubjectId>(saved.subject);
  const [days, setDays] = useState(saved.days);
  const [view, setView] = useState<StoriesView>(saved.view);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ where, subject, days, view }));
    } catch {
      /* A browser that keeps nothing opens the page on its defaults. */
    }
  }, [where, subject, days, view]);
  // Once another place is picked, the address no longer names the one a link opened.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("where") || u.searchParams.get("where") === where) return;
    u.searchParams.delete("where");
    window.history.replaceState(window.history.state, "", u);
  }, [where]);

  const { rows, done, capped } = useHeadlineRead(ALL_TOPICS, days, ALL_READ, true);
  const followed = useFollowedTags();

  // How many each place, subject and event holds, so a pick that would show nothing says so before it is pressed.
  const continentCount = useMemo(() => new Map(CONTINENTS.map((c) => [c, rows.filter(inWhere(`cont:${c}`)).length])), [rows]);
  const intlCount = useMemo(() => rows.filter(inWhere("intl")).length, [rows]);
  const here = useMemo(() => rows.filter(inWhere(where)), [rows, where]);
  const wordCount = useMemo(() => new Map([...SUBJECTS, ...EVENTS].map((s) => [s.id, here.filter((h) => s.re.test(h.title)).length])), [here]);
  const shown = useMemo(() => {
    const re = wordsOf(subject);
    return re ? here.filter((h) => re.test(h.title)) : here;
  }, [here, subject]);
  const sources = useMemo(() => bannerSources(ALL_TOPICS, shown.map((h) => h.outlet)), [shown]);
  const [showSources, setShowSources] = useState(false);
  // A read that stopped short does not reach the start of the window: the list says how far back it goes.
  const reach = capped && rows.length ? backTo(rows[rows.length - 1].published_at) : null;
  const picked = where.startsWith("c:") || where.startsWith("s:") ? where : "none";
  const whereWords =
    where === "global"
      ? "from anywhere"
      : where === "intl"
        ? "between countries"
        : where.startsWith("cont:")
          ? `about ${where.slice(5)}`
          : `about ${placeName(where) ?? where}`;
  const subjectWords = subject === "all" ? "" : ` on ${labelOf(subject)?.toLowerCase()}`;

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-screen-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <PageName>News</PageName>
        </div>

        {/* Every headline, by place, subject and event. The bar of places sticks only while this part of the page is in view, as asked. */}
        <div>
        <div className="flex items-baseline gap-3 px-1 pb-3">
          <h2 className="text-sm font-bold font-sans text-foreground">Every headline</h2>
          <span className="text-[10px] font-sans text-muted-foreground">by place, subject and event</span>
          <span className="flex-1 h-px bg-border" aria-hidden />
        </div>
        {/* Where: the whole world, between countries, a continent, or one country or US state. */}
        <FilterBar label="News by place" className="mb-4" status={done ? `${fmt(rows.length)} headlines read` : "Reading…"}>
          <button type="button" onClick={() => setWhere("global")} aria-pressed={where === "global"} className={chip(where === "global")}>
            Global
          </button>
          <button type="button" onClick={() => setWhere("intl")} aria-pressed={where === "intl"} className={chip(where === "intl")}>
            International · {fmt(intlCount)}
          </button>
          <div className="w-px h-4 bg-border shrink-0" />
          {CONTINENTS.map((c) => (
            <button key={c} type="button" onClick={() => setWhere(`cont:${c}`)} aria-pressed={where === `cont:${c}`} className={chip(where === `cont:${c}`)}>
              {c} · {fmt(continentCount.get(c) ?? 0)}
            </button>
          ))}
          <div className="w-px h-4 bg-border shrink-0" />
          <StyledSelect
            value={picked}
            onValueChange={(v) => setWhere(v === "none" ? "global" : v)}
            options={PLACE_OPTIONS}
            ariaLabel="A country or US state"
            triggerClassName={picked !== "none" ? "text-foreground font-semibold" : ""}
          />
          <div className="w-px h-4 bg-border shrink-0" />
          <StyledSelect value={String(days)} onValueChange={(v) => setDays(Number(v))} options={DAY_OPTIONS} ariaLabel="How far back" />
        </FilterBar>

        {/* What: the subject, or the kind of event, by the words of the headline. */}
        <div role="group" aria-label="News by subject" className="flex flex-wrap items-center gap-1.5 mb-1.5">
          <span className="w-16 shrink-0 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Subject</span>
          <button type="button" onClick={() => setSubject("all")} aria-pressed={subject === "all"} className={chip(subject === "all")}>
            All · {fmt(here.length)}
          </button>
          {SUBJECTS.map((s) => (
            <button key={s.id} type="button" onClick={() => setSubject(s.id)} aria-pressed={subject === s.id} className={chip(subject === s.id)}>
              {s.label} · {fmt(wordCount.get(s.id) ?? 0)}
            </button>
          ))}
        </div>
        <div role="group" aria-label="News by event" className="flex flex-wrap items-center gap-1.5 mb-1">
          <span className="w-16 shrink-0 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Events</span>
          {EVENTS.map((s) => (
            <button key={s.id} type="button" onClick={() => setSubject(s.id)} aria-pressed={subject === s.id} className={chip(subject === s.id)}>
              {s.label} · {fmt(wordCount.get(s.id) ?? 0)}
            </button>
          ))}
        </div>

        {/* The headlines set out as news stories: a carousel, then a card each, as asked. */}
        <section aria-label="Every headline" className="bg-card border border-border rounded-2xl px-4 pb-4 pt-1">
        <NewsStories
          id="news-list"
          rows={shown}
          followed={followed}
          view={view}
          onView={setView}
          summary={
            <>
              <HeadlineCount n={shown.length} /> {whereWords}
              {subjectWords}{" "}
              {reach ? `among the newest ${fmt(rows.length)} read, which go back to ${reach}` : `from ${windowWords(days)}`}, newest first.
              {!done && " Reading…"}
              {done && !rows.length && " The news store gave nothing back just now."}
            </>
          }
        />

        {showSources && <SourcesList {...sources} othersLabel="Also listed now:" />}
        <p className="mt-2 text-[10px] font-sans text-muted-foreground leading-snug">
          <ListToggle open={showSources} onToggle={() => setShowSources((v) => !v)} show={allSourcesLabel(sources)} hide="Hide the sources" />
          {shown.length > 0 && <> · These are from {outletList(shown)}.</>} Each headline is the outlet's own and links to it; the site
          reads the outlets' public feeds every half hour and keeps only the headline, link, outlet and time. A wire story run by
          several outlets is listed once. The places are those a headline names, as the news job tags them; International is a
          headline naming two countries or more, one of them not the United States, whose desks tag every story with it. A subject
          or an event is a match of the headline's words - "election", "tariffs", "riot", "coup", "earthquake", "outbreak" - so a
          headline can sit under more than one, or under none; words that mean something else, such as a trade war or an AI
          revolution, are kept out. ★ marks a place you follow. A story's picture is the flag of the place it names, or its
          subject's icon: the outlets' photographs are theirs.
        </p>
        </section>
        </div>

        {/* Every headline banner on the site, each as its own page shows it, with a link to that page - above the banners by region, as asked. */}
        <div className="mt-8">
          <NewsDesks />
        </div>

        {/* The same headlines moving: a section of banners by region, then one by event and subject, as asked. */}
        <NewsBanners rows={rows} days={days} followed={followed} />

        {/* The historic accounts of these events, country by country, under the headline list, as asked. */}
        <NewsHistory initial={where.startsWith("c:") ? where.slice(2) : where.startsWith("s:") ? "US" : undefined} />
      </div>
    </div>
  );
}
