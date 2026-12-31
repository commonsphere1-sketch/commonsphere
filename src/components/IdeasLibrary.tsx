/**
 * The ideologies, forms of government, philosophies and doctrines, at the top of the World Leaders page, as asked: a better way
 * to them than the list and pane they had in the Dashboard's Data Explorer. A row of cards that moves sideways, one kind at a time or every kind in turn,
 * or the whole of them as a list; searched by name, by what is said of them, by their people and places; and each opens in a
 * window of its own (IdeaWindow), with the ideas it is tied to a press away.
 *
 * The order is by a figure, and the figure is over each card: the theories by how many parties' records give them, the forms
 * of government by how many countries the CIA World Factbook describes so, the philosophies and doctrines by their date.
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ListBullets, MagnifyingGlass, SquaresFour, Stack, X } from "@phosphor-icons/react";
import { POLITICAL_THEORIES_RETRIEVED } from "../data/politicalTheories";
import { IDEAS, IDEA_KINDS, loadBegan, shortName, withIdea, type Began, type Idea, type IdeaKind } from "../lib/ideas";
import { CardRow, RowMark, type RowCard } from "./CardRow";
import { chipLook, type LineChip } from "./ChipLine";

type Scope = "all" | IdeaKind;
const ORDER = Object.keys(IDEA_KINDS) as IdeaKind[];
const SCOPES: LineChip<Scope>[] = [
  { k: "all", label: "All", n: IDEAS.length, icon: <RowMark><Stack size={11} weight="fill" /></RowMark> },
  ...ORDER.map((k): LineChip<Scope> => {
    const { label, color, Icon } = IDEA_KINDS[k];
    return {
      k,
      label,
      n: IDEAS.filter((p) => p.kind === k).length,
      icon: (
        <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white" style={{ background: color }} aria-hidden>
          <Icon size={11} weight="fill" />
        </span>
      ),
    };
  }),
];
const SOURCES = [
  { label: "Stanford Encyclopedia of Philosophy", url: "https://plato.stanford.edu/" },
  { label: "Internet Encyclopedia of Philosophy", url: "https://iep.utm.edu/" },
  { label: "Encyclopaedia Britannica", url: "https://www.britannica.com/" },
  { label: "CIA World Factbook - government types, final edition", url: "https://www.cia.gov/the-world-factbook/" },
  { label: "Wikidata (CC0)", url: "https://www.wikidata.org/" },
  { label: "Wikipedia (CC BY-SA 4.0)", url: "https://en.wikipedia.org/" },
];
const many = (n: number, one: string, more: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

/** What is known of it beside the figure over its card, in a few words. */
const facts = (p: Idea, began?: Began) => [
  ...(p.kind !== "philosophy" && p.kind !== "doctrine" ? (began ? [`Dated ${began[1]}`] : p.origin?.when ? [`Dated ${p.origin.when}`] : []) : p.parties ? [many(p.parties.n, "party", "parties")] : []),
  many(p.sources.length, "work to read", "works to read"),
];

function IdeaCard({ p, began, onOpen }: { p: Idea; began?: Began; onOpen: () => void }) {
  const { color, Icon } = IDEA_KINDS[p.kind];
  const known = facts(p, began);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="cs-glow-card modal-tile relative w-full h-full min-h-[13.5rem] rounded-xl p-4 text-left flex flex-col gap-1.5 cursor-pointer transition-all duration-200 hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ "--glow": color } as React.CSSProperties}
    >
      <span className="flex items-center gap-2 min-w-0">
        <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white" style={{ background: color }} aria-hidden>
          <Icon size={13} weight="fill" />
        </span>
        <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground truncate">{p.classed}</span>
      </span>
      <span className="text-base font-bold font-display leading-snug text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: color }}>
        {shortName(p)}
      </span>
      <span className="line-clamp-5 text-[12px] font-sans leading-relaxed text-foreground/85">{p.said}</span>
      <span className="mt-auto pt-1.5 text-[10px] font-mono text-muted-foreground truncate">{known.join(" · ")}</span>
    </button>
  );
}

/** All of them by name, under their kinds; or, of one kind, under what each is classed as. */
function IdeaList({ list, scope, began, onOpen }: { list: Idea[]; scope: Scope; began: Record<string, Began>; onOpen: (p: Idea) => void }) {
  const groups = new Map<string, Idea[]>();
  for (const p of scope === "all" ? ORDER.flatMap((k) => list.filter((x) => x.kind === k)) : list) {
    const g = scope === "all" ? IDEA_KINDS[p.kind].label : p.classed.replace(/^./, (c) => c.toUpperCase());
    groups.set(g, [...(groups.get(g) ?? []), p]);
  }
  const inOrder = scope === "all" ? [...groups] : [...groups].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="modal-tile rounded-xl px-4 py-3 mb-3 max-h-[28rem] overflow-y-auto" tabIndex={0} role="group" aria-label="Every idea, by name">
      {inOrder.map(([g, of]) => (
        <div key={g} className="mb-3 last:mb-0">
          <h3 className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground pb-1 border-b border-border/60">
            {g} · {of.length}
          </h3>
          <ul className="columns-1 sm:columns-2 lg:columns-3 gap-x-6 mt-1">
            {[...of]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <li key={p.key} className="break-inside-avoid">
                  <button type="button" onClick={() => onOpen(p)} className="group w-full py-1 flex items-baseline gap-2 text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="flex-1 min-w-0 text-[12px] font-sans font-medium leading-snug text-foreground underline decoration-transparent decoration-2 underline-offset-[3px] group-hover:decoration-[var(--idea)]" style={{ "--idea": IDEA_KINDS[p.kind].color } as React.CSSProperties}>
                      {shortName(p)}
                    </span>
                    <span className="shrink-0 max-w-[45%] truncate text-[10px] font-mono text-muted-foreground">{began[p.name]?.[1] ?? ""}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function IdeasLibrary() {
  const [, setParams] = useSearchParams();
  const [scope, setScope] = useState<Scope>("all");
  const [as, setAs] = useState<"cards" | "list">("cards");
  const [search, setSearch] = useState("");
  const [began, setBegan] = useState<Record<string, Began>>({});
  useEffect(() => {
    let on = true;
    void loadBegan().then((x) => on && setBegan(x));
    return () => {
      on = false;
    };
  }, []);
  // On the page it stands on: World Leaders, or the Dashboard of a reader who placed it there.
  const open = (p: Idea) => setParams(withIdea(p.key));

  /* Each kind in its own order, with the figure it is ordered by. */
  const ordered = useMemo(() => {
    const figure = (p: Idea): [value: number | null, said: string] =>
      p.kind === "theory"
        ? [p.parties ? -p.parties.n : null, p.parties ? `${many(p.parties.n, "party", "parties")}, by their records` : "No party recorded"]
        : p.kind === "governance"
          ? [p.states ? -p.states.codes.length : null, p.states ? `${many(p.states.codes.length, "country", "countries")}, by the Factbook` : "No country counted"]
          : [began[p.name]?.[0] ?? null, began[p.name] ? `Dated ${began[p.name][1]}` : "No date held"];
    return new Map(
      ORDER.map((k) => [
        k,
        IDEAS.filter((p) => p.kind === k)
          .map((p) => ({ p, by: figure(p) }))
          .sort((a, b) => (a.by[0] ?? Infinity) - (b.by[0] ?? Infinity) || a.p.name.localeCompare(b.p.name)),
      ]),
    );
  }, [began]);

  const q = search.trim().toLowerCase();
  const found = useMemo(() => {
    const lists = (scope === "all" ? ORDER : [scope]).map((k) => ordered.get(k)!);
    // Every kind: the first of each, then the second of each, and on.
    const all = Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => (l[i] ? [l[i]] : []))).flat();
    if (!q) return all;
    const words = ({ p }: (typeof all)[number]) => [p.said, p.classed, ...(p.origin?.by ?? []), ...(p.origin?.where ?? []), ...(p.guide?.parts.flatMap((x) => x.items) ?? [])].join(" ").toLowerCase();
    const named = all.filter((x) => x.p.name.toLowerCase().includes(q));
    return [...named.sort((a, b) => Number(b.p.name.toLowerCase().startsWith(q)) - Number(a.p.name.toLowerCase().startsWith(q))), ...all.filter((x) => !named.includes(x) && words(x).includes(q))];
  }, [scope, ordered, q]);

  const items = useMemo((): RowCard[] => (as === "list" ? [] : found.map(({ p, by }) => ({ key: p.key, over: by[1], card: <IdeaCard p={p} began={began[p.name]} onOpen={() => open(p)} /> }))), [found, began, as]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <CardRow
      id="ideas"
      title={scope === "all" ? "Ideologies, governments, philosophies and doctrines" : IDEA_KINDS[scope].label}
      how={
        scope === "theory"
          ? "The most widely held first, by how many political parties' records give it as theirs, past and present. Press one for its whole story."
          : scope === "governance"
            ? "The most common first, by how many countries the CIA World Factbook describes so. Press one for its whole story."
            : scope === "all"
              ? "The first of each kind in turn. Press one for what it holds, where it began, who is known for it and the ideas it is tied to."
              : "The oldest first, by the date the History page gives each, then those with no date held. Press one for its whole story."
      }
      scopes={SCOPES}
      scope={scope}
      onPick={setScope}
      chips="The kind of idea"
      noun="kinds"
      items={items}
      waiting={as === "cards" ? `Nothing here answers “${search.trim()}”.` : undefined}
      width="w-[min(17.5rem,calc(100vw-4.5rem))]"
      sources={SOURCES}
      counted="ideas"
      tools={
        <>
          <label className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-border w-full sm:w-52">
            <MagnifyingGlass size={12} className="shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search the ideas"
              placeholder="Search ideas, people…"
              className="flex-1 min-w-0 bg-transparent text-[11px] font-sans outline-none border-none text-foreground placeholder:text-muted-foreground"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear the search" className="cursor-pointer text-muted-foreground hover:text-foreground">
                <X size={11} weight="bold" />
              </button>
            )}
          </label>
          <div className="flex gap-1.5" role="group" aria-label="See them as">
            {(["cards", "list"] as const).map((x) => (
              <button key={x} type="button" aria-pressed={as === x} onClick={() => setAs(x)} className={chipLook(as === x)}>
                {x === "cards" ? <SquaresFour size={12} weight="fill" aria-hidden /> : <ListBullets size={12} weight="bold" aria-hidden />}
                {x === "cards" ? "Cards" : "List"}
              </button>
            ))}
          </div>
        </>
      }
      list={
        as === "list" ? (
          found.length ? (
            <IdeaList list={found.map((x) => x.p)} scope={scope} began={began} onOpen={open} />
          ) : (
            <p className="text-[11px] font-sans text-muted-foreground px-1 pb-3">Nothing here answers “{search.trim()}”.</p>
          )
        ) : undefined
      }
      foot={`Each is described by the opening of its Wikipedia article, read on ${POLITICAL_THEORIES_RETRIEVED}, with the encyclopedias' own entries to read and cite in its window.`}
    />
  );
}
