import { useEffect } from "react";
import { useNotesStore } from "../lib/notesStore";
import { FIGURE_KIND, anchorOf, setFigureNotes, type FigureNote } from "../lib/figureNotes";

/**
 * The reader's notes on figures, handed to lib/figureNotes.ts, which marks each figure and shows its note under the
 * pointer. Read where the notes are kept - the account, or this browser - and again whenever one is saved, edited or
 * deleted. Draws nothing itself; mounted once, with the notes popup (DashboardLayout).
 */
export function FigureNotes() {
  const { notes } = useNotesStore();
  useEffect(() => {
    setFigureNotes(
      notes.flatMap((n): FigureNote[] => {
        if (n.entityType !== FIGURE_KIND) return [];
        const anchor = n.links.map(anchorOf).find((a) => a !== null);
        return anchor ? [{ id: n.id, title: n.title, content: n.content, anchor }] : [];
      }),
    );
  }, [notes]);
  useEffect(() => () => setFigureNotes([]), []);
  return null;
}
