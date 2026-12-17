/**
 * Emoji that mark a heading or a button stay on screen but are not read out: a screen reader says an emoji by its
 * full name ("busts in silhouette, People and society"), before every heading a reader moves through.
 */
import type { ReactNode } from "react";

/** One emoji, with its variation selector and any joined parts ("🏳️‍🌈"). */
const ONE = "\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic})*";
/** The emoji a text opens with, and the space after them. */
const LEAD = new RegExp(`^((?:${ONE}\\s?)+?)\\s+(?=\\S)`, "u");

/** A mark the eye sees and a screen reader passes over. */
export function Mark({ children }: { children: ReactNode }) {
  return <span aria-hidden="true">{children}</span>;
}

/** A title with its opening emoji kept on screen and left out of what is read: "👥 People" is read "People". */
export function quiet(text: ReactNode): ReactNode {
  if (typeof text !== "string") return text;
  const m = LEAD.exec(text);
  if (!m) return text;
  return (
    <>
      <Mark>{m[1].trimEnd()}</Mark> {text.slice(m[0].length)}
    </>
  );
}
