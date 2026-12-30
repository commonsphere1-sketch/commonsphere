import { Fragment, useEffect, useMemo, useState } from "react";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import { SourceLink } from "./SourceLink";

/**
 * A leader's predecessors, as asked: everyone who has held the country's two highest offices before now, and when - from
 * static/predecessors/<CC>.json (build-predecessors.cjs), where each term is one Wikidata and Wikipedia both give. The leader's
 * own office comes first. A former leader the site profiles opens in this window; the rest lead to their Wikipedia article.
 */
type Holder = { name: string; id: string; article?: string; from: string; to: string };
type Office = { office: string; id: string; roles: ("state" | "government")[]; lists: string[]; left: number; holders: Holder[] };
type Held = { cc: string; read: string; offices: Office[] };
/** A former leader the page profiles: its id, its article's title, and the years the profile gives. */
export type FormerProfile = { id: string; name: string; title: string; article?: string; terms: { from: number; to: number }[] };

const cache = new Map<string, Held | null>();
const FIRST = 12;
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** "14 May 2017", or "2017" where the records give the year alone. */
const said = (d: string) =>
  d.length > 4 ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : d;
/** How long a term was: in years, months or days where both its days are known, in calendar years where they are not. */
function lasted(from: string, to: string): string {
  const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (from.length === 4 || to.length === 4) {
    const n = +to.slice(0, 4) - +from.slice(0, 4);
    return n < 1 ? "within the year" : `about ${unit(n, "year")}`;
  }
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  if (days < 61) return unit(Math.max(1, days), "day");
  const months = Math.floor(days / 30.4375);
  return months < 24 ? unit(months, "month") : unit(Math.floor(days / 365.2425), "year");
}
/**
 * The years between one holder and the next that no listed term covers, where they are more than one: a vacancy, or a holder
 * the two records do not agree on. Said in the list, so that a gap is never read as one person following another.
 */
function gapBetween(from: string, to: string): string | null {
  const years = from.length === 4 || to.length === 4 ? +to.slice(0, 4) - +from.slice(0, 4) - 0.5 : (Date.parse(to) - Date.parse(from)) / 86_400_000 / 365.2425;
  return years > 1 ? `${from.slice(0, 4)} – ${to.slice(0, 4)}` : null;
}
/** Each holder with the gap that follows them down the list, to whoever before them left last. */
function withGaps(holders: Holder[]): { h: Holder; gap: string | null }[] {
  return holders.map((h, i) => {
    const before = holders.slice(i + 1);
    if (!before.length) return { h, gap: null };
    return { h, gap: gapBetween(before.reduce((m, b) => (b.to > m ? b.to : m), ""), h.from) };
  });
}
const wiki = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

const NAME = "text-left text-[13px] font-semibold font-sans text-foreground underline decoration-dotted underline-offset-2 hover:decoration-solid cursor-pointer";

function Name({ name, article, profile, onOpen }: { name: string; article?: string; profile?: FormerProfile; onOpen: (id: string) => void }) {
  if (profile)
    return (
      <button type="button" onClick={() => onOpen(profile.id)} title={`Open ${profile.name}'s profile`} className={NAME}>
        {name}
      </button>
    );
  if (!article) return <span className="text-[13px] font-semibold font-sans text-foreground">{name}</span>;
  return (
    <a href={wiki(article)} target="_blank" rel="noopener noreferrer" title={`${name} on Wikipedia`} className={NAME}>
      {name}
    </a>
  );
}

const Gap = ({ years }: { years: string }) => (
  <li className="relative pl-4 pb-3 last:pb-0">
    <span className="absolute -left-[4.5px] top-1 w-2 h-2 rounded-full border border-muted-foreground bg-card" aria-hidden />
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[11px] text-muted-foreground">
      <span className="font-sans italic">No holder on two records that agree</span>
      <span className="font-mono whitespace-nowrap">{years}</span>
    </div>
  </li>
);

function OfficeList({ o, until, profileOf, onOpen }: { o: Office; until?: string; profileOf: (h: Holder) => FormerProfile | undefined; onOpen: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const rows = useMemo(() => withGaps(o.holders), [o.holders]);
  const shown = all ? rows : rows.slice(0, FIRST);
  // From the last to leave to the leader the window is of, where this is their office.
  const first = until ? gapBetween(o.holders.reduce((m, h) => (h.to > m ? h.to : m), ""), until) : null;
  return (
    <div className="modal-tile rounded-lg p-4">
      <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest mb-1 flex items-center gap-2">
        <span className="p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0 inline-flex">
          <ClockCounterClockwise size={13} weight="fill" />
        </span>
        <span className="first-letter:uppercase">{o.office}</span>
      </h3>
      <p className="text-[11px] font-sans text-muted-foreground mb-3">
        {o.roles.length > 1 ? "Head of state and of government" : o.roles[0] === "state" ? "Head of state" : "Head of government"} · {o.holders.length.toLocaleString("en-US")}{" "}
        {o.holders.length === 1 ? "term" : "terms"}, newest first
      </p>
      <ol className="relative border-l border-border ml-1.5">
        {first && <Gap years={first} />}
        {shown.map(({ h, gap }, i) => (
          <Fragment key={`${h.id}-${h.from}`}>
          <li className="relative pl-4 pb-3 last:pb-0">
            <span className="absolute -left-[4.5px] top-1.5 w-2 h-2 rounded-full bg-secondary" aria-hidden />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <Name name={h.name} article={h.article} profile={profileOf(h)} onOpen={onOpen} />
              <span className="text-xs font-mono text-foreground whitespace-nowrap">
                {said(h.from)} – {said(h.to)}
              </span>
            </div>
            <p className="text-[10px] font-sans text-muted-foreground">{lasted(h.from, h.to)}</p>
          </li>
          {gap && i < shown.length - 1 && <Gap years={gap} />}
          </Fragment>
        ))}
      </ol>
      {o.holders.length > FIRST && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="mt-3 text-[11px] font-semibold font-sans text-foreground underline hover:no-underline cursor-pointer">
          {all ? `Show the last ${FIRST}` : `Show all ${o.holders.length.toLocaleString("en-US")}, back to ${o.holders[o.holders.length - 1].from.slice(0, 4)}`}
        </button>
      )}
    </div>
  );
}

export function LeaderPredecessors({
  code,
  country,
  role,
  leader,
  profiles,
  onOpen,
}: {
  code: string;
  country: string;
  /** The leader's own office, to come first: "state" for a president or a monarch, "government" for a prime minister. */
  role: "state" | "government";
  /** Whose window it is, and the year their stay in office began: only those before a former leader are theirs. */
  leader: { name: string; article?: string; since: number; former: boolean };
  profiles: FormerProfile[];
  onOpen: (id: string) => void;
}) {
  const [held, setHeld] = useState<Held | null | undefined>(() => cache.get(code));
  useEffect(() => {
    if (cache.has(code)) return setHeld(cache.get(code));
    let off = false;
    setHeld(undefined);
    fetch(`/predecessors/${code}.json`)
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<Held>) : null))
      .catch(() => null)
      .then((d) => {
        cache.set(code, d);
        if (!off) setHeld(d);
      });
    return () => {
      off = true;
    };
  }, [code]);

  const byArticle = useMemo(() => new Map(profiles.flatMap((p) => [[fold(p.article ?? p.name), p] as const, [fold(p.name), p] as const])), [profiles]);
  const profileOf = (h: Holder) => (h.article ? byArticle.get(fold(h.article)) : undefined) ?? byArticle.get(fold(h.name));

  if (held === undefined) return <p className="text-xs font-sans text-muted-foreground py-4">Reading {country}&apos;s past leaders…</p>;
  const before = leader.former ? leader.since : undefined;
  // A former leader's own row gives the day they took office, so that one who left earlier the same year is still before them.
  const isTheirs = (h: Holder) => +h.from.slice(0, 4) === leader.since && [h.article, h.name].some((n) => n && [leader.article, leader.name].some((l) => l && fold(l) === fold(n)));
  const own = (held?.offices ?? []).flatMap((o) => o.holders).find(isTheirs);
  const cut = own?.from ?? String(leader.since);
  const offices = (held?.offices ?? [])
    .map((o) => ({ ...o, holders: leader.former ? o.holders.filter((h) => h.from < cut && h !== own) : o.holders }))
    .filter((o) => o.holders.length > 0)
    .sort((a, b) => Number(b.roles.includes(role)) - Number(a.roles.includes(role)));
  // Those the page profiles whom neither office's list holds: another office, or a term only one record gives.
  const listed = new Set(offices.flatMap((o) => o.holders.map((h) => profileOf(h)?.id)));
  const others = profiles.filter((p) => !listed.has(p.id) && (!before || p.terms.some((t) => t.from < before)));
  const left = offices.reduce((s, o) => s + o.left, 0);
  const lists = [...new Set(offices.flatMap((o) => o.lists))];

  return (
    <>
      {offices.map((o) => (
        <OfficeList key={o.id} o={o} until={o.roles.includes(role) ? cut : undefined} profileOf={profileOf} onOpen={onOpen} />
      ))}
      {others.length > 0 && (
        <div className="modal-tile rounded-lg p-4">
          <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest mb-3">{offices.length ? "Also profiled" : "Former leaders"}</h3>
          <ul className="space-y-2">
            {others.map((p) => (
              <li key={p.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <Name name={p.name} profile={p} onOpen={onOpen} />
                  <span className="text-xs font-mono text-foreground whitespace-nowrap">{p.terms.map((t) => (t.from === t.to ? t.from : `${t.from} – ${t.to}`)).join(", ")}</span>
                </div>
                <p className="text-[10px] font-sans text-muted-foreground">{p.title}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!offices.length && !others.length && <p className="text-xs font-sans text-muted-foreground py-4">No former leader of {country} is on two records that agree.</p>}
      {held && offices.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-sans text-muted-foreground leading-snug">
            Holders of these offices since each was created, not of those that came before them. A term is listed where Wikidata and
            Wikipedia give the same years
            {left > 0 && !before ? `; ${left.toLocaleString("en-US")} more ${left === 1 ? "is" : "are"} on Wikidata without a second record that agrees, and ${left === 1 ? "is" : "are"} left out` : ""}.
          </p>
          <SourceLink
            sources={[
              { label: `Wikidata, read ${held.read}`, url: `https://www.wikidata.org/wiki/${offices[0].id}` },
              ...lists.slice(0, 3).map((t) => ({ label: `Wikipedia: ${t}`, url: wiki(t) })),
            ]}
          />
        </div>
      )}
    </>
  );
}
