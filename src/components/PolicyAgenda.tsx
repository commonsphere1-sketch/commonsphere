/**
 * A place's current agenda, at the head of its policy areas, as asked: who governs and when they are next voted on, where the
 * money goes, the newest measures, and what is under consideration and not yet law. Everything in it is a record's:
 * where none read here lists what a parliament has before it, that is said, and nothing stands in for it.
 */
import { type ReactNode, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowSquareOut } from "@phosphor-icons/react";
import { LEADERS_BY_COUNTRY } from "../data/leaderIndex";
import { MANDATES } from "../data/electionCountdowns";
import { NEXT_ELECTIONS, NEXT_ELECTIONS_READ } from "../data/nextElections";
import { STATE_TAXES_SOURCE } from "../data/stateTaxes";
import { STATE_INDICATORS, STATE_SOURCES } from "../data/stateIndicators";
import { POLICIES_RETRIEVED, POLICY_SOURCES } from "../data/policyList";
import { hasAgenda, pendingLine, policyDay, policyKey, policyLine, type Pending, type PlacePolicies, type Policy } from "../lib/policies";
import { AREA_TITLE, CATEGORY_CONFIG, GOVERNMENT_LOOK, areaShort, type PolicyCategory } from "./policyAreas";
import { SourceLink } from "./SourceLink";

const lookOf = (a: PolicyCategory | "Government") => (a === "Government" ? GOVERNMENT_LOOK : CATEGORY_CONFIG[a]);
/** The area a line belongs to: its sign in its colour, and its name. */
function AreaTag({ area }: { area: PolicyCategory | "Government" }) {
  const { icon: Icon, color } = lookOf(area);
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap ${color}`} title={area === "Government" ? "How the state is run" : AREA_TITLE[area]}>
      <Icon size={11} weight="fill" aria-hidden />
      {area === "Government" ? area : areaShort(area)}
    </span>
  );
}
function Titled({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="text-[12px] font-semibold leading-snug">
      <a href={href} target="_blank" rel="noopener noreferrer" className="group text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground">
        {children}
        <ArrowSquareOut size={10} className="inline ml-1 -mt-0.5 text-muted-foreground group-hover:text-foreground" aria-label="(opens its source)" />
      </a>
    </p>
  );
}

/** What is under consideration: its title, which opens its record; where it stands and since when; and what its record says of it. `tagged` names its area, where the list is of several. */
export function PendingEntry({ of: p, tagged, brief }: { of: Pending; tagged?: boolean; /** Two lines of its summary, not the whole. */ brief?: boolean }) {
  return (
    <li className="py-2 border-t border-border/40 min-w-0 break-inside-avoid">
      <Titled href={p.u}>{p.t}</Titled>
      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5 flex flex-wrap items-center gap-x-2">
        {tagged && <AreaTag area={p.a} />}
        <span className="min-w-0">{pendingLine(p)}</span>
      </p>
      {p.s && (
        <p className={`text-[11px] text-foreground/85 leading-relaxed mt-1 ${brief ? "line-clamp-2" : ""}`} title={brief ? p.s : undefined}>
          {p.s}
        </p>
      )}
    </li>
  );
}

const HEAD = "text-[10px] font-mono uppercase tracking-widest text-muted-foreground";
function Part({ title, children, className = "" }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <h4 className={`${HEAD} mb-1.5`}>{title}</h4>
      {children}
    </section>
  );
}

/** "due" where the month alone is set. */
const voteDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString("en-GB", { ...(d ? { day: "numeric" } : {}), month: "long", year: "numeric", timeZone: "UTC" });
};
const VOTE = { l: "Legislature", p: "President" } as const;
const SHORT = 4;

export function PolicyAgenda({ type, code, name, held, pending, areas, whole, money, whose, when, raised, moneySources }: {
  type: "country" | "state";
  code: string;
  name: string;
  held: PlacePolicies | null | undefined;
  /** What is under consideration: undefined while it is read, null where it could not be. */
  pending: Pending[] | null | undefined;
  /** The areas the row shows: where the page is filtered to one, the agenda is of that one. */
  areas: readonly PolicyCategory[];
  whole: boolean;
  /** What each area takes of the whole of its spending, in %, for the areas a share is published of. */
  money: { cat: PolicyCategory; share: number }[];
  /** Whose spending it is: "government" or "state". */
  whose: string;
  /** The year the spending is of. */
  when?: string;
  /** What a state raised in taxes over the newest year published. */
  raised?: { value: string; when: string; note: string } | null;
  moneySources: { label: string; url: string }[];
}) {
  const [all, setAll] = useState(false);
  const country = type === "country";
  const key = policyKey(type, code);
  const leaders = country ? (LEADERS_BY_COUNTRY[code.toUpperCase()] ?? []).filter((l) => !/former|^leader of/i.test(l.title)).slice(0, 3) : [];
  const governor = country ? undefined : STATE_INDICATORS[code]?.governor;
  // How the place's leaders come to office where no vote decides it: told only where it is so of every one of them, not of a crown beside an elected government.
  const unelected = leaders.length > 0 && leaders.every((l) => MANDATES[l.id]);
  const mandates = unelected ? leaders.map((l) => MANDATES[l.id]) : [];
  const votes = country && !(unelected && leaders.every((l) => MANDATES[l.id].alone)) ? (NEXT_ELECTIONS[code.toUpperCase()] ?? []) : [];
  const today = new Date().toISOString().slice(0, 10);

  // The newest measures of its own that carry a day: not the Union's, nor a record's reading of the law as it stands.
  const newest = held
    ? areas
        .flatMap((a) => (held[a] ?? []).filter((p) => p.d && !["eu", "wbl", "uis", "cia"].includes(p.k)).map((p): [PolicyCategory, Policy] => [a, p]))
        .sort(([, a], [, b]) => b.d!.localeCompare(a.d!))
        .filter(([, p], i, l) => l.findIndex(([, x]) => x.u === p.u && x.d === p.d) === i)
        .slice(0, SHORT)
    : [];
  // Its own before the Union's, each the newest first.
  const listed = pending?.filter((p) => (p.a === "Government" ? whole : areas.includes(p.a))).sort((a, b) => Number(a.k === "eu-prop") - Number(b.k === "eu-prop"));
  const union = listed?.filter((p) => p.k === "eu-prop").length ?? 0;
  const own = (listed?.length ?? 0) - union;
  // The day this Congress ends, and every bill it has not passed with it.
  const lapse = listed?.find((p) => p.k === "us-bill" && !/sent to the President/.test(p.st))?.e;
  const shown = all ? (listed ?? []) : (listed ?? []).slice(0, SHORT);
  const topMoney = [...money].sort((a, b) => b.share - a.share).slice(0, 3);
  const sources = [
    ...[...new Set([...(listed ?? []).map((p) => p.k), ...newest.map(([, p]) => p.k)])].map((k) => POLICY_SOURCES[k]),
    ...(votes.length ? [{ label: "Wikidata — each election's own record", url: "https://www.wikidata.org/" }, { label: "Wikipedia — List of next general elections", url: "https://en.wikipedia.org/wiki/List_of_next_general_elections" }] : []),
    ...(governor ? [STATE_SOURCES.governors] : []),
    ...(whole && topMoney.length > 0 ? moneySources : []),
    ...(whole && topMoney.length > 0 && raised ? [STATE_TAXES_SOURCE] : []),
  ].filter(Boolean);

  const nothing = !hasAgenda(key)
    ? `No open official record read here lists what ${name}'s ${country ? "parliament or government" : "legislature"} has before it now, so none is shown.`
    : pending === undefined
      ? "Reading what is under consideration…"
      : pending === null
        ? "What is under consideration could not be read just now."
        : whole
          ? `What was before it when the records were read, on ${policyDay(POLICIES_RETRIEVED)}, has since lapsed or closed.`
          : "Nothing in this area is under consideration in the records read here.";

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-4 mt-2" role="region" aria-label={`${name}'s current agenda`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[13px] font-semibold text-foreground">Current agenda{whole ? "" : `: ${areas.map(areaShort).join(", ")}`}</h3>
        <Link to={`/dashboard/news?where=${country ? `c:${code.toUpperCase()}` : `s:${code}`}`} className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground">
          Its headlines now
          <ArrowRight size={10} weight="bold" aria-hidden />
        </Link>
      </div>

      <div className="grid gap-x-6 gap-y-3 mt-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13rem), 1fr))" }}>
        {(leaders.length > 0 || governor) && (
          <Part title="Who governs">
            {leaders.map((l) => (
              <p key={l.id} className="text-[12px] leading-snug mb-1">
                <Link to={`/dashboard/world-leaders?open=${l.id}`} className="font-semibold text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground">
                  {l.name}
                </Link>
                <span className="block text-[10px] text-muted-foreground">{l.title}</span>
              </p>
            ))}
            {governor && (
              <p className="text-[12px] leading-snug">
                <span className="font-semibold text-foreground">{governor.name}</span>
                <span className="block text-[10px] text-muted-foreground">
                  Governor · {governor.party} · since {policyDay(governor.since)}
                </span>
              </p>
            )}
          </Part>
        )}
        {(votes.length > 0 || mandates.length > 0) && (
          <Part title="Next election">
            {votes.map(([kind, last, next]) => (
              <p key={kind} className="text-[12px] leading-snug mb-1">
                <span className="font-semibold text-foreground">
                  {VOTE[kind]}: {!next ? "no date is set" : next.length === 10 ? `${next < today ? "was set for " : ""}${voteDay(next)}` : `due ${voteDay(next)}`}
                </span>
                <span className="block text-[10px] text-muted-foreground">last held {voteDay(last)}</span>
              </p>
            ))}
            {mandates.slice(0, 1).map((m) => (
              <p key={m.type} className="text-[12px] leading-snug">
                <span className="font-semibold text-foreground">{m.type}</span>
                <span className="block text-[10px] text-muted-foreground">{m.note}</span>
              </p>
            ))}
          </Part>
        )}
        {whole && topMoney.length > 0 && (
          <Part title="Where the money goes">
            <ul>
              {topMoney.map((m) => (
                <li key={m.cat} className="flex items-center gap-1.5 text-[12px] leading-relaxed">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_CONFIG[m.cat].bar}`} aria-hidden />
                  <span className="text-foreground truncate">{AREA_TITLE[m.cat]}</span>
                  <span className="ml-auto font-semibold text-foreground">{m.share.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
            <p className="text-[10px] text-muted-foreground leading-snug">of {whose} spending{when ? ` in ${when}` : ""}, the largest of these areas{country ? "" : "; the newest year the Census Bureau has published"}</p>
            {raised && (
              <p className="text-[12px] leading-snug mt-1.5">
                <span className="font-semibold text-foreground">{raised.value} raised in taxes</span>
                <span className="block text-[10px] text-muted-foreground">
                  {raised.when} · {raised.note}
                </span>
              </p>
            )}
          </Part>
        )}
      </div>

      <div className="grid gap-x-6 gap-y-4 mt-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))" }}>
        {newest.length > 0 && !all && (
          <Part title="Newest measures">
            <ul>
              {newest.map(([a, p]) => (
                <li key={a + p.u + p.t} className="py-2 border-t border-border/40 min-w-0">
                  <Titled href={p.u}>{p.t}</Titled>
                  <p className="text-[10px] text-muted-foreground leading-snug mt-0.5 flex flex-wrap items-center gap-x-2">
                    <AreaTag area={a} />
                    <span className="min-w-0">{policyLine(p)}</span>
                  </p>
                  {p.s && (
                    <p className="text-[11px] text-foreground/85 leading-relaxed mt-1 line-clamp-2" title={p.s}>
                      {p.s}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Part>
        )}
        <Part title={`Under consideration, not yet law${listed?.length ? ` · ${listed.length}` : ""}`}>
          {listed?.length ? (
            <>
              <ul className={all ? "md:columns-2 gap-x-6" : ""}>
                {shown.map((p) => (
                  <PendingEntry key={p.k + p.u + p.t} of={p} tagged brief={!all} />
                ))}
              </ul>
              {listed.length > SHORT && (
                <button type="button" onClick={() => setAll((x) => !x)} aria-expanded={all} className="mt-1.5 text-[11px] font-semibold text-foreground underline underline-offset-2 cursor-pointer">
                  {all ? "Show fewer" : `Show all ${listed.length}`}
                </button>
              )}
              {union > 0 && (
                <p className="text-[10px] text-muted-foreground leading-snug mt-1.5">
                  {own === 0 ? "All of these are" : `${union} of these ${union === 1 ? "is" : "are"}`} the European Commission's, for every member: before the Union's Parliament and Council, not {name}'s own parliament
                  {own === 0 ? `, whose bills no open record read here lists` : ""}.
                </p>
              )}
              {lapse && <p className="text-[10px] text-muted-foreground leading-snug mt-1.5">A bill Congress has not passed lapses when this Congress ends, on {policyDay(lapse)}.</p>}
            </>
          ) : (
            <p className="text-[11px] text-muted-foreground leading-snug pt-2 border-t border-border/40">{nothing}</p>
          )}
        </Part>
      </div>
      <p className="text-[10px] text-muted-foreground leading-snug mt-3">
        As the records stood on {policyDay(POLICIES_RETRIEVED)}
        {votes.length > 0 ? `; elections as read on ${policyDay(NEXT_ELECTIONS_READ)}, the next being the day set or the latest the law allows` : ""}.
      </p>
      {sources.length > 0 && <SourceLink sources={sources} className="mt-2" />}
    </div>
  );
}
