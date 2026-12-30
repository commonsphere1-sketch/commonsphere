/**
 * A poll on a reader's Dashboard: one of the site's own on the world's most pressing issues (data/polls.ts). The page's view
 * of them all was taken off as asked. An example for the owner to see before anything is stored, as they chose:
 * - each poll's question, what it rests on and its sources, and its answers;
 * - an answer chosen is shown here and saved nowhere; once live, voting needs an account, one vote each per poll, which
 *   the reader can change;
 * - the results, for the world and for a country, shown once the reader answers - with no votes yet, as none is held.
 *   Each voter's country is to be the one they give in their profile.
 * The results will be counts of the votes cast here: what the site's voters think, not a sample of any population.
 */
import { useState, type ReactNode } from "react";
import { Bank, ChatCircleText, Cpu, FirstAid, Gavel, Lightbulb, Sword, type Icon } from "@phosphor-icons/react";
import { POLLS, POLL_TOPICS, type Poll, type PollTopic } from "../data/polls";
import { countriesData } from "../data/countriesData";
import { StyledSelect } from "./StyledSelect";
import { SourceLink } from "./SourceLink";
import { SLIM_TRACK } from "./SlimBars";

const POLL_ICON: Record<PollTopic, Icon> = { commentary: ChatCircleText, theory: Lightbulb, law: Gavel, conflict: Sword, governance: Bank, technology: Cpu, medicine: FirstAid };
const LABEL = "text-[10px] font-mono uppercase tracking-widest text-muted-foreground";
const NONE = "none";
const WORLD = "world";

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
/** Whose results. */
const WHOSE = [{ value: WORLD, label: "The world" }, ...SORTED];

/** A poll on a reader's Dashboard (DashboardPlaced), as asked: this page's own card. `gone` is what stands where it is no longer asked. */
export function PollPlaced({ id, gone }: { id: string; gone: ReactNode }) {
  const poll = POLLS.find((p) => p.id === id);
  return poll ? <PollCard poll={poll} country={NONE} countries={WHOSE} nameOf={nameOf} /> : <>{gone}</>;
}
