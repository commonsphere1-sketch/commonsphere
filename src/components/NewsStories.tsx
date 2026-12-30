import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowSquareOut, CaretLeft, CaretRight, ListBullets, MagnifyingGlass, Pause, Play, SquaresFour, X } from "@phosphor-icons/react";
import { HeadlineList, headlineItem } from "./HeadlinesBanner";
import { StarMark, StoryCard, StoryPicture, TopicChip, storyOf, type Story } from "./StoryCard";
import { ago, dayLabel, placeName, placeTag, type Headline } from "../lib/headlineBasics";

/**
 * The News page's headlines set out as a front page, as asked: a carousel of the newest story from each of ten places, then
 * every story as a card with a picture, by day, newest first - or, at a press, the plain list they were.
 * What a card's picture is, and is not: components/StoryCard.tsx.
 */

export type StoriesView = "stories" | "list";

/** The newest story from each place, ten at most and two at most from one outlet: what the carousel shows. */
function leads(stories: Story[], max = 10): Story[] {
  const places = new Set<string>();
  const outlets = new Map<string, number>();
  const out: Story[] = [];
  for (const s of stories) {
    const place = s.flags[0];
    if (!place || places.has(place) || (outlets.get(s.h.outlet) ?? 0) >= 2) continue;
    places.add(place);
    outlets.set(s.h.outlet, (outlets.get(s.h.outlet) ?? 0) + 1);
    out.push(s);
    if (out.length === max) break;
  }
  return out;
}

const ROUND = "w-8 h-8 rounded-full flex items-center justify-center text-white bg-black/60 border border-white/30 hover:bg-black/85 transition-colors cursor-pointer";

/**
 * The carousel: one story at a time, moving on every seven seconds. It waits while the pointer or the keyboard is on it, has a
 * pause button, does not move by itself for a reader who asks for less motion, and can be swiped, stepped or picked from.
 */
function Carousel({ stories }: { stories: Story[] }) {
  const track = useRef<HTMLUListElement | null>(null);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [playing, setPlaying] = useState(!calm);
  const [held, setHeld] = useState(false);
  const [at, setAt] = useState(0);
  const n = stories.length;
  const go = useCallback(
    (i: number) => {
      const el = track.current;
      if (el) el.scrollTo({ left: ((i + n) % n) * el.clientWidth, behavior: calm ? "auto" : "smooth" });
    },
    [n, calm],
  );
  useEffect(() => {
    if (!playing || held || n < 2) return;
    const t = setInterval(() => !document.hidden && go(at + 1), 7000);
    return () => clearInterval(t);
  }, [playing, held, at, n, go]);
  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="The newest story from each place"
      className="relative rounded-2xl overflow-hidden border border-border bg-[#101010]"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <ul
        ref={track}
        onScroll={(e) => setAt(Math.min(n - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))))}
        className="relative flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {stories.map((s, i) => {
          const tag = s.tag;
          return (
            <li key={s.h.url} aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} className="relative basis-full shrink-0 snap-start h-[19rem] sm:h-[18rem]">
              <a href={s.h.url} target="_blank" rel="noopener noreferrer" title={`${s.h.title} - ${s.h.outlet}`} className="group absolute inset-0 block focus-visible:outline-offset-[-4px]">
                <span className="absolute inset-x-0 top-0 h-[55%] sm:inset-y-0 sm:left-[38%] sm:right-0 sm:h-auto">
                  <StoryPicture story={s} width={640} />
                </span>
                {/* The ground the words stand on: up from the foot on a phone, in from the left beside the picture elsewhere. */}
                <span className="absolute inset-0 bg-gradient-to-t from-[#101010] from-45% to-transparent sm:bg-gradient-to-r sm:from-[#101010] sm:from-40% sm:via-[#101010]/80 sm:via-60% sm:to-[#101010]/10" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 sm:top-0 sm:right-auto sm:w-[68%] flex flex-col justify-end gap-2.5 p-4 pb-11 sm:p-6 sm:pb-12">
                  <span className="flex flex-wrap items-center gap-2">
                    {s.star && <StarMark />}
                    <TopicChip story={s} />
                    {tag && <span className="text-[10px] font-semibold font-sans px-2.5 py-1 rounded-full text-white bg-white/15 border border-white/30">{tag.text}</span>}
                  </span>
                  <span className="text-lg sm:text-2xl font-bold font-sans text-white leading-snug line-clamp-4 group-hover:underline underline-offset-4 decoration-2">
                    {s.h.title}
                    <span className="sr-only">.</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] font-sans text-white/80">
                    {s.h.outlet} · {ago(s.h.published_at)}
                    <ArrowSquareOut size={12} aria-hidden />
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {n > 1 && (
        <>
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={playing ? "Pause the carousel" : "Play the carousel"} title={playing ? "Pause" : "Play"} className={ROUND}>
              {playing ? <Pause size={13} weight="fill" /> : <Play size={13} weight="fill" />}
            </button>
            <button type="button" onClick={() => go(at - 1)} aria-label="The story before" title="Back" className={ROUND}>
              <CaretLeft size={14} weight="bold" />
            </button>
            <button type="button" onClick={() => go(at + 1)} aria-label="The next story" title="Next" className={ROUND}>
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
          <div className="absolute left-3 sm:left-5 bottom-2.5 flex items-center">
            {stories.map((s, i) => (
              <button key={s.h.url} type="button" onClick={() => go(i)} aria-label={`Story ${i + 1} of ${n}`} aria-current={i === at} className="h-6 px-1 flex items-center cursor-pointer group/dot">
                <span className={`h-1.5 rounded-full transition-all duration-300 ${i === at ? "w-6 bg-white" : "w-2 bg-white/45 group-hover/dot:bg-white/80"}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Cards drawn at first, and with each press: whole rows at three across, and at two. */
const FIRST = 12;
const MORE = 12;

export function NewsStories({
  id,
  rows,
  followed,
  summary,
  view,
  onView,
}: {
  id: string;
  /** The headlines picked by place and subject, newest first. */
  rows: Headline[];
  /** The places the reader follows, as headlines tag them. */
  followed: Set<string>;
  /** The line above them: how many, and from when. */
  summary: ReactNode;
  view: StoriesView;
  onView: (v: StoriesView) => void;
}) {
  const [q, setQ] = useState("");
  const [drawn, setDrawn] = useState(FIRST);
  const stories = useMemo(() => rows.map((h) => storyOf(h, h.places.some((p) => followed.has(p)), placeTag(h.places))), [rows, followed]);
  // Another place or subject starts from its newest again.
  const first = rows[0]?.url;
  useEffect(() => setDrawn(FIRST), [first, rows.length]);
  const needle = q.trim().toLowerCase();
  const shown = useMemo(
    () => (needle ? stories.filter(({ h, topic }) => `${h.title} ${h.outlet} ${h.places.map((p) => placeName(p) ?? "").join(" ")} ${topic?.label ?? ""}`.toLowerCase().includes(needle)) : stories),
    [stories, needle],
  );
  const top = useMemo(() => leads(stories), [stories]);
  const items = useMemo(() => (view === "list" ? stories.map(({ h, star, tag }) => headlineItem({ h, tag, star })) : []), [view, stories]);

  // The days in order, each with the count of all its stories and those of them drawn so far.
  const days: { label: string; count: number; stories: Story[] }[] = [];
  shown.forEach((s, i) => {
    const label = dayLabel(new Date(s.h.published_at));
    let d = days[days.length - 1];
    if (!d || d.label !== label) days.push((d = { label, count: 0, stories: [] }));
    d.count++;
    if (i < drawn) d.stories.push(s);
  });
  const left = shown.length - Math.min(drawn, shown.length);

  const toggle = (
    <div role="group" aria-label="How the headlines are set out" className="inline-flex shrink-0 rounded-full border border-border p-0.5">
      {(
        [
          ["stories", "Stories", SquaresFour],
          ["list", "List", ListBullets],
        ] as const
      ).map(([v, label, Icon]) => (
        <button
          key={v}
          type="button"
          onClick={() => onView(v)}
          aria-pressed={view === v}
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-sans transition-colors cursor-pointer ${view === v ? "chip-selected" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Icon size={11} weight={view === v ? "fill" : "regular"} aria-hidden /> {label}
        </button>
      ))}
    </div>
  );

  if (view === "list")
    return (
      <>
        <div className="pt-3 flex justify-end">{toggle}</div>
        <HeadlineList id={id} label="News" items={items} scrollClass="max-h-[min(48rem,75vh)]" panelClass="bg-transparent" summary={summary} />
      </>
    );

  return (
    <div id={id} role="region" aria-label="All news" className="pt-3 scroll-mt-32">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-3">
        <p className="text-[11px] font-sans text-muted-foreground leading-snug flex-1 min-w-[12rem]">
          {summary}
          {needle && ` ${shown.length.toLocaleString("en-US")} match.`}
        </p>
        {rows.length > FIRST && (
          <label className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1">
            <MagnifyingGlass size={11} className="text-muted-foreground shrink-0" aria-hidden />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setDrawn(FIRST);
              }}
              aria-label="Filter news"
              placeholder="Filter by word, place or outlet…"
              className="w-44 bg-transparent text-[10px] font-sans text-foreground outline-none border-none placeholder:text-muted-foreground"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear the filter" className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X size={10} weight="bold" />
              </button>
            )}
          </label>
        )}
        {toggle}
      </div>

      {/* Not while the list is being narrowed: what was typed is what is wanted. */}
      {!needle && top.length > 2 && <Carousel key={`${top[0].h.url}|${top.length}`} stories={top} />}

      {days
        .filter((d) => d.stories.length > 0)
        .map((d) => (
          <section key={d.label} aria-label={d.label}>
            <h3 className="flex items-center gap-3 pt-4 pb-2 text-sm font-bold font-sans text-foreground">
              {d.label}
              <span className="text-[10px] font-normal text-muted-foreground">
                {d.count.toLocaleString("en-US")} {d.count === 1 ? "story" : "stories"}
              </span>
              <span className="flex-1 h-px bg-border" aria-hidden />
            </h3>
            <ul className="grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
              {d.stories.map((s) => (
                <li key={s.h.url}>
                  <StoryCard story={s} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      {left > 0 && (
        <button
          type="button"
          onClick={() => setDrawn((k) => k + MORE)}
          className="mt-3 w-full rounded-xl border border-border bg-background/40 hover:bg-background/70 px-3 py-2.5 text-[11px] font-semibold font-sans text-foreground transition-colors cursor-pointer"
        >
          Show {Math.min(MORE, left)} more · {left.toLocaleString("en-US")} still to show
        </button>
      )}
      {shown.length === 0 && <p className="px-3 py-8 text-center text-[11px] font-sans text-muted-foreground">{needle ? "No headline matches." : "No headlines to list."}</p>}
    </div>
  );
}
