/**
 * How a place has been governed, on the History page under its events in order, and at the foot of the Worldview page the
 * same: the Dashboard's "How the world is governed", as asked (30 Dec 2026), told of the place the page is on.
 *
 *   - The world or a continent: how its people are shared among V-Dem's four kinds of regime, in any year from 1789, and
 *     the countries that changed kind in the ten years to it.
 *   - A country: how its years since 1789 are shared among the four, and each change of kind.
 *   - A US state: V-Dem classes countries, not states, so it is told how the state has voted for president, from the
 *     National Archives' record of the Electoral College, and each time it changed party.
 *
 * Read from static/history/governed.json and governed-states.json (build-governed.cjs, which says how each is counted
 * and checked).
 */
import { type ReactNode, useLayoutEffect, useState } from "react";
import { ArrowDown, ArrowUp, CaretDown, Flag } from "@phosphor-icons/react";
import { useTheme } from "../contexts/ThemeContext";
import { countriesData } from "../data/countriesData";
import { HISTORY_INDEX } from "../data/historyIndex";
import { inSentence } from "../lib/inSentence";
import { legible } from "../lib/legible";
import { REGIME_KINDS } from "../lib/regimeColors";
import { useFile } from "../lib/useFile";
import { useSideways } from "../lib/useSideways";
import { ChipLine } from "./ChipLine";
import { Sideways } from "./Sideways";
import { slimFill } from "./SlimBars";
import { SourceLink } from "./SourceLink";

type Kind = 0 | 1 | 2 | 3;
/** A stretch of years a place was of one kind, and the state whose record it is where it is not its own. */
type Run = [from: number, to: number, kind: Kind, whose?: string];
type Governed = {
  from: number;
  to: number;
  /** For the world and each continent, a year at a time from `from`: thousands of people under each kind and, last, in places not classed; and how many countries of each. */
  regions: Record<string, { people: number[][]; countries: number[][] }>;
  countries: Record<string, Run[]>;
  /** What is classed and is no country of today: the continent it stood on, and the country it is in now. */
  apart: Record<string, [region: string, country?: string]>;
};
type Vote = [year: number, party: string, candidate: string];

const VDEM = { label: "V-Dem — Regimes of the World, via Our World in Data (CC BY)", url: "https://ourworldindata.org/grapher/political-regime" };
const PEOPLE = { label: "Our World in Data — people living in each kind of regime, from V-Dem and historical population records (CC BY)", url: "https://ourworldindata.org/grapher/people-living-in-democracies-autocracies" };
const COUNTS = { label: "Our World in Data — countries of each kind of regime, from V-Dem (CC BY)", url: "https://ourworldindata.org/grapher/countries-democracies-autocracies-row" };
const COLLEGE = { label: "US National Archives — Electoral College results (public domain)", url: "https://www.archives.gov/electoral-college/results" };

const COUNTRY = new Map(countriesData.map((c) => [c.code, c]));
const regionOf = (code: string) => COUNTRY.get(code)?.continent.toLowerCase().replace(/[^a-z]+/g, "-");
const UP = "#10b981", DOWN = "#ef4444", UNCLASSED = "#a3a3a3";
const pct = (v: number) => `${v.toFixed(1)}%`;
/** People held in thousands: 2.28bn, 618.7M, 133k. */
const people = (k: number) => (k >= 1e6 ? `${(k / 1e6).toFixed(2)}bn` : k >= 1e3 ? `${(k / 1e3).toFixed(1)}M` : `${Math.round(k)}k`);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const listed = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);

type Part = { label: string; color: string; share: number; /** Beneath its name. */ sub: ReactNode; /** What a press on it opens. */ more?: string };

function Frame({ title, says, children, note, sources }: { title: string; says: string; children: ReactNode; note: ReactNode; sources: { label: string; url: string }[] }) {
  return (
    <section aria-label={title} className="modal-tile rounded-xl px-4 py-4 mb-4">
      <h3 className="text-sm font-bold font-sans text-foreground">{title}</h3>
      <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mt-0.5 mb-3">{says}</p>
      {children}
      <p className="text-[10px] font-sans text-muted-foreground leading-relaxed max-w-[110ch] mt-3">{note}</p>
      <SourceLink sources={sources} />
    </section>
  );
}

/** The slim bar, each part a rounded bar of its own, and under it what each part is, two to a row. */
function Parts({ parts, said }: { parts: Part[]; said: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = parts.find((p) => p.label === open);
  return (
    <>
      <div className="flex h-1.5 gap-1" role="img" aria-label={`${said}: ${parts.map((p) => `${p.label} ${pct(p.share)}`).join(", ")}.`}>
        {parts.filter((p) => p.share > 0).map((p) => (
          <span key={p.label} className="h-full min-w-[2px] rounded-full" style={{ flexGrow: p.share, flexBasis: 0, background: slimFill(p.color) }} title={`${p.label}: ${pct(p.share)}`} />
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-2">
        {parts.map((p) => (
          <li key={p.label} className="flex items-baseline gap-2 py-1.5 min-w-0 border-b border-border">
            <span className="w-2 h-2 rounded-sm shrink-0 translate-y-px" style={{ background: p.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <span className="block text-[12px] font-sans text-foreground">{p.label}</span>
              {p.more ? (
                <button type="button" onClick={() => setOpen(open === p.label ? null : p.label)} aria-expanded={open === p.label} className="text-left text-[10px] font-mono text-muted-foreground hover:text-foreground cursor-pointer">
                  {p.sub}
                  <CaretDown size={8} weight="bold" className={`inline ml-1 transition-transform ${open === p.label ? "rotate-180" : ""}`} aria-hidden />
                </button>
              ) : (
                <span className="block text-[10px] font-mono text-muted-foreground">{p.sub}</span>
              )}
            </div>
            <span className="text-[13px] font-mono font-bold text-foreground shrink-0">{pct(p.share)}</span>
          </li>
        ))}
      </ul>
      {shown?.more && (
        <p className="text-[11px] font-sans text-foreground leading-relaxed py-2 border-b border-border">
          <span className="font-semibold">{shown.label}:</span> {shown.more}
        </p>
      )}
    </>
  );
}

type Card = { key: string; name: string; /** A country's code, for its flag. */ flag?: string; /** At its right: the year. */ when?: string; body: ReactNode; onPick?: () => void };
/** Cards side by side on one line that is moved left and right, as asked: never a column of rows. It goes back to its start when `of`, what it shows, changes. */
function Cards({ cards, of, label }: { cards: Card[]; of: string; label: string }) {
  const side = useSideways();
  const { ref } = side;
  useLayoutEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [of, ref]);
  return (
    <Sideways of={side} label={`${label} - scrolls sideways`} ways={["Back along the row", "On along the row"]}>
      <ul className="flex gap-2.5 w-max p-0.5">
        {cards.map((c) => {
          const inside = (
            <>
              <span className="flex items-center gap-2">
                {c.flag && <img src={`https://flagcdn.com/w40/${c.flag.toLowerCase()}.png`} alt="" width={20} height={14} loading="lazy" className="rounded-[2px] shrink-0" />}
                <span className="flex-1 min-w-0 truncate text-[12.5px] font-semibold font-sans text-foreground group-hover:underline underline-offset-2">{c.name}</span>
                {c.when && <span className="shrink-0 text-[11px] font-mono text-foreground">{c.when}</span>}
              </span>
              <span className="block mt-1.5 text-[10.5px] font-mono leading-[1.7] text-muted-foreground">{c.body}</span>
            </>
          );
          const look = "block w-[13.75rem] h-full text-left rounded-xl border border-border px-3 py-2.5";
          return (
            <li key={c.key} className="snap-start">
              {c.onPick ? (
                <button type="button" onClick={c.onPick} title={c.name} className={`group ${look} cursor-pointer transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
                  {inside}
                </button>
              ) : (
                <div className={look}>{inside}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Sideways>
  );
}

/** A name underlined in the colour the charts here give it. */
const Inked = ({ color, children }: { color: string; children: ReactNode }) => (
  <span className="text-foreground" style={{ borderBottom: `2px solid ${color}` }}>
    {children}
  </span>
);

type Side = { k: string; label: string; color: string; icon: ReactNode };
type Told = { t: string; color: string };
type Move = { key: string; /** Which of the sides it is of. */ side: string; name: string; flag?: string; when?: string; from: Told; to: Told; onPick?: () => void };
/** The changes on one line, the latest first: all of them, or those one way, by the chips over it. */
function Moves({ title, sides, moves, none }: { title: string; sides: Side[]; moves: Move[]; /** Said where there are none. */ none: string }) {
  const [picked, setPicked] = useState("all");
  const isLight = useTheme().theme === "light";
  const count = (k: string) => moves.filter((m) => m.side === k).length;
  // The way chosen may have no change in another year or place: all of them are shown then.
  const at = picked !== "all" && count(picked) ? picked : "all";
  const side = new Map(sides.map((x) => [x.k, x]));
  return (
    <div className="mt-4">
      <h4 className="text-[12px] font-sans font-semibold text-foreground mb-2">
        {title}
        {moves.length > 1 && <span className="font-normal text-muted-foreground"> · the latest first</span>}
      </h4>
      {moves.length === 0 ? (
        <p className="text-[11px] font-sans text-muted-foreground">{none}</p>
      ) : (
        <>
          <ChipLine
            items={[{ k: "all", label: "All", n: moves.length }, ...sides.map((x) => ({ k: x.k, label: x.label, icon: x.icon, n: count(x.k), disabled: !count(x.k) }))]}
            value={at}
            onPick={setPicked}
            label="Which changes the row shows"
            noun="ways"
            className="mb-2.5"
          />
          <Cards
            of={`${at} ${title}`}
            label={title}
            cards={moves
              .filter((m) => at === "all" || m.side === at)
              .map((m) => ({
                key: m.key,
                name: m.name,
                flag: m.flag,
                when: m.when,
                onPick: m.onPick,
                body: (
                  <>
                    <Inked color={m.from.color}>{m.from.t}</Inked>
                    <br />
                    <span className="font-bold" style={{ color: legible(side.get(m.side)!.color, isLight) }} aria-label="to">
                      →
                    </span>{" "}
                    <Inked color={m.to.color}>{m.to.t}</Inked>
                  </>
                ),
              }))}
          />
        </>
      )}
    </div>
  );
}
const WAYS: Side[] = [
  { k: "up", label: "Towards democracy", color: UP, icon: <ArrowUp size={12} weight="bold" color={UP} aria-hidden /> },
  { k: "down", label: "Towards autocracy", color: DOWN, icon: <ArrowDown size={12} weight="bold" color={DOWN} aria-hidden /> },
];

/** Each change of kind from one year to the next, but not where the record is that of a state the place was then governed with. */
const changes = (runs: Run[]) => runs.flatMap((r, i) => (i > 0 && !r[3] && runs[i - 1][1] === r[0] - 1 && runs[i - 1][2] !== r[2] ? [{ year: r[0], from: runs[i - 1][2], to: r[2] }] : []));
const kind = (k: Kind) => REGIME_KINDS[k].label.toLowerCase();
const toldKind = (k: Kind): Told => ({ t: kind(k), color: REGIME_KINDS[k].color });

/** The shares year by year, one band over another; the year read off it is moved along it, by pointer or by the arrow keys. */
function Years({ g, of, year, onYear, said }: { g: Governed; of: number[][]; year: number; onYear: (y: number) => void; said: string }) {
  const W = g.to - g.from;
  // From the ground up: the liberal democracies, then the less open, and the places not classed on top.
  const bands = ([3, 2, 1, 0, 4] as const).map((k, j, order) => {
    const top: string[] = [], foot: string[] = [];
    of.forEach((v, x) => {
      const sum = v.reduce((a, b) => a + b, 0) || 1;
      const under = order.slice(0, j).reduce<number>((a, q) => a + v[q], 0);
      top.push(`${x},${(100 - (100 * (under + v[k])) / sum).toFixed(2)}`);
      foot.push(`${x},${(100 - (100 * under) / sum).toFixed(2)}`);
    });
    return { k, d: `M${top.join("L")}L${foot.reverse().join("L")}Z`, color: k === 4 ? UNCLASSED : REGIME_KINDS[k].color };
  });
  const at = (100 * (year - g.from)) / W;
  return (
    <div className="mt-4">
      <div className="relative h-24 rounded-lg focus-within:ring-1 focus-within:ring-foreground/40">
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full rounded-lg" aria-hidden>
          {bands.map((b) => (
            <path key={b.k} d={b.d} fill={b.color} fillOpacity={b.k === 4 ? 0.25 : 0.75} />
          ))}
        </svg>
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground pointer-events-none" style={{ left: `${at}%` }} aria-hidden />
        {/* The slider lies over the bands, unseen; it is a thumb wider than them, so that its ends are theirs. */}
        <input
          type="range"
          min={g.from}
          max={g.to}
          value={year}
          onChange={(e) => onYear(Number(e.target.value))}
          aria-label={said}
          className="absolute inset-y-0 -left-2 w-[calc(100%+1rem)] h-full m-0 opacity-0 cursor-ew-resize touch-pan-y"
        />
      </div>
      <div className="relative h-4 mt-0.5 text-[9px] font-mono text-muted-foreground" aria-hidden>
        {[g.from, 1850, 1900, 1950, 2000, g.to, year].map((y, i, all) => {
          const x = (100 * (y - g.from)) / W, chosen = i === all.length - 1;
          // A year of the scale gives way to the one chosen where the two would touch; those at the ends stay inside it.
          return chosen || Math.abs(x - at) > 9 ? (
            <span key={chosen ? "chosen" : y} className={`absolute ${chosen ? "font-bold text-foreground" : ""}`} style={{ left: `${x}%`, transform: `translateX(-${x < 4 ? 0 : x > 96 ? 100 : 50}%)` }}>
              {y}
            </span>
          ) : null;
        })}
      </div>
      <p className="text-[10px] font-sans text-muted-foreground">
        The same shares every year since {g.from}, grey for places V-Dem did not class. Press or slide along it to read another year.{" "}
        {year !== g.to && (
          <button type="button" onClick={() => onYear(g.to)} className="font-semibold text-foreground underline underline-offset-2 cursor-pointer">
            Back to {g.to}
          </button>
        )}
      </p>
    </div>
  );
}

const SPAN = 10;
function Region({ g, placeKey, name, onPlace }: { g: Governed; placeKey: string; name: string; onPlace: (key: string) => void }) {
  const [year, setYear] = useState(g.to);
  const r = g.regions[placeKey];
  const world = placeKey === "world";
  const i = year - g.from;
  const held = r.people[i], counts = r.countries[i];
  const total = held.reduce((a, b) => a + b, 0);
  const here = Object.entries(g.countries).filter(([k]) => world || (regionOf(k) ?? g.apart[k]?.[0]) === placeKey);
  const called = (k: string) => COUNTRY.get(k)?.name ?? k;
  const of = (k: Kind) => here.filter(([, runs]) => runs.some((x) => x[0] <= year && x[1] >= year && x[2] === k && !x[3])).map(([c]) => called(c)).sort((a, b) => a.localeCompare(b));
  const parts: Part[] = REGIME_KINDS.map((x, k) => ({ label: x.label, color: x.color, share: (100 * held[k]) / total, sub: `${people(held[k])} people · ${many(counts[k], "country", "countries")}`, more: counts[k] ? `${listed(of(k as Kind))}.` : undefined }));
  const none = (100 * held[4]) / total;
  if (none >= 0.5) parts.push({ label: "Not classed by V-Dem", color: UNCLASSED, share: none, sub: `${people(held[4])} people` });
  const since = Math.max(g.from + 1, year - SPAN + 1);
  const moved = here
    .flatMap(([k, runs]) => changes(runs).filter((c) => c.year >= since && c.year <= year).map((c) => ({ ...c, k, name: called(k) })))
    .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name));
  const moves: Move[] = moved.map((m) => ({ key: `${m.k}${m.year}`, side: m.to > m.from ? "up" : "down", name: m.name, flag: COUNTRY.has(m.k) ? m.k : undefined, when: String(m.year), from: toldKind(m.from), to: toldKind(m.to), onPick: HISTORY_INDEX[m.k] ? () => onPlace(m.k) : undefined }));
  const now = year === g.to;
  const place = world ? "the world" : name;
  return (
    <Frame
      title={`How ${place} ${now ? "is" : "was"} governed${now ? "" : ` in ${year}`}`}
      says={`Share of ${world ? "the world's" : "its"} people · ${year} · V-Dem`}
      sources={[VDEM, PEOPLE, COUNTS]}
      note={
        <>
          V-Dem sorts every country it covers into one of four kinds of regime each year. The people and the countries of each kind are the totals Our World in Data publishes from it; a share is of everyone {world ? "in the world" : "on the continent"}, and populations of long ago are historians' estimates.
          A change is a country put in a different kind than the year before; a land then governed with another is not counted apart from it, so its first year of its own can be told as a change from that one's kind.
        </>
      }
    >
      <Parts key={placeKey} parts={parts} said={`The people of ${place} by the kind of regime they lived under in ${year}`} />
      <Years g={g} of={r.people} year={year} onYear={setYear} said={`The year shown for ${place}`} />
      <Moves key={placeKey} title={`Countries that changed kind, ${since} to ${year}`} sides={WAYS} moves={moves} none={`No country changed kind from ${since} to ${year}.`} />
    </Frame>
  );
}

/** Stretches of years in words: "1789 to 1918, 1934 to 1944"; or how many there were, where they are too many to read. */
const spans = (l: [number, number][]) => (l.length > 6 ? `${l.length} spells from ${l[0][0]} to ${l[l.length - 1][1]}` : l.map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)).join(", "));

/** The states that stood, or stand, in a country's land and are classed apart from it: West Germany and Bavaria for Germany. */
function Apart({ name, states }: { name: string; states: { k: string; a: number; b: number; last: Kind }[] }) {
  const title = `Classed apart from ${name}`;
  return (
    <div className="mt-4">
      <h4 className="text-[12px] font-sans font-semibold text-foreground mb-2">
        {title} · {states.length}
      </h4>
      <Cards
        of={title}
        label={title}
        cards={states.map((x) => ({
          key: x.k,
          name: x.k,
          body: (
            <>
              {x.a} to {x.b}
              <br />
              in {x.b}, <Inked color={REGIME_KINDS[x.last].color}>{kind(x.last)}</Inked>
            </>
          ),
        }))}
      />
    </div>
  );
}

function Country({ g, code, name }: { g: Governed; code: string; name: string }) {
  const runs = g.countries[code] ?? [];
  const the = inSentence(name);
  const apart = Object.entries(g.apart).filter(([, [, c]]) => c === code).flatMap(([k]) => (g.countries[k] ? [[k, g.countries[k]] as const] : []));
  const others = apart
    .map(([k, l]) => ({ k, a: l[0][0], b: l[l.length - 1][1], last: l[l.length - 1][2] }))
    .sort((x, y) => y.b - x.b || y.a - x.a || x.k.localeCompare(y.k));
  const parted = others.length > 0 && <Apart name={the} states={others} />;
  if (!runs.length)
    return (
      <Frame title={`How ${the} has been governed`} says="V-Dem" sources={[VDEM]} note={<>V-Dem does not cover most of the smallest countries, or territories of another state.</>}>
        <p className="text-[12px] font-sans text-foreground">V-Dem gives no kind of regime for {the}.</p>
        {parted}
      </Frame>
    );
  const total = runs.reduce((a, [x, y]) => a + y - x + 1, 0);
  const last = runs[runs.length - 1];
  const today = last[1] === g.to ? last : null;
  const parts: Part[] = REGIME_KINDS.flatMap((x, k) => {
    const mine = runs.filter((r) => r[2] === k);
    if (!mine.length) return [];
    const n = mine.reduce((a, [p, q]) => a + q - p + 1, 0);
    // Stretches that touch are one: a land's own record can follow on from its ruler's.
    const joined = mine.reduce<[number, number][]>((l, [p, q]) => (l.length && l[l.length - 1][1] === p - 1 ? [...l.slice(0, -1), [l[l.length - 1][0], q]] : [...l, [p, q]]), []);
    return [{ label: `${x.label}${today?.[2] === k ? ` · in ${g.to}` : ""}`, color: x.color, share: (100 * n) / total, sub: `${many(n, "year")} · ${spans(joined)}` }];
  });
  const moved = changes(runs).reverse();
  const moves: Move[] = moved.map((m) => ({ key: String(m.year), side: m.to > m.from ? "up" : "down", name: String(m.year), from: toldKind(m.from), to: toldKind(m.to) }));
  const lent = runs.filter((r) => r[3]);
  const gaps = runs.flatMap((r, i) => (i && runs[i - 1][1] < r[0] - 1 ? [[runs[i - 1][1] + 1, r[0] - 1] as [number, number]] : []));
  const region = regionOf(code);
  const beside = today && region ? g.regions[region]?.countries[g.to - g.from] : undefined;
  const alike = today && beside ? beside[today[2]] : 0;
  return (
    <Frame
      title={`How ${the} has been governed`}
      says={`Share of its ${total} years classed since ${runs[0][0]} · V-Dem`}
      sources={[VDEM, ...(beside ? [COUNTS] : [])]}
      note={
        <>
          V-Dem sorts every country it covers into one of four kinds of regime each year; the shares are of the years it gives {the}, counted here.
          {lent.length > 0 && <> For {listed([...new Set(lent.map((r) => r[3]!))].map((w) => `${spans(lent.filter((r) => r[3] === w).reduce<[number, number][]>((l, [p, q]) => (l.length && l[l.length - 1][1] === p - 1 ? [...l.slice(0, -1), [l[l.length - 1][0], q]] : [...l, [p, q]]), []))} the record is that of ${inSentence(w)}, with which it was then governed`))}, and changes in it are not told here as its own.</>}
          {gaps.length > 0 && <> No kind is given for {spans(gaps)}.</>}
        </>
      }
    >
      <Parts parts={parts} said={`The years of ${the} by the kind of regime it had`} />
      {beside && today && (
        <p className="text-[12px] font-sans text-foreground mt-3">
          {alike === 1 ? `In ${g.to} it is the only ${kind(today[2])}` : `In ${g.to} it is one of the ${alike} ${kind(today[2]).replace(/y$/, "ies")}`} among the {beside.reduce((a, b) => a + b, 0)} countries V-Dem classes in {COUNTRY.get(code)?.continent}.
        </p>
      )}
      {moved.length > 0 ? (
        <Moves title="Each change of kind" sides={WAYS} moves={moves} none="" />
      ) : (
        <p className="text-[12px] font-sans text-foreground mt-3">It did not change kind in those years.</p>
      )}
      {parted}
    </Frame>
  );
}

const PARTY: Record<string, string> = { Democratic: "#2563eb", Republican: "#dc2626", Whig: "#f59e0b", "Democratic-Republican": "#10b981", "National Republican": "#a855f7", Federalist: "#0d9488", Progressive: "#db2777" };
const OTHER = "Another candidate";
const TURNS: Side[] = [
  { k: "Democratic", label: "To the Democrats", color: PARTY.Democratic, icon: <Flag size={12} weight="fill" color={PARTY.Democratic} aria-hidden /> },
  { k: "Republican", label: "To the Republicans", color: PARTY.Republican, icon: <Flag size={12} weight="fill" color={PARTY.Republican} aria-hidden /> },
  { k: "other", label: "To another", color: UNCLASSED, icon: <Flag size={12} weight="fill" color={UNCLASSED} aria-hidden /> },
];
function State({ votes, name }: { votes: Vote[]; name: string }) {
  const label = (v: Vote) => v[1] || OTHER;
  const parties = [...new Set(votes.map(label))];
  const parts: Part[] = parties
    .map((p) => {
      const mine = votes.filter((v) => label(v) === p);
      const runs = mine.reduce<[number, number][]>((l, [y]) => (l.length && l[l.length - 1][1] === y - 4 ? [...l.slice(0, -1), [l[l.length - 1][0], y]] : [...l, [y, y]]), []);
      return { label: p, color: PARTY[p] ?? UNCLASSED, share: (100 * mine.length) / votes.length, sub: `${many(mine.length, "election")} · ${p === OTHER ? mine.map((v) => `${v[2]} ${v[0]}`).join(", ") : spans(runs)}` };
    })
    .sort((a, b) => b.share - a.share);
  // A state that kept to one man while his party took another name (Andrew Jackson, 1828 and 1832) did not turn.
  const turned = votes.flatMap((v, i) => (i && label(v) !== label(votes[i - 1]) && v[2] !== votes[i - 1][2] ? [{ year: v[0], from: votes[i - 1], to: v }] : [])).reverse();
  const told = (v: Vote): Told => ({ t: `${v[2]}${v[1] ? ` (${v[1]})` : ""}`, color: PARTY[v[1]] ?? UNCLASSED });
  const moves: Move[] = turned.map((t) => ({ key: String(t.year), side: TURNS.some((x) => x.k === t.to[1]) ? t.to[1] : "other", name: String(t.year), from: told(t.from), to: told(t.to) }));
  return (
    <Frame
      title={`How ${name} has voted for president`}
      says={`Share of its ${votes.length} elections since ${votes[0][0]} · US National Archives`}
      sources={[COLLEGE]}
      note={
        <>
          V-Dem's kinds of regime are of countries, not of their states; a state is told here by the candidate given the most of its electoral votes at each election. It begins at 1804, when electors first voted for president apart from vice president, and leaves out any election in which none of its votes were counted.
          The Archives name the party of the winner and of the main opponent; most others are named without one. A change is told between one of its elections and the next, and only where the candidate changed too.
        </>
      }
    >
      <Parts parts={parts} said={`The elections of ${name} by the party its electoral votes went to`} />
      <Moves title="Each time it turned to another party" sides={moves.some((m) => m.side === "other") ? TURNS : TURNS.slice(0, 2)} moves={moves} none="It never turned from one party to another." />
    </Frame>
  );
}

export default function HistoryGoverned({ placeKey, name, onPlace }: { placeKey: string; name: string; onPlace: (key: string) => void }) {
  const state = placeKey.startsWith("US-") ? placeKey.slice(3) : null;
  const g = useFile<Governed>(state ? null : "/history/governed.json");
  const votes = useFile<Record<string, Vote[]>>(state ? "/history/governed-states.json" : null);
  if (state) return votes?.[state]?.length ? <State key={state} votes={votes[state]} name={name} /> : null;
  if (!g) return null;
  return g.regions[placeKey] ? <Region g={g} placeKey={placeKey} name={name} onPlace={onPlace} /> : <Country key={placeKey} g={g} code={placeKey} name={name} />;
}
