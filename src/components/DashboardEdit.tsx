/**
 * The controls a reader arranges their Dashboard with, as asked: the bar that stays at the top of the page while they do -
 * what to add, undo, the standard page back, done - and the bar over each card, to move it, size it or take it off.
 *
 * Loaded when Customize is pressed. Everything a pointer does here has a button or a key that does it too.
 */
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowCounterClockwise,
  ArrowsInSimple,
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  DotsSixVertical,
  GlobeStand,
  Handshake,
  ListChecks,
  MagnifyingGlass,
  MapTrifold,
  Newspaper,
  NotePencil,
  Plus,
  Ranking,
  SlidersHorizontal,
  SquaresFour,
  X,
  type Icon,
} from "@phosphor-icons/react";
import {
  HEIGHTS,
  MOST_PLACED,
  SECTIONS,
  THIN,
  WIDTHS,
  WIDTH_NAMES,
  drawnWidth,
  larger,
  placedBlock,
  pxOf,
  sectionBlock,
  smaller,
  widthsFor,
  type Block,
  type BlockKind,
  type Resize,
} from "../lib/dashboardLayout";
import { useNoteActions, type Note } from "../lib/notesStore";
import { LIMITS } from "../lib/security";
import { blockName, type Edit } from "./dashboardEditing";
import { SOURCES, everyNow, found, readEvery, readRows, row, rowsNow, type Row } from "./dashboardLists";

const CHIP = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium font-sans transition-colors cursor-pointer whitespace-nowrap";
const QUIET = "border-border text-foreground hover:bg-muted/60";
const ICON = "w-7 h-7 shrink-0 rounded-full grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default disabled:hover:bg-transparent";
const FIELD = "block w-full rounded-lg border border-border bg-transparent px-2.5 py-1.5 text-xs font-sans text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PANEL = "dropdown-glass z-50 rounded-xl border p-3 max-w-[calc(100vw-1.5rem)] animate-fade-in focus:outline-none";

/* ── Over each card ── */
export function TileBar({ b, name, edit }: { b: Block; name: string; edit: Edit }) {
  const at = edit.blocks.findIndex((x) => x.id === b.id);
  const n = edit.blocks.length;
  const drawn = drawnWidth(b, edit.across);
  const fits = widthsFor(b, edit.across);
  const less = smaller(b, edit.across, edit.natural(b.id));
  const more = larger(b, edit.across, edit.natural(b.id));
  // Room for the two that move it by one place; on a narrower card they are in its menu alone.
  const roomy = pxOf(drawn, edit.across) >= 380;
  const step = (act: string, label: string, tip: string, to: Resize | null, icon: ReactNode) => (
    // Kept in the reach of the keyboard at its last step.
    <button type="button" data-act={`${act}:${b.id}`} aria-disabled={!to} onClick={() => to && edit.size(b.id, to)} aria-label={`${label} ${name}`} title={tip} className={`${ICON} aria-disabled:opacity-30 aria-disabled:cursor-default aria-disabled:hover:bg-transparent`}>
      {icon}
    </button>
  );
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowLeft: at - 1, ArrowUp: at - 1, ArrowRight: at + 1, ArrowDown: at + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    edit.moveTo(b.id, to);
  };
  return (
    <div className="h-9 flex items-center gap-0.5 rounded-t-2xl px-1">
      <button
        type="button"
        data-act={`handle:${b.id}`}
        onPointerDown={(e) => edit.startDrag(e, b.id)}
        onKeyDown={onKey}
        aria-label={`Move ${name}, ${at + 1} of ${n}: drag it, or use the arrow keys`}
        title="Drag to move, or use the arrow keys"
        className="flex-1 min-w-0 h-7 flex items-center gap-1 rounded-full px-1 text-left cursor-grab active:cursor-grabbing touch-none select-none text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <DotsSixVertical size={16} weight="bold" className="shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate text-[11px] font-semibold font-sans">{name}</span>
      </button>
      {roomy && (
        <>
          <button type="button" data-act={`before:${b.id}`} disabled={at <= 0} onClick={() => edit.moveTo(b.id, at - 1)} aria-label={`Move ${name} one place earlier`} title="One place earlier" className={ICON}>
            <CaretLeft size={13} weight="bold" aria-hidden />
          </button>
          <button type="button" data-act={`after:${b.id}`} disabled={at >= n - 1} onClick={() => edit.moveTo(b.id, at + 1)} aria-label={`Move ${name} one place later`} title="One place later" className={ICON}>
            <CaretRight size={13} weight="bold" aria-hidden />
          </button>
        </>
      )}
      {step("less", "Shrink", less ? "Shrink" : "As small as it goes", less, <ArrowsInSimple size={14} weight="bold" aria-hidden />)}
      {step("more", "Expand", more ? "Expand" : "As large as it goes", more, <ArrowsOutSimple size={14} weight="bold" aria-hidden />)}
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" data-act={`size:${b.id}`} aria-label={`Size and place of ${name}`} title="Size and place" className={ICON}>
            <SlidersHorizontal size={13} weight="bold" aria-hidden />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content side="bottom" align="end" sideOffset={6} collisionPadding={12} aria-label={`Size and place of ${name}`} className={`${PANEL} w-[17rem]`}>
            {edit.across >= THIN ? (
              <Choice label="Width">
                {WIDTHS.map((w) => {
                  const narrow = !fits.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      disabled={narrow}
                      aria-pressed={drawn === w}
                      onClick={() => edit.size(b.id, { w })}
                      title={narrow ? "Too narrow for this card on this screen" : undefined}
                      className={`${CHIP} disabled:opacity-35 disabled:cursor-default ${drawn === w ? "chip-selected" : QUIET}`}
                    >
                      {WIDTH_NAMES[w]}
                    </button>
                  );
                })}
              </Choice>
            ) : (
              <p className="mb-3 text-[11px] font-sans text-muted-foreground leading-snug">On a screen this narrow every card is the page's width. Its height is yours to set.</p>
            )}
            <Choice label="Height">
              <button type="button" aria-pressed={b.h === undefined} onClick={() => edit.size(b.id, { h: null })} className={`${CHIP} ${b.h === undefined ? "chip-selected" : QUIET}`}>
                Fits what it holds
              </button>
              {HEIGHTS.map((x) => (
                <button key={x.h} type="button" aria-pressed={b.h === x.h} onClick={() => edit.size(b.id, { h: x.h })} className={`${CHIP} ${b.h === x.h ? "chip-selected" : QUIET}`}>
                  {x.name}
                </button>
              ))}
            </Choice>
            {b.h !== undefined && !HEIGHTS.some((x) => x.h === b.h) && <p className="-mt-1 mb-3 text-[10px] font-sans text-muted-foreground">Drawn to {b.h} pixels tall.</p>}
            <Choice label="Place" last>
              {!roomy && (
                <>
                  <button type="button" disabled={at <= 0} onClick={() => edit.moveTo(b.id, at - 1)} className={`${CHIP} ${QUIET} disabled:opacity-35 disabled:cursor-default`}>
                    Earlier
                  </button>
                  <button type="button" disabled={at >= n - 1} onClick={() => edit.moveTo(b.id, at + 1)} className={`${CHIP} ${QUIET} disabled:opacity-35 disabled:cursor-default`}>
                    Later
                  </button>
                </>
              )}
              <button type="button" disabled={at <= 0} onClick={() => edit.moveTo(b.id, 0)} className={`${CHIP} ${QUIET} disabled:opacity-35 disabled:cursor-default`}>
                To the top
              </button>
              <button type="button" disabled={at >= n - 1} onClick={() => edit.moveTo(b.id, n - 1)} className={`${CHIP} ${QUIET} disabled:opacity-35 disabled:cursor-default`}>
                To the end
              </button>
            </Choice>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <button type="button" onClick={() => edit.remove(b.id)} aria-label={`Take ${name} off your Dashboard`} title={b.kind === "note" ? "Take off the page: the note itself is kept" : "Take off the page"} className={`${ICON} hover:text-destructive`}>
        <X size={13} weight="bold" aria-hidden />
      </button>
    </div>
  );
}

function Choice({ label, last, children }: { label: string; last?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={last ? "" : "mb-3"}>
      <p className="mb-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground" aria-hidden>
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/* ── At the top of the page ── */
/** A page's list (dashboardLists), the reader's notes, or the Dashboard's own cards. */
type Tab = string;
const NOTES: Tab = "note";
const OWN: Tab = "section";
/** The most of a list shown at once: the cities are some twelve thousand, and a name typed finds any of them. */
const SHOWN = 100;
/** Beside a row with no flag. */
const ICONS: Partial<Record<BlockKind, Icon>> = { note: NotePencil, map: MapTrifold, alliance: Handshake, poll: ListChecks, news: Newspaper, world: GlobeStand, ranking: Ranking, index: ChartBar, pane: SquaresFour, section: SquaresFour };

/** A page's list, read in when it is first opened: undefined while it is, null where it could not be. */
function useRows(tab: Tab): Row[] | null | undefined {
  const source = SOURCES.find((s) => s.id === tab);
  const [read, setRead] = useState<{ tab: Tab; rows: Row[] | null }>({ tab: "", rows: null });
  const now = source && rowsNow(source);
  useEffect(() => {
    const s = SOURCES.find((x) => x.id === tab);
    if (!s || rowsNow(s)) return;
    let live = true;
    readRows(s)
      .catch(() => null)
      .then((rows) => live && setRead({ tab, rows }));
    return () => {
      live = false;
    };
  }, [tab]);
  return now ?? (read.tab === tab ? read.rows : undefined);
}

/** Everything on every page, read in once a name is typed in the first list: null until it is. */
function useEvery(on: boolean): Row[] | null {
  const [rows, setRows] = useState<Row[] | null>(everyNow);
  const ask = on && !rows;
  useEffect(() => {
    if (!ask) return;
    let live = true;
    void readEvery().then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [ask]);
  return on ? rows : null;
}

export function EditBar({
  blocks,
  notes,
  notesPending,
  notesError,
  kept,
  canUndo,
  standard,
  adding,
  onAdding,
  onAdd,
  onUndo,
  onStandard,
  onDone,
  visitor,
  onSignIn,
}: {
  blocks: Block[];
  notes: Note[];
  notesPending: boolean;
  notesError: string | null;
  /** The browser kept the last change. */
  kept: boolean;
  canUndo: boolean;
  standard: boolean;
  /** The list of what can be added is open, on this. */
  adding: null | "pane" | "note";
  onAdding: (v: null | "pane" | "note") => void;
  onAdd: (b: Block, name: string) => void;
  onUndo: () => void;
  onStandard: () => void;
  onDone: () => void;
  /** No account: what is arranged lasts for the visit. */
  visitor: boolean;
  /** Opens the sign-in window, where there is one to open. */
  onSignIn?: () => void;
}) {
  const open = (v: "pane" | "note") => onAdding(adding ? null : v);
  return (
    <div
      role="group"
      aria-label="Customize your Dashboard"
      // Room at its right for the calendar's button, which is over it once the page is scrolled.
      className="search-sticky sticky top-16 z-30 border border-border/60 rounded-2xl pl-3 pr-12 py-2"
    >
      <Popover.Root open={adding !== null} onOpenChange={(v) => !v && onAdding(null)}>
        <Popover.Anchor asChild>
          <div className="flex items-center gap-1.5 flex-wrap" data-dash-bar>
            <button type="button" autoFocus onClick={() => open("pane")} aria-haspopup="dialog" aria-expanded={adding === "pane"} className={`${CHIP} ${QUIET}`}>
              <Plus size={12} weight="bold" aria-hidden /> Add a card
            </button>
            <button type="button" onClick={() => open("note")} aria-haspopup="dialog" aria-expanded={adding === "note"} className={`${CHIP} ${QUIET}`}>
              <NotePencil size={12} weight="bold" aria-hidden /> Add a note
            </button>
            <button type="button" disabled={!canUndo} onClick={onUndo} className={`${CHIP} ${QUIET} disabled:opacity-40 disabled:cursor-default`}>
              <ArrowCounterClockwise size={12} weight="bold" aria-hidden /> Undo
            </button>
            <button type="button" disabled={standard} onClick={onStandard} title="Every card back as the site sets it out; what you placed is taken off" className={`${CHIP} ${QUIET} disabled:opacity-40 disabled:cursor-default`}>
              Standard layout
            </button>
            {/* How long it lasts is said to a visitor on a phone too, on a line of its own. */}
            <p className={`text-[10px] font-sans leading-snug ml-auto ${!kept ? "text-destructive" : visitor ? "text-muted-foreground max-md:order-last max-md:w-full max-md:ml-0" : "hidden md:block text-muted-foreground"}`}>
              {!kept ? (
                "This browser would not save the change: it lasts until you leave the page."
              ) : !visitor ? (
                "Drag a card by its name, and its edges to resize it. Each change is saved in this browser, for your account."
              ) : (
                <>
                  Drag a card by its name, and its edges to resize it. It lasts until you close this tab.{" "}
                  {onSignIn && (
                    <button type="button" onClick={onSignIn} className="font-semibold text-foreground underline underline-offset-2 cursor-pointer">
                      Sign in to keep it
                    </button>
                  )}
                </>
              )}
            </p>
            <button type="button" onClick={onDone} className={`${CHIP} chip-selected max-md:ml-auto`}>
              <Check size={12} weight="bold" aria-hidden /> Done
            </button>
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            align="start"
            sideOffset={12}
            collisionPadding={12}
            aria-label="Add to your Dashboard"
            // The bar's own buttons open and close it: they are not "elsewhere".
            onInteractOutside={(e) => (e.target as HTMLElement | null)?.closest?.("[data-dash-bar]") && e.preventDefault()}
            // Never taller than the room under the bar: the list in it gives way.
            className={`${PANEL} w-[34rem] flex flex-col max-h-[var(--radix-popover-content-available-height)]`}
          >
            {adding && <AddList first={adding} blocks={blocks} notes={notes} notesPending={notesPending} notesError={notesError} onAdd={onAdd} onClose={() => onAdding(null)} />}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

function AddList({
  first,
  blocks,
  notes,
  notesPending,
  notesError,
  onAdd,
  onClose,
}: {
  first: "pane" | "note";
  blocks: Block[];
  notes: Note[];
  notesPending: boolean;
  notesError: string | null;
  onAdd: (b: Block, name: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>(first);
  const [q, setQ] = useState("");
  const here = useMemo(() => new Set(blocks.map((b) => b.id)), [blocks]);
  const placed = blocks.filter((b) => b.kind !== "section").length;
  const full = placed >= MOST_PLACED;
  const page = useRows(tab);
  // The first list is of every page, and a name typed there is looked for on them all.
  const wide = tab === "pane" && q.trim().length > 1;
  const every = useEvery(wide);
  const rows: Row[] = useMemo(() => {
    const all =
      tab === NOTES
        ? notes.map((n) => row(placedBlock("note", n.id), n.title || n.content.slice(0, 60) || "Untitled note", n.entityName ?? "", null, n.content))
        : tab === OWN
          ? SECTIONS.map((s) => row(sectionBlock(s.ref), s.name, "", null))
          : (every ?? page ?? []);
    return found(all, q);
  }, [tab, notes, page, every, q]);
  // In the order of the site's menu, then the reader's notes and the Dashboard's own cards.
  const TABS: [Tab, string][] = [...SOURCES.map((s): [Tab, string] => [s.id, s.label]), [NOTES, "Notes"], [OWN, "Dashboard cards"]];
  const about = SOURCES.find((s) => s.id === tab)?.note;
  return (
    <div className="flex flex-col gap-2.5 min-h-0">
      <div className="flex items-start gap-2 shrink-0">
        <div role="group" aria-label="What to add" className="flex flex-wrap gap-1.5 flex-1">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id);
                setQ("");
              }}
              className={`${CHIP} ${tab === id ? "chip-selected" : QUIET}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" title="Close" className={ICON}>
          <X size={13} weight="bold" aria-hidden />
        </button>
      </div>
      {tab === NOTES && <NewNote full={full} onAdd={onAdd} />}
      {about && <p className="text-[10px] font-sans text-muted-foreground leading-snug -mb-1">{about}</p>}
      {(tab !== NOTES || notes.length > 0) && tab !== OWN && (
        <label className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
          <MagnifyingGlass size={12} className="text-muted-foreground shrink-0" aria-hidden />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === NOTES ? "Search your saved notes" : "Search by name"}
            aria-label={tab === NOTES ? "Search your saved notes" : "Search by name"}
            className="flex-1 min-w-0 bg-transparent text-[11px] font-medium font-sans text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>
      )}
      {full && tab !== OWN && <p className="text-[11px] font-sans text-foreground leading-snug">Your Dashboard holds up to {MOST_PLACED} cards of your own. Take one off to add another.</p>}
      <ul className="min-h-0 max-h-[min(22rem,48vh)] overflow-y-auto -mx-1 px-1" aria-label={TABS.find(([id]) => id === tab)![1]}>
        {rows.slice(0, SHOWN).map((r) => {
          const on = here.has(r.b.id);
          const cant = !on && full && r.b.kind !== "section";
          const Mark = ICONS[r.b.kind];
          return (
            <li key={r.b.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                // Kept in the reach of the keyboard once pressed, and said to be on the page.
                aria-disabled={on || cant}
                onClick={() => !on && !cant && onAdd(r.b, r.b.kind === "note" ? r.name : blockName(r.b))}
                className={`w-full flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${on || cant ? "cursor-default" : "cursor-pointer hover:bg-muted/60"} ${cant ? "opacity-40" : ""}`}
              >
                {r.flag ? (
                  <img src={r.flag} alt="" aria-hidden loading="lazy" className="w-7 h-5 rounded-sm object-cover border border-border/60 shrink-0" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                ) : Mark ? (
                  <Mark size={14} weight="fill" className="w-7 shrink-0 text-muted-foreground" aria-hidden />
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold font-sans text-foreground">{r.name}</span>
                  {r.sub && <span className="block truncate text-[10px] font-sans text-muted-foreground">{r.sub}</span>}
                </span>
                <span className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-sans ${on ? "text-muted-foreground" : "text-foreground font-semibold"}`}>
                  {on ? (
                    <>
                      <Check size={11} weight="bold" aria-hidden /> On your page
                    </>
                  ) : (
                    <>
                      <Plus size={11} weight="bold" aria-hidden /> Add
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* What is not in the list, said as it changes: that it is being read, or that there is more of it. */}
      <p role="status" className="text-[11px] font-sans text-muted-foreground leading-snug empty:hidden">
        {wide && !every
          ? "Looking through every page…"
          : rows.length > SHOWN
          ? `The first ${SHOWN} of ${rows.length.toLocaleString("en-US")}. ${q.trim() ? "Type more of the name to find the rest." : "Type a name to find the rest."}`
          : rows.length
            ? ""
            : tab === NOTES
              ? notesError
                ? "Your notes could not be read. Try again in a moment."
                : notesPending
                  ? "Reading your notes…"
                  : q
                    ? "No note matches."
                    : "You have no saved notes yet."
              : page === undefined && tab !== OWN
                ? "Reading the list…"
                : page === null
                  ? "The list could not be read. Choose another, and this one again in a moment."
                  : "Nothing by that name."}
      </p>
    </div>
  );
}

/** A note written here is saved with the reader's others, and its card placed. */
function NewNote({ full, onAdd }: { full: boolean; onAdd: (b: Block, name: string) => void }) {
  const { create, mode } = useNoteActions();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || full) return;
    if (!title.trim() && !content.trim()) {
      setSaid({ ok: false, text: "Write something first." });
      return;
    }
    setSaving(true);
    const r = await create({ title, content, links: [] });
    setSaving(false);
    if (!r.ok || !r.id) {
      setSaid({ ok: false, text: r.message ?? "The note could not be saved." });
      return;
    }
    onAdd(placedBlock("note", r.id), title.trim() || "Your note");
    setTitle("");
    setContent("");
    setSaid({ ok: true, text: "Saved to your notes and placed on your page." });
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-1.5">
      <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.NOTE_TITLE} placeholder="Name of the note" aria-label="Name of the note" className={`${FIELD} font-semibold`} />
      <textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={LIMITS.NOTE_CONTENT} rows={3} placeholder="Write your note here…" aria-label="Write your note" className={`${FIELD} resize-y`} />
      <div className="flex items-center gap-2 flex-wrap">
        <button type="submit" disabled={saving || full} className={`${CHIP} chip-selected disabled:opacity-40 disabled:cursor-default`}>
          {saving ? "Saving…" : "Save and place"}
        </button>
        <p role="status" className={`text-[10px] font-sans leading-snug ${said && !said.ok ? "text-destructive" : "text-muted-foreground"}`}>
          {said?.text ?? (mode === "account" ? "Links, images and a recording are added with the pencil on its card." : "Kept in this browser. Links and images are added with the pencil on its card.")}
        </p>
      </div>
    </form>
  );
}
