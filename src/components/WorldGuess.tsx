/**
 * "How well do you know the world?", on the Dashboard, as asked: the site's published figures as questions, each guessed
 * first and answered at once (lib/worldGuess says what they are made of and why they are asked this way).
 *
 * Three kinds, chosen on one line: two countries head to head; a share of every hundred people; and where a place the reader
 * picks stands among the others. Ten at a time, then a stop with what was missed and a way to read on about it.
 *
 * What a reader has answered is kept only while the site is open, in the page's own memory: nothing is written to the browser
 * and nothing is sent.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, MapPin, Scales, UsersThree, X } from "@phosphor-icons/react";
import { useTokens, type Tokens } from "../lib/cardTokens";
import { headlineMark } from "../lib/headlineMarks";
import { NEAR, QUARTERS, ROUND, continentOf, duelsOf, hundredOf, pageOf, pickable, placeOf, placedOf, today, wealthSource, type Duel, type Hundred, type Placed, type Side } from "../lib/worldGuess";
import { ChipLine, chipLook } from "./ChipLine";
import { SourceLink } from "./SourceLink";
import { StyledSelect } from "./StyledSelect";

type Mode = "duel" | "hundred" | "place";
const MODES = [
  { k: "duel" as Mode, label: "Head to head", icon: <Scales size={12} weight="fill" aria-hidden /> },
  { k: "hundred" as Mode, label: "Out of 100 people", icon: <UsersThree size={12} weight="fill" aria-hidden /> },
  { k: "place" as Mode, label: "Your place", icon: <MapPin size={12} weight="fill" aria-hidden /> },
];
const GUIDE: Record<Mode, string> = {
  duel: "Two places, one question. Press the one you think, and the published figures follow.",
  hundred: "Set your guess, and see what is so and what it was ten years before.",
  place: "Pick a country or a US state, guess where it stands, and see its place.",
};

/** A line of questions: what was answered, which is in sight, and whether it has stopped after ten. */
type Line = { answers: number[]; at: number; rest: boolean };
const START: Line = { answers: [], at: 0, rest: false };
/** What is kept while the site is open. */
const KEPT: { day: string; mode: Mode; place: string; lines: Record<string, Line>; run: { now: number; best: number } } = { day: today(), mode: "duel", place: "", lines: {}, run: { now: 0, best: 0 } };

/** "United States" in a sentence is "the United States". */
const THE = /^(United |Netherlands|Philippines|Maldives|Bahamas|Gambia|Solomon|Marshall|Comoros|Seychelles|Czech|Dominican Republic|Central African|Cook|Faroe|Cayman|Vatican)/;
const the = (name: string) => (THE.test(name) ? `the ${name}` : name);
const isRight = (q: Duel | Hundred | Placed, said: number) => ("sides" in q ? q.answer === said : "asks" in q ? Math.abs(q.v - said) <= NEAR : q.quarter === said);
const per100 = (v: number) => (v % 1 ? v.toFixed(1) : String(v));

export default function WorldGuess() {
  const t = useTokens();
  const [mode, setMode] = useState<Mode>(KEPT.mode);
  const [place, setPlace] = useState(KEPT.place);
  const [, drawn] = useState(0);
  const day = KEPT.day;

  const key = mode === "place" ? `place ${place}` : mode;
  const line = KEPT.lines[key] ?? START;
  const keep = (to: Line) => {
    KEPT.lines[key] = to;
    drawn((n) => n + 1);
  };

  const hundred = useMemo(() => hundredOf(day), [day]);
  const placed = useMemo(() => (place ? placedOf(day, place) : []), [day, place]);
  const from = Math.floor(line.at / ROUND) * ROUND;
  const duels = duelsOf(day, mode === "duel" ? from + ROUND : 0);
  const asked: (Duel | Hundred | Placed)[] = mode === "duel" ? duels : mode === "hundred" ? hundred : placed;

  const round = asked.slice(from, from + ROUND);
  const said = line.answers.slice(from, from + ROUND);
  const right = said.filter((a, i) => isRight(round[i], a)).length;
  const q = asked[line.at];
  const answer = line.answers[line.at];
  const answered = answer !== undefined;
  const more = mode === "duel" || asked.length > from + ROUND;

  const reply = (a: number) => {
    if (answered || !q) return;
    KEPT.run.now = isRight(q, a) ? KEPT.run.now + 1 : 0;
    KEPT.run.best = Math.max(KEPT.run.best, KEPT.run.now);
    keep({ ...line, answers: [...line.answers, a] });
  };
  const next = () => keep(line.at + 1 >= from + round.length ? { ...line, rest: true } : { ...line, at: line.at + 1 });
  const pickMode = (k: Mode) => setMode((KEPT.mode = k));

  const good = answered && q ? isRight(q, answer) : false;
  // Set in from the edge on a wide page, where the notepad's button stands in the corner.
  const foot = answered && q && (
    <button type="button" onClick={next} className={`${chipLook(true)} !text-xs !px-4 !py-1.5 sm:mr-14`}>
      {line.at + 1 >= from + round.length ? "See how you did" : "Next question"}
      <ArrowRight size={12} weight="bold" aria-hidden />
    </button>
  );

  return (
    <section aria-labelledby="world-guess" className="rounded-2xl p-4 sm:p-5 min-w-0" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      <div className="flex items-end gap-x-4 gap-y-2 flex-wrap mb-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="world-guess" className="text-base font-bold font-sans text-foreground">How well do you know the world?</h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">{GUIDE[mode]}</p>
        </div>
        {KEPT.run.best > 0 && (
          <p className="text-[11px] font-sans text-muted-foreground">
            <span className="font-mono font-bold text-foreground">{KEPT.run.now}</span> right in a row · best <span className="font-mono font-bold text-foreground">{KEPT.run.best}</span>
          </p>
        )}
      </div>
      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
        <ChipLine items={MODES} value={mode} onPick={pickMode} label="The kind of question" noun="kinds" className="flex-1 basis-64" />
        {round.length > 0 && (
          <div className="flex items-center gap-2" role="img" aria-label={`Question ${line.at - from + 1} of ${round.length}, ${right} right so far`}>
            <span className="flex items-center gap-1" aria-hidden>
              {round.map((x, i) => (
                <span
                  key={x.id}
                  className="flex w-3.5 h-3.5 rounded-full items-center justify-center border"
                  style={{ borderColor: i === line.at - from || i < said.length ? t.headText : t.gridLine, background: i < said.length && isRight(x, said[i]) ? t.headText : "transparent", color: i < said.length && isRight(x, said[i]) ? (t.isLight ? "#ffffff" : "#0b0b0b") : t.mutedText }}
                >
                  {i < said.length && (isRight(x, said[i]) ? <Check size={8} weight="bold" /> : <X size={7} weight="bold" />)}
                </span>
              ))}
            </span>
            <span className="text-[11px] font-mono text-muted-foreground" aria-hidden>{right}/{round.length}</span>
          </div>
        )}
      </div>

      {mode === "place" && (
        <PlacePick
          place={place}
          onPick={(id) => setPlace((KEPT.place = id))}
        />
      )}

      {line.rest ? (
        <Done
          t={t}
          right={right}
          of={round.length}
          best={KEPT.run.best}
          missed={round.flatMap((x, i) => (isRight(x, said[i]) ? [] : [x]))}
          place={place}
        >
          {more && (
            <button type="button" onClick={() => keep({ ...line, at: from + ROUND, rest: false })} className={`${chipLook(true)} !text-xs !px-4 !py-1.5`}>
              {mode === "duel" ? "Ten more" : `${Math.min(ROUND, asked.length - from - ROUND)} more`} <ArrowRight size={12} weight="bold" aria-hidden />
            </button>
          )}
          {MODES.filter((m) => m.k !== mode).map((m) => (
            <button key={m.k} type="button" onClick={() => pickMode(m.k)} className={`${chipLook(false)} !text-xs !px-4 !py-1.5`}>
              {m.icon} {m.label}
            </button>
          ))}
        </Done>
      ) : !q ? null : "sides" in q ? (
        <DuelAsked key={q.id} t={t} q={q} answer={answer} good={good} onAnswer={reply}>{foot}</DuelAsked>
      ) : "asks" in q ? (
        <HundredAsked key={q.id} t={t} q={q} answer={answer} good={good} onAnswer={reply}>{foot}</HundredAsked>
      ) : (
        <PlaceAsked key={q.id} t={t} q={q} id={place} answer={answer} good={good} onAnswer={reply}>{foot}</PlaceAsked>
      )}

      <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-3">
        Everyone is asked the same questions on the same day, in an order made from the date. Each answer is the publisher's latest figure, with its year; the ranks and the differences are worked out here. Your answers stay in this window and are gone when you close it.
      </p>
    </section>
  );
}

const Ask = ({ over, children }: { over: ReactNode; children: ReactNode }) => (
  <>
    <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground mt-5">{over}</p>
    <h3 className="text-xl sm:text-2xl font-bold font-sans leading-tight text-foreground mt-1">{children}</h3>
  </>
);

/** What is said once it is answered: whether it was right, and what is so. It has its height before, so that nothing moves. */
const Told = ({ t, on, good, word, children, foot }: { t: Tokens; on: boolean; good: boolean; word?: string; children?: ReactNode; foot: ReactNode }) => (
  <div className="mt-4 flex items-start gap-x-6 gap-y-3 flex-wrap min-h-[4.5rem]">
    <div className="min-w-0 flex-1 basis-72" aria-live="polite">
      {on && (
        <>
          <p className="flex items-center gap-1.5 text-sm font-bold font-sans" style={{ color: t.ink(good ? "#15803d" : "#b91c1c") }}>
            {good ? <Check size={14} weight="bold" aria-hidden /> : <X size={14} weight="bold" aria-hidden />}
            {word ?? (good ? "Right" : "Not this time")}
          </p>
          <div className="text-[13px] font-sans leading-relaxed mt-1" style={{ color: t.bodyText }}>{children}</div>
        </>
      )}
    </div>
    {foot}
  </div>
);

const rankSaid = (s: Side, of: number) => `${s.nth === 1 ? "The highest" : `${nth(s.nth)} highest`} of ${of}`;
const nth = (n: number) => `${n.toLocaleString("en-US")}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

function DuelAsked({ t, q, answer, good, onAnswer, children }: { t: Tokens; q: Duel; answer?: number; good: boolean; onAnswer: (a: number) => void; children: ReactNode }) {
  const on = answer !== undefined;
  const most = Math.max(...q.sides.map((s) => s.f.v));
  const won = q.sides[q.answer];
  const lost = q.sides[1 - q.answer];
  return (
    <>
      <Ask over={q.m.label}>{q.asks}</Ask>
      <div className="grid grid-cols-2 gap-3 mt-4">
        {q.sides.map((s, i) => {
          const color = headlineMark(continentOf(s.r)).color;
          const face = (
            <>
              <span className="flex flex-col sm:flex-row sm:items-center gap-x-3 gap-y-2">
                <img src={s.r.flag.replace("/w80/", "/w160/")} alt="" className="h-9 sm:h-11 w-auto max-w-[5.5rem] self-start sm:self-center object-contain object-left rounded-[3px]" style={{ filter: "drop-shadow(0 0 0.5px rgba(127,127,127,0.9))" }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-base sm:text-lg font-bold font-sans leading-snug text-foreground underline underline-offset-4 decoration-2" style={{ textDecorationColor: color }}>{s.r.name}</span>
                  <span className="block text-[11px] font-sans text-muted-foreground mt-0.5">{continentOf(s.r)}</span>
                </span>
                <span className="inline-flex items-center gap-1 self-start min-h-[1rem] text-[10px] font-mono uppercase tracking-wider" style={{ color: i === q.answer ? t.headText : t.mutedText }}>
                  {on && (i === q.answer || i === answer) && (
                    <>
                      {i === q.answer ? <Check size={11} weight="bold" aria-hidden /> : <X size={11} weight="bold" aria-hidden />}
                      {i === answer ? "Your guess" : "This one"}
                    </>
                  )}
                </span>
              </span>
              <span className="block mt-3 text-xl sm:text-2xl font-bold font-mono leading-none" style={{ color: on ? t.headText : t.mutedText }}>{on ? q.m.show(s.f.v) : "?"}</span>
              <span className="block mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: t.gridLine }} aria-hidden>
                <span className="block h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: on ? `${Math.max(0, (s.f.v / most) * 100)}%` : 0, background: color }} />
              </span>
              <span className="block text-[10px] font-sans leading-snug mt-1.5 min-h-[1rem] text-muted-foreground">{on ? `${rankSaid(s, q.of)} · ${s.f.y}` : "Its figure follows your guess"}</span>
            </>
          );
          const box = "block w-full text-left rounded-xl border p-3 sm:p-4 min-w-0";
          return on ? (
            <div key={s.r.id} className={box} style={{ borderColor: i === q.answer ? t.headText : t.gridLine }}>
              {face}
              <Link to={pageOf(s.r)} className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
                Open its page <ArrowRight size={11} weight="bold" aria-hidden />
              </Link>
            </div>
          ) : (
            <button key={s.r.id} type="button" onClick={() => onAnswer(i)} className={`${box} border-border cursor-pointer transition-[border-color,transform] hover:border-foreground hover:-translate-y-0.5 motion-reduce:transform-none`}>
              {face}
              <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold font-sans text-foreground">This one</span>
            </button>
          );
        })}
      </div>
      <Told t={t} on={on} good={good} foot={children}>
        {on && (
          <>
            {the(won.r.name).replace(/^the/, "The")}: {q.m.show(won.f.v)}, against {q.m.show(lost.f.v)} in {the(lost.r.name)}.{q.twist && <> <strong>{q.twist}</strong></>}
            <span className="block text-[11px] text-muted-foreground mt-1">{q.m.about}</span>
            <SourceLink sources={[...q.sides.flatMap((s) => (s.f.s ? [s.f.s] : [])), ...wealthSource(q)]} />
          </>
        )}
      </Told>
    </>
  );
}

function HundredAsked({ t, q, answer, good, onAnswer, children }: { t: Tokens; q: Hundred; answer?: number; good: boolean; onAnswer: (a: number) => void; children: ReactNode }) {
  const [guess, setGuess] = useState(50);
  const on = answer !== undefined;
  const mine = answer ?? guess;
  const so = Math.round(q.v);
  const off = Math.abs(q.v - mine);
  /** Presses and drags on the hundred set the guess: the one under the pointer and all before it. */
  const point = (e: { currentTarget: SVGSVGElement; clientX: number; clientY: number }) => {
    const b = e.currentTarget.getBoundingClientRect();
    const [x, y] = [Math.floor(((e.clientX - b.left) / b.width) * 20), Math.floor(((e.clientY - b.top) / b.height) * 5)];
    setGuess(Math.max(0, Math.min(100, Math.max(0, Math.min(4, y)) * 20 + Math.max(0, Math.min(19, x)) + 1)));
  };
  return (
    <>
      <Ask over={q.w.label}>Of every 100 {q.of}, how many {q.asks}?</Ask>
      <div className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-[1fr_auto] md:items-center">
        <svg
          viewBox="0 0 200 50"
          className={`w-full h-auto ${on ? "" : "cursor-pointer"}`}
          style={{ touchAction: on ? undefined : "pan-y" }}
          role="img"
          aria-label={on ? `${per100(q.v)} of every 100. You said ${mine}.` : `Your guess: ${guess} of 100`}
          onPointerDown={on ? undefined : (e) => { e.currentTarget.setPointerCapture(e.pointerId); point(e); }}
          onPointerMove={on ? undefined : (e) => e.buttons && point(e)}
        >
          {Array.from({ length: 100 }, (_, i) => {
            const filled = on ? i < so : i < guess;
            return <circle key={i} cx={(i % 20) * 10 + 5} cy={Math.floor(i / 20) * 10 + 5} r={on && i < mine !== i < so ? 3.2 : 3.6} fill={filled ? t.headText : "transparent"} fillOpacity={on && i >= mine ? 0.45 : 1} stroke={t.headText} strokeOpacity={on && i < mine && i >= so ? 1 : filled ? 0 : 0.25} strokeWidth={0.8} strokeDasharray={on && i < mine && i >= so ? "1.6 1.2" : undefined} />;
          })}
        </svg>
        <div className="md:w-44">
          <p className="text-4xl font-bold font-mono leading-none" style={{ color: t.headText }}>
            {on ? per100(q.v) : guess}
            <span className="text-sm font-normal text-muted-foreground"> of 100</span>
          </p>
          <p className="text-[11px] font-sans text-muted-foreground mt-1.5 min-h-[1rem]">{on ? `${q.year}. You said ${mine}.` : "Your guess"}</p>
        </div>
      </div>
      {!on && (
        <div className="flex items-center gap-x-5 gap-y-3 flex-wrap mt-3">
          <input type="range" min={0} max={100} step={1} value={guess} onChange={(e) => setGuess(Number(e.target.value))} aria-label={`Of every 100 ${q.of}, how many ${q.asks}`} className="flex-1 basis-52 cursor-pointer" style={{ accentColor: t.headText }} />
          <button type="button" onClick={() => onAnswer(guess)} className={`${chipLook(true)} !text-xs !px-4 !py-1.5`}>That is my guess</button>
        </div>
      )}
      <Told t={t} on={on} good={good} word={good ? (off < 1 ? "Exactly right" : "Close enough") : undefined} foot={children}>
        {on && (
          <>
            {off < 1 ? "You were on it." : `You were ${per100(+off.toFixed(1))} too ${mine > q.v ? "many" : "few"}${good ? `, and within ${NEAR} counts` : ""}.`}{" "}
            {q.then && <strong>{q.then.v.toFixed(1) === q.v.toFixed(1) ? `It was the same in ${q.then.year}.` : `In ${q.then.year} it was ${per100(q.then.v)}.`}</strong>}
            {q.w.note && <span className="block text-[11px] text-muted-foreground mt-1">{q.w.note}</span>}
            <SourceLink sources={q.w.source} />
          </>
        )}
      </Told>
    </>
  );
}

function PlacePick({ place, onPick }: { place: string; onPick: (id: string) => void }) {
  const { kinds, left } = useMemo(pickable, []);
  const options = (kind: "country" | "state") => kinds[kind].map((r) => ({ value: r.id, label: r.name }));
  const r = place ? placeOf(place) : undefined;
  return (
    <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-4">
      {r && <img src={r.flag} alt="" className="h-6 w-auto rounded-[2px]" style={{ filter: "drop-shadow(0 0 0.5px rgba(127,127,127,0.9))" }} />}
      <StyledSelect
        value={place}
        onValueChange={onPick}
        groups={[{ label: "Countries and territories", options: options("country") }, { label: "US states", options: options("state") }]}
        ariaLabel="The place to be asked about"
        placeholder="Pick your country or state"
        triggerClassName="!text-sm font-semibold px-4 py-1.5 rounded-full border border-border"
      />
      {!place && <p className="text-[11px] font-sans text-muted-foreground">Type its first letters to jump to it. {left} territories are not in the list: too few figures are published for them.</p>}
    </div>
  );
}

function PlaceAsked({ t, q, id, answer, good, onAnswer, children }: { t: Tokens; q: Placed; id: string; answer?: number; good: boolean; onAnswer: (a: number) => void; children: ReactNode }) {
  const r = placeOf(id)!;
  const on = answer !== undefined;
  const kinds = r.type === "state" ? "states" : "countries and territories";
  const color = headlineMark(continentOf(r)).color;
  const spot = ((q.nth - 0.5) / q.of) * 100;
  return (
    <>
      <Ask over={`${q.of} ${kinds}, from the best to the worst`}>
        {q.m.label}: where does {the(r.name)} stand?
      </Ask>
      <p className="text-[13px] font-sans leading-snug mt-1" style={{ color: t.bodyText }}>{q.m.about}</p>
      <div className="relative mt-6">
        <div className="grid grid-cols-4 gap-1">
          {QUARTERS.map((label, i) => {
            const isIt = on && i === q.quarter;
            return (
              <button
                key={label}
                type="button"
                disabled={on}
                onClick={() => onAnswer(i)}
                className={`rounded-lg border px-1.5 py-4 min-h-[4rem] text-[11px] sm:text-xs font-semibold font-sans leading-tight transition-colors ${on ? "cursor-default" : "cursor-pointer border-border text-foreground hover:border-foreground"}`}
                style={on ? { borderColor: isIt ? t.headText : t.gridLine, color: isIt || i === answer ? t.headText : t.mutedText } : undefined}
              >
                {label}
                {on && i === answer && <span className="block text-[9px] font-mono font-normal uppercase tracking-wider mt-0.5">Your guess</span>}
              </button>
            );
          })}
        </div>
        {/* Where it stands among them all, to its exact place. */}
        <div className="relative h-1.5 rounded-full mt-3" style={{ background: t.gridLine }} aria-hidden>
          {on && <span className="absolute top-1/2 w-3.5 h-3.5 rounded-full -translate-x-1/2 -translate-y-1/2 border-2" style={{ left: `${spot}%`, background: color, borderColor: t.isLight ? "#ffffff" : "#0b0b0b" }} />}
        </div>
        <div className="flex justify-between gap-4 mt-1.5 text-[10px] font-sans leading-snug min-h-[1.75rem] text-muted-foreground">
          <span>{on ? `Best: ${q.best.r.name}, ${q.m.show(q.best.f.v)}` : "Best"}</span>
          <span className="text-right">{on ? `Worst: ${q.worst.r.name}, ${q.m.show(q.worst.f.v)}` : "Worst"}</span>
        </div>
      </div>
      <Told t={t} on={on} good={good} foot={children}>
        {on && (
          <>
            <strong>{the(r.name).replace(/^the/, "The")} is {q.nth === 1 ? "the best" : `${nth(q.nth)} best`} of {q.of}: {q.m.show(q.f.v)}</strong>, {q.f.y}.{" "}
            <Link to={pageOf(r)} className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-foreground hover:underline underline-offset-2">
              Open its page <ArrowRight size={11} weight="bold" aria-hidden />
            </Link>
            <SourceLink sources={[q.f, q.best.f, q.worst.f].flatMap((f) => (f.s ? [f.s] : []))} />
          </>
        )}
      </Told>
    </>
  );
}

/** The stop after ten: how many were right, and what was missed, each with a way to read on. */
function Done({ t, right, of, best, missed, place, children }: { t: Tokens; right: number; of: number; best: number; missed: (Duel | Hundred | Placed)[]; place: string; children: ReactNode }) {
  const row = (q: Duel | Hundred | Placed) => {
    if ("sides" in q) {
      const [won, lost] = [q.sides[q.answer], q.sides[1 - q.answer]];
      return { asks: q.asks, so: `${won.r.name}, ${q.m.show(won.f.v)}, against ${q.m.show(lost.f.v)} in ${the(lost.r.name)}`, to: pageOf(won.r) };
    }
    if ("asks" in q) return { asks: `Of every 100 ${q.of}, how many ${q.asks}?`, so: `${per100(q.v)}, in ${q.year}`, to: "/dashboard/worldview" };
    return { asks: q.m.label, so: `${nth(q.nth)} best of ${q.of}: ${q.m.show(q.f.v)}`, to: pageOf(placeOf(place)!) };
  };
  return (
    <div className="mt-5">
      <h3 className="text-xl sm:text-2xl font-bold font-sans leading-tight text-foreground">{right} of {of} right</h3>
      <p className="text-[13px] font-sans leading-snug mt-1" style={{ color: t.bodyText }}>
        {missed.length ? "What you missed, to read on about:" : "Every one of them."} {best > 1 && `Your best run so far is ${best} in a row.`}
      </p>
      {missed.length > 0 && (
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {missed.map((q) => {
            const x = row(q);
            return (
              <li key={q.id}>
                <Link to={x.to} className="group flex items-baseline gap-x-4 gap-y-0.5 flex-wrap py-2">
                  <span className="flex-1 basis-60 text-[12px] font-sans text-muted-foreground">{x.asks}</span>
                  <span className="basis-60 flex-1 text-[13px] font-semibold font-sans text-foreground group-hover:underline underline-offset-2">{x.so}</span>
                  <ArrowRight size={12} weight="bold" className="self-center text-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center gap-2 flex-wrap mt-4">{children}</div>
    </div>
  );
}
