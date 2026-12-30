import { Check } from "@phosphor-icons/react";
import { headlineMark } from "../lib/headlineMarks";
import { CATEGORY_GROUPS } from "../lib/newsCategories";

/**
 * Which categories of news the page shows, as asked: a switch for each region, condition and banner, and one press for all
 * or none of a row. What each does is in lib/newsCategories.ts; the page keeps the choice in this browser.
 */
const SMALL = "text-[10px] font-semibold font-sans text-muted-foreground underline underline-offset-2 hover:text-foreground disabled:no-underline disabled:opacity-40 disabled:cursor-default cursor-pointer";

/** A category's icon, in black and white as the rest of the bar is, as asked. */
export function CategoryMark({ label, on = true }: { label: string; on?: boolean }) {
  const { icon: Mark } = headlineMark(label);
  return (
    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 bg-foreground text-background ${on ? "" : "opacity-40"}`} aria-hidden>
      <Mark size={11} weight="fill" />
    </span>
  );
}

export function NewsCustomize({ id, off, onChange }: { id: string; off: Set<string>; onChange: (off: Set<string>) => void }) {
  const turn = (ids: string[], on: boolean) => {
    const next = new Set(off);
    ids.forEach((x) => (on ? next.delete(x) : next.add(x)));
    onChange(next);
  };
  return (
    <section id={id} aria-label="The news categories you see" className="mb-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-3">
        <p className="flex-1 min-w-[14rem] text-[11px] font-sans text-muted-foreground leading-snug">
          Choose what this page shows. A story stays while what it is about is on, and one of its regions. Your choice is kept in this browser.
        </p>
        <button type="button" onClick={() => onChange(new Set())} disabled={!off.size} className={SMALL}>
          Show everything
        </button>
      </div>
      <div className="space-y-3">
        {CATEGORY_GROUPS.map((g) => {
          const ids = g.items.map((c) => c.id);
          const hidden = ids.filter((x) => off.has(x)).length;
          return (
            <div key={g.label} role="group" aria-label={g.label}>
              <div className="flex items-baseline gap-2.5 pb-1.5">
                <p className="text-xs font-bold font-sans text-foreground">{g.label}</p>
                <span className="text-[10px] font-sans text-muted-foreground">{g.about}</span>
                <span className="ml-auto flex items-center gap-2.5">
                  <button type="button" onClick={() => turn(ids, true)} disabled={!hidden} aria-label={`${g.label}: all`} className={SMALL}>
                    All
                  </button>
                  <button type="button" onClick={() => turn(ids, false)} disabled={hidden === ids.length} aria-label={`${g.label}: none`} className={SMALL}>
                    None
                  </button>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((c) => {
                  const on = !off.has(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => turn([c.id], !on)}
                      className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-1 text-[11px] font-medium font-sans transition-colors cursor-pointer ${
                        on ? "border-foreground/40 text-foreground bg-muted/60 hover:bg-muted" : "border-dashed border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <CategoryMark label={c.label} on={on} />
                      {c.label}
                      <Check size={11} weight="bold" className={on ? "" : "invisible"} aria-hidden />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
