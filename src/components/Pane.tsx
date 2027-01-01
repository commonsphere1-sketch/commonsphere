/**
 * A page's sections by name, as asked, so that a reader can place any one of them on their Dashboard: the page itself is
 * drawn there with that one section showing, so what they see is the page's own and never a copy of it.
 *
 * On its page a Pane draws what it holds and nothing more, and a link can land on it (?section=<its name>, Landing). On the Dashboard (OnePane) the one named is drawn, and the
 * others and what is the page's alone (PageOnly) are not made at all. The names are listed in lib/dashboardPanes.
 */
import { createContext, useContext, type ReactNode } from "react";
import { Landing } from "./Landing";

const Only = createContext<string | null>(null);

/** The section a page is being drawn for on a Dashboard; null on the page itself. */
export const usePane = () => useContext(Only);

/** A page, drawn for one of its sections. What holds the page together (class "pane-page") leaves no room of its own. */
export function OnePane({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Only.Provider value={id}>
      <div className="one-pane">{children}</div>
    </Only.Provider>
  );
}

/** One section of a page, or a part of one: those with the same name are placed together. */
export function Pane({ id, children }: { id: string; children: ReactNode }) {
  const only = useContext(Only);
  if (only === null)
    return (
      <>
        <Landing id={id} />
        {children}
      </>
    );
  if (only !== id) return null;
  return (
    <Only.Provider value={null}>
      <div className="one-pane-own">{children}</div>
    </Only.Provider>
  );
}

/** What belongs to the page and to none of its sections: its name, its filters, its lists of cards. */
export function PageOnly({ children }: { children: ReactNode }) {
  return useContext(Only) === null ? <>{children}</> : null;
}
