/**
 * A section of one of the site's pages on a reader's Dashboard, as asked: any that stands on a page of information. It is the
 * page's own, drawn by the page with that section alone showing (Pane), or, where the page draws one for each place, by the
 * part of the page that draws it. Which there are is listed in lib/dashboardPanes and dashboardLists.
 */
import { Suspense, lazy, useMemo, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countriesData } from "../data/countriesData";
import { economiesData } from "../data/economiesData";
import { usStatesData } from "../data/statesData";
import { inSentence } from "../lib/inSentence";
import { paneNamed, type PanePage } from "../lib/dashboardPanes";
import type { StatusOf } from "../lib/placeStatus";
import { OnePane } from "./Pane";

/* Each page's code is read in with the first of its sections. */
const PAGES: Record<Exclude<PanePage, "news">, ComponentType> = {
  worldview: lazy(() => import("../pages/WorldviewPage").then((m) => ({ default: m.WorldviewPage }))),
  states: lazy(() => import("../pages/StatesPage").then((m) => ({ default: m.StatesPage }))),
  countries: lazy(() => import("../pages/CountriesPage").then((m) => ({ default: m.CountriesPage }))),
  cities: lazy(() => import("../pages/CitiesPage").then((m) => ({ default: m.CitiesPage }))),
  economies: lazy(() => import("../pages/EconomiesPage").then((m) => ({ default: m.EconomiesPage }))),
  leaders: lazy(() => import("../pages/WorldleadersPage").then((m) => ({ default: m.WorldLeadersPage }))),
  policy: lazy(() => import("../pages/countiresPolicyPage").then((m) => ({ default: m.PolicyPage }))),
  rankings: lazy(() => import("../pages/RankingsPage").then((m) => ({ default: m.RankingsPage }))),
  indexes: lazy(() => import("../pages/GlobalIndexesPage").then((m) => ({ default: m.GlobalIndexesPage }))),
  maps: lazy(() => import("../pages/WorldMapsPage").then((m) => ({ default: m.WorldMapsPage }))),
};
const CurrentStatus = lazy(() => import("./CurrentStatus"));
const WorldPanelPlaced = lazy(() => import("./WorldCard").then((m) => ({ default: m.WorldPanelPlaced })));
const CountrySectionPlaced = lazy(() => import("./CountryFigures").then((m) => ({ default: m.CountrySectionPlaced })));
const CountryGlancePlaced = lazy(() => import("./CountryDashboard").then((m) => ({ default: m.CountryGlancePlaced })));
const CountryPolicyAreas = lazy(() => import("../pages/countiresPolicyPage").then((m) => ({ default: m.CountryPolicyAreas })));
const EventsPlaced = lazy(() => import("./HistoryLine").then((m) => ({ default: m.EventsPlaced })));
const GovernedPlaced = lazy(() => import("./HistoryLine").then((m) => ({ default: m.GovernedPlaced })));
const AccountsPlaced = lazy(() => import("./HistoryLine").then((m) => ({ default: m.AccountsPlaced })));
const ResourcePlaced = lazy(() => import("../pages/EconomiesPage").then((m) => ({ default: m.ResourcePlaced })));
const ConditionPlaced = lazy(() => import("./NewsBanners").then((m) => ({ default: m.ConditionPlaced })));
const DeskPlaced = lazy(() => import("./NewsDesks").then((m) => ({ default: m.DeskPlaced })));
const SavedArticles = lazy(() => import("./SavedArticles").then((m) => ({ default: m.SavedArticles })));
const CityCountryPlaced = lazy(() => import("./AllCities").then((m) => ({ default: m.CityCountryPlaced })));
const DivisionCountryPlaced = lazy(() => import("../pages/SubnationsPage").then((m) => ({ default: m.DivisionCountryPlaced })));

const flagOf = (code: string) => `https://flagcdn.com/w80/${code.toLowerCase()}.png`;

/** Whose status is asked for: "world", "country:FR", "state:ca", "economy:us-eco". */
function statusOf(ref: string): { of: StatusOf; name: string } | null {
  if (ref === "world") return { of: { kind: "world" }, name: "the world" };
  const [kind, id] = ref.split(":");
  if (kind === "country") {
    const c = countriesData.find((x) => x.code === id);
    return c ? { of: { kind, code: c.code, name: c.name }, name: inSentence(c.name) } : null;
  }
  if (kind === "state") {
    const s = usStatesData.find((x) => x.id === id);
    return s ? { of: { kind, state: s }, name: s.name } : null;
  }
  const e = kind === "economy" ? economiesData.find((x) => x.id === id) : undefined;
  return e ? { of: { kind: "economy", economy: e }, name: `the economy of ${inSentence(e.name)}` } : null;
}

function StatusPlaced({ of, gone }: { of: string; gone: ReactNode }) {
  const s = useMemo(() => statusOf(of), [of]);
  return s ? <CurrentStatus card anchor={false} of={s.of} name={s.name} /> : <>{gone}</>;
}

/** A heading over what its page heads by where it stands. */
function Headed({ name, flag, to, page, children }: { name: string; flag?: string; to: string; page: string; children: ReactNode }) {
  return (
    <section aria-label={name} className="modal-tile rounded-xl p-4 min-w-0">
      <div className="flex items-center gap-2.5 pb-2 mb-3 border-b border-border">
        {flag && <img src={flag} alt="" className="w-9 h-6 rounded-[3px] object-cover border border-border shrink-0" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />}
        <h2 className="text-sm font-bold font-sans text-foreground min-w-0">{name}</h2>
        <Link to={to} className="ml-auto shrink-0 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          {page} →
        </Link>
      </div>
      {children}
    </section>
  );
}

export default function PanePlaced({ of, gone }: { /** "economies/converter", or "place/FR/economy". */ of: string; gone: ReactNode }) {
  const [what, id = "", part = ""] = of.split("/");
  if (paneNamed(of)) {
    if (of === "worldview/status") return <StatusPlaced of="world" gone={gone} />;
    if (of === "news/saved")
      return (
        <Headed name="Your saved articles" to="/dashboard/news" page="News">
          <SavedArticles />
        </Headed>
      );
    if (what === "news") return <DeskPlaced which={id === "yours" ? "yours" : "relations"} />;
    const Page = PAGES[what as keyof typeof PAGES];
    return (
      <OnePane id={id}>
        <Page />
      </OnePane>
    );
  }
  const country = countriesData.find((c) => c.code === id);
  if (what === "figures") return <WorldPanelPlaced id={id} gone={gone} />;
  if (what === "status") return <StatusPlaced of={id} gone={gone} />;
  if (what === "place" && country)
    return part === "glance" ? <CountryGlancePlaced code={country.code} name={country.name} flag={flagOf(country.code)} /> : <CountrySectionPlaced code={country.code} name={country.name} section={part} flag={flagOf(country.code)} gone={gone} />;
  if (what === "areas" && country)
    return (
      <Headed name={`${country.name}: policy areas`} flag={flagOf(country.code)} to="/dashboard/policy" page="Policy">
        <Suspense fallback={null}>
          <CountryPolicyAreas code={country.code} />
        </Suspense>
      </Headed>
    );
  if (what === "events") return <EventsPlaced placeKey={id} gone={gone} />;
  if (what === "governed") return <GovernedPlaced placeKey={id} gone={gone} />;
  if (what === "accounts") return <AccountsPlaced placeKey={id} gone={gone} />;
  if (what === "resource") return <ResourcePlaced name={id} gone={gone} />;
  if (what === "condition") return <ConditionPlaced id={id} gone={gone} />;
  if (what === "cities") return <CityCountryPlaced cc={id} gone={gone} />;
  if (what === "divisions") return <DivisionCountryPlaced cc={id} gone={gone} />;
  return <>{gone}</>;
}
