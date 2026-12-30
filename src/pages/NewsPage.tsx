import { useEffect, useMemo, useState } from "react";
import { PageName } from "../components/PageName";
import { FilterBar } from "../components/FilterBar";
import { StyledSelect } from "../components/StyledSelect";
import { SlidersHorizontal, X } from "@phosphor-icons/react";
import { NewsDesks } from "../components/NewsDesks";
import { NewsHistory } from "../components/NewsHistory";
import { NewsStories, type StoriesView } from "../components/NewsStories";
import { ConditionBanners, RegionBanners } from "../components/NewsBanners";
import { CategoryMark, NewsCustomize } from "../components/NewsCustomize";
import { SavedArticles } from "../components/SavedArticles";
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
import { CONTINENTS, inWhere, isWhere, type Where } from "../lib/newsSubjects";
import { CONDITION_GROUPS, conditionLabel, conditionOf, isCondition, type ConditionId } from "../lib/newsConditions";
import { conditionOn, readOff, regionOn } from "../lib/newsCategories";
import { parseStored } from "../lib/security";

/**
 * The News page, as asked: every headline the news job has read from the
 * outlets' public feeds (supabase/functions/refresh-data/news.ts), for the
 * whole world, for stories between countries, or for one continent, country
 * or US state, by what it is about, set out as news stories (NewsStories);
 * then a banner for each region (RegionBanners); the condition of the place
 * picked, each headline under one side of it (ConditionBanners); the banners of
 * leaders, cities and relations (NewsDesks); and the historic accounts of the
 * events the news reports, by country (NewsHistory). Nothing here is
 * written by the site: each headline is the outlet's own, linking to it.
 * The places and subjects are set out in lib/newsSubjects.ts.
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

/* The reader's last picks, kept in this browser only, so the page opens where they left it. */
const KEY = "cs.news";
type Saved = { where: Where; subject: ConditionId | "all"; days: number; view: StoriesView; /** The categories turned off (lib/newsCategories.ts). */ off: string[] };
const DEFAULTS: Saved = { where: "global", subject: "all", days: 2, view: "stories", off: [] };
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
    const subject = isCondition(s.subject) ? s.subject : "all";
    const days = s.days === 1 || s.days === 2 || s.days === 7 ? s.days : DEFAULTS.days;
    return { where, subject, days, view: s.view === "list" ? "list" : "stories", off: readOff(s.off) };
  } catch {
    return DEFAULTS;
  }
}

const DAY_OPTIONS = [
  { value: "1", label: "The last day" },
  { value: "2", label: "The last two days" },
  { value: "7", label: "The last week" },
];
const LONGEST = Math.max(...DAY_OPTIONS.map((o) => Number(o.value)));

const chip = (on: boolean) =>
  `px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
    on ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
  }`;
/** One of the bar's drop-downs: a pill as the chips are, its words dark once it narrows the page. */
const pick = (on: boolean) => `!text-[11px] px-3 py-1 rounded-full border whitespace-nowrap ${on ? "!text-foreground font-semibold border-foreground/50" : "border-border"}`;
const fmt = (n: number) => n.toLocaleString("en-US");

export function NewsPage() {
  const [saved] = useState(readSaved);
  const [where, setWhere] = useState<Where>(saved.where);
  const [subject, setSubject] = useState(saved.subject);
  const [days, setDays] = useState(saved.days);
  const [view, setView] = useState<StoriesView>(saved.view);
  const [off, setOff] = useState(() => new Set(saved.off));
  const [customizing, setCustomizing] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ where, subject, days, view, off: [...off] }));
    } catch {
      /* A browser that keeps nothing opens the page on its defaults. */
    }
  }, [where, subject, days, view, off]);
  /** The categories turned on and off. What is picked in the bars does not stay on one no longer shown. */
  const choose = (next: Set<string>) => {
    setOff(next);
    if (where.startsWith("cont:") && next.has(`region:${where.slice(5)}`)) setWhere("global");
    if (next.has(`condition:${subject}`)) setSubject("all");
  };
  // From a region's banner to its condition, once the page is laid out for it: the list of stories above is shorter by then,
  // and the banners between are drawn, which is why it looks again.
  const [toCondition, setToCondition] = useState(0);
  useEffect(() => {
    if (!toCondition) return;
    const go = () => document.getElementById("news-condition")?.scrollIntoView({ behavior: "instant", block: "start" });
    go();
    const again = window.setTimeout(go, 120);
    return () => window.clearTimeout(again);
  }, [toCondition]);
  // Once another place is picked, the address no longer names the one a link opened.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("where") || u.searchParams.get("where") === where) return;
    u.searchParams.delete("where");
    window.history.replaceState(window.history.state, "", u);
  }, [where]);

  const { rows, done, capped } = useHeadlineRead(ALL_TOPICS, days, ALL_READ, true);
  const followed = useFollowedTags();

  // Those about a condition the reader has on; and of them, those in a region they have on. A place picked by name is shown whatever its region.
  const about = useMemo(() => rows.filter(conditionOn(off)), [rows, off]);
  const mine = useMemo(() => about.filter(regionOn(off)), [about, off]);
  // How many each place and each condition holds, so a pick that would show nothing says so before it is pressed.
  const continentCount = useMemo(() => new Map(CONTINENTS.map((c) => [c, about.filter(inWhere(`cont:${c}`)).length])), [about]);
  const intlCount = useMemo(() => mine.filter(inWhere("intl")).length, [mine]);
  const here = useMemo(() => (where === "global" || where === "intl" ? mine : about).filter(inWhere(where)), [mine, about, where]);
  const count = useMemo(() => {
    const m = new Map<ConditionId, number>();
    for (const h of here) m.set(conditionOf(h), (m.get(conditionOf(h)) ?? 0) + 1);
    return m;
  }, [here]);
  const shown = useMemo(() => (subject === "all" ? here : here.filter((h) => conditionOf(h) === subject)), [here, subject]);
  const sources = useMemo(() => bannerSources(ALL_TOPICS, shown.map((h) => h.outlet)), [shown]);
  const [showSources, setShowSources] = useState(false);
  const showAll = () => {
    setWhere(DEFAULTS.where);
    setSubject(DEFAULTS.subject);
    setDays(DEFAULTS.days);
    setQ("");
  };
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
  // The page that holds the figures of the place picked, and its Current Status.
  const named = where.startsWith("c:") ? countriesData.find((c) => `c:${c.code}` === where) : where.startsWith("s:") ? usStatesData.find((s) => `s:${s.id}` === where) : undefined;
  const figures = named
    ? { to: `/dashboard/${where.startsWith("c:") ? "countries" : "states"}?open=${named.id}`, label: `${named.name}: figures and current status` }
    : { to: "/dashboard/worldview", label: "The world's figures, on the Worldview page" };
  /** The list of places, in the bar and in the heading of the conditions: one choice, wherever it is made. */
  const placePick = (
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

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-screen-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <PageName>News</PageName>
        </div>

        {/* The reader's own, at the top of the page, as asked: the articles they have saved, and which categories of news they see. */}
        <div className="mb-8">
          <div className="flex items-center gap-3 px-1 pb-3">
            <h2 className="text-sm font-bold font-sans text-foreground">Your news</h2>
            <span className="text-[10px] font-sans text-muted-foreground">the articles you save, and the categories you see</span>
            <span className="flex-1 h-px bg-border" aria-hidden />
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              aria-expanded={customizing}
              aria-controls="news-customize"
              className={`inline-flex items-center gap-1.5 shrink-0 ${chip(customizing)}`}
            >
              <SlidersHorizontal size={13} weight="bold" aria-hidden /> Customize{off.size > 0 && ` · ${off.size} off`}
            </button>
          </div>
          {customizing && <NewsCustomize id="news-customize" off={off} onChange={choose} />}
          <SavedArticles />
        </div>

        {/* Every headline, and one bar for what is shown of them, as asked: the place, the subject, how far back, and words to
            look for. It sticks only while this part of the page is in view. A category turned off above is not in its lists. */}
        <div>
        <div className="flex items-baseline gap-3 px-1 pb-3">
          <h2 className="text-sm font-bold font-sans text-foreground">Every headline</h2>
          <span className="text-[10px] font-sans text-muted-foreground">by place and by what it is about</span>
          <span className="flex-1 h-px bg-border" aria-hidden />
        </div>
        <FilterBar label="Which headlines are shown" className="over-pictures mb-3" search={{ value: q, onChange: setQ, placeholder: "Filter by word or outlet…" }}>
          {placePick}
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

        {/* The headlines set out as news stories: a carousel, then a card each, as asked. */}
        <section aria-label="Every headline" className="bg-card border border-border rounded-2xl px-4 pb-4 pt-1">
        <NewsStories
          id="news-list"
          rows={shown}
          followed={followed}
          q={q}
          view={view}
          onView={setView}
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
          {shown.length > 0 && <> · These are from {outletList(shown)}.</>} Each headline is the outlet's own and links to it; the site
          reads the outlets' public feeds every half hour and keeps only the headline, link, outlet and time. A wire story run by
          several outlets is listed once. The places are those a headline names, as the news job tags them; International is a
          headline naming two countries or more, one of them not the United States, whose desks tag every story with it. A headline
          is under one subject, the one most of its words are about, or where they say none, its desk's. That is worked out from the
          words alone, so some will be under the wrong one. ★ marks a place you follow. A story's picture is the flag of the place it names, or its
          subject's icon: the outlets' photographs are theirs.
        </p>
        </section>
        </div>

        {/* By region, above the conditions, as asked. */}
        <RegionBanners
          rows={mine}
          days={days}
          followed={followed}
          off={off}
          onCondition={(w) => {
            setWhere(w);
            setToCondition((n) => n + 1);
          }}
        />

        {/* The condition of the place picked, as asked: each headline once, under the side of it that it is about. */}
        <ConditionBanners id="news-condition" rows={here} days={days} followed={followed} off={off} picker={placePick} figures={figures} done={done} onLonger={days < LONGEST ? { label: `Look back over ${windowWords(LONGEST)}`, go: () => setDays(LONGEST) } : undefined} />

        {/* By who and what a headline names. */}
        <NewsDesks off={off} />

        {/* The historic accounts of these events, country by country, under the headline list, as asked. */}
        <NewsHistory initial={where.startsWith("c:") ? where.slice(2) : where.startsWith("s:") ? "US" : undefined} />
      </div>
    </div>
  );
}
