/**
 * History (which was Polls & Elections): the world's, a continent's, a country's or a US state's, on a line with pins to
 * press, from its first societies to today (components/HistoryLine).
 *
 * The bar under the page's head holds the world and its continents, and goes down as far as the events in order, not below
 * them, as asked: the historic accounts have a bar and a list of places of their own. A country or a state is found by its name. Its two
 * other views, the elections and leaders and the example polls, were taken off as asked: the leaders and elections most
 * widely known are on the line. A country's elections, its political timeline and the polls are still cards for a
 * reader's Dashboard (components/ElectionsPlaced, components/PollsView).
 *
 * Under the line and the events in order stand the historic accounts (components/NewsHistory), moved here from the News
 * page as asked: every event of six kinds that the records hold for the place the page is on. The two go together: a region
 * or country picked in either is picked in both.
 */
import { useEffect, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { FilterBar } from "../components/FilterBar";
import { HistoryLine, REGIONS, historyPlace } from "../components/HistoryLine";
import { NewsHistory } from "../components/NewsHistory";
import { Landing } from "../components/Landing";

const CHIP = "px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 flex items-center gap-1";
const CHIP_OFF = "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60";

export default function HistoryPage() {
  // Whose history it is, is kept in the address (?place=EG) so that a link can open it; one to the elections view that was (?country=FR) opens that country's.
  const [place, setPlace] = useState<string>(() => {
    const asked = new URLSearchParams(window.location.search);
    return historyPlace(asked.get("place") ?? asked.get("country"))?.key ?? "world";
  });
  // One of its events, from the header's search: ?event=<its title>&when=<its date, as told>.
  const [event] = useState(() => {
    const asked = new URLSearchParams(window.location.search);
    const title = asked.get("event");
    return title ? { title, when: asked.get("when") ?? "" } : undefined;
  });
  useEffect(() => {
    const u = new URL(window.location.href);
    for (const k of ["view", "country", "place", "event", "when"]) u.searchParams.delete(k);
    if (place !== "world") u.searchParams.set("place", place);
    if (u.href !== window.location.href) window.history.replaceState(window.history.state, "", u);
  }, [place]);

  return (
    <div className="px-6 py-6 max-w-screen-xl mx-auto">
      <PageHeader title="History" className="mb-6" />
      <HistoryLine
        placeKey={place}
        onPlace={setPlace}
        event={event}
        bar={
          <FilterBar label="The world and its continents" className="mb-4">
            {REGIONS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setPlace(key)} aria-pressed={place === key} className={`${CHIP} ${place === key ? "chip-selected" : CHIP_OFF}`}>
                {label}
              </button>
            ))}
          </FilterBar>
        }
      >
        <Landing id="accounts" />
        <NewsHistory id="historic-accounts" initial={place} onPick={setPlace} />
      </HistoryLine>
    </div>
  );
}
