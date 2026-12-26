/**
 * The news of one place on a reader's Dashboard, as asked: the News page's own list - its desks, its last two days, its
 * headlines about a country, a US state, a continent, between countries, or all of them - with a link to it there. Each
 * headline is the outlet's own and links to it.
 */
import { useId, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Newspaper } from "@phosphor-icons/react";
import { BLUE_HUE } from "../lib/blueHue";
import { inWhere, isWhere } from "../lib/newsSubjects";
import { ALL_READ, ALL_TOPICS, HeadlineCount, HeadlineList, backTo, headlineItem, outletList, placeName, placeTag, useFollowedTags, useHeadlineRead, windowWords } from "./HeadlinesBanner";

const DAYS = 2;
/** What the card is headed by. */
export const newsName = (where: string): string =>
  where === "global" ? "Every headline" : where === "intl" ? "Between countries" : where.startsWith("cont:") ? where.slice(5) : (placeName(where) ?? where);

export function NewsPlaced({ where, gone }: { where: string; gone: ReactNode }) {
  return isWhere(where) ? <NewsCard where={where} /> : <>{gone}</>;
}

function NewsCard({ where }: { where: string }) {
  const id = useId();
  const name = newsName(where);
  const { rows, done, capped } = useHeadlineRead(ALL_TOPICS, DAYS, ALL_READ, true);
  const followed = useFollowedTags();
  const shown = useMemo(() => rows.filter(inWhere(where)), [rows, where]);
  const items = useMemo(() => shown.map((h) => headlineItem({ h, tag: placeTag(h.places), star: h.places.some((p) => followed.has(p)) })), [shown, followed]);
  // A read that stopped short does not reach the start of the window: the list says how far back it goes.
  const reach = capped && rows.length ? backTo(rows[rows.length - 1].published_at) : null;
  const flag = where.startsWith("c:") ? where.slice(2).toLowerCase() : where.startsWith("s:") ? `us-${where.slice(2)}` : null;
  return (
    <section aria-label={`News: ${name}`} className={`cs-on-hue bg-card ${BLUE_HUE} border border-border rounded-2xl p-4 min-w-0`}>
      <div className="flex items-center gap-2.5 min-w-0">
        {flag ? (
          <img src={`https://flagcdn.com/w80/${flag}.png`} alt="" className="w-9 h-6 rounded-[3px] object-cover border border-border shrink-0" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        ) : (
          <Newspaper size={16} weight="fill" className="shrink-0 text-foreground" aria-hidden />
        )}
        <h2 className="text-sm font-bold font-sans text-foreground truncate">{name}</h2>
        <Link to={`/dashboard/news?where=${encodeURIComponent(where)}`} className="ml-auto shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          News <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
      </div>
      <HeadlineList
        id={id}
        label={`News: ${name}`}
        items={items}
        scrollClass="max-h-[22rem]"
        panelClass="bg-transparent"
        summary={
          !done ? (
            "Reading…"
          ) : !rows.length ? (
            "The news store gave nothing back just now."
          ) : (
            <>
              <HeadlineCount n={items.length} /> {reach ? `among the newest read, which go back to ${reach}` : `from ${windowWords(DAYS)}`}, newest first.
            </>
          )
        }
      />
      {shown.length > 0 && <p className="mt-2 text-[10px] font-sans text-muted-foreground leading-snug">From {outletList(shown)}. Each headline is the outlet's own and links to it.</p>}
    </section>
  );
}
