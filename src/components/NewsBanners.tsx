import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { ALL_READ, ALL_TOPICS, HeadlineCount, HeadlineList, Ticker, headlineItem, placeTag, spread, useFollowedTags, useHeadlineRead, windowWords, type Headline } from "./HeadlinesBanner";
import { CONDITIONS, CONDITION_GROUPS, conditionOf, type ConditionId } from "../lib/newsConditions";
import { CONTINENTS, inWhere, type Continent } from "../lib/newsSubjects";
import { placeName } from "../lib/headlineBasics";
import { useStayPut } from "../lib/stayPut";
import { CategoryMark } from "./NewsCustomize";
import { DAYS, NoneFit, SECTION_TOP, SectionBar, PICK, useNarrow } from "./NewsSectionBar";
import { StyledSelect } from "./StyledSelect";

/**
 * The News page's own moving banners, as asked, in two sections: the condition of the place picked - a banner for each side of it
 * the site measures, every headline under one of them only (lib/newsConditions.ts) - and one for each region. They read nothing
 * of their own: each is the page's headlines, of the days picked. One with no headlines is left out, and said. Each section has
 * a bar of its own under its heading, as asked (NewsSectionBar).
 */
const itemOf = (followed: Set<string>) => (h: Headline) => headlineItem({ h, tag: placeTag(h.places), star: h.places.some((p) => followed.has(p)) });

/** `off`: the categories the reader has turned off (lib/newsCategories.ts), whose banners are left out. */
type Given = { rows: Headline[]; days: number; setDays: (n: number) => void; followed: Set<string>; off: Set<string> };

/** "the world", "Asia", "France": what the conditions are the condition of. */
const whereWords = (where: string) => (where === "global" ? "the world" : where === "intl" ? "relations between countries" : where.startsWith("cont:") ? where.slice(5) : (placeName(where) ?? "the place picked"));

function Banner({ label, rows, days, followed, foot }: { label: string; rows: Headline[]; days: number; followed: Set<string>; foot?: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const moving = useMemo(() => spread(rows).map(itemOf(followed)), [rows, followed]);
  const all = useMemo(() => (open ? rows.map(itemOf(followed)) : []), [open, rows, followed]);
  return (
    <Ticker
      label={label}
      items={moving}
      // Held to its column, the moving row being wider than any screen; and not drawn while it is out of sight.
      // Opened, it takes the page's whole width for its cards; so does the last of an odd number, that would leave a gap.
      className={`min-w-0 [content-visibility:auto] [contain-intrinsic-size:auto_5.3rem] md:[&:last-child:nth-child(odd)]:col-span-2 ${open ? "md:col-span-2" : ""}`}
      expand={{ open, onToggle: () => setOpen((v) => !v), controls: id }}
    >
      {open && (
        <HeadlineList
          id={id}
          label={label}
          items={all}
          cards
          summary={
            <>
              <HeadlineCount n={all.length} /> from {windowWords(days)}, newest first.
            </>
          }
        />
      )}
      <p className="mt-1.5 text-[10px] font-sans text-muted-foreground leading-snug">
        <HeadlineCount n={rows.length} /> of {windowWords(days)}
        {foot && <> · {foot}</>}
      </p>
    </Ticker>
  );
}

/** One side of the world's condition on a reader's Dashboard (DashboardPane), as asked: its banner, of the page's own days. */
export function ConditionPlaced({ id, gone }: { id: string; gone: ReactNode }) {
  const { rows, done } = useHeadlineRead(ALL_TOPICS, DAYS, ALL_READ, true);
  const followed = useFollowedTags();
  const its = useMemo(() => rows.filter((h) => conditionOf(h) === id), [rows, id]);
  const c = CONDITIONS.find((x) => x.id === id);
  if (!c) return <>{gone}</>;
  if (!its.length)
    return (
      <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[11px] font-sans text-muted-foreground">
        <strong className="font-semibold text-foreground">{c.label}.</strong> {done ? `No headline on it in ${windowWords(DAYS)}.` : "Reading the headlines…"}
      </p>
    );
  return (
    <Banner
      label={c.label}
      rows={its}
      days={DAYS}
      followed={followed}
      foot={
        <Link to="/dashboard/news" className={GO}>
          On the News page <ArrowRight size={9} weight="bold" aria-hidden />
        </Link>
      }
    />
  );
}

const GRID = "grid grid-flow-dense gap-3 grid-cols-1 md:grid-cols-2";
const GO = "inline-flex items-center gap-0.5 font-semibold text-foreground/80 underline hover:text-foreground cursor-pointer";

export function ConditionBanners({
  id,
  rows: held,
  days,
  setDays,
  followed,
  off,
  where,
  setWhere,
  picker,
  figures,
  done,
  onLonger,
}: Given & {
  id: string;
  /** The place picked, the page's own. */
  where: string;
  setWhere: (where: string) => void;
  /** The page's own list of places, for the bar. */
  picker: ReactNode;
  /** The page that holds the place's published figures. */
  figures: { to: string; label: string };
  done: boolean;
  /** Looks as far back as the page can; none where it does already. */
  onLonger?: { label: string; go: () => void };
}) {
  const narrow = useNarrow(off);
  const box = useRef<HTMLElement>(null);
  useStayPut(box, `${where}|${days}|${narrow.subject}|${narrow.q}`, { start: SECTION_TOP });
  const rows = useMemo(() => (narrow.on ? held.filter(narrow.keep) : held), [held, narrow.on, narrow.keep]);
  const clear = () => {
    setWhere("global");
    setDays(DAYS);
    narrow.clear();
  };
  const by = useMemo(() => {
    const m = new Map<ConditionId, Headline[]>();
    for (const h of rows) {
      const c = conditionOf(h);
      const its = m.get(c);
      if (its) its.push(h);
      else m.set(c, [h]);
    }
    return m;
  }, [rows]);
  const groups = CONDITION_GROUPS.map((g) => ({ ...g, items: g.items.filter((c) => !off.has(`condition:${c.id}`)) })).filter((g) => g.items.length > 0);
  if (!groups.length) return null;
  const quiet = groups.flatMap((g) => g.items).filter((c) => !by.has(c.id));
  return (
    <section ref={box} id={id} aria-label={`The condition of ${whereWords(where)}`} className="mt-8 scroll-mt-20">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
        <h2 className="text-sm font-bold font-sans text-foreground">The condition of {whereWords(where)}</h2>
        <span className="flex-1 min-w-4 h-px bg-border" aria-hidden />
      </div>
      <p className="px-1 pt-1.5 pb-3 text-[10px] font-sans text-muted-foreground leading-snug">
        What the news says of it, side by side. Each headline is under one of these only: the one most of its words are about.{" "}
        <Link to={figures.to} className={GO}>
          {figures.label} <ArrowRight size={9} weight="bold" aria-hidden />
        </Link>
      </p>
      <SectionBar
        label="Which conditions are shown"
        lead={picker}
        rows={held}
        narrow={narrow}
        days={days}
        setDays={setDays}
        off={off}
        changed={where !== "global" || days !== DAYS || narrow.on}
        onClear={clear}
      />
      {groups.map((g) => {
        const its = g.items.filter((c) => by.has(c.id));
        if (!its.length) return null;
        return (
          <div key={g.label} role="group" aria-label={g.label}>
            <h3 className="px-1 pt-2 pb-2 text-[10px] font-semibold font-sans uppercase tracking-[0.14em] text-muted-foreground">{g.label}</h3>
            <div className={GRID}>
              {its.map((c) => (
                <Banner
                  key={c.id}
                  label={c.label}
                  rows={by.get(c.id)!}
                  days={days}
                  followed={followed}
                  foot={
                    c.page && (
                      <Link to={c.page.to} className={GO}>
                        On the {c.page.name} page <ArrowRight size={9} weight="bold" aria-hidden />
                      </Link>
                    )
                  }
                />
              ))}
            </div>
          </div>
        );
      })}
      {done && held.length > 0 && !rows.length && <NoneFit onClear={narrow.clear} />}
      {done && !held.length && (
        <p className="px-1 pt-4 text-xs font-sans text-foreground/80">
          No headline here in {windowWords(days)}.{" "}
          {onLonger && (
            <button type="button" onClick={onLonger.go} className={GO}>
              {onLonger.label} <ArrowRight size={10} weight="bold" aria-hidden />
            </button>
          )}
        </p>
      )}
      {done && !narrow.on && rows.length > 0 && quiet.length > 0 && (
        <p className="px-1 pt-3 text-[10px] font-sans text-muted-foreground leading-snug">
          No headline here in {windowWords(days)} on: {quiet.map((c) => c.label.toLowerCase()).join("; ")}.
        </p>
      )}
    </section>
  );
}

/** `onCondition` picks the region, and goes to its condition. */
export function RegionBanners({ rows, days, setDays, followed, off, onCondition }: Given & { onCondition: (where: string) => void }) {
  const id = useId();
  const [asked, setAsked] = useState<Continent | "all">("all");
  const region = off.has(`region:${asked}`) ? "all" : asked;
  const narrow = useNarrow(off);
  const box = useRef<HTMLElement>(null);
  useStayPut(box, `${region}|${days}|${narrow.subject}|${narrow.q}`, { start: SECTION_TOP });
  const by = useMemo(() => CONTINENTS.map((c) => ({ c, rows: rows.filter(inWhere(`cont:${c}`)) })), [rows]);
  const all = by.filter((r) => r.rows.length > 0 && !off.has(`region:${r.c}`));
  // Those the bar's subjects are counted among: a headline in two regions is one headline.
  const held = useMemo(() => {
    const on = by.filter((r) => !off.has(`region:${r.c}`) && (region === "all" || r.c === region));
    const its = new Set(on.flatMap((r) => r.rows));
    return rows.filter((h) => its.has(h));
  }, [by, rows, off, region]);
  // No heading over nothing.
  if (!all.length) return null;
  const its = all.filter((r) => region === "all" || r.c === region).map((r) => (narrow.on ? { ...r, rows: r.rows.filter(narrow.keep) } : r)).filter((r) => r.rows.length > 0);
  const inRegions = new Set(all.flatMap((r) => r.rows)).size;
  const clear = () => {
    setAsked("all");
    setDays(DAYS);
    narrow.clear();
  };
  return (
    <section ref={box} aria-labelledby={id} className="mt-8 scroll-mt-20">
      <div className="flex items-baseline gap-3 px-1 pb-3">
        <h2 id={id} className="text-sm font-bold font-sans text-foreground">
          By region
        </h2>
        <span className="text-[10px] font-sans text-muted-foreground">by the places a headline names</span>
        <span className="flex-1 h-px bg-border" aria-hidden />
      </div>
      <SectionBar
        label="Which regions' headlines are shown"
        lead={
          <StyledSelect
            value={region}
            onValueChange={(v) => setAsked(v as Continent | "all")}
            options={[
              { value: "all", label: `Every region · ${inRegions.toLocaleString("en-US")}` },
              ...by
                .filter((r) => !off.has(`region:${r.c}`))
                .map((r) => ({ value: r.c, label: `${r.c} · ${r.rows.length.toLocaleString("en-US")}`, icon: <CategoryMark label={r.c} /> })),
            ]}
            ariaLabel="Region"
            triggerClassName={PICK}
          />
        }
        rows={held}
        narrow={narrow}
        days={days}
        setDays={setDays}
        off={off}
        changed={region !== "all" || days !== DAYS || narrow.on}
        onClear={clear}
      />
      {!its.length && <NoneFit onClear={clear} />}
      <div className={GRID}>
        {its.map((r) => (
          <Banner
            key={r.c}
            label={`${r.c} headlines`}
            rows={r.rows}
            days={days}
            followed={followed}
            foot={
              <button type="button" onClick={() => onCondition(`cont:${r.c}`)} className={GO}>
                The condition of {r.c} <ArrowRight size={9} weight="bold" aria-hidden />
              </button>
            }
          />
        ))}
      </div>
    </section>
  );
}
