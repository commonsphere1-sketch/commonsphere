import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import {
  ALL_TOPICS,
  HeadlinesBanner,
  followedFirst,
  namesPlace,
  namesTwo,
  pickWhere,
  type Headline,
  useFollowedTags,
  windowWords,
  type HeadlinePick,
  type Topic,
} from "./HeadlinesBanner";
import { DESK_LABELS, type DeskKey } from "../lib/newsCategories";
import { useStayPut } from "../lib/stayPut";
import { CategoryMark } from "./NewsCustomize";
import { DAYS, NoneFit, SECTION_TOP, SectionBar, PICK, useNarrow } from "./NewsSectionBar";
import { StyledSelect } from "./StyledSelect";

/**
 * The banners of the site's other pages that pick their headlines by who and what they name - leaders, cities, relations, the
 * places a reader follows - each as its own page shows it, with a link there. The rest of the site's banners stood here too and
 * repeated each other and the page: the conditions (NewsBanners) hold what they held, each headline once. The leaders' and the
 * cities' banners pick by the names their pages hold, so those two are read in when the News page opens. They have a bar of their
 * own, as each section does, as asked (NewsSectionBar): which of them, the subject, how far back, and words to look for.
 */
type Desk = {
  key: DeskKey;
  label: string;
  topics: Topic[];
  read?: number;
  untagged?: boolean;
  pick?: HeadlinePick;
  /** What the banner carries, in a few words, under it. */
  about: string;
  page: { to: string; name: string };
};

const pickRelations = pickWhere(namesTwo);

/** One of them, telling the section how many headlines it found. */
function DeskBanner({ d, days, keep, onFound }: { d: Desk; days: number; keep?: (h: Headline) => boolean; onFound: (key: DeskKey, n: number, done: boolean) => void }) {
  const found = useCallback((n: number, done: boolean) => onFound(d.key, n, done), [onFound, d.key]);
  return (
    <HeadlinesBanner
      label={d.label}
      topics={d.topics}
      days={days}
      read={d.read}
      untagged={d.untagged}
      pick={d.pick}
      keep={keep}
      onFound={found}
      // Held to its column: the moving row is wider than any screen. The last of an odd number takes the whole width.
      className="min-w-0 xl:[&:last-child:nth-child(odd)]:col-span-2"
      note={(outlets) => (
        <>
          The headlines of {windowWords(days)} {d.about}, from {outlets}, refreshed every half hour; each links to the outlet.{" "}
          <Link to={d.page.to} className="inline-flex items-center gap-0.5 font-semibold text-foreground/80 underline hover:text-foreground">
            On the {d.page.name} page <ArrowRight size={9} weight="bold" aria-hidden />
          </Link>
        </>
      )}
    />
  );
}

/** One of the two that no other page has, on a reader's Dashboard (DashboardPane), as asked: relations between places, or the reader's own places. */
export function DeskPlaced({ which }: { which: "relations" | "yours" }) {
  const followed = useFollowedTags();
  const yoursPick = useMemo(() => followedFirst(followed, namesPlace), [followed]);
  const [found, setFound] = useState<number | null>(null);
  const onFound = useCallback((_: DeskKey, n: number, done: boolean) => setFound(done ? n : null), []);
  const mine = which === "yours";
  const about = mine ? "about the countries and states you follow, starred and first" : "naming two places or more";
  const d: Desk = { key: which, label: DESK_LABELS[which], topics: ALL_TOPICS, read: 300, untagged: true, pick: mine ? yoursPick : pickRelations, about, page: { to: "/dashboard/news", name: "News" } };
  return (
    <div className="min-w-0">
      <DeskBanner d={d} days={DAYS} onFound={onFound} />
      {found === 0 && (
        <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[11px] font-sans text-muted-foreground">
          <strong className="font-semibold text-foreground">{d.label}.</strong> {mine ? "No headline here yet. Follow a country or a state, by the star on its card, and its news is kept here." : `No headline in ${windowWords(DAYS)}.`}
        </p>
      )}
    </div>
  );
}

/** `off`: the categories the reader has turned off on the News page, whose banners are left out. */
export function NewsDesks({ off, days, setDays }: { off: Set<string>; days: number; setDays: (n: number) => void }) {
  const [asked, setAsked] = useState<DeskKey | "all">("all");
  const desk = off.has(`desk:${asked}`) ? "all" : asked;
  const narrow = useNarrow(off);
  const box = useRef<HTMLElement>(null);
  useStayPut(box, `${desk}|${days}|${narrow.subject}|${narrow.q}`, { start: SECTION_TOP });
  // How many each found, for the section to say so when none did.
  const [found, setFound] = useState<Partial<Record<DeskKey, number>>>({});
  const onFound = useCallback((key: DeskKey, n: number, done: boolean) => setFound((f) => (f[key] === (done ? n : undefined) ? f : { ...f, [key]: done ? n : undefined })), []);
  const followed = useFollowedTags();
  const yoursPick = useMemo(() => followedFirst(followed, namesPlace), [followed]);
  // The two banners that pick by the names their pages hold, read in with those pages' code.
  const [byName, setByName] = useState<{ leaders?: HeadlinePick; cities?: HeadlinePick }>({});
  useEffect(() => {
    let off = false;
    import("../pages/WorldleadersPage").then((m) => !off && setByName((b) => ({ ...b, leaders: m.pickLeaders })));
    import("../pages/CitiesPage").then((m) => !off && setByName((b) => ({ ...b, cities: m.pickCities })));
    return () => {
      off = true;
    };
  }, []);

  const all: Desk[] = [
    { key: "leaders", label: DESK_LABELS.leaders, topics: ["world", "policy"], read: 400, untagged: true, pick: byName.leaders, about: "naming a leader the site profiles", page: { to: "/dashboard/world-leaders", name: "World Leaders" } },
    { key: "cities", label: DESK_LABELS.cities, topics: ["world", "economy", "policy", "us"], read: 400, untagged: true, pick: byName.cities, about: "naming a city the site profiles", page: { to: "/dashboard/cities", name: "Cities" } },
    { key: "relations", label: DESK_LABELS.relations, topics: ALL_TOPICS, read: 300, untagged: true, pick: pickRelations, about: "naming two places or more", page: { to: "/dashboard/comparisons", name: "Comparisons" } },
    { key: "yours", label: DESK_LABELS.yours, topics: ALL_TOPICS, read: 300, untagged: true, pick: yoursPick, about: "about the countries and states you follow, starred and first", page: { to: "/dashboard/notes", name: "My Notes" } },
  ];
  // The leaders' and the cities' banners come once the names they pick by have been read in.
  const ready = (d: Desk) => !!d.pick || (d.key !== "leaders" && d.key !== "cities");
  const on = all.filter((d) => ready(d) && !off.has(`desk:${d.key}`));
  if (!on.length) return null;
  const desks = on.filter((d) => desk === "all" || d.key === desk);
  const none = desks.every((d) => found[d.key] === 0);
  const clear = () => {
    setAsked("all");
    setDays(DAYS);
    narrow.clear();
  };

  return (
    <section ref={box} aria-labelledby="news-desks" className="mt-8 scroll-mt-20">
      <div className="flex items-baseline gap-3 px-1 pb-3">
        <h2 id="news-desks" className="text-sm font-bold font-sans text-foreground">
          Leaders, cities and relations
        </h2>
        <span className="text-[10px] font-sans text-muted-foreground">by who and what a headline names, each as its own page shows it</span>
        <span className="flex-1 h-px bg-border" aria-hidden />
      </div>
      <SectionBar
        label="Which of these headlines are shown"
        lead={
          <StyledSelect
            value={desk}
            onValueChange={(v) => setAsked(v as DeskKey | "all")}
            options={[{ value: "all", label: "Every banner" }, ...on.map((d) => ({ value: d.key, label: d.label, icon: <CategoryMark label={d.label} /> }))]}
            ariaLabel="Banner"
            triggerClassName={PICK}
          />
        }
        narrow={narrow}
        days={days}
        setDays={setDays}
        off={off}
        changed={desk !== "all" || days !== DAYS || narrow.on}
        onClear={clear}
      />
      {none && (narrow.on || desk !== "all") && <NoneFit onClear={clear} />}
      <div className="grid gap-3 grid-cols-1 xl:grid-cols-2">
        {desks.map((d) => (
          <DeskBanner key={d.key} d={d} days={days} keep={narrow.on ? narrow.keep : undefined} onFound={onFound} />
        ))}
      </div>
    </section>
  );
}
