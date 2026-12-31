/**
 * A subject's tab of the Dashboard's Data Explorer beside its notes board, as asked: at the left the subject's charts and
 * figures, and the reader's old notes; at the right a board to write on and put them up on (NotesBoard).
 *
 * Each figure is a row with its own small chart, its first and last readings under it. Opened, the row gives what the detail
 * pane gave - what it measures and why it matters, its facts, its series and its breakdowns, with their publishers - and each
 * part has its own button to the board. It is handed the page's own figures and works out nothing of its own.
 */
import { type DragEvent, type ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CaretDown, ChartLineUp, Check, MagnifyingGlass, NotePencil, Plus, X } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { BOARD_DRAG, useBoard, type Placeable } from "../lib/board";
import { useNotesStore, type Note } from "../lib/notesStore";
import type { SubjectId } from "../lib/subjectFigures";
import { NotesBoard } from "./NotesBoard";
import { chipLook } from "./ChipLine";
import { Empty, Label, ROW_GLOW, useTokens, type Tokens } from "./DataExplorer";
import { figureText } from "./FigureText";
import { StatWindow, type StatCardData } from "./StatCard";
import { StatDetail, idOf, toneOf, usualStep, type StatGroup } from "./StatExplorer";

const day = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

/** A figure's series small: a line for each stretch of years it has, none across the years it has not, dashed where it is projected. */
function SmallChart({ s, color, t }: { s: StatCardData; color: string; t: Tokens }) {
  const series = s.series!;
  const [x0, v0] = series[0];
  const [x1, v1] = series[series.length - 1];
  const ys = series.map(([, v]) => v);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const px = (x: number) => 1 + ((x - x0) / (x1 - x0 || 1)) * 98;
  const py = (v: number) => (hi === lo ? 50 : 92 - ((v - lo) / (hi - lo)) * 84);
  const usual = usualStep(series);
  const runs: (typeof series)[] = [[series[0]]];
  series.slice(1).forEach((p, i) => {
    if (p[0] - series[i][0] > 3 * usual) runs.push([p]);
    else runs[runs.length - 1].push(p);
  });
  const path = (pts: typeof series) => pts.map(([x, v], i) => `${i ? "L" : "M"}${px(x).toFixed(1)},${py(v).toFixed(1)}`).join("");
  const split = s.split && s.split <= x1 ? s.split : Infinity;
  const fmt = s.fmt ?? ((v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  return (
    <span className="block mt-2">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="block h-10 w-full" aria-hidden>
        {runs.map((run) => {
          const past = run.filter(([y]) => y < split);
          const ahead = run.filter(([y]) => y >= split - 1);
          return (
            <g key={run[0][0]}>
              {run.length > 1 && <path d={`${path(run)}L${px(run[run.length - 1][0]).toFixed(1)},100L${px(run[0][0]).toFixed(1)},100Z`} fill={color} fillOpacity={0.14} />}
              {past.length > 1 && <path d={path(past)} fill="none" stroke={color} strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
              {ahead.length > 1 && split < Infinity && <path d={path(ahead)} fill="none" stroke={color} strokeWidth={1.75} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
            </g>
          );
        })}
      </svg>
      <span className="flex justify-between gap-2 text-[9px] font-mono leading-snug mt-0.5" style={{ color: t.mutedText }}>
        <span>
          {x0} · {figureText(fmt(v0))}
        </span>
        <span>
          {x1} · {figureText(fmt(v1))}
        </span>
      </span>
    </span>
  );
}

/** Puts a thing on the board, or takes it off again: black with a tick while it is up. */
function PutUp({ on, full, name, onPress, wide }: { on: boolean; full: boolean; name: string; onPress: () => void; /** With its words, inside an opened row. */ wide?: string }) {
  const said = on ? `Take ${name} off the board` : full ? "The board is full" : `Put ${name} on the board`;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={said}
      title={said}
      disabled={full && !on}
      onClick={onPress}
      className={wide ? `${chipLook(on)} self-start` : `w-7 h-7 rounded-full border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default ${on ? "chip-selected" : "border-border text-foreground"}`}
    >
      {on ? <Check size={12} weight="bold" aria-hidden /> : <Plus size={12} weight="bold" aria-hidden />}
      {wide && (on ? "On the board" : wide)}
    </button>
  );
}

const dragged = (x: Placeable) => (e: DragEvent) => {
  e.dataTransfer.setData(BOARD_DRAG, JSON.stringify({ place: x }));
  e.dataTransfer.effectAllowed = "copyMove";
};

export function BoardExplorer({ subject, title, color, groups, action }: {
  subject: SubjectId;
  title: string;
  color: string;
  groups: StatGroup[];
  /** A link at the foot, to the page that goes further with the figures. */
  action?: { label: string; onClick: () => void };
}) {
  const t = useTokens();
  const navigate = useNavigate();
  const { user } = useAuth();
  const board = useBoard(user?.id ?? null);
  const { notes, isPending, error } = useNotesStore();
  const [side, setSide] = useState<"figures" | "notes">("figures");
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const [open, setOpen] = useState<string | null>(null);
  const [full, setFull] = useState<StatCardData | null>(null);
  const [said, setSaid] = useState("");

  const all = groups.flatMap((g) => g.items.map((s) => ({ g, s })));
  const hit = (g: StatGroup, s: StatCardData) => !q || [s.label, g.title, s.sub, s.about ?? ""].some((x) => x.toLowerCase().includes(q));
  const found = all.filter(({ g, s }) => hit(g, s)).length;
  const noteHit = (n: Note) => !q || [n.title, n.content, n.entityName ?? "", n.entityType ?? ""].some((x) => x.toLowerCase().includes(q));
  const mine = notes.filter(noteHit);

  const toggle = (x: Placeable) => {
    if (board.has(x)) {
      board.takeOff(x);
      setSaid(`${x.label} is off the board.`);
    } else {
      board.place(x);
      setSaid(`${x.label} is on the board.`);
    }
  };
  const row = (key: string, x: Placeable, head: ReactNode, inside: ReactNode) => {
    const on = open === key;
    return (
      <li key={key} draggable={!on} onDragStart={dragged(x)} style={{ borderBottom: `1px solid ${t.gridLine}`, ...(on ? { background: t.tile } : {}) }}>
        <div className="flex items-start">
          <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : key)} className={`flex-1 min-w-0 pl-4 pr-2 py-2.5 text-left cursor-pointer ${ROW_GLOW}`} style={{ "--row": color } as React.CSSProperties}>
            {head}
          </button>
          <span className="flex flex-col items-center gap-1.5 pr-3 pt-2.5">
            <PutUp on={board.has(x)} full={board.full} name={x.label} onPress={() => toggle(x)} />
            <CaretDown size={10} weight="bold" className={`transition-transform ${on ? "rotate-180" : ""}`} style={{ color: t.mutedText }} aria-hidden />
          </span>
        </div>
        {on && <div className="px-4 pt-1 pb-4 flex flex-col gap-3">{inside}</div>}
      </li>
    );
  };

  return (
    <div className="flex flex-col">
      <div className="explorer-panes flex flex-col md:flex-row md:h-[520px]">
        <div className="explorer-list has-charts flex flex-col overflow-y-auto max-h-[380px] md:max-h-none md:h-full md:w-[44%] border-b md:border-b-0 md:border-r" style={{ borderColor: t.gridLine }}>
          <div role="group" aria-label="What to put on the board" className="flex gap-1.5 px-4 pt-3 pb-1 shrink-0">
            {(
              [
                { k: "figures", label: "Charts & data", icon: <ChartLineUp size={12} weight="bold" aria-hidden />, n: all.length },
                { k: "notes", label: "Old notes", icon: <NotePencil size={12} weight="fill" aria-hidden />, n: notes.length },
              ] as const
            ).map((x) => (
              <button
                key={x.k}
                type="button"
                aria-pressed={side === x.k}
                onClick={() => {
                  setSide(x.k);
                  setOpen(null);
                  setSearch("");
                }}
                className={chipLook(side === x.k)}
              >
                {x.icon}
                {x.label}
                <span className="font-mono text-[10px] opacity-75">{x.n}</span>
              </button>
            ))}
          </div>
          {/* The search, at the head of the list it narrows, as asked of the explorer. */}
          <div className="px-4 py-2.5 border-b flex items-center gap-2 shrink-0" style={{ borderColor: t.gridLine }}>
            <MagnifyingGlass size={13} style={{ color: t.mutedText }} aria-hidden />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={side === "notes" ? "Search your notes" : `Search the figures on ${title.toLowerCase()}`}
              placeholder={side === "notes" ? "Search your notes…" : `Search ${title.toLowerCase()}…`}
              className="flex-1 min-w-0 bg-transparent text-[11px] font-sans outline-none border-none"
              style={{ color: t.bodyText }}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear the search" className="cursor-pointer" style={{ color: t.mutedText }}>
                <X size={11} weight="bold" />
              </button>
            )}
          </div>

          {side === "figures" &&
            groups.map((g) => {
              const items = g.items.filter((s) => hit(g, s));
              if (!items.length) return null;
              return (
                <section key={g.title} aria-label={g.title} className="flex flex-col">
                  <div className="px-4 pt-3 pb-1">
                    <Label t={t}>
                      {g.title} · {items.length}
                    </Label>
                  </div>
                  <ul>
                    {items.map((s) => {
                      const c = s.color ?? g.color;
                      const drawn = (s.series?.length ?? 0) > 2;
                      const is = (kind: "chart" | "figure" | "table", table?: string): Placeable => ({ kind, subject, label: s.label, table });
                      const key = idOf(g.title, s);
                      return row(
                        key,
                        is(drawn ? "chart" : "figure"),
                        <>
                          <span className="flex items-start gap-2.5">
                            {/* Its name underlined in the subject's colour, as the explorer's other lists have it: no dot before it. */}
                            <span className="flex-1 min-w-0">
                              <span className="block text-xs font-semibold font-sans leading-snug underline decoration-2 underline-offset-[3px]" style={{ color: t.headText, textDecorationColor: c }}>
                                {s.label}
                              </span>
                              <span className="block text-[9px] font-mono leading-snug mt-1" style={{ color: t.mutedText }}>
                                {s.sub}
                              </span>
                            </span>
                            <span className="shrink-0 text-right font-mono">
                              <span className="block text-[11px] font-semibold" style={{ color: t.headText }}>
                                {figureText(s.value)}
                              </span>
                              {s.change && (
                                <span className="block text-[9px] leading-snug mt-0.5" style={{ color: t.mutedText }}>
                                  <span style={{ color: t.ink(toneOf(t, s)) }}>{s.change.chip}</span> {s.change.caption}
                                </span>
                              )}
                            </span>
                          </span>
                          {drawn && open !== key && <SmallChart s={s} color={c} t={t} />}
                        </>,
                        <StatDetail
                          t={t}
                          group={g}
                          s={s}
                          onOpen={() => setFull(s)}
                          place={(part) => {
                            const x = is(part.kind, part.table);
                            const words = part.kind === "chart" ? "Put the chart up" : part.kind === "table" ? "Put this up" : "Put the figure up";
                            return <PutUp on={board.has(x)} full={board.full} name={part.kind === "chart" ? `the chart of ${s.label}` : part.kind === "table" ? `${s.label}: ${s.tables?.find((y) => y.key === part.table)?.title ?? ""}` : s.label} onPress={() => toggle(x)} wide={words} />;
                          }}
                        />,
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          {side === "figures" && !found && <Empty t={t}>No figures match the search.</Empty>}

          {side === "notes" && (
            <ul>
              {mine.map((n) => {
                const name = n.title || n.content.split("\n")[0].slice(0, 80) || n.entityName || "A note";
                return row(
                  n.id,
                  { kind: "note", note: n.id, label: name },
                  <>
                    <span className="block text-xs font-semibold font-sans leading-snug underline decoration-2 underline-offset-[3px]" style={{ color: t.headText, textDecorationColor: color }}>
                      {name}
                    </span>
                    <span className="block text-[9px] font-mono leading-snug mt-1" style={{ color: t.mutedText }}>
                      {[n.entityName, n.entityType, day(n.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                    {n.title && n.content && open !== n.id && (
                      <span className="text-[11px] font-sans leading-snug mt-1 line-clamp-2" style={{ color: t.bodyText }}>
                        {n.content}
                      </span>
                    )}
                  </>,
                  <p className="text-[11px] font-sans leading-relaxed whitespace-pre-wrap break-words" style={{ color: t.bodyText }}>
                    {n.content || "There are no words in this note."}
                  </p>,
                );
              })}
            </ul>
          )}
          {side === "notes" && !mine.length && <Empty t={t}>{error ? "Your notes could not be read just now." : isPending ? "Reading your notes…" : q ? "No notes match the search." : "No notes yet. Write on the board and press Save to My Notes, and it will be here."}</Empty>}
        </div>
        <NotesBoard t={t} board={board} notes={notes} notesPending={isPending} onSaid={setSaid} />
      </div>

      <div className="px-4 py-2.5 border-t flex items-center justify-between gap-3" style={{ borderColor: t.gridLine }}>
        <span className="text-[10px] font-mono" style={{ color: t.mutedText }}>
          {side === "notes" ? `${q ? `${mine.length} of ${notes.length}` : notes.length} note${(q ? 2 : notes.length) === 1 ? "" : "s"}, newest first` : `${q ? `${found} of ${all.length}` : all.length} figures · each from its publisher, with its year`}
        </span>
        {(side === "notes" || action) && (
          <button type="button" onClick={side === "notes" ? () => navigate("/dashboard/notes") : action!.onClick} className="flex items-center gap-1 text-[10px] font-semibold transition-opacity hover:opacity-70 cursor-pointer shrink-0" style={{ color: t.ink(color) }}>
            {side === "notes" ? "My Notes" : action!.label} <ArrowRight size={10} weight="bold" />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
      {full && createPortal(<StatWindow s={full} onClose={() => setFull(null)} />, document.body)}
    </div>
  );
}
