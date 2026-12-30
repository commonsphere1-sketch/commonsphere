import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import {
  ALL_TOPICS,
  HeadlinesBanner,
  followedFirst,
  namesPlace,
  namesTwo,
  pickWhere,
  useFollowedTags,
  type HeadlinePick,
  type Topic,
} from "./HeadlinesBanner";
import { DESK_LABELS, type DeskKey } from "../lib/newsCategories";

/**
 * The banners of the site's other pages that pick their headlines by who and what they name - leaders, cities, relations, the
 * places a reader follows - each as its own page shows it, with a link there. The rest of the site's banners stood here too and
 * repeated each other and the page: the conditions (NewsBanners) hold what they held, each headline once. The leaders' and the
 * cities' banners pick by the names their pages hold, so those two are read in when the News page opens.
 */
type Desk = {
  key: DeskKey;
  label: string;
  topics: Topic[];
  days: number;
  read?: number;
  untagged?: boolean;
  pick?: HeadlinePick;
  /** What the banner carries, in a few words, under it. */
  about: string;
  page: { to: string; name: string };
};

const pickRelations = pickWhere(namesTwo);
const DAY_WORDS = ["", "the last day", "the last two days", "the last three days", "the last four days", "the last five days"];

/** `off`: the categories the reader has turned off on the News page, whose banners are left out. */
export function NewsDesks({ off }: { off: Set<string> }) {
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
    { key: "leaders", label: DESK_LABELS.leaders, topics: ["world", "policy"], days: 2, read: 400, untagged: true, pick: byName.leaders, about: "naming a leader the site profiles", page: { to: "/dashboard/world-leaders", name: "World Leaders" } },
    { key: "cities", label: DESK_LABELS.cities, topics: ["world", "economy", "policy", "us"], days: 2, read: 400, untagged: true, pick: byName.cities, about: "naming a city the site profiles", page: { to: "/dashboard/cities", name: "Cities" } },
    { key: "relations", label: DESK_LABELS.relations, topics: ALL_TOPICS, days: 2, read: 300, untagged: true, pick: pickRelations, about: "naming two places or more", page: { to: "/dashboard/comparisons", name: "Comparisons" } },
    { key: "yours", label: DESK_LABELS.yours, topics: ALL_TOPICS, days: 2, read: 300, untagged: true, pick: yoursPick, about: "about the countries and states you follow, starred and first", page: { to: "/dashboard/notes", name: "My Notes" } },
  ];
  // The leaders' and the cities' banners come once the names they pick by have been read in.
  const ready = (d: Desk) => !!d.pick || (d.key !== "leaders" && d.key !== "cities");
  const desks = all.filter((d) => ready(d) && !off.has(`desk:${d.key}`));
  if (!desks.length) return null;

  return (
    <section aria-labelledby="news-desks" className="mt-8">
      <div className="flex items-baseline gap-3 px-1 pb-3">
        <h2 id="news-desks" className="text-sm font-bold font-sans text-foreground">
          Leaders, cities and relations
        </h2>
        <span className="text-[10px] font-sans text-muted-foreground">by who and what a headline names, each as its own page shows it</span>
        <span className="flex-1 h-px bg-border" aria-hidden />
      </div>
      <div className="grid gap-3 grid-cols-1 xl:grid-cols-2">
        {desks.map((d) => (
          <HeadlinesBanner
            key={d.key}
            label={d.label}
            topics={d.topics}
            days={d.days}
            read={d.read}
            untagged={d.untagged}
            pick={d.pick}
            // Held to its column: the moving row is wider than any screen.
            className="min-w-0"
            note={(outlets) => (
              <>
                The headlines of {DAY_WORDS[d.days] ?? `the last ${d.days} days`} {d.about}, from {outlets}, refreshed every half hour; each links to the outlet.{" "}
                <Link to={d.page.to} className="inline-flex items-center gap-0.5 font-semibold text-foreground/80 underline hover:text-foreground">
                  On the {d.page.name} page <ArrowRight size={9} weight="bold" aria-hidden />
                </Link>
              </>
            )}
          />
        ))}
      </div>
    </section>
  );
}
