import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Keeps a section where it stands on the screen when what is picked for it changes the length of the page above it, or its own:
 * a region picked on the History page, a place or a subject in one of the News page's bars. One read far down is brought back
 * to its start, `start` pixels down. A reader who moves the page meanwhile has their way.
 *
 * `within`: "section" holds it only for what is pressed in the section, or in a list it opened; "page" for a press anywhere, as
 * long as the section starts in the upper part of the screen. `tall`: kept a screen tall while its new content loads, or the
 * page is too short for it to stay.
 */
export function useStayPut(
  root: RefObject<HTMLElement | null>,
  picked: string,
  { start, within = "section", tall = false, on = true }: { start: number; within?: "section" | "page"; tall?: boolean; on?: boolean },
) {
  // Where the section stood as the reader last pressed something; null where that was not for this section.
  const pressedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!on) return;
    const note = (e: Event) => {
      const el = root.current;
      const at = e.target instanceof Element ? e.target : null;
      if (!el) return;
      if (within === "section" && !(at && el.contains(at))) {
        // A drop-down's list is drawn outside the section it belongs to.
        const listed = !!at?.closest('[role="listbox"], [data-radix-popper-content-wrapper]');
        if (!listed) pressedAt.current = null;
        if (pressedAt.current === null) return;
      }
      pressedAt.current = el.getBoundingClientRect().top;
    };
    const presses = ["pointerdown", "click", "keydown"] as const;
    for (const p of presses) window.addEventListener(p, note, true);
    return () => {
      for (const p of presses) window.removeEventListener(p, note, true);
    };
  }, [root, on, within]);

  const was = useRef(picked);
  const settings = useRef({ start, within, tall, on });
  settings.current = { start, within, tall, on };
  useLayoutEffect(() => {
    if (was.current === picked) return;
    was.current = picked;
    const now = settings.current;
    const from = pressedAt.current;
    const el = root.current;
    if (!now.on || !el || from === null || (now.within === "page" && from > window.innerHeight * 0.6)) return;
    const stay = Math.max(from, now.start);
    if (now.tall) el.style.minHeight = "100vh";
    const hold = () => {
      const off = el.getBoundingClientRect().top - stay;
      if (Math.abs(off) > 1) window.scrollBy({ top: off, behavior: "instant" });
    };
    hold();
    const ro = new ResizeObserver(hold);
    ro.observe(document.body);
    const moves = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
    const done = () => {
      ro.disconnect();
      window.clearTimeout(timer);
      if (now.tall) el.style.minHeight = "";
      for (const m of moves) window.removeEventListener(m, done);
    };
    const timer = window.setTimeout(done, 5000);
    for (const m of moves) window.addEventListener(m, done, { passive: true });
    return done;
  }, [root, picked]);
}
