/**
 * A hover card drawn on the page itself, over everything, at a spot in its own box - so that it is frosted wherever it is,
 * as asked. A place's window is frosted glass, and a browser does not frost glass drawn inside glass: a card drawn in the
 * window let the map's names and dots show through it sharp, which the dark theme made plain.
 *
 * `left` and `top` place it in its box as the card used to be placed (`absolute`), and `shift` turns it about that spot. It
 * follows the box when the page or the window scrolls, and is not drawn while its spot is scrolled out of sight.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function FloatingTip({
  left,
  top,
  shift,
  className,
  role = "status",
  children,
}: {
  left: CSSProperties["left"];
  top: CSSProperties["top"];
  /** How the card sits about its spot: a CSS transform, as `translate(-50%, -100%)`. */
  shift?: string;
  className: string;
  role?: string;
  children: ReactNode;
}) {
  const spot = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = spot.current;
    if (!el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      // Out of sight in anything that scrolls or clips round it - the window's body, a panel - is not drawn.
      for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (!/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) continue;
        const b = e.getBoundingClientRect();
        if (r.left < b.left || r.left > b.right || r.top < b.top || r.top > b.bottom) {
          setAt(null);
          return;
        }
      }
      setAt((p) => (p && p.x === r.left && p.y === r.top ? p : { x: r.left, y: r.top }));
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [left, top]);
  return (
    <>
      <span ref={spot} aria-hidden className="absolute w-0 h-0 pointer-events-none" style={{ left, top }} />
      {at &&
        createPortal(
          <div role={role} className={`fixed z-[150] pointer-events-none ${className}`} style={{ left: at.x, top: at.y, transform: shift }}>
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
