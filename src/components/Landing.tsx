import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/** How far down the screen a section is brought to: below the header and a page's sticky bar. */
const TOP = 128;
/** How long it is held there while what stands above it is still being read in. */
const HELD = 6000;

/** Brings what follows the mark to the top, and keeps it there as the page over it fills, until the reader moves the page. */
function landAt(mark: HTMLElement) {
  const hold = () => {
    const el = mark.nextElementSibling ?? mark.parentElement;
    if (!el) return;
    const off = el.getBoundingClientRect().top - TOP;
    if (Math.abs(off) > 2) window.scrollBy({ top: off, behavior: "instant" });
  };
  hold();
  const size = new ResizeObserver(hold);
  size.observe(document.body);
  const moves = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
  const done = () => {
    size.disconnect();
    window.clearTimeout(timer);
    for (const m of moves) window.removeEventListener(m, done, true);
  };
  const timer = window.setTimeout(done, HELD);
  for (const m of moves) window.addEventListener(m, done, { capture: true, passive: true });
  return done;
}

/**
 * Where a link to one section of a page lands (?section=calculator), as the header's search makes them: set just before the
 * section. Nothing is drawn, and nothing is there at all unless the address asks for it. The address is tidied once landed.
 */
export function Landing({ id }: { id: string }) {
  const { search, key } = useLocation();
  const wanted = search.includes("section=") && new URLSearchParams(search).get("section") === id;
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!wanted || !mark.current) return;
    // A section in two parts under one name is landed on at its first.
    if (document.querySelector("[data-landing]") !== mark.current) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("section");
    window.history.replaceState(window.history.state, "", url);
    return landAt(mark.current);
  }, [wanted, key]);
  return wanted ? <span ref={mark} hidden data-landing={id} /> : null;
}
