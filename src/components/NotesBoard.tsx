/**
 * The notes board of the Dashboard's Data Explorer, as asked: a board to write on, where a figure's detail stood. A reader
 * writes anywhere on it, in headings and text, and puts beside their words the charts, figures, breakdowns and old notes of the
 * list at its left (BoardExplorer) - pressed onto it, or dragged. Each can be moved, widened or removed; the board can be saved
 * as a note. It was a chalkboard at first, and is set in the site's own look as asked: its type, its inks, its hairlines.
 *
 * What it shows of a figure is the site's own, read as it is now, with its publisher named: nothing is worked out here. What is
 * kept, and where, is lib/board's.
 */
import { type DragEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowsHorizontal, ArrowCounterClockwise, DotsSixVertical, Eraser, FloppyDisk, X } from "@phosphor-icons/react";
import { BOARD_DRAG, INKS, cleanPiece, type Board, type Ink, type Piece, type Spot, type TextPiece, type TextStyle } from "../lib/board";
import { ARTICLE_KIND, sectionOf, sitePath } from "../lib/noteKinds";
import { useNoteActions, type Note } from "../lib/notesStore";
import { LIMITS, validateNotePayload } from "../lib/security";
import { SUBJECT_COLOR, SUBJECT_NAME } from "../lib/subjectColors";
import { subjectGroups, type SubjectId } from "../lib/subjectFigures";
import { chipLook } from "./ChipLine";
import type { Tokens } from "./DataExplorer";
import { figureText } from "./FigureText";
import type { StatCardData } from "./StatCard";
import { ROWS, SeriesChart, WHOLE } from "./StatExplorer";

/** The inks a reader can write in, light theme and dark: the page's own, and three that read as ink beside it. */
const INK: Record<Ink, { name: string; light: string; dark: string }> = {
  ink: { name: "Ink", light: "var(--color-foreground)", dark: "var(--color-foreground)" },
  gold: { name: "Gold", light: "#8a6212", dark: "#dcb762" },
  burgundy: { name: "Burgundy", light: "#8f1d3c", dark: "#ee9bb0" },
  green: { name: "Green", light: "#1d6640", dark: "#8fd0a6" },
};
const inkOf = (t: Tokens, i: Ink) => (t.isLight ? INK[i].light : INK[i].dark);

type Figures = Partial<Record<SubjectId, Map<string, StatCardData> | "failed">>;
/** The figures the board's pieces are of, from every subject that has one on it. */
function useFigures(pieces: Piece[]): Figures {
  const [got, setGot] = useState<Figures>({});
  const wanted = [...new Set(pieces.flatMap((p) => ("subject" in p ? [p.subject] : [])))].sort().join(",");
  useEffect(() => {
    let on = true;
    for (const s of wanted.split(",").filter(Boolean) as SubjectId[])
      subjectGroups(s, SUBJECT_COLOR[s]).then(
        (groups) => on && setGot((old) => (old[s] instanceof Map ? old : { ...old, [s]: new Map(groups.flatMap((g) => g.items.map((i) => [i.label, i] as const))) })),
        () => on && setGot((old) => ({ ...old, [s]: "failed" })),
      );
    return () => {
      on = false;
    };
  }, [wanted]);
  return got;
}

const day = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
const sourcesOf = (s: StatCardData, table?: string) => {
  const own = s.source ? (Array.isArray(s.source) ? s.source : [s.source]) : [];
  const its = table ? s.tables?.find((x) => x.key === table)?.source : undefined;
  return its ? [its] : own;
};
const linkOf = (n: Note) => n.links.find((u) => !sitePath(u));

/** The board in words, for a note: what was written as it was written, each figure with its value, its year and whose it is. */
function asNote(pieces: Piece[], figures: Figures, notes: Note[]) {
  const links = new Set<string>();
  const words = pieces.flatMap((p): string[] => {
    if (p.kind === "text") return p.text.trim() ? [p.text.trim()] : [];
    if (p.kind === "note") {
      const n = notes.find((x) => x.id === p.note);
      const link = n && linkOf(n);
      if (link) links.add(link);
      return n ? [[n.title, n.content].filter(Boolean).join("\n")] : [];
    }
    const of = figures[p.subject];
    const s = of instanceof Map ? of.get(p.label) : undefined;
    if (!s) return [];
    const sources = sourcesOf(s, p.table);
    sources.forEach((x) => links.add(x.url));
    const from = sources.length ? `\nSource: ${sources.map((x) => x.label).join("; ")}` : "";
    const table = p.kind === "table" ? s.tables?.find((x) => x.key === p.table) : undefined;
    if (p.kind === "table") return table ? [`${s.label} - ${table.title}${table.kicker ? ` (${table.kicker})` : ""}\n${table.rows.map((r) => `${r.name}: ${r.text}${r.note ? ` (${r.note})` : ""}`).join("\n")}${from}`] : [];
    return [`${s.label}: ${s.value} (${s.sub})${s.change ? `, ${s.change.chip} ${s.change.caption ?? ""}`.trimEnd() : ""}${from}`];
  });
  const first = pieces.find((p): p is TextPiece => p.kind === "text" && !!p.text.trim());
  return {
    title: (first?.text.trim().split("\n")[0] ?? "Notes board").slice(0, LIMITS.NOTE_TITLE),
    content: words.join("\n\n"),
    links: [...links].filter((u) => /^https?:/.test(u)).slice(0, LIMITS.NOTE_MAX_LINKS),
  };
}

/** A piece's own small button. */
function Tool({ label, onClick, children, disabled = false, className = "", name }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean; className?: string; name?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-tool={name}
      disabled={disabled}
      onClick={onClick}
      className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground disabled:opacity-30 disabled:cursor-default ${className}`}
    >
      {children}
    </button>
  );
}

const Said = ({ children }: { children: ReactNode }) => <p className="text-[11px] font-sans leading-snug text-muted-foreground">{children}</p>;
const Sources = ({ of }: { of: { label: string; url: string }[] }) =>
  of.length ? (
    <p className="text-[9px] font-mono leading-snug text-muted-foreground">
      {of.map((s, i) => (
        <span key={s.url}>
          {i ? " · " : "Source: "}
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
            {s.label}
          </a>
        </span>
      ))}
    </p>
  ) : null;

/** A figure on the board: its line, the figure alone, or one of its breakdowns. */
function FigureOn({ t, p, s }: { t: Tokens; p: Extract<Piece, { subject: SubjectId }>; s: StatCardData }) {
  const color = SUBJECT_COLOR[p.subject];
  const table = p.kind === "table" ? s.tables?.find((x) => x.key === p.table) : undefined;
  if (p.kind === "table" && !table) return <Said>This breakdown is no longer on the site.</Said>;
  if (table) {
    const top = Math.max(...table.rows.map((r) => r.value), 0) || 1;
    const cut = table.rows.length > WHOLE;
    return (
      <>
        <p className="text-[10px] font-mono leading-snug text-muted-foreground">
          {table.title}
          {table.kicker ? ` · ${table.kicker}` : ""}
        </p>
        <ul className="flex flex-col gap-1.5" aria-label={`${s.label}: ${table.title}`}>
          {(cut ? table.rows.slice(0, ROWS) : table.rows).map((r) => (
            <li key={r.name}>
              <span className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-sans min-w-0 leading-snug">{r.name}</span>
                <span className="font-mono text-right shrink-0 max-w-[60%]">
                  {figureText(r.text)}
                  {r.note && <span className="text-muted-foreground"> · {r.note}</span>}
                </span>
              </span>
              <span className="block h-1 rounded-full mt-0.5" style={{ width: `${Math.max(1.5, (100 * Math.max(0, r.value)) / top)}%`, background: color }} aria-hidden />
            </li>
          ))}
        </ul>
        {cut && (
          <Said>
            The first {ROWS} of {table.rows.length}.
          </Said>
        )}
        <Sources of={sourcesOf(s, table.key)} />
      </>
    );
  }
  return (
    <>
      <p className="flex items-baseline gap-x-2 flex-wrap font-mono leading-tight">
        <span className="text-xl font-bold">{figureText(s.value)}</span>
        <span className="text-[10px] text-muted-foreground">{s.sub}</span>
        {s.change && (
          <span className="text-[10px] text-muted-foreground ml-auto">
            {s.change.chip} {s.change.caption}
          </span>
        )}
      </p>
      {p.kind === "chart" && (s.series?.length ?? 0) > 2 && <SeriesChart t={t} s={s} color={color} height={136} />}
      <Sources of={sourcesOf(s)} />
    </>
  );
}

function NoteOn({ n }: { n: Note }) {
  const link = linkOf(n);
  return (
    <>
      {n.content && <p className="text-[13px] font-sans leading-relaxed whitespace-pre-wrap break-words">{n.content}</p>}
      <p className="text-[9px] font-mono leading-snug text-muted-foreground">
        {[n.entityName, day(n.createdAt)].filter(Boolean).join(" · ")}
        {link && (
          <>
            {" · "}
            <a href={link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
              {new URL(link).hostname.replace(/^www\./, "")}
            </a>
          </>
        )}
      </p>
    </>
  );
}

export function NotesBoard({ t, board, notes, notesPending, onSaid }: { t: Tokens; board: Board; notes: Note[]; notesPending: boolean; /** What was done, for a screen reader. */ onSaid: (s: string) => void }) {
  const { pieces } = board;
  const navigate = useNavigate();
  const figures = useFigures(pieces);
  const { create, mode } = useNoteActions();
  const scroller = useRef<HTMLDivElement>(null);
  /** How the next words are set: as the text being written is, until another is picked. */
  const [style, setStyle] = useState<TextStyle>({ ink: "ink" });
  /** The place to write at the board's foot, always there and not kept until something is written: once it is, the next one is a new one. */
  const [blank, setBlank] = useState(() => crypto.randomUUID());
  if (pieces.some((p) => p.id === blank)) setBlank(crypto.randomUUID());
  const last = pieces[pieces.length - 1];
  const shown: Piece[] = (last?.kind === "text" && !last.text.trim()) || board.full ? pieces : [...pieces, { id: blank, kind: "text", text: "", ...style, wide: true }];
  const writing = useRef<string | null>(null);
  const [over, setOver] = useState<Spot | "end" | null>(null);
  const [cleared, setCleared] = useState<Piece[] | null>(null);
  const [saved, setSaved] = useState<{ of: string; ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // What has just been put on the board is brought into sight, on the board and not the page.
  const before = useRef(new Set(pieces.map((p) => p.id)));
  useLayoutEffect(() => {
    const fresh = pieces.find((p) => p.kind !== "text" && !before.current.has(p.id));
    before.current = new Set(pieces.map((p) => p.id));
    const el = scroller.current;
    const at = fresh && el?.querySelector<HTMLElement>(`[data-piece="${fresh.id}"]`);
    if (at && el) el.scrollTop += at.getBoundingClientRect().top - el.getBoundingClientRect().top - 16;
    if (pieces.length) setCleared(null);
  }, [pieces]);

  const boxes = () => [...(scroller.current?.querySelectorAll("textarea") ?? [])];
  const goTo = (el?: HTMLTextAreaElement) => {
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  };
  /** Another setting for the words being written, or for the next; the writing keeps the keyboard. */
  const set = (s: Partial<TextStyle>) => {
    setStyle((was) => ({ ...was, ...s }));
    if (writing.current) board.style(writing.current, s);
    const all = boxes();
    goTo(all.find((b) => b.closest<HTMLElement>("[data-piece]")?.dataset.piece === writing.current) ?? all[all.length - 1]);
  };
  const move = (id: string, by: -1 | 1, name: string) => {
    board.move(id, by);
    // The button keeps the keyboard as its piece moves.
    requestAnimationFrame(() => scroller.current?.querySelector<HTMLElement>(`[data-piece="${id}"] [data-tool="${name}"]`)?.focus({ preventScroll: false }));
  };

  const spotOf = (e: DragEvent): Spot => {
    const el = (e.target as Element).closest?.<HTMLElement>("[data-piece]");
    if (!el || el.dataset.piece === blank) return null;
    const r = el.getBoundingClientRect();
    return { id: el.dataset.piece!, after: e.clientY > r.top + r.height / 2 };
  };
  const drop = (e: DragEvent) => {
    setOver(null);
    const raw = e.dataTransfer.getData(BOARD_DRAG);
    if (!raw) return;
    e.preventDefault();
    try {
      const got = JSON.parse(raw) as { move?: unknown; place?: unknown };
      if (typeof got.move === "string") return board.carry(got.move, spotOf(e));
      const p = cleanPiece(got.place);
      if (p && p.kind !== "text") board.place(p, spotOf(e));
    } catch {
      /* Not one of the board's own. */
    }
  };

  const signature = JSON.stringify(pieces);
  const save = async () => {
    const note = asNote(pieces, figures, notes);
    const problem = validateNotePayload(note);
    if (!note.content || problem.ok === false) {
      setSaved({ of: signature, ok: false, text: note.content && problem.ok === false ? problem.message : "There is nothing on the board to save yet." });
      return;
    }
    setSaving(true);
    const here = sectionOf(window.location.pathname);
    const r = await create({ ...note, entityName: here?.label ?? "Dashboard", entityType: "Page" });
    setSaving(false);
    setSaved({ of: signature, ok: r.ok, text: r.ok ? `Saved to My Notes${mode === "device" ? ", in this browser" : ""}.` : (r.message ?? "It could not be saved just now.") });
  };
  const done = saved?.of === signature ? saved : null;
  /** What is on the board and has still to be read: a note made before then would be without it. */
  const reading = pieces.some((p) => ("subject" in p ? !figures[p.subject] : p.kind === "note" && notesPending));
  const kept = pieces.filter((p) => p.kind !== "text" || p.text.trim()).length;

  const nameOf = (p: Piece) => (p.kind === "text" ? "your writing" : p.label);
  const kicker = (p: Exclude<Piece, TextPiece>) => ("subject" in p ? SUBJECT_NAME[p.subject] : notes.find((n) => n.id === p.note)?.entityType === ARTICLE_KIND ? "Saved article" : "Old note");
  const body = (p: Exclude<Piece, TextPiece>) => {
    if (p.kind === "note") {
      const n = notes.find((x) => x.id === p.note);
      return n ? <NoteOn n={n} /> : <Said>{notesPending ? "Reading your notes…" : "This note is no longer in My Notes."}</Said>;
    }
    const of = figures[p.subject];
    if (!of) return <Said>Loading…</Said>;
    if (of === "failed") return <Said>This figure could not be read just now.</Said>;
    const s = of.get(p.label);
    return s ? <FigureOn t={t} p={p} s={s} /> : <Said>This figure is no longer on the site.</Said>;
  };

  return (
    <section aria-label="Notes board" className="cs-board flex-1 min-w-0 flex flex-col md:h-full text-foreground">
      <div className="px-5 pt-3 pb-1 flex items-center gap-x-2 gap-y-1.5 flex-wrap shrink-0">
        <h4 className="text-[15px] font-bold font-display leading-tight">Notes board</h4>
        <p role="status" className="flex-1 min-w-[7rem] text-[9px] font-mono leading-snug text-muted-foreground">
          {board.lost ? "This browser's storage is full: what is on the board now will not be kept." : done ? done.text : cleared ? "The board is cleared." : "Kept in this browser"}
          {done?.ok && (
            <button type="button" onClick={() => navigate("/dashboard/notes")} className="ml-1.5 underline underline-offset-2 cursor-pointer hover:text-foreground">
              Open My Notes
            </button>
          )}
        </p>
        {cleared ? (
          <button type="button" className={chipLook(false)} onClick={() => board.fill(cleared)}>
            <ArrowCounterClockwise size={12} weight="bold" aria-hidden /> Put it back
          </button>
        ) : (
          <button
            type="button"
            className={chipLook(false)}
            disabled={!kept}
            onClick={() => {
              setCleared(pieces);
              board.fill([]);
              onSaid("The board is cleared.");
            }}
          >
            <Eraser size={12} weight="bold" aria-hidden /> Clear
          </button>
        )}
        <button type="button" className={chipLook(true)} disabled={!kept || reading || saving || !!done?.ok} onClick={() => void save()}>
          <FloppyDisk size={12} weight="fill" aria-hidden /> {saving ? "Saving…" : done?.ok ? "Saved" : "Save to My Notes"}
        </button>
      </div>

      {/* How the words are set. A press leaves the keyboard with the writing. */}
      <div className="px-5 py-1.5 border-b flex items-center gap-3 shrink-0" style={{ borderColor: t.gridLine }} onMouseDown={(e) => e.preventDefault()}>
        <div role="group" aria-label="Set as" className="flex items-center gap-3">
          {([false, true] as const).map((head) => (
            <button
              key={String(head)}
              type="button"
              aria-pressed={!!style.head === head}
              onClick={() => set({ head: head || undefined })}
              className={`py-0.5 text-[11px] font-sans cursor-pointer border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground ${!!style.head === head ? "border-foreground font-bold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {head ? "Heading" : "Text"}
            </button>
          ))}
        </div>
        <span className="w-px h-4 shrink-0" style={{ background: t.gridLine }} aria-hidden />
        <div role="group" aria-label="Ink" className="flex items-center">
          {INKS.map((i) => (
            <button key={i} type="button" aria-pressed={style.ink === i} aria-label={INK[i].name} title={INK[i].name} onClick={() => set({ ink: i })} className="w-7 h-7 inline-flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground">
              <span
                className="block w-3 h-3 rounded-full transition-shadow"
                style={{ background: inkOf(t, i), boxShadow: style.ink === i ? "0 0 0 2px var(--color-background), 0 0 0 3.5px var(--color-foreground)" : undefined }}
                aria-hidden
              />
            </button>
          ))}
        </div>
      </div>

      <div
        ref={scroller}
        className="flex-1 min-h-[300px] max-h-[70vh] md:max-h-none md:min-h-0 overflow-y-auto px-5 py-5 cursor-text"
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).hasAttribute("data-bare")) goTo(boxes().pop());
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(BOARD_DRAG)) return;
          e.preventDefault();
          const s = spotOf(e) ?? "end";
          setOver((was) => (JSON.stringify(was) === JSON.stringify(s) ? was : s));
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(null)}
        onDrop={drop}
      >
        <ol data-bare className={`cs-board-grid ${over === "end" ? "is-over" : ""}`}>
          {shown.map((p, i) => {
            const ghost = p.id === blank;
            const mark = over && over !== "end" && over.id === p.id ? (over.after ? "is-after" : "is-before") : "";
            return (
              <li key={p.id} data-piece={p.id} className={`group/piece relative min-w-0 flex flex-col ${p.wide ? "is-wide" : ""} ${mark}`}>
                {!ghost && (
                  // Over the piece's corner when it is pointed at; in a row of its own on a screen that is touched.
                  <div
                    role="group"
                    aria-label={`Move or remove ${nameOf(p)}`}
                    className={`absolute right-0 z-[1] ${p.kind === "text" ? "-top-5" : "-top-1"} flex items-center rounded-full border border-border bg-background opacity-0 group-hover/piece:opacity-100 focus-within:opacity-100 transition-opacity [@media(hover:none)]:static [@media(hover:none)]:opacity-100 [@media(hover:none)]:self-end [@media(hover:none)]:mb-1`}
                  >
                    <span
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(BOARD_DRAG, JSON.stringify({ move: p.id }));
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      title="Drag to move"
                      aria-hidden
                      className="w-6 h-6 inline-flex items-center justify-center text-muted-foreground cursor-grab [@media(hover:none)]:hidden"
                    >
                      <DotsSixVertical size={14} weight="bold" />
                    </span>
                    <Tool name="up" label={`Move ${nameOf(p)} up`} disabled={i === 0} onClick={() => move(p.id, -1, "up")}>
                      <ArrowUp size={12} weight="bold" aria-hidden />
                    </Tool>
                    <Tool name="down" label={`Move ${nameOf(p)} down`} disabled={i >= pieces.length - 1} onClick={() => move(p.id, 1, "down")}>
                      <ArrowDown size={12} weight="bold" aria-hidden />
                    </Tool>
                    <Tool className="cs-board-widen" label={p.wide ? `Make ${nameOf(p)} half as wide` : `Make ${nameOf(p)} the board's width`} onClick={() => board.widen(p.id)}>
                      <ArrowsHorizontal size={12} weight="bold" aria-hidden />
                    </Tool>
                    <Tool
                      label={`Remove ${nameOf(p)}`}
                      onClick={() => {
                        board.erase(p.id);
                        onSaid(`${p.kind === "text" ? "Your writing" : p.label} is off the board.`);
                      }}
                    >
                      <X size={12} weight="bold" aria-hidden />
                    </Tool>
                  </div>
                )}
                {p.kind === "text" ? (
                  // As tall as what is written: the words are laid out behind the box, unseen, and the box fills the room they take.
                  <div className={`grid ${p.head ? "font-display font-bold text-[21px] leading-[1.3]" : "font-sans text-[15px] leading-[1.7]"}`} style={{ color: inkOf(t, p.ink) }}>
                    <span aria-hidden className="invisible whitespace-pre-wrap break-words [grid-area:1/1]">{`${p.text}\u200b`}</span>
                    <textarea
                      rows={1}
                      value={p.text}
                      maxLength={LIMITS.NOTE_CONTENT}
                      aria-label={ghost ? "Write on the board" : p.head ? "Your heading on the board" : "Your writing on the board"}
                      placeholder={ghost ? (kept ? "Write…" : p.head ? "Heading" : "Write here…") : undefined}
                      onFocus={() => {
                        writing.current = p.id;
                        if (!ghost) setStyle({ ink: p.ink, head: p.head });
                      }}
                      onChange={(e) => board.write(p.id, e.target.value, style)}
                      onKeyDown={(e) => {
                        // A heading is one line: Enter goes on to the text under it.
                        if (e.key !== "Enter" || e.shiftKey || !p.head || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        setStyle((was) => ({ ...was, head: undefined }));
                        const all = boxes();
                        goTo(all[all.indexOf(e.currentTarget) + 1]);
                      }}
                      // Emptied, it goes.
                      onBlur={() => !ghost && !p.text.trim() && board.erase(p.id)}
                      className="[grid-area:1/1] w-full h-full min-w-0 resize-none overflow-hidden bg-transparent border-none outline-none p-0 whitespace-pre-wrap break-words placeholder:text-muted-foreground placeholder:opacity-70"
                      style={{ font: "inherit", color: "inherit" }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 pt-3 border-t" style={{ borderColor: t.gridLine }}>
                    <div className="min-w-0">
                      <p className="text-[9px] font-mono uppercase tracking-widest leading-snug text-muted-foreground">{kicker(p)}</p>
                      <p
                        className="text-sm font-bold font-display leading-snug mt-0.5 break-words underline decoration-2 underline-offset-4"
                        style={{ textDecorationColor: "subject" in p ? SUBJECT_COLOR[p.subject] : "var(--color-foreground)" }}
                      >
                        {p.label}
                      </p>
                    </div>
                    {body(p)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {!kept && (
          <p data-bare className="text-[12px] font-sans leading-relaxed mt-4 max-w-[30rem] text-muted-foreground">
            Type your notes anywhere on the board. Press + beside a chart, a figure or an old note in the list to set it here, or drag it over.
          </p>
        )}
      </div>
    </section>
  );
}
