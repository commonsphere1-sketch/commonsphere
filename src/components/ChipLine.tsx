/**
 * One line of chips, and the rest of them in a drop-down at its end, as asked: as many chips as there is room for, and never
 * a second row. The one chosen is always in sight: where it is in the drop-down, the drop-down's button takes its name.
 *
 * The History page's kinds of event and the Policy page's areas are chosen with it.
 */
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { StyledSelect } from "./StyledSelect";

const CHIP = "px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer inline-flex items-center gap-1.5";
/** A chip's look: black with white writing when it is the one chosen. */
export const chipLook = (on: boolean) => `${CHIP} shrink-0 whitespace-nowrap disabled:opacity-40 disabled:cursor-default ${on ? "chip-selected" : "border-border text-muted-foreground hover:text-foreground"}`;
/** The caret of a drop-down's button and the space before it, over a chip of the same words. */
const CARET = 16;

/**
 * How many of a row's chips there is room for on its one line, with the list of the others at its end. Measured on copies of
 * them all, not seen, the last of them the list's own button: so that it is known however few are shown. `picked` is the place
 * in the row of the one chosen, whose name the list's button takes when it is not among those shown.
 */
function useOneLine(count: number, picked: number) {
  const row = useRef<HTMLDivElement>(null);
  const copies = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(count);
  useLayoutEffect(() => {
    const el = row.current;
    const all = copies.current;
    if (!el || !all) return;
    const measure = () => {
      const widths = [...all.children].map((c) => c.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(all).columnGap) || 0;
      const room = el.getBoundingClientRect().width + 0.5;
      const first = (n: number) => widths.slice(0, n).reduce((sum, w) => sum + w + gap, 0);
      const beside = (button: number) => {
        let n = count - 1;
        while (n > 0 && first(n) + button > room) n--;
        return n;
      };
      if (first(count) - gap <= room) return setFit(count);
      const n = beside(widths[count]);
      setFit(picked >= n ? beside(widths[picked] + CARET) : n);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(all);
    return () => ro.disconnect();
  }, [count, picked]);
  return { row, copies, fit };
}

export type LineChip<K extends string> = { k: K; label: string; icon?: ReactNode; /** How many there are of it, small after its name. */ n?: number; disabled?: boolean };

export function ChipLine<K extends string>({ items, value, onPick, label, noun = "", className = "" }: {
  items: LineChip<K>[];
  /** The one chosen; none where it names no chip. */
  value: K | null;
  onPick: (k: K) => void;
  /** What the chips choose, for a screen reader. */
  label: string;
  /** What the chips are, for the drop-down's button on a screen with no room for any beside it: "areas". */
  noun?: string;
  className?: string;
}) {
  const { row, copies, fit } = useOneLine(items.length, items.findIndex((o) => o.k === value));
  const rest = items.slice(fit);
  const picked = rest.find((o) => o.k === value);
  const face = (o: LineChip<K>) => (
    <>
      {o.icon}
      {o.label}
      {o.n !== undefined && <span className="font-mono text-[10px] opacity-75">{o.n}</span>}
    </>
  );
  return (
    <div ref={row} className={`relative flex items-center gap-1.5 min-w-0 ${className}`} role="group" aria-label={label}>
      {items.slice(0, fit).map((o) => (
        <button key={o.k} type="button" onClick={() => onPick(o.k)} aria-pressed={value === o.k} disabled={o.disabled} className={chipLook(value === o.k)}>
          {face(o)}
        </button>
      ))}
      {rest.length > 0 && (
        <StyledSelect
          value={picked?.k ?? ""}
          onValueChange={(v) => v && onPick(v as K)}
          options={rest.map((o) => ({ value: o.k, label: o.label, icon: o.icon, count: o.n, disabled: o.disabled }))}
          placeholder={fit === 0 && noun ? `${rest.length} ${noun}` : `${rest.length} more`}
          ariaLabel={picked ? `${label}, more: ${picked.label}` : `${label}, more`}
          triggerClassName={`!text-[11px] font-medium px-3 py-1 rounded-full border shrink-0 whitespace-nowrap ${picked ? "chip-selected !text-background" : "border-border"}`}
        />
      )}
      <div className="absolute inset-x-0 top-0 h-0 overflow-hidden invisible" aria-hidden>
        <div ref={copies} className="flex w-max gap-1.5">
          {items.map((o) => (
            <span key={o.k} className={chipLook(false)}>
              {face(o)}
            </span>
          ))}
          <span className={chipLook(false)}>
            {items.length} more
            <CaretDown size={10} weight="bold" />
          </span>
        </div>
      </div>
    </div>
  );
}
