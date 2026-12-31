/**
 * One idea in a window of its own - a political theory, a form of government, a philosophy or a doctrine - opened from the
 * section of them (IdeasLibrary), from the header's search, or by its address (/dashboard/world-leaders?idea=theory:Socialism).
 *
 * What it says is what the Data Explorer's Ideologies tab said, set out to be read: what the idea is, with the other ideas it
 * names a press away; where and when it began; the countries governed so, on a map; the parties, people, places, works and
 * bodies its records give; and the works to read. Each part says whose record it is. A part nothing is held for is not drawn.
 */
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowsIn, ArrowsOut, BookOpen, ClockCounterClockwise, Flag, GlobeHemisphereWest, ShareNetwork, TreeStructure, Users, X } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { POLITICAL_THEORIES_RETRIEVED, type PoliticalGuidePart } from "../data/politicalTheories";
import { IDEA_KINDS, ideaAt, ideaNamed, loadBegan, namedIn, shortName, tiedTo, withIdea, type Began, type Idea } from "../lib/ideas";
import { WORLD_BOX, loadRegions, type Region } from "../lib/regionShapes";
import { lockScroll } from "../lib/scrollLock";
import { chipLook } from "./ChipLine";
import { Section } from "./EconomyDetails";
import { ChartNote, ChartTitle, FigureRow, FigureTile } from "./ModalCharts";
import { SourceLink } from "./SourceLink";
import { WindowTitle } from "./WindowTitle";

const I = { size: 14, weight: "bold" } as const;
const COUNTRY = new Map(countriesData.map((c) => [c.code, c]));
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** Another idea, as words in a sentence: underlined in its kind's colour, and pressed to open. */
function IdeaWords({ idea, text, onOpen }: { idea: Idea; text: string; onOpen: (p: Idea) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(idea)}
      title={`Open ${shortName(idea)}`}
      className="inline text-left cursor-pointer underline decoration-2 underline-offset-[3px] hover:decoration-[3px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ textDecorationColor: IDEA_KINDS[idea.kind].color }}
    >
      {text}
    </button>
  );
}

/** One part of the idea's own sidebar, under its heading; an item that is itself an idea here opens it. */
function Part({ part, self, onOpen }: { part: PoliticalGuidePart; self: Idea; onOpen: (p: Idea) => void }) {
  return (
    <div className="mt-3 first:mt-0">
      <ChartTitle className="!mb-1">
        {part.title} · {part.of > part.items.length ? `${part.items.length} of ${part.of}` : part.of}
      </ChartTitle>
      <p className="text-[12px] font-sans leading-relaxed text-foreground/90">
        {part.items.map((x, i) => {
          const idea = part.kind === "variants" || part.kind === "ideas" ? ideaNamed(x) : undefined;
          return (
            <span key={x}>
              {i > 0 && <span className="text-muted-foreground"> · </span>}
              {idea && idea !== self ? <IdeaWords idea={idea} text={x} onOpen={onOpen} /> : x}
            </span>
          );
        })}
      </p>
    </div>
  );
}

/** The world with the countries of the list filled in; every other in the ground's own grey. */
function WorldOf({ codes, color, label }: { codes: string[]; color: string; label: string }) {
  const [regions, setRegions] = useState<Region[] | null>(null);
  useEffect(() => {
    let on = true;
    loadRegions().then(
      (r) => on && setRegions(r),
      () => {
        // The names under the map say the same.
      },
    );
    return () => {
      on = false;
    };
  }, []);
  const held = useMemo(() => new Set(codes), [codes]);
  const [x0, y0, x1, y1] = WORLD_BOX;
  return (
    <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} role="img" aria-label={label} className="w-full h-auto text-foreground" style={{ aspectRatio: `${x1 - x0} / ${y1 - y0}` }}>
      {regions?.flatMap((r) =>
        r.lands.map((l, i) => {
          const on = !!l.c && held.has(l.c);
          return (
            <path key={`${r.name}-${i}`} d={l.d} fill={on ? color : "currentColor"} fillOpacity={on ? 1 : 0.13} stroke="var(--color-background)" strokeWidth={5}>
              <title>{l.n}</title>
            </path>
          );
        }),
      )}
    </svg>
  );
}

const partsOf = (p: Idea, ...kinds: PoliticalGuidePart["kind"][]) => (p.guide?.parts ?? []).filter((x) => kinds.includes(x.kind));

function IdeaWindow({ idea: p, onOpen, onBack, onClose }: { idea: Idea; onOpen: (p: Idea) => void; /** Back to the idea this one was opened from, if it was. */ onBack?: { name: string; go: () => void }; onClose: () => void }) {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [dates, setDates] = useState<Record<string, Began>>({});
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let on = true;
    void loadBegan().then((x) => on && setDates(x));
    return () => {
      on = false;
    };
  }, []);
  useEffect(() => {
    const unlock = lockScroll();
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", key);
    return () => {
      unlock();
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  // Another idea opened from this one begins at its top.
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0 });
  }, [p]);

  const kind = IDEA_KINDS[p.kind];
  const words = useMemo(() => namedIn(p.said, p), [p]);
  const tied = useMemo(() => tiedTo(p), [p]);
  const began = dates[p.name] as Began | undefined;
  const o = p.origin;
  const moments = partsOf(p, "history");
  const people = partsOf(p, "people");
  const places = partsOf(p, "places");
  const bodies = partsOf(p, "groups", "works");
  const within = partsOf(p, "variants", "ideas");
  const part = (x: PoliticalGuidePart): ReactNode => <Part key={x.title} part={x} self={p} onOpen={onOpen} />;
  const name = shortName(p);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={name}
        className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${isExpanded ? "max-w-full max-h-full m-0" : "max-w-3xl max-h-[90vh]"}`}
      >
        <div className="p-6">
          <WindowTitle title={name} note={kind.one}>
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={isExpanded ? "Collapse modal" : "Expand to full screen"}
              title={isExpanded ? "Collapse" : "Expand to full screen"}
            >
              {isExpanded ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
              <X size={18} />
            </button>
          </WindowTitle>

          {onBack && (
            <button type="button" onClick={onBack.go} className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2 cursor-pointer">
              <ArrowLeft size={11} weight="bold" aria-hidden /> Back to {onBack.name}
            </button>
          )}

          <div className="flex items-start gap-4 mt-3">
            <span className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 text-white shadow-md" style={{ background: kind.color }} aria-hidden>
              <kind.Icon size={28} weight="fill" />
            </span>
            <div className="min-w-0">
              {p.classed.toLowerCase() !== kind.one.toLowerCase() && <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">{p.classed}</p>}
              <p className="text-[14px] font-sans leading-relaxed text-foreground">
                {words.map((w, i) => (typeof w === "string" ? <span key={i}>{w}</span> : <IdeaWords key={i} idea={w.idea} text={w.text} onOpen={onOpen} />))}
              </p>
            </div>
          </div>

          <div className={`grid grid-cols-1 gap-3 mt-4 ${isExpanded ? "lg:grid-cols-2 items-start" : ""}`}>
            {(began || o || moments.length > 0) && (
              <Section icon={<ClockCounterClockwise {...I} />} title={began || o ? "Where it began" : "Its history"} sub={began || o ? "Its dates, its place and who began it, from the records that state them." : "The events its article sets in it."}>
                {began && <FigureRow label="Dated" value={began[1]} />}
                {began && began[2] && <ChartNote className="mb-1">{began[2]}</ChartNote>}
                {o?.when && <FigureRow label={began ? "Wikidata's year" : "Began"} value={o.when} />}
                {o?.where && <FigureRow label="Where" value={o.where.join(", ")} />}
                {o?.by && <FigureRow label="Founded by" value={o.by.join(", ")} />}
                {o?.named && <FigureRow label="Named after" value={o.named.join(", ")} />}
                {moments.length > 0 && <div className="mt-3">{moments.map(part)}</div>}
                {o && <ChartNote className="mt-2">As its Wikidata record states it; what the record leaves blank is left blank here.</ChartNote>}
                {began && (
                  <button type="button" onClick={() => navigate("/dashboard/elections?place=world")} className={`${chipLook(false)} mt-2`}>
                    The ideologies on the History page's line
                  </button>
                )}
              </Section>
            )}

            {p.states && (
              <Section icon={<GlobeHemisphereWest {...I} />} title="Who is governed so" sub={`${p.states.codes.length} ${p.states.codes.length === 1 ? "country or territory" : "countries and territories"} the CIA World Factbook describes with the word “${p.states.word}”.`}>
                <WorldOf codes={p.states.codes} color={kind.color} label={`A map of the ${p.states.codes.length} places the Factbook describes with the word ${p.states.word}`} />
                <div className="flex flex-wrap gap-1.5 mt-3 max-h-44 overflow-y-auto" tabIndex={0} role="group" aria-label="The countries by name">
                  {p.states.codes
                    .map((code) => ({ code, c: COUNTRY.get(code) }))
                    .sort((a, b) => (a.c?.name ?? a.code).localeCompare(b.c?.name ?? b.code))
                    .map(({ code, c }) => (
                      <button key={code} type="button" disabled={!c} onClick={() => c && navigate(`/dashboard/countries?open=${encodeURIComponent(c.id)}`)} className={chipLook(false)}>
                        <img src={`https://flagcdn.com/w20/${code.toLowerCase()}.png`} alt="" width={14} height={10} className="rounded-[1px]" loading="lazy" />
                        {c?.name ?? code}
                      </button>
                    ))}
                </div>
                <ChartNote className="mt-2">From the Factbook's final edition, January 2026: a count of its wording, made here. A country it describes with more than one word is under each of them.</ChartNote>
              </Section>
            )}

            {p.parties && (
              <Section icon={<Flag {...I} />} title="Its parties" sub="Political parties whose own record gives it among their ideologies, past and present.">
                <div className="grid grid-cols-2 gap-2">
                  <FigureTile label="Parties" value={p.parties.n.toLocaleString("en-US")} sub="past and present" />
                  <FigureTile label="Countries" value={p.parties.in.toLocaleString("en-US")} sub="they are recorded in" />
                </div>
                <ChartNote className="mt-2">Counted from Wikidata, a volunteer-kept record: not every party there has been.</ChartNote>
              </Section>
            )}

            {(people.length > 0 || places.length > 0 || bodies.length > 0) && (
              <Section icon={<Users {...I} />} title="People, places and works" sub="Who and what its article sets beside it.">
                {[...people, ...places, ...bodies].map(part)}
                <ChartNote className="mt-2">
                  From its Wikipedia sidebar, each under the sidebar's own heading: editors' chosen list, not a ruling.
                  {people.length > 0 && " Each person is one Wikidata's record gives a date of death for: no living person is given an ideology here. The most widely written-about come first."}
                  {places.length > 0 && " The countries and regions are those it has an article for, not a list of where it is held or rules."}
                </ChartNote>
              </Section>
            )}

            {within.length > 0 && (
              <Section icon={<TreeStructure {...I} />} title="Its branches and principles" sub="What it is made of and what has grown from it. One underlined has a window here.">
                {within.map(part)}
                <ChartNote className="mt-2">From its Wikipedia sidebar, by the title of the article each links to; where it lists more, the first it gives.</ChartNote>
              </Section>
            )}

            {tied.length > 0 && (
              <Section icon={<ShareNetwork {...I} />} title="Ideas it is tied to" sub="Those its description or its sidebar names, and those that name it.">
                <div className="flex flex-wrap gap-1.5">
                  {tied.map((x) => (
                    <button key={x.key} type="button" onClick={() => onOpen(x)} className={chipLook(false)}>
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: IDEA_KINDS[x.kind].color }} aria-hidden />
                      {shortName(x)}
                    </button>
                  ))}
                </div>
              </Section>
            )}

            <Section icon={<BookOpen {...I} />} title={`Works to read · ${p.sources.length}`} sub="Entries on it to open, read and cite.">
              <SourceLink sources={p.sources} />
              <ChartNote className="mt-2">
                The description is the opening of its Wikipedia article, the one of these works whose words are open to reuse (CC BY-SA 4.0), read on {POLITICAL_THEORIES_RETRIEVED}. The others are linked to be read; none of their text is
                taken.
                {!o && !p.guide && !p.states && !p.parties && ` No more is held of ${cap(name)}: its article has no sidebar of its own, and its Wikidata record states no origin and fewer than ten parties.`}
              </ChartNote>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The window of the idea the address names. The ideas passed through on the way to it are kept with the address, so that the browser's own Back and the window's lead the same way. */
export default function IdeaFromAddress() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const trail = ((useLocation().state as { ideas?: string[] } | null)?.ideas ?? []).filter((k) => ideaAt(k));
  const idea = ideaAt(params.get("idea"));
  const close = useCallback(() => setParams(withIdea()), [setParams]);
  if (!idea) return null;
  const from = ideaAt(trail[trail.length - 1]);
  return (
    <IdeaWindow
      idea={idea}
      onOpen={(p) => setParams(withIdea(p.key), { state: { ideas: [...trail, idea.key] } })}
      onBack={from && { name: shortName(from), go: () => navigate(-1) }}
      onClose={close}
    />
  );
}
