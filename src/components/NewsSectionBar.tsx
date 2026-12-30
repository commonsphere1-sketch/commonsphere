import { useMemo, useState, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import { FilterBar } from "./FilterBar";
import { StyledSelect } from "./StyledSelect";
import { CategoryMark } from "./NewsCustomize";
import { CONDITION_GROUPS, conditionOf, isCondition, type ConditionId } from "../lib/newsConditions";
import { fits, type Subject } from "../lib/newsCategories";
import type { Headline } from "../lib/headlineBasics";

/**
 * The bar each section of the News page has under its heading, as asked, all in one shape: what the section is set out by - a
 * place, a region, a banner - then the subject, how far back, and words to look for. It sticks under the site's header only while
 * its own section is in view. The place and the days are the page's, the same in every bar; the rest is the section's own.
 */

/* The bar's drop-downs are black with white writing, as asked: each says what is on show, as the button picked in the other pages'
   bars does ("World"), and looks as that one does. The icons in their lists keep their colours. */
const PILL = "!text-[11px] font-medium px-3 py-1 rounded-full border whitespace-nowrap";
export const PICK = `${PILL} chip-selected !text-background`;

export const DAY_OPTIONS = [
  { value: "1", label: "The last day" },
  { value: "2", label: "The last two days" },
  { value: "7", label: "The last week" },
];
export const DAYS = 2;
/** Where a section stands once it is brought back to its start: under the site's header. */
export const SECTION_TOP = 80;
const fmt = (n: number) => n.toLocaleString("en-US");

export type Narrow = { subject: Subject; setSubject: (s: Subject) => void; q: string; setQ: (q: string) => void };

/** A section's own subject and words. A subject the reader has since turned off (`off`) no longer narrows it. */
export function useNarrow(off?: Set<string>) {
  const [asked, setSubject] = useState<Subject>("all");
  const [q, setQ] = useState("");
  const subject: Subject = off?.has(`condition:${asked}`) ? "all" : asked;
  const on = subject !== "all" || q.trim() !== "";
  const keep = useMemo(() => fits(subject, q), [subject, q]);
  const clear = () => {
    setSubject("all");
    setQ("");
  };
  return { subject, setSubject, q, setQ, on, keep, clear };
}

export function SectionBar({
  label,
  lead,
  rows,
  narrow,
  days,
  setDays,
  off,
  changed,
  onClear,
  className = "",
}: {
  /** Names the bar for a screen reader: "Which regions' headlines are shown". */
  label: string;
  /** What the section is set out by: its own drop-down. */
  lead?: ReactNode;
  /** The headlines the subjects are counted among; without them, the subjects go uncounted. */
  rows?: Headline[];
  narrow: Narrow;
  /** How far back; none where the section is of no days. */
  days?: number;
  setDays?: (n: number) => void;
  /** The categories the reader has turned off, left out of the lists. */
  off?: Set<string>;
  /** Whether anything is picked, for "Clear" to stand there. */
  changed: boolean;
  onClear: () => void;
  className?: string;
}) {
  const { subject, setSubject, q, setQ } = narrow;
  const count = useMemo(() => {
    if (!rows) return null;
    const m = new Map<ConditionId, number>();
    for (const h of rows) m.set(conditionOf(h), (m.get(conditionOf(h)) ?? 0) + 1);
    return m;
  }, [rows]);
  return (
    <FilterBar label={label} className={`over-pictures mb-3 ${className}`} search={{ value: q, onChange: setQ, placeholder: "Filter by word or outlet…" }}>
      {lead}
      <StyledSelect
        value={subject}
        onValueChange={(v) => setSubject(isCondition(v) ? v : "all")}
        options={[{ value: "all", label: rows ? `Every subject · ${fmt(rows.length)}` : "Every subject" }]}
        groups={CONDITION_GROUPS.map((g) => ({
          label: g.label,
          options: g.items
            .filter((c) => !off?.has(`condition:${c.id}`))
            .map((c) => ({ value: c.id, label: count ? `${c.label} · ${fmt(count.get(c.id) ?? 0)}` : c.label, icon: <CategoryMark label={c.label} /> })),
        })).filter((g) => g.options.length > 0)}
        ariaLabel="Subject"
        triggerClassName={PICK}
      />
      {days !== undefined && setDays && (
        <StyledSelect value={String(days)} onValueChange={(v) => setDays(Number(v))} options={DAY_OPTIONS} ariaLabel="How far back" triggerClassName={PICK} />
      )}
      {changed && (
        <button type="button" onClick={onClear} className={`inline-flex items-center gap-1 cursor-pointer font-sans transition-colors border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 ${PILL}`}>
          <X size={10} weight="bold" aria-hidden /> Clear
        </button>
      )}
    </FilterBar>
  );
}

/** What a section says when nothing in it is about what was picked. */
export function NoneFit({ onClear }: { onClear: () => void }) {
  return (
    <p role="status" className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-[11px] font-sans text-muted-foreground">
      No headline here is about what you picked.{" "}
      <button type="button" onClick={onClear} className="font-semibold text-foreground underline cursor-pointer">
        Clear
      </button>
    </p>
  );
}
