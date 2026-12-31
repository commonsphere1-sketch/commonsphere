/**
 * What a reader has placed on their Dashboard, as asked: a card of any of the site's pages - the very card that page has, of a
 * country, a leader, a city, a poll, a place's policy or its news, opening its window there - any section of one (DashboardPane), a map of a country or a US state,
 * or one of their notes. A card whose page the Dashboard does not hold is read in with that page's code, when it is placed.
 *
 * Loaded when there is one to show. A card whose place or note is no longer there is left out of the page, and said to be gone
 * where the page is being arranged, so that it can be taken off.
 */
import { Component, lazy, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, MapTrifold } from "@phosphor-icons/react";
import { useLiveCountries, useLiveStates } from "../contexts/LiveDataContext";
import { economiesData } from "../data/economiesData";
import { useTokens } from "../lib/cardTokens";
import type { Block } from "../lib/dashboardLayout";
import { useLiveStatus } from "../lib/liveFigures";
import { isDeviceNote, type Note } from "../lib/notesStore";
import { useAdmin1 } from "../lib/outlines";
import { CountryFaceCard } from "./CountryFaceCard";
import { blockName, mapPlace } from "./dashboardEditing";
import { EconomyFaceCard } from "./EconomyFaceCard";
import { NoteCard } from "./NoteCard";
import { CountryOutline, StateOutline } from "./PlaceOutlines";
import { StateFaceCard } from "./StateFaceCard";

/* The other pages' own cards: each page's code is loaded with the first of its cards. */
const leaders = () => import("../pages/WorldleadersPage");
const LeaderPlaced = lazy(() => leaders().then((m) => ({ default: m.LeaderPlaced })));
const MonarchPlaced = lazy(() => leaders().then((m) => ({ default: m.MonarchPlaced })));
const AlliancePlaced = lazy(() => leaders().then((m) => ({ default: m.AlliancePlaced })));
const CityPlaced = lazy(() => import("./AllCities").then((m) => ({ default: m.CityPlaced })));
const DivisionPlaced = lazy(() => import("../pages/SubnationsPage").then((m) => ({ default: m.DivisionPlaced })));
const PolicyPlaced = lazy(() => import("../pages/countiresPolicyPage").then((m) => ({ default: m.PolicyPlaced })));
const PollPlaced = lazy(() => import("./PollsView").then((m) => ({ default: m.PollPlaced })));
const HistoryPlaced = lazy(() => import("./HistoryLine").then((m) => ({ default: m.HistoryPlaced })));
const ElectionsPlaced = lazy(() => import("./ElectionsPlaced").then((m) => ({ default: m.ElectionsPlaced })));
const WorldPlaced = lazy(() => import("../pages/WorldviewPage").then((m) => ({ default: m.WorldPlaced })));
const RankingPlaced = lazy(() => import("../pages/WorldviewPage").then((m) => ({ default: m.RankingPlaced })));
const IndexPlaced = lazy(() => import("../pages/GlobalIndexesPage").then((m) => ({ default: m.IndexPlaced })));
const NewsPlaced = lazy(() => import("./NewsCard").then((m) => ({ default: m.NewsPlaced })));
const PanePlaced = lazy(() => import("./DashboardPane"));

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const dayOf = (d: string) => DAY.format(new Date(d));

function Gone({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border p-5 text-xs font-sans text-muted-foreground">{children}</p>;
}

function CountryPlaced({ id, editing }: { id: string; editing: boolean }) {
  const navigate = useNavigate();
  const country = useLiveCountries().find((c) => c.id === id);
  if (!country) return editing ? <Gone>This country is no longer on the site.</Gone> : null;
  return <CountryFaceCard country={country} onOpen={() => navigate(`/dashboard/countries?open=${encodeURIComponent(id)}`)} />;
}

function StatePlaced({ id, editing }: { id: string; editing: boolean }) {
  const navigate = useNavigate();
  const state = useLiveStates().find((s) => s.id === id);
  if (!state) return editing ? <Gone>This state is no longer on the site.</Gone> : null;
  return <StateFaceCard state={state} onOpen={() => navigate(`/dashboard/states?open=${encodeURIComponent(id)}`)} />;
}

function EconomyPlaced({ id, editing }: { id: string; editing: boolean }) {
  const navigate = useNavigate();
  // Drawn again when the scheduled refresh updates the figures, as the Economies page is.
  useLiveStatus();
  const economy = economiesData.find((e) => e.id === id);
  if (!economy) return editing ? <Gone>This economy is no longer on the site.</Gone> : null;
  return <EconomyFaceCard economy={economy} onOpen={() => navigate(`/dashboard/economies?open=${encodeURIComponent(id)}`)} />;
}

function MapPlaced({ of, editing }: { of: string; editing: boolean }) {
  const t = useTokens();
  const place = mapPlace(of);
  const drawn = useAdmin1(place ? (place.kind === "state" ? "US" : place.code) : null);
  if (!place) return editing ? <Gone>This place is no longer on the site.</Gone> : null;
  const onMaps = `/dashboard/maps?${place.kind}=${encodeURIComponent(place.code)}`;
  const page = place.kind === "state" ? "states" : "countries";
  return (
    <section aria-label={`Map of ${place.name}`} className="rounded-2xl p-5 min-w-0" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <MapTrifold size={16} weight="fill" className="shrink-0" style={{ color: t.accent }} aria-hidden />
        <h2 className="text-base font-bold font-sans min-w-0" style={{ color: t.headText }}>
          <Link to={`/dashboard/${page}?open=${encodeURIComponent(place.id)}`} className="hover:underline underline-offset-2">
            {place.name}
          </Link>
        </h2>
        <Link to={onMaps} className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold font-sans hover:underline underline-offset-2" style={{ color: t.accent }}>
          World Maps <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
      </div>
      {/* The outlines are fetched: room is held for them, so that nothing under the card moves when they come. */}
      {drawn === undefined && (
        <p className="text-[11px] font-sans" style={{ color: t.mutedText, aspectRatio: "640 / 260" }}>
          Loading the map…
        </p>
      )}
      {drawn === null || drawn?.length === 0 ? (
        <p className="text-[11px] font-sans leading-snug" style={{ color: t.mutedText }}>
          The site's maps draw no divisions for {place.name}. World Maps shows where it is.
        </p>
      ) : place.kind === "state" ? (
        <StateOutline name={place.name} className="" />
      ) : (
        <CountryOutline code={place.code} name={place.name} className="" />
      )}
    </section>
  );
}

/** One card that fails - its page's code could not be fetched, say - is said to have, and the rest of the Dashboard stands. */
class Kept extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Gone>{this.props.name} could not be shown just now. Reload the page to try again.</Gone> : this.props.children;
  }
}

type Props = {
  b: Block;
  /** The note a note's card is of, once the reader's notes are in. */
  note?: Note;
  /** The reader's notes have been read: one not among them is gone. */
  notesKnown: boolean;
  /** They could not be read. */
  notesFailed: boolean;
  editing: boolean;
};

export default function Placed(p: Props) {
  return (
    <Kept name={blockName(p.b)}>
      <Card {...p} />
    </Kept>
  );
}

function Card({ b, note, notesKnown, notesFailed, editing }: Props) {
  const gone = editing ? <Gone>{blockName(b)}: this is no longer on the site.</Gone> : null;
  if (b.kind === "pane") return <PanePlaced of={b.ref} gone={gone} />;
  if (b.kind === "leader") return <LeaderPlaced id={b.ref} gone={gone} />;
  if (b.kind === "monarch") return <MonarchPlaced id={b.ref} gone={gone} />;
  if (b.kind === "alliance") return <AlliancePlaced id={b.ref} gone={gone} />;
  if (b.kind === "city") return <CityPlaced id={b.ref} gone={gone} />;
  if (b.kind === "division") return <DivisionPlaced id={b.ref} gone={gone} />;
  if (b.kind === "policy") return <PolicyPlaced of={b.ref} gone={gone} />;
  if (b.kind === "poll") return <PollPlaced id={b.ref} gone={gone} />;
  if (b.kind === "history") return <HistoryPlaced placeKey={b.ref} gone={gone} />;
  if (b.kind === "elections") return <ElectionsPlaced code={b.ref} gone={gone} />;
  if (b.kind === "timeline") return <ElectionsPlaced code={b.ref} timeline gone={gone} />;
  if (b.kind === "world") return <WorldPlaced id={b.ref} gone={gone} />;
  if (b.kind === "ranking") return <RankingPlaced id={b.ref} gone={gone} />;
  if (b.kind === "index") return <IndexPlaced id={b.ref} gone={gone} />;
  if (b.kind === "news") return <NewsPlaced where={b.ref} gone={gone} />;
  if (b.kind === "country") return <CountryPlaced id={b.ref} editing={editing} />;
  if (b.kind === "state") return <StatePlaced id={b.ref} editing={editing} />;
  if (b.kind === "economy") return <EconomyPlaced id={b.ref} editing={editing} />;
  if (b.kind === "map") return <MapPlaced of={b.ref} editing={editing} />;
  if (note) return <NoteCard note={note} formatDate={dayOf} />;
  // Written and placed as a visitor, who has signed in since.
  if (notesKnown && isDeviceNote(b.ref))
    return (
      <Gone>
        This note is still in this browser, not in your account. Move it from{" "}
        <Link to="/dashboard/notes" className="text-foreground underline underline-offset-2">
          My Notes
        </Link>{" "}
        and it shows here.
      </Gone>
    );
  if (notesKnown) return editing ? <Gone>This note was deleted. Take its card off, or leave it: it is not shown on your page.</Gone> : null;
  return <Gone>{notesFailed ? "Your notes could not be read. Try again in a moment." : "Your note is on its way…"}</Gone>;
}
