/**
 * The panels that float beside the page - the notes and the calendar - are not windows that hold the keyboard: the
 * page stays usable while one is open. But each takes the keyboard when it opens, so a screen reader is taken to it and
 * says its name (its button is gone, replaced by the panel, so the keyboard would otherwise be left nowhere), and gives
 * it back when it closes: to what had it before, or, if that is gone, to the button that opens the panel again.
 *
 * They carry `data-floating`, so that an open window (windowKeys.ts) neither hides them nor pulls the keyboard out of
 * them: the notes button is drawn above a window, and could always be pressed there.
 */
import { useEffect, useRef, type RefObject } from "react";

export function usePanelFocus(open: boolean, panel: RefObject<HTMLElement | null>, opener: string) {
  const before = useRef<HTMLElement | null>(null);
  const was = useRef(false);
  useEffect(() => {
    if (open) {
      was.current = true;
      const a = document.activeElement;
      before.current = a instanceof HTMLElement && a !== document.body && !panel.current?.contains(a) ? a : null;
      // Unless something in it has already taken the keyboard.
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    } else if (was.current) {
      was.current = false;
      const back = before.current;
      before.current = null;
      // Only if the keyboard was left nowhere: a click elsewhere that closed it keeps its own.
      if (document.activeElement && document.activeElement !== document.body) return;
      if (back?.isConnected && !back.closest("[inert]")) back.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>(opener)?.focus({ preventScroll: true });
    }
    // `panel` and `opener` are fixed for each panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}
