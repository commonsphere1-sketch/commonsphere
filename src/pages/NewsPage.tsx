import { useEffect, useRef, useState } from "react";
import { PageName } from "../components/PageName";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { LONGEST, NewsBar, NewsPanel, PlacePick, chip, useNews } from "../components/EveryHeadline";
import { NewsDesks } from "../components/NewsDesks";
import { ConditionBanners, RegionBanners } from "../components/NewsBanners";
import { SECTION_TOP } from "../components/NewsSectionBar";
import { NewsCustomize } from "../components/NewsCustomize";
import { SavedArticles } from "../components/SavedArticles";
import { windowWords } from "../components/HeadlinesBanner";
import { useStayPut } from "../lib/stayPut";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";

/**
 * The News page, as asked: every headline the news job has read from the
 * outlets' public feeds (supabase/functions/refresh-data/news.ts), for the
 * whole world, for stories between countries, or for one continent, country
 * or US state, by what it is about, set out as news stories (EveryHeadline);
 * then a banner for each region (RegionBanners); the condition of the place
 * picked, each headline under one side of it (ConditionBanners); and the banners
 * of leaders, cities and relations (NewsDesks). The historic accounts that ended
 * the page were moved to the History page, as asked. Each section has a bar of
 * its own that sticks while the section is in view (NewsSectionBar), as asked:
 * the place and the days are one choice for the page. Nothing here is written by
 * the site: each headline is the outlet's own, linking to it.
 * The places and subjects are set out in lib/newsSubjects.ts.
 */

export function NewsPage() {
  const news = useNews({ byLink: true });
  const { where, setWhere, subject, days, setDays, view, q, off, choose, done, followed, mine, here } = news;
  const every = useRef<HTMLDivElement>(null);
  useStayPut(every, `${where}|${subject}|${days}|${view}|${q}`, { start: SECTION_TOP });
  // Settings leads here with the list of categories open.
  const [customizing, setCustomizing] = useState(() => window.location.hash === "#categories");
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
  // The page that holds the figures of the place picked, and its Current Status.
  const named = where.startsWith("c:") ? countriesData.find((c) => `c:${c.code}` === where) : where.startsWith("s:") ? usStatesData.find((s) => `s:${s.id}` === where) : undefined;
  const figures = named
    ? { to: `/dashboard/${where.startsWith("c:") ? "countries" : "states"}?open=${named.id}`, label: `${named.name}: figures and current status` }
    : { to: "/dashboard/worldview", label: "The world's figures, on the Worldview page" };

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
        <div ref={every}>
        <div className="flex items-baseline gap-3 px-1 pb-3">
          <h2 className="text-sm font-bold font-sans text-foreground">Every headline</h2>
          <span className="text-[10px] font-sans text-muted-foreground">by place and by what it is about</span>
          <span className="flex-1 h-px bg-border" aria-hidden />
        </div>
        <NewsBar news={news} />
        <NewsPanel news={news} id="news-list" />
        </div>

        {/* By region, above the conditions, as asked. */}
        <RegionBanners
          rows={mine}
          days={days}
          setDays={setDays}
          followed={followed}
          off={off}
          onCondition={(w) => {
            setWhere(w);
            setToCondition((n) => n + 1);
          }}
        />

        {/* The condition of the place picked, as asked: each headline once, under the side of it that it is about. */}
        <ConditionBanners id="news-condition" rows={here} days={days} setDays={setDays} where={where} setWhere={setWhere} followed={followed} off={off} picker={<PlacePick news={news} />} figures={figures} done={done} onLonger={days < LONGEST ? { label: `Look back over ${windowWords(LONGEST)}`, go: () => setDays(LONGEST) } : undefined} />

        {/* By who and what a headline names. */}
        <NewsDesks off={off} days={days} setDays={setDays} />
      </div>
    </div>
  );
}
