/** A row that moves left and right, with an arrow at each end while it is longer than its room; a finger or its scrollbar moves it too. */
import type { ReactNode } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import type { useSideways } from "../lib/useSideways";

export function Sideways({ of, label, top, ways = ["Earlier", "Later"], children }: {
  of: ReturnType<typeof useSideways>;
  label: string;
  /** The arrows level with a line at the row's top, not with its middle. */
  top?: boolean;
  /** What lies to its left and to its right. */
  ways?: [string, string];
  children: ReactNode;
}) {
  const longer = of.left || of.right;
  const arrow = (by: 1 | -1, on: boolean) => (
    <button
      type="button"
      onClick={() => of.step(by)}
      disabled={!on}
      aria-label={ways[by < 0 ? 0 : 1]}
      title={ways[by < 0 ? 0 : 1]}
      className="hidden sm:flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
    >
      {by < 0 ? <CaretLeft size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
    </button>
  );
  return (
    <div className={`flex gap-2 min-w-0 ${top ? "items-start" : "items-center"}`}>
      {longer && arrow(-1, of.left)}
      <div ref={of.ref} role="group" aria-label={label} className="overflow-x-auto snap-x flex-1 min-w-0 pb-2">
        {children}
      </div>
      {longer && arrow(1, of.right)}
    </div>
  );
}
