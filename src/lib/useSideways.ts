import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Whether the reader has asked their system for less movement. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A row wider than its room, moved left and right: how much room it has, whether there is more each way, and the means to move it on or to bring a place on it into sight. */
export function useSideways() {
  const ref = useRef<HTMLDivElement>(null);
  const [is, setIs] = useState({ room: 0, left: false, right: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = () => {
      const room = el.clientWidth;
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + room < el.scrollWidth - 1;
      setIs((was) => (was.room === room && was.left === left && was.right === right ? was : { room, left, right }));
    };
    look();
    el.addEventListener("scroll", look, { passive: true });
    const ro = new ResizeObserver(look);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", look);
      ro.disconnect();
    };
  }, []);
  const show = useCallback((from: number, to: number) => {
    const el = ref.current;
    if (!el || (from >= el.scrollLeft && to <= el.scrollLeft + el.clientWidth)) return;
    el.scrollTo({ left: (from + to - el.clientWidth) / 2, behavior: still() ? "auto" : "smooth" });
  }, []);
  const step = useCallback((by: 1 | -1) => ref.current?.scrollBy({ left: by * ref.current.clientWidth * 0.8, behavior: still() ? "auto" : "smooth" }), []);
  return { ref, ...is, show, step };
}
