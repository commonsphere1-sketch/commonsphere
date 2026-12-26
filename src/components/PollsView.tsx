/**
 * The Polls view of the Polls & Elections page, as asked: the site's polls on the world's most pressing issues, chosen
 * from the page's bar (data/polls.ts). An example for the owner to see before anything is stored, as they chose:
 * - each poll's question, what it rests on and its sources, and its answers;
 * - an answer chosen is shown here and saved nowhere; once live, voting needs an account, one vote each per poll, which
 *   the reader can change;
 * - the results, for the world and for a country, shown once the reader answers - with no votes yet, as none is held.
 *   Each voter's country is the one they give; until the profile holds it, it is chosen on this view and kept on it.
 * The results will be counts of the votes cast here: what the site's voters think, not a sample of any population.
 */
import { useState, type ReactNode } from "react";
import { Bank, ChatCircleText, Cpu, FirstAid, Gavel, Lightbulb, Sword, type Icon } from "@phosphor-icons/react";
import { POLLS, POLL_TOPICS, type Poll, type PollTopic } from "../data/polls";
import { countriesData } from "../data/countriesData";
import { StyledSelect } from "./StyledSelect";
import { SourceLink } from "./SourceLink";
import { SLIM_TRACK } from "./SlimBars";
import { useAuth } from "../contexts/AuthContext";

export const POLL_ICON: Record<PollTopic, Icon> = { commentary: ChatCircleText, theory: Lightbulb, law: Gavel, conflict: Sword, governance: Bank, technology: Cpu, medicine: FirstAid };
const LABEL = "text-[10px] font-mono uppercase tracking-widest text-muted-foreground";
const NONE = "none";
const WORLD = "world";

/** The polls a topic and a search leave. */
export function pollsShown(topic: PollTopic | "all", query: string): Poll[] {
  const q = query.trim().toLowerCase();
  return POLLS.filter((p) => (topic === "all" || p.topic === topic) && (!q || [p.question, p.context, ...p.options].some((s) => s.toLowerCase().includes(q))));
}

function PollCard({ poll, country, countries, nameOf }: { poll: Poll; country: string; countries: { value: string; label: string }[]; nameOf: (cc: string) => string }) {
  const [answer, setAnswer] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const [where, setWhere] = useState(WORLD);
  const Icon = POLL_ICON[poll.topic];
  const topic = POLL_TOPICS.find((t) => t.id === poll.topic)?.label ?? "";
  const shown = answer !== null || peek;
  return (
    // A wide container, one above the other, as asked: the question, what it rests on and its sources on the left; the
    // answers and the results on the right. On a phone the two stack.
    <article className="modal-tile rounded-xl p-4 grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-x-6 gap-y-3 min-w-0" aria-labelledby={`poll-${poll.id}`}>
      <div className="flex flex-col gap-3 min-w-0">
      <div className="flex items-center gap-2">
        <Icon size={13} className="text-muted-foreground shrink-0" aria-hidden />
        <span className={LABEL}>{topic}</span>
        <span className="ml-auto text-[10px] font-mono text-muted-foreground">Example · not yet live</span>
      </div>
      <h2 id={`poll-${poll.id}`} className="text-base font-bold font-sans text-foreground leading-snug">
        {poll.question}
      </h2>
      <p className="text-[11px] font-sans text-muted-foreground leading-snug">{poll.context}</p>
      {/* The reader's answer, as asked: on the left of the answers, below what the question rests on. */}
      {answer !== null && (
        <p className="text-[11px] font-sans text-foreground leading-snug">
          Your answer: <span className="font-semibold">{poll.options[answer]}</span>
          {country !== NONE ? `, counted under ${nameOf(country)}` : ", counted in the world only"}.{" "}
          <span className="text-muted-foreground">An example: shown here, and saved nowhere. Press it again to take it back.</span>
        </p>
      )}
      <SourceLink sources={poll.sources} className="mt-auto" />
      </div>

      <div className="flex flex-col gap-3 min-w-0">
      {/* The results, once the reader has answered - so that they do not lead the answer - or on asking to see them first:
          for the world or a country, as asked, each answer's bar in its own button, to the right of its words. */}
      {shown && (
        <div className="flex items-center gap-2">
          <p className={LABEL}>Results</p>
          <StyledSelect value={where} onValueChange={setWhere} options={countries} ariaLabel="Whose results to show" triggerClassName="ml-auto px-2.5 py-1 rounded-full border border-border text-foreground" />
        </div>
      )}
      <div role="radiogroup" aria-labelledby={`poll-${poll.id}`} className="flex flex-col gap-1.5">
        {poll.options.map((o, i) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={answer === i}
            onClick={() => setAnswer(answer === i ? null : i)}
            className={`w-full flex items-center gap-3 text-left px-3 py-2 rounded-lg border text-xs font-sans transition-colors cursor-pointer ${
              answer === i ? "chip-selected font-semibold" : "border-border text-foreground hover:bg-muted/60"
            }`}
          >
            <span className="flex-1 min-w-0">{o}</span>
            {shown && (
              <>
                {/* Its share of the votes, once there are any: none is held yet, so the bar stays empty. */}
                <span className="w-20 sm:w-28 h-1.5 rounded-full shrink-0" style={{ background: SLIM_TRACK }} aria-hidden />
                <span className="w-14 text-right text-[10px] font-mono font-normal opacity-70 whitespace-nowrap shrink-0">Not held</span>
              </>
            )}
          </button>
        ))}
      </div>
      {shown ? (
        <p className="text-[10px] font-sans text-muted-foreground leading-snug">
          No votes yet{where === WORLD ? "" : ` from ${nameOf(where)}`}: votes are counted once the polls are live. Each answer will then show its share of the votes, and how many.
        </p>
      ) : (
        <button type="button" onClick={() => setPeek(true)} className="self-start text-[11px] font-sans text-muted-foreground hover:text-foreground underline cursor-pointer">
          See the results without answering
        </button>
      )}
      </div>
    </article>
  );
}

const SORTED = [...countriesData].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.code, label: c.name }));
const NAMES = new Map(SORTED.map((c) => [c.value, c.label]));
const nameOf = (cc: string) => NAMES.get(cc) ?? cc;
/** Whose answer, and whose results. */
const MINE = [{ value: NONE, label: "Not given: counted in the world only" }, ...SORTED];
const WHOSE = [{ value: WORLD, label: "The world" }, ...SORTED];

/** A poll on a reader's Dashboard (DashboardPlaced), as asked: this page's own card. `gone` is what stands where it is no longer asked. */
export function PollPlaced({ id, gone }: { id: string; gone: ReactNode }) {
  const poll = POLLS.find((p) => p.id === id);
  return poll ? <PollCard poll={poll} country={NONE} countries={WHOSE} nameOf={nameOf} /> : <>{gone}</>;
}

export function PollsView({ topic, query }: { topic: PollTopic | "all"; query: string }) {
  const { user } = useAuth();
  const [country, setCountry] = useState(NONE);
  const polls = pollsShown(topic, query);

  return (
    <div className="flex flex-col gap-4">
      <section className="modal-tile rounded-xl px-4 py-3 flex flex-col gap-2">
        <p className={LABEL}>The site's polls · examples, not yet live</p>
        <p className="text-[11px] font-sans text-foreground leading-snug">
          Questions on the world's most pressing issues, each written by the site on a fact, a law or an event its sources state, in wording that leans neither way. Once the polls are live,
          voting needs an account: one vote each per poll, which you can change{user ? "" : " - sign in to vote then"}. The results are the tally of the votes cast here, for the world and by the
          country each voter gives: what the site's voters think, not a sample of any country's people.
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[11px] font-sans text-muted-foreground">Your country, for the results by country</span>
          <StyledSelect value={country} onValueChange={setCountry} options={MINE} ariaLabel="Your country, for the results by country" triggerClassName="px-2.5 py-1 rounded-full border border-border text-foreground" />
          <span className="text-[10px] font-sans text-muted-foreground">Once live it is set in your profile; here it is kept on this page only.</span>
        </div>
      </section>

      {polls.length ? (
        <div className="flex flex-col gap-3">
          {polls.map((p) => (
            <PollCard key={p.id} poll={p} country={country} countries={WHOSE} nameOf={nameOf} />
          ))}
        </div>
      ) : (
        <p className="text-[11px] font-sans text-muted-foreground px-1">No poll matches{query.trim() ? ` "${query.trim()}"` : ""}.</p>
      )}

      <p className="text-[10px] font-sans text-muted-foreground leading-snug px-1">
        A vote is a political opinion, which the EU's data law counts among the most sensitive kinds: once the polls are live, it is kept with the voter's account only so that it counts once and can
        be changed, never shown with a name, and the results show only totals. The privacy policy will say so before any vote is taken.
      </p>
    </div>
  );
}
