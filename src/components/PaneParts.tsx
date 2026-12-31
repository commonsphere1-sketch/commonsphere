/**
 * The small pieces the site's lists, detail panes and figure cards are made of: a label, a part of a pane, a figure, a row, a
 * button on, and a chart's tooltip. They were the Dashboard's Data Explorer's, which was taken off as asked; the other pages
 * and windows still use them.
 */
import type { ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { useTokens, type Tokens } from "../lib/cardTokens";
import { ROW_GLOW } from "../lib/rowGlow";
import { figureText } from "./FigureText";

export { useTokens, type Tokens } from "../lib/cardTokens";

export function Label({ t, children, className = "" }: { t: Tokens; children: ReactNode; className?: string }) {
  return (
    <p className={`text-[9px] font-mono uppercase tracking-widest ${className}`} style={{ color: t.mutedText }}>
      {children}
    </p>
  );
}

/** A part of a detail pane that stays together. On a wide window the pane sets its parts side by side, in columns. */
export function Block({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flex flex-col gap-3 min-w-0 ${className}`}>{children}</section>;
}

export function Empty({ t, children }: { t: Tokens; children: ReactNode }) {
  return (
    <div className="px-4 py-8 text-center">
      <p className="text-[11px] font-sans" style={{ color: t.mutedText }}>
        {children}
      </p>
    </div>
  );
}

export function Kpi({ t, label, value, color, sub }: { t: Tokens; label: string; value: string; color: string; sub?: string }) {
  return (
    <div className="rounded-lg px-2.5 py-2" style={{ background: t.tile, border: `1px solid ${t.gridLine}` }}>
      <p className="text-[9px] font-mono" style={{ color: t.mutedText }}>
        {label}
      </p>
      <p className="text-sm font-bold font-mono" style={{ color: t.ink(color) }}>
        {figureText(value)}
      </p>
      {sub && (
        <p className="text-[9px] font-mono" style={{ color: t.mutedText }}>
          {sub}
        </p>
      )}
    </div>
  );
}

export function Row({ t, selected, color, onClick, children }: { t: Tokens; selected: boolean; color: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex items-center gap-2.5 px-4 py-2.5 text-left cursor-pointer ${ROW_GLOW}`}
      // The chosen row keeps its tint; the others have none of their own, so the hover's shows.
      style={{ "--row": color, borderBottom: `1px solid ${t.gridLine}`, ...(selected ? { background: color + (t.isLight ? "12" : "1f") } : {}) } as React.CSSProperties}
    >
      {children}
      <ArrowRight size={10} weight="bold" style={{ color: t.ink(selected ? color : t.mutedText), flexShrink: 0 }} aria-hidden />
    </button>
  );
}

export function GoButton({ color, onClick, children }: { color: string; onClick: () => void; children: ReactNode }) {
  const t = useTokens();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-[11px] font-bold transition-opacity hover:opacity-80 cursor-pointer"
      // Its words in the colour's ink: a yellow or a lime of its own on a pale ground could not be read.
      style={{ background: color + "18", color: t.ink(color), border: `1px solid ${color}25` }}
    >
      {children} <ArrowRight size={11} weight="bold" />
    </button>
  );
}

export function tooltipStyle(t: Tokens) {
  return {
    contentStyle: { background: t.tooltipBg, border: `1px solid ${t.gridLine}`, borderRadius: 8, fontSize: 10, fontFamily: "monospace", color: t.headText },
    labelStyle: { color: t.mutedText },
  };
}
