/**
 * The current status of a place, as asked: the first thing a reader finds on picking a country, a state, an economy or the
 * world - one row to a subject, each with the latest that is published, its date, its publisher and which way it moved. A
 * row pressed opens to the rest that is known on it, every fact linked to where it can be checked.
 *
 * It is a drop-down, as asked: shut until its head is pressed, wherever it stands. Shut, its head still carries the gravest
 * warnings in force, so that closing it hides no danger.
 *
 * What is gathered, from where and in what order is lib/placeStatus.ts; this only sets it out. The rows are the site's list
 * rows: lines between them, lit when pointed at, tinted while open.
 */
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowSquareOut, ArrowUp, Broadcast, Buildings, CaretDown, ChartLineUp, CloudSun, Coins, Equals, Gavel, Lightning, Newspaper, Scales, ShieldCheck, Tag, TrendUp, Truck, Users } from "@phosphor-icons/react";
import { useTokens, type Tokens } from "../lib/cardTokens";
import { ROW_GLOW } from "../lib/rowGlow";
import type { Fact, StatusOf, StatusRow, SubjectId, Trend } from "../lib/placeStatus";
import { usePlaceStatus } from "../lib/usePlaceStatus";
import { ChartNote } from "./ModalCharts";
import { SourceLink } from "./SourceLink";

/** Each subject: its name, its mark, and the colour its row is lit in. */
const SUBJECT: Record<SubjectId, { name: string; icon: ReactNode; ink: string }> = {
  safety: { name: "Safety", icon: <ShieldCheck />, ink: "#e11d48" },
  politics: { name: "Politics", icon: <Buildings />, ink: "#6366f1" },
  law: { name: "Law", icon: <Gavel />, ink: "#0ea5e9" },
  economy: { name: "Economy", icon: <ChartLineUp />, ink: "#10b981" },
  people: { name: "People", icon: <Users />, ink: "#f59e0b" },
  climate: { name: "Climate", icon: <CloudSun />, ink: "#14b8a6" },
  news: { name: "In the News", icon: <Newspaper />, ink: "#a855f7" },
  growth: { name: "Growth", icon: <TrendUp />, ink: "#10b981" },
  prices: { name: "Prices", icon: <Tag />, ink: "#f59e0b" },
  jobs: { name: "Jobs", icon: <Users />, ink: "#6366f1" },
  finances: { name: "Public Finances", icon: <Scales />, ink: "#0ea5e9" },
  trade: { name: "Trade", icon: <Truck />, ink: "#14b8a6" },
  currency: { name: "Currency", icon: <Coins />, ink: "#eab308" },
  energy: { name: "Energy Prices", icon: <Lightning />, ink: "#f97316" },
};
/** A body's four steps, as its notices are coloured everywhere on the site. */
const LEVEL = ["#16a34a", "#d97706", "#ea580c", "#e11d48"];
const BETTER = "#16a34a";
const WORSE = "#e11d48";

function Moved({ trend, t }: { trend: Trend; t: Tokens }) {
  const Arrow = trend.dir === "up" ? ArrowUp : trend.dir === "down" ? ArrowDown : Equals;
  const color = trend.good === null ? t.mutedText : t.ink(trend.good ? BETTER : WORSE);
  return (
    <span className="inline-flex items-start gap-1 text-[10px] font-mono leading-snug" style={{ color }}>
      <Arrow size={10} weight="bold" className="shrink-0 mt-[2px]" aria-hidden />
      <span>{trend.said}</span>
    </span>
  );
}

/** A fact's date and publisher; whose it is, where it is the country's; and that nothing newer is out, where it is old. */
const dated = (f: Fact) => `${f.when}${f.old ? ", the latest published" : ""} · ${f.by}`;

function Whose({ f }: { f: Fact }) {
  return f.whose ? <span className="inline-block text-[9px] font-sans font-semibold px-1.5 py-px mr-1.5 rounded-full border border-border text-muted-foreground align-[1px]">For the {f.whose}</span> : null;
}

function FactLine({ f, t }: { f: Fact; t: Tokens }) {
  return (
    <li className="py-2" style={{ borderTop: `1px solid ${t.gridLine}` }}>
      <p className="text-[12px] font-sans text-foreground leading-snug">
        <Whose f={f} /> {f.text}
      </p>
      <div className="mt-1 flex flex-wrap items-start gap-x-3 gap-y-0.5">
        <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-[10px] font-mono leading-snug text-muted-foreground hover:text-foreground hover:underline underline-offset-2">
          <span>{dated(f)}</span>
          <ArrowSquareOut size={10} className="shrink-0 mt-[2px]" aria-hidden />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        {f.trend && <Moved trend={f.trend} t={t} />}
      </div>
    </li>
  );
}

function Row({ row, first, t, Sub }: { row: StatusRow; first: boolean; t: Tokens; /** The heading its name is: one step under the section's own. */ Sub: "h3" | "h4" }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const s = SUBJECT[row.id];
  const [lead, ...rest] = row.facts;
  // The gravest warning in the subject, told on its row even where another fact opens it.
  const badge = row.facts.filter((f) => f.badge && f.level).sort((a, b) => b.level! - a.level!)[0];
  const mark = (
    <span className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border border-border bg-muted text-muted-foreground [&_svg]:w-[13px] [&_svg]:h-[13px]" aria-hidden>
      {s.icon}
    </span>
  );
  const line: CSSProperties = first ? {} : { borderTop: `1px solid ${t.gridLine}` };
  if (!lead)
    return (
      <li style={line} className="flex gap-3 px-2 py-2.5">
        {mark}
        <div className="min-w-0">
          <Sub className="text-[11px] font-bold font-sans text-foreground">{s.name}</Sub>
          <p className="text-[11px] font-sans text-muted-foreground leading-relaxed mt-0.5">{row.none}</p>
        </div>
      </li>
    );
  return (
    <li style={line} className="py-0.5">
      <Sub>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={id}
          className={`w-full text-left flex gap-3 px-2 py-2 rounded-[0.5rem] cursor-pointer ${ROW_GLOW}`}
          style={{ "--row": s.ink, ...(open ? { background: `color-mix(in srgb, ${s.ink} 8%, transparent)` } : {}) } as CSSProperties}
        >
          {mark}
          <span className="flex-1 min-w-0 block">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="text-[11px] font-bold font-sans text-foreground">{s.name}</span>
              {badge && (
                <span className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold" style={{ color: t.ink(LEVEL[badge.level! - 1]) }}>
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: LEVEL[badge.level! - 1] }} aria-hidden />
                  {badge.badge}
                </span>
              )}
            </span>
            {/* Underlined, as asked. */}
            <span className={`block text-[13px] font-sans font-normal text-foreground leading-snug mt-0.5 underline underline-offset-[3px] decoration-1 decoration-foreground/60 ${open ? "" : "line-clamp-2"}`}>
              <Whose f={lead} /> {lead.text}
            </span>
            <span className="mt-1 flex flex-wrap items-start gap-x-3 gap-y-0.5 font-normal">
              <span className="text-[10px] font-mono leading-snug text-muted-foreground">{dated(lead)}</span>
              {lead.trend && <Moved trend={lead.trend} t={t} />}
            </span>
          </span>
          <span className="shrink-0 flex items-center gap-1.5 self-start pt-1">
            {rest.length > 0 && (
              <span className="text-[10px] font-mono text-muted-foreground">
                +{rest.length}
                <span className="sr-only"> more</span>
              </span>
            )}
            <CaretDown size={11} className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </span>
        </button>
      </Sub>
      {open && (
        <div id={id} className="pl-11 pr-2 pt-1 pb-2">
          <a href={lead.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-foreground hover:underline underline-offset-2 mb-2">
            Where this is published <ArrowSquareOut size={11} aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          {rest.length > 0 && (
            <ul>
              {rest.map((f) => (
                <FactLine key={f.id} f={f} t={t} />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export function CurrentStatus({
  of,
  name,
  within,
  card = false,
  anchor = true,
  rows: expected = 7,
  className = "",
}: {
  of: StatusOf;
  /** The place, as a sentence has it: "Sudan", "the United States", "the world". */
  name: string;
  /** The smaller place picked, where the site gathers no status for it alone and this is that of the one around it. */
  within?: string;
  /** Whether it stands on a page as a card, or in a window as one of its panels. */
  card?: boolean;
  /** Whether it is the page's one, that the page's bar goes to: not on a Dashboard, which can hold several. */
  anchor?: boolean;
  /** How many rows are coming: the room kept for them while they are gathered. */
  rows?: number;
  className?: string;
}) {
  const t = useTokens();
  const got = usePlaceStatus(of);
  const Heading = card ? "h2" : "h3";
  const [open, setOpen] = useState(false);
  const body = useId();
  // The two gravest warnings of the third step or the fourth, each said once.
  const grave = (got?.rows ?? [])
    .flatMap((r) => r.facts)
    .filter((f) => f.badge && (f.level ?? 0) >= 3)
    .sort((a, b) => b.level! - a.level!)
    .filter((f, i, all) => all.findIndex((x) => x.badge === f.badge) === i)
    .slice(0, 2);
  return (
    <section
      id={card && anchor ? "current-status" : undefined}
      aria-label={`Current status of ${name}`}
      className={`${card ? "rounded-2xl p-5 scroll-mt-36" : "modal-tile rounded-lg p-4"} ${className}`}
      style={card ? { background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow } : undefined}
    >
      {/* The whole head is pressed: the button's reach is stretched over it. */}
      <div className={`flex items-start gap-2 p-2 -m-2 rounded-[0.5rem] ${ROW_GLOW}`} style={{ "--row": "#0ea5e9", position: "relative" } as CSSProperties}>
        <div className={card ? "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-muted/60 text-foreground" : "p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0"}>
          <Broadcast size={13} weight="bold" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <Heading className={card ? "text-base font-bold font-sans" : "text-xs font-bold font-sans text-foreground uppercase tracking-widest"} style={card ? { color: t.headText } : undefined}>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-controls={body}
                className={`text-left cursor-pointer after:absolute after:inset-0 after:rounded-[0.5rem] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-current ${card ? "" : "uppercase tracking-widest"}`}
              >
                Current Status
              </button>
            </Heading>
            {!open &&
              grave.map((f) => (
                <span key={f.badge} className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold" style={{ color: t.ink(LEVEL[f.level! - 1]) }}>
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: LEVEL[f.level! - 1] }} aria-hidden />
                  {f.badge}
                </span>
              ))}
          </div>
          <p className="text-[10px] text-muted-foreground font-sans mt-0.5">The latest published on {name}, subject by subject{open ? " · open a row for the rest and its sources" : ""}</p>
        </div>
        <CaretDown size={13} className={`shrink-0 mt-1.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </div>
      {within && (
        <p className="text-[11px] font-sans text-muted-foreground leading-relaxed mt-3">
          The site does not gather a status for {within} on its own yet: this is for {name}, which it is part of.
        </p>
      )}
      {open && (
        <div id={body} className="mt-3">
          {got ? (
            <ul>
              {got.rows.map((r, i) => (
                <Row key={r.id} row={r} first={i === 0} t={t} Sub={card ? "h3" : "h4"} />
              ))}
            </ul>
          ) : (
            <div role="status">
              <span className="sr-only">Gathering what is published on {name}…</span>
              {Array.from({ length: expected }, (_, i) => (
                <div key={i} aria-hidden className="h-[4.5rem] flex gap-3 px-2 py-2.5" style={i ? { borderTop: `1px solid ${t.gridLine}` } : undefined}>
                  <div className="w-6 h-6 rounded-md bg-muted animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-2 w-16 rounded bg-muted animate-pulse" />
                    <div className="h-2.5 w-3/4 rounded bg-muted animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {got && (
            <>
              <ChartNote>
                Each line is one publisher&apos;s, with its own date; up or down is against that publisher&apos;s figure before it. Entries and headlines are put under a subject by the words in them, and headlines are counted among the outlets the site reads. The site gives no score and writes no summary.
              </ChartNote>
              <SourceLink sources={got.sources} className="mt-2" />
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default CurrentStatus;
