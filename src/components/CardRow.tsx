/**
 * A row of the site's own cards that moves sideways, under its name, a line of what it is ordered by, and one line of chips for
 * what it shows: the Dashboard's countries (DevelopedCountries) and, as asked, its economies in one just like it
 * (LargestEconomies). Over each card stands its place in the order.
 */
import { type ReactNode, useLayoutEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useSideways } from "../lib/useSideways";
import { ChipLine, type LineChip } from "./ChipLine";
import { SourceLink } from "./SourceLink";

export type RowCard = { key: string; /** Its place in the order, over it. */ over: string; card: ReactNode };

/** How many cards are drawn at first, and how many more each time the end of them comes near. */
const FIRST = 18;

/** A chip's mark: its icon, white on a dark round. */
export const RowMark = ({ children }: { children: ReactNode }) => (
  <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white bg-neutral-600" aria-hidden>
    {children}
  </span>
);

export function CardRow<K extends string>({ id, title, how, to, all, scopes, scope, onPick, items, width, sources, counted, waiting, chips = "Where the cards are from", noun = "places", tools, list, foot }: {
  id: string;
  title: string;
  /** What the row is ordered by. */
  how: string;
  /** The page that has them all, and what its link says; none where the row has them all itself. */
  to?: string;
  all?: string;
  scopes: LineChip<K>[];
  scope: K;
  onPick: (k: K) => void;
  items: RowCard[];
  /** A card's width, as a class. */
  width: string;
  sources: { label: string; url: string }[];
  /** What the row holds, after how many: "countries and territories". */
  counted: string;
  /** Said in place of the cards while there are none. */
  waiting?: string;
  /** What the chips choose, and what they are where only their list fits. */
  chips?: string;
  noun?: string;
  /** Set at the end of the chips' line: a search, another way to see them. */
  tools?: ReactNode;
  /** Drawn in the row's place: the same things as a list. */
  list?: ReactNode;
  /** Said after how many there are. */
  foot?: string;
}) {
  const side = useSideways();
  const { ref } = side;
  const [count, setCount] = useState(FIRST);
  // A new pick begins at its first card: the cards are drawn anew for it (their keys), or the row would stay with the one it was resting on.
  useLayoutEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [scope, ref]);
  const pick = (k: K) => {
    setCount(FIRST);
    onPick(k);
  };

  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="flex items-end gap-3 flex-wrap mb-2 px-1">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id={id} className="text-base font-bold font-sans text-foreground">
            {title}
          </h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">{how}</p>
        </div>
        {to && (
          <Link to={to} className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
            {all} <ArrowRight size={11} weight="bold" aria-hidden />
          </Link>
        )}
        <div className={list ? "hidden" : "flex gap-1.5"}>
          {([-1, 1] as const).map((by) => (
            <button
              key={by}
              type="button"
              onClick={() => side.step(by)}
              disabled={by < 0 ? !side.left : !side.right}
              aria-label={by < 0 ? "Back along the row" : "On along the row"}
              title={by < 0 ? "Back" : "On"}
              className="flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
            >
              {by < 0 ? <CaretLeft size={14} weight="bold" aria-hidden /> : <CaretRight size={14} weight="bold" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      {tools ? (
        <div className="flex items-center gap-x-3 gap-y-2 flex-wrap mb-2 px-1">
          <ChipLine items={scopes} value={scope} onPick={pick} label={chips} noun={noun} className="flex-1 basis-full xl:basis-72" />
          {tools}
        </div>
      ) : (
        <ChipLine items={scopes} value={scope} onPick={pick} label={chips} noun={noun} className="mb-2 px-1" />
      )}
      {list}
      <div
        ref={ref}
        hidden={!!list}
        role="group"
        aria-label={`${title} - scrolls sideways`}
        tabIndex={0}
        // More cards are drawn before the last of them is reached.
        onScroll={(e) => {
          const el = e.currentTarget;
          if (count < items.length && el.scrollLeft + el.clientWidth * 2 > el.scrollWidth) setCount((n) => n + FIRST);
        }}
        className="overflow-x-auto snap-x scroll-px-1 px-1 pt-1 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ol className={`flex gap-4 w-max ${items.length ? "" : "min-h-[14rem]"}`}>
          {items.slice(0, count).map((x) => (
            <li key={`${scope}:${x.key}`} className={`${width} shrink-0 snap-start flex flex-col gap-1`}>
              <p className="text-[11px] font-mono font-semibold text-muted-foreground px-1 truncate" title={x.over}>
                {x.over}
              </p>
              <div className="grow grid">{x.card}</div>
            </li>
          ))}
          {!items.length && waiting && <li className="text-[11px] font-sans text-muted-foreground p-1">{waiting}</li>}
        </ol>
      </div>
      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap px-1">
        {sources.length > 0 && <SourceLink sources={sources} />}
        <p className="text-[11px] font-sans text-muted-foreground">{items.length > 0 && `${items.length.toLocaleString("en-US")} ${counted}${list ? "" : " on this row"}.`}{foot && ` ${foot}`}</p>
      </div>
    </section>
  );
}
