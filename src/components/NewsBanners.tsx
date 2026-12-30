import { useId, useMemo, useState } from "react";
import { HeadlineCount, HeadlineList, Ticker, headlineItem, placeTag, spread, windowWords, type Headline } from "./HeadlinesBanner";
import { CONTINENTS, EVENTS, SUBJECTS, inWhere } from "../lib/newsSubjects";

/**
 * More of the site's moving banners on the News page, as asked, in two sections: one for each continent, and one for each kind
 * of event and each subject the site's own desks (NewsDesks) have no banner for. They read nothing of their own: each is the page's headlines, of the
 * days picked above, that name a place there or use the subject's words. One with no headlines is left out.
 */
type Beat = { label: string; about: string; keep: (h: Headline) => boolean };
const REGIONS: Beat[] = CONTINENTS.map((c) => ({ label: `${c} headlines`, about: `naming a place in ${c}`, keep: inWhere(`cont:${c}`) }));
const HAPPENINGS: Beat[] = [
  ...EVENTS.map((e) => ({ label: `${e.label} headlines`, about: "by the headline's words", keep: (h: Headline) => e.re.test(h.title) })),
  ...SUBJECTS.filter((s) => s.id === "security" || s.id === "social" || s.id === "industrial").map((s) => ({
    label: `${s.label} headlines`,
    about: "by the headline's words",
    keep: (h: Headline) => s.re.test(h.title),
  })),
];

const itemOf = (followed: Set<string>) => (h: Headline) => headlineItem({ h, tag: placeTag(h.places), star: h.places.some((p) => followed.has(p)) });

function Banner({ beat, rows, days, followed }: { beat: Beat; rows: Headline[]; days: number; followed: Set<string> }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const mine = useMemo(() => rows.filter(beat.keep), [rows, beat]);
  const moving = useMemo(() => spread(mine).map(itemOf(followed)), [mine, followed]);
  const all = useMemo(() => (open ? mine.map(itemOf(followed)) : []), [open, mine, followed]);
  return (
    <Ticker
      label={beat.label}
      items={moving}
      // Held to its column, the moving row being wider than any screen; and not drawn while it is out of sight.
      // Opened, it takes the page's whole width for its cards.
      className={`min-w-0 [content-visibility:auto] [contain-intrinsic-size:auto_7rem] ${open ? "md:col-span-2" : ""}`}
      expand={{ open, onToggle: () => setOpen((v) => !v), controls: id }}
    >
      {open && (
        <HeadlineList
          id={id}
          label={beat.label}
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
        <HeadlineCount n={mine.length} /> of {windowWords(days)}, {beat.about}
      </p>
    </Ticker>
  );
}

type Given = { rows: Headline[]; days: number; followed: Set<string> };

function Group({ title, about, beats, rows, days, followed }: Given & { title: string; about: string; beats: Beat[] }) {
  const id = useId();
  // No heading over nothing: none of its banners has a headline.
  if (!rows.some((h) => beats.some((b) => b.keep(h)))) return null;
  return (
    <section aria-labelledby={id} className="mt-8">
      <div className="flex items-baseline gap-3 px-1 pb-3">
        <h2 id={id} className="text-sm font-bold font-sans text-foreground">
          {title}
        </h2>
        <span className="text-[10px] font-sans text-muted-foreground">{about}</span>
        <span className="flex-1 h-px bg-border" aria-hidden />
      </div>
      <div className="grid grid-flow-dense gap-3 grid-cols-1 md:grid-cols-2">
        {beats.map((b) => (
          <Banner key={b.label} beat={b} rows={rows} days={days} followed={followed} />
        ))}
      </div>
    </section>
  );
}

export const NewsBanners = (given: Given) => (
  <>
    <Group title="By region" about="the same headlines, by the continent they name a place in" beats={REGIONS} {...given} />
    <Group title="By event and subject" about="the same headlines, by the words they use" beats={HAPPENINGS} {...given} />
  </>
);
