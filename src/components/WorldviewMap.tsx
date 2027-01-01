import { PageOnly, usePane } from "./Pane";
/**
 * The Worldview page's map: the world, country by country, across the top of
 * the page - as the reference design the page was set after has its map, in
 * the site's own colours. It once had chips of measures to shade it by; they
 * and the shading were taken off, as asked, and every country is drawn alike.
 * The five measures stay, for the panel under the map that places the country
 * picked on each of them.
 *
 * Every figure is its publisher's, read from data the site already holds,
 * each with its year: Freedom House's scores, the World Bank's deaths before
 * age five and migrants' share of people, UN Tourism's arrivals, and the World
 * Bank's PM2.5 exposure. The places among the countries are worked out here.
 *
 * It is drawn as the World Maps page draws its maps: each country in its
 * flag's colour, translucent inside a bright edge of the same colour; with its states' and
 * provinces' borders, its counties' and districts' once the map is drawn
 * closer, and the cities - every one of 100,000 or more, GeoNames' - as
 * named points closer still.
 *
 * It zooms as the Dashboard's map does: the wheel or a pinch draws it closer
 * about the pointer (a turn that would change nothing scrolls the page), a
 * drag moves it, the buttons step it in and out and back to the whole, and
 * pressing a country glides to it.
 *
 * Beside the map, the country picked, as asked: its type of government, its
 * leaders, GDP, life expectancy, inflation and human development, its
 * languages and resources (PickedColumn); the rest opens on a press. Drawn
 * closer, the country picked can be pressed by its states, provinces and
 * regions; closer still by its counties, districts and municipalities, and
 * the cities by their points - and the column then gives that place's own
 * record first.
 *
 * A country pressed on the map fills the panels
 * under the map with its own figures (CountryDashboard), as asked; the page
 * opens on the whole world.
 *
 * The page opens on the Dashboard's starburst in the map's place, as asked: a
 * globe with a ray for every country (CountryBurst), whose place pressed is the
 * page's too. The map is a press away, and is what a Dashboard it is put on shows.
 * Alaska has its own name and its own press on the map, as asked: it lies a
 * country away from the rest of the United States.
 */
import { WorldCard, WorldColumn, WorldFigures } from "./WorldCard";
import { inSentence } from "../lib/inSentence";
import { type MutableRefObject, type ReactNode, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SiteLoading } from "./SiteLoading";
import { ArrowCounterClockwise, CaretRight, GlobeHemisphereWest, MagnifyingGlassMinus, MagnifyingGlassPlus, MapTrifold } from "@phosphor-icons/react";
import { CountryHoverCard, type CountryHoverHandle } from "./CountryHoverCard";
import type { FindPlace, Hit, Locate } from "./PlaceSearch";
import { geoArea, geoBounds, geoContains, geoEqualEarth, geoGraticule10, geoPath } from "d3-geo";
import type { Subnation } from "../data/subnations";
import { ADMIN2_SOURCE, loadAdmin2, useAdmin2Manifest } from "../lib/admin2";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import worldTopo from "world-atlas/countries-110m.json";
import { COUNTRY_FIGURES, COUNTRY_FIGURE_SOURCES } from "../data/worldview";
import { AIR_QUALITY, AIR_QUALITY_SOURCE } from "../data/airQuality";
import { countryForFeature } from "../data/mapJoin";
import { NATIONAL_HEADS, REPRESENTATIVES_SOURCES } from "../data/representatives";
import { COUNTRY_LAW_HELD, COUNTRY_LAW_SOURCES, type CountryLawFile } from "../data/countryLaw";
import { COUNTRY_PEOPLE, COUNTRY_PEOPLE_SOURCES } from "../data/countryPeople";
import { RESOURCE_PRODUCERS, type Share } from "../data/resourceProducers";
import { ENERGY_PRODUCERS } from "../data/energyProducers";
import { useTokens, type Tokens } from "./PaneParts";
import { SourceLink } from "./SourceLink";
import CountryDashboard, { headlineOf } from "./CountryDashboard";
import PlaceFigures, { type PressedPlace } from "./PlaceFigures";
import { NewsHistory } from "./NewsHistory";
import { MidtermsPanel, midtermFill } from "./MidtermsPanel";
import { DIVISION_MEASURES, figureFill, partKeyOf, useDivisionFigures, yearsAndSources, type DivisionMeasureId } from "../lib/divisionFigures";
import { matchedTo, useSecondOrder } from "../lib/secondOrder";
import { boxesMeet, finenessAt, loadInner, loadLand, type Box, type InnerLines, type Land } from "../lib/mapEdges";
import { useMidterms, type Office } from "../lib/elections2026";
import { useElectionSeason } from "../lib/electionSeason";
import { OccurrencePanel, type Occurrence } from "./OccurrencePanel";
import { useGdacsLive, type HazardAlert } from "../lib/gdacsLive";
import { alertInks, conflictInks, useConflictAreas, useConflictEvents } from "../lib/conflictEvents";
import { criticalRows, namedBy, useCriticalZones } from "../lib/criticalZones";
import { conflictAreaRows, conflictsByCountry, countryConflictRow, countryDisastersRow, disastersByCountry, hazardName, hazardPinRows } from "../lib/layerSaid";
import { HAZARD_KINDS } from "../lib/gdacsLive";
import { CriticalZonesPanel } from "./CriticalZonesPanel";
import { Link, useLocation } from "react-router-dom";
import { COUNTRY_POINTS } from "../data/countryPoints";
import { usStatesData } from "../data/statesData";
import { citiesData } from "../data/citiesData";
import { ChipRow } from "./ChipRow";
import { MapLabels, anchorOf, placeLabels, type LabelCandidate } from "./MapLabels";
import { CountryOutline, DivisionOutline } from "./PlaceOutlines";
import { OutlineMap } from "./OutlineMap";
import type { Outline } from "../lib/outlines";

type Reading = { v: number; y: string };
type Measure = {
  id: string;
  label: string;
  unit: string;
  color: string;
  /** Which way is better, where one is: the list says "highest" and "lowest" either way. */
  better: "high" | "low" | null;
  read: (cc: string) => Reading | null;
  fmt: (v: number) => string;
  source: { label: string; url: string };
};
const compact = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(Math.round(v)));
const pair = (r: [number, number] | undefined): Reading | null => (r ? { v: r[1], y: String(r[0]) } : null);
/** Five measures the map was once shaded by, and the panel under it ranked: kept, not drawn. */
export const MEASURES: Measure[] = [
  {
    id: "freedom",
    label: "Freedom",
    unit: "score out of 100, Freedom House",
    color: "#2a78d6",
    better: "high",
    read: (cc) => {
      const f = COUNTRY_FIGURES.freedom[cc];
      return f ? { v: f[1], y: String(f[0]) } : null;
    },
    fmt: (v) => String(Math.round(v)),
    source: COUNTRY_FIGURE_SOURCES.freedom,
  },
  {
    id: "childMortality",
    label: "Deaths before five",
    unit: "per 1,000 live births, World Bank",
    color: "#ef4444",
    better: "low",
    read: (cc) => pair(COUNTRY_FIGURES.childMortality[cc]),
    fmt: (v) => v.toFixed(1),
    source: COUNTRY_FIGURE_SOURCES.childMortality,
  },
  {
    id: "migrantShare",
    label: "Migrants",
    unit: "% of people born in another country, World Bank",
    color: "#8b5cf6",
    better: null,
    read: (cc) => pair(COUNTRY_FIGURES.migrantShare[cc]),
    fmt: (v) => `${v.toFixed(1)}%`,
    source: COUNTRY_FIGURE_SOURCES.migrantShare,
  },
  {
    id: "arrivals",
    label: "Tourist arrivals",
    unit: "international overnight arrivals, UN Tourism",
    color: "#f59e0b",
    better: null,
    read: (cc) => pair(COUNTRY_FIGURES.arrivals[cc]),
    fmt: compact,
    source: COUNTRY_FIGURE_SOURCES.arrivals,
  },
  {
    id: "pm25",
    label: "Air pollution",
    unit: "PM2.5, µg/m³ breathed on average, World Bank",
    color: "#10b981",
    better: "low",
    read: (cc) => {
      const a = AIR_QUALITY[cc];
      return a ? { v: a.pm25, y: String(a.year) } : null;
    },
    fmt: (v) => String(Math.round(v)),
    source: { label: AIR_QUALITY_SOURCE.label, url: AIR_QUALITY_SOURCE.url },
  },
];

const W = 960;
const H = 470;
const topo = worldTopo as unknown as Topology;
const WORLD = feature(topo, topo.objects.countries as never) as unknown as { features: { properties: { name: string } }[] };
const PROJECTION = geoEqualEarth().fitExtent(
  [
    [6, 6],
    [W - 6, H - 6],
  ],
  { type: "Sphere" } as never,
);
const PATH = geoPath(PROJECTION);
const SPHERE = PATH({ type: "Sphere" } as never) ?? "";
const GRID = PATH(geoGraticule10() as never) ?? "";
type Boxed = [[number, number], [number, number]];
/**
 * The box the map is drawn to for a place: the whole of it, but for what lies across the 180th meridian, at the map's other
 * edge - Alaska's last islands, the end of Russia's Chukotka. With those in it, it was the width of the world.
 */
const mainBox = (geo: unknown): Boxed => {
  const whole = PATH.bounds(geo as never) as Boxed;
  if (whole[1][0] - whole[0][0] < W * 0.6) return whole;
  // The pieces as they are drawn, not as they are kept: Russia's mainland is one outline, cut in two at the meridian by the map.
  const pieces = (PATH(geo as never) ?? "").split("M").slice(1).map((ring) => {
    const at = ring.replace("Z", "").split("L").map((p) => p.split(",").map(Number));
    const xs = at.map((p) => p[0]);
    const ys = at.map((p) => p[1]);
    const b: Boxed = [
      [xs.reduce((a, x) => Math.min(a, x)), ys.reduce((a, y) => Math.min(a, y))],
      [xs.reduce((a, x) => Math.max(a, x)), ys.reduce((a, y) => Math.max(a, y))],
    ];
    const a = Math.abs(at.reduce((sum, p, i) => sum + p[0] * at[(i + 1) % at.length][1] - at[(i + 1) % at.length][0] * p[1], 0)) / 2;
    return { b, a, mid: (b[0][0] + b[1][0]) / 2 };
  });
  if (pieces.length < 2) return whole;
  const main = pieces.reduce((x, y) => (y.a > x.a ? y : x));
  const near = pieces.filter((p) => Math.abs(p.mid - main.mid) < W * 0.4);
  return [
    [Math.min(...near.map((p) => p.b[0][0])), Math.min(...near.map((p) => p.b[0][1]))],
    [Math.max(...near.map((p) => p.b[1][0])), Math.max(...near.map((p) => p.b[1][1]))],
  ];
};
/** Each shape once: its outline, and the country of the site's it is. */
const SHAPES = WORLD.features.flatMap((f) => {
  const d = PATH(f as never);
  if (!d || f.properties.name === "Antarctica") return [];
  const c = countryForFeature(f.properties.name);
  return [{ name: c?.name ?? f.properties.name, code: c?.code ?? null, d, b: PATH.bounds(f as never), main: mainBox(f), a: anchorOf(PATH, f), area: PATH.area(f as never) }];
});
type Shape = (typeof SHAPES)[number];
/**
 * Alaska, which the outlines have as a part of the United States: the pieces of it, for where its name goes and how close it
 * is drawn; and the part of the map in which whatever of the United States is drawn is Alaska's - west of its panhandle's
 * end, north of the other states and of nothing else's.
 */
const ALASKA = (() => {
  const us = WORLD.features.find((f) => countryForFeature(f.properties.name)?.code === "US") as unknown as { geometry: { coordinates: [number, number][][][] } } | undefined;
  const pieces = (us?.geometry.coordinates ?? []).filter((c) => c[0].every(([lon, lat]) => lon < -129 && lat > 50));
  if (!pieces.length) return null;
  const geo = { type: "MultiPolygon", coordinates: pieces };
  const b = PATH.bounds(geo as never) as Boxed;
  return { b, a: anchorOf(PATH, geo), part: { w: b[1][0] + 2, h: PROJECTION([-150, 50.7])![1] } };
})();
/** What is happening now in the place picked, or the world: under the map, as asked. */
const CurrentStatus = lazy(() => import("./CurrentStatus"));
/** The Dashboard's starburst, as asked, in the map's place at a press: fetched when first asked for. */
const CountryBurst = lazy(() => import("./CountryBurst"));
/** The Policy page's policy areas, as asked, for the country picked: fetched with that page's code when first shown. */
const CountryPolicyAreas = lazy(() => import("../pages/countiresPolicyPage").then((m) => ({ default: m.CountryPolicyAreas })));

/** A country's name, as the map draws it, or as the browser's own list of regions has it where the map draws none. */
const REGION_NAMES = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const nameOfCode = (code: string) => SHAPES.find((s) => s.code === code)?.name ?? REGION_NAMES?.of(code) ?? code;
/** The red the critical zones are drawn in: apart from the conflicts' and the disasters' own. */
const criticalInk = (isLight: boolean) => (isLight ? "#be123c" : "#fb7185");
/** The country of the site's a point lies in, by the outlines the map draws; none at sea or on a shape too small to draw. */
const countryAt = (lon: number, lat: number) => {
  const f = WORLD.features.find((x) => geoContains(x as never, [lon, lat]));
  const c = f ? countryForFeature(f.properties.name) : null;
  return c ? { code: c.code, name: c.name } : null;
};
/** As close as the map is drawn: twelve times the whole. */
/** Close enough to press the towns of a small county; it was 12, while counties were as far as a press went. */
const MAX_K = 300;
/** How solid a country is drawn, and the one picked or pointed at: the World Maps page's middle neon step, and a step up. */
const FILL = 0.42;
const FILL_ON = 0.6;
/* Every country in one colour, as asked: the slate blue Australia was drawn in. The one picked or pointed at is told apart by
   being drawn more solid (FILL_ON), and its divisions, districts and cities light in the same colour. */
const MAP_INK = "#6275a2";
/** A country's ink on this map: the one colour for all. */
const inkOf = (_code: string | null) => MAP_INK;
/** Drawn this close, the counties' and districts' borders show; this close, the cities. */
const COUNTIES_FROM = 2.5;
const CITIES_FROM = 4;
/** Drawn this close, the country picked can be pressed by its states, provinces and regions: as close as a press on a country draws it. */
const REGIONS_FROM = 1.3;
/** Drawn this close, the country picked is pressed by its counties, districts and municipalities instead, where their outlines are held. */
const COUNTIES_PICK_FROM = 3;
/** Drawn this close, the borders inside every country in view are drawn at their full fineness; further out, only the country picked's. */
const FINE_LINES_FROM = 20;
/** How far a place's light reaches past its own outline, in the map's units (about 12 km): to its country's edge, where that is another publisher's tracing. */
const LIT_REACH = 0.3;
/**
 * A place lit on the map - a state, a county - right up to its country's edge. The country's edge and the place's own are two
 * publishers' tracings of one border, a few kilometres apart, so the place's own shape alone would stop short of it or run
 * over: its light reaches a little past its shape, is trimmed to the country, and is kept off every other place beside it.
 */
function Lit({ id, d, b, seen, others, clip, ink, opacity, within }: { id: string; d: string; b: Box; /** What of the map is in view: no more is lit than that. */ seen: Box; others: { d: string; b: Box }[]; clip?: string; ink: string; opacity: number; /** It lies inside another of them, drawn over it: its light is its own shape, and no more. */ within?: boolean }) {
  if (within) return <path d={d} fill={ink} fillOpacity={opacity} pointerEvents="none" aria-hidden clipPath={clip} />;
  const [x, y] = [Math.max(b[0][0], seen[0][0]) - LIT_REACH, Math.max(b[0][1], seen[0][1]) - LIT_REACH];
  const [width, height] = [Math.min(b[1][0], seen[1][0]) + LIT_REACH - x, Math.min(b[1][1], seen[1][1]) + LIT_REACH - y];
  if (width <= 0 || height <= 0) return null;
  const lit: Box = [[x, y], [x + width, y + height]];
  return (
    <g pointerEvents="none" aria-hidden clipPath={clip}>
      <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
        <path d={d} fill="#fff" stroke="#fff" strokeWidth={2 * LIT_REACH} strokeLinejoin="round" />
        {others.filter((o) => o.d !== d && boxesMeet(o.b, lit)).map((o, i) => (
          <path key={i} d={o.d} fill="#000" />
        ))}
      </mask>
      <rect x={x} y={y} width={width} height={height} fill={ink} fillOpacity={opacity} mask={`url(#${id})`} />
    </g>
  );
}
/** What a press on the map selects, and its chip on the bar over the map. */
type PressKind = "country" | "state" | "county" | "city";
/** How close the map has to be drawn for a press to select each. */
const PRESS_NEEDS: Record<PressKind, number> = { country: 0, state: REGIONS_FROM, county: COUNTIES_PICK_FROM, city: CITIES_FROM };
/** A county or district of the country picked, as the map draws it. */
type County = { name: string; /** Its name in full, where the map's is short: "Baltimore County" beside "Baltimore city". */ full?: string; parent?: string; id: string; d: string; b: [[number, number], [number, number]]; geo: unknown; at?: number; a?: ReturnType<typeof anchorOf> };
const PRESS_KINDS: [PressKind, string, string][] = [
  ["country", "Country", "A press picks the whole country"],
  ["state", "State", "A press picks a state, province or region of the country picked"],
  ["county", "County", "A press picks a county, district or municipality of the country picked"],
  ["city", "City / Town", "A press picks a city of the country picked"],
];
type Src = { label: string; url: string };
/** A town or village of the county gone into: GeoNames' row for it, and where the map has it. */
type Town = { id: number; name: string; lat: number; lon: number; people: number; x: number; y: number; county: string; state?: string };
/** A county or a city pressed on the map: what the column says of it, every line its publisher's. */
type Pressed = { kind: "county" | "city"; key: string; name: string; sub: string; rows: [string, string][]; sources: Src[]; note?: string; parent?: string; people?: number; /** The town, where it is one of the county gone into. */ town?: Town; /** The windows other pages have for the same place. */ links?: { label: string; to: string }[] };
const US_COUNTY_LINES: Src = { label: "US Census Bureau — cartographic boundary files, via us-atlas", url: "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html" };
const GEONAMES: Src = { label: "GeoNames — cities of 100,000 or more (CC BY 4.0)", url: "https://www.geonames.org/" };
type Geo = { type: string; properties: { n?: string }; geometry: { type: string; coordinates: unknown } };
/** A division's rings turned the way d3 reads them, where its file has them the other way round (they would cover the globe). */
function rewind(f: Geo): Geo {
  const fix = (rings: number[][][]) => {
    if (geoArea({ type: "Polygon", coordinates: rings } as never) > 2 * Math.PI) for (const ring of rings) ring.reverse();
  };
  if (f.geometry.type === "Polygon") fix(f.geometry.coordinates as number[][][]);
  else if (f.geometry.type === "MultiPolygon") for (const p of f.geometry.coordinates as number[][][][]) fix(p);
  return f;
}
/**
 * Several outlines as one, for what is trimmed to them all, so that the browser is given one shape to trim to and has none
 * to join. No two of them overlap, so one after another in one path they are the same ground. Kept, as the map asks for the
 * same ones each time it is drawn.
 */
const JOINED = new Map<string, string>();
const joined = (of: Land[]) => {
  if (of.length === 1) return of[0].d();
  const key = of.map((s) => `${s.key}:${s.d().length}`).join("|");
  let d = JOINED.get(key);
  if (d === undefined) {
    if (JOINED.size > 40) JOINED.clear();
    JOINED.set(key, (d = of.map((s) => s.d()).join("")));
  }
  return d;
};
/** The outline map's round buttons, for its zoom. */
const TOOL = "w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default";
/** A city on the map, told apart from another of its name in its country by where it is drawn. */
const cityKeyOf = (c: { name: string; country: string; x: number }) => `${c.name}-${c.country}-${c.x}`;

/** A share of world output as its publisher bounds it. */
const shareText = (s: Share) => `${s.bound === "atMost" ? "<" : s.bound === "atLeast" ? ">" : ""}${s.pct < 1 ? s.pct.toFixed(1) : Math.round(s.pct)}%`;
/** The commodities whose producers the site holds - USGS's minerals and the EIA's and OPEC's fuels - by name. */
const PRODUCED = Object.entries({ ...RESOURCE_PRODUCERS, ...ENERGY_PRODUCERS });

/**
 * The place picked, on the map's right, as asked - at the map's own height, and scrolled where it is longer, so that the map
 * and its container keep one size: what it is and who leads it, as asked - its type of government, its leaders, its GDP,
 * life expectancy, inflation and human development, the languages spoken in it, what it digs and pumps from the ground,
 * the rest - any further resources and the sources - opening on a press, as asked. Every line is its publisher's: the CIA World Factbook's words for its government and its
 * languages; Wikipedia's list of current heads of state and government, which the site's World Leaders audit checks
 * (the page's own leaders explorer reads the same list); the World Bank's and UNDP's figures; the USGS's, the EIA's and
 * OPEC's tables of the largest producers. A line with nothing held is left out.
 *
 * It tells what the pointer is on, as asked - another country, or a state, county or city of the country picked - while the
 * pointer is on it (`pointing`), and the place picked again once it leaves; a press keeps it.
 */
/** Each country's type of government, once read: a country pointed at again is told at once, and the column does not jump. */
const GOV_TYPES = new Map<string, string>();
function PickedColumn({ code, name, t, region, onClearRegion, pressed, onClearPressed, pointing = null, named = true }: { code: string; name: string; t: Tokens; region: string | null; onClearRegion: () => void; pressed: Pressed | null; onClearPressed: () => void; /** What the column tells is under the pointer, not picked: a country, or a place within the country picked. */ pointing?: "country" | "place" | "within" | null; /** Whether the flag and the name head it: not where they stand over it already. */ named?: boolean }) {
  // The divisions' records - Natural Earth's divisions, each with its own Wikidata record - read when a division is first pressed.
  const [subs, setSubs] = useState<{ list: Subnation[]; sources: Record<string, { label: string; url: string }> } | null>(null);
  useEffect(() => {
    if (!region || subs) return;
    let off = false;
    import("../data/subnations").then((m) => !off && setSubs({ list: m.SUBNATIONS, sources: m.SUBNATIONS_SOURCES }));
    return () => {
      off = true;
    };
  }, [region, subs]);
  const rec = region && subs ? subs.list.find((x) => x.cc === code && x.name === region) : undefined;
  const usState = region && code === "US" ? usStatesData.find((s) => s.name === region) : undefined;
  const regionLinks = region
    ? [
        { label: "Its record on the Municipalities page", to: `/dashboard/subnations?country=${code}&name=${encodeURIComponent(region)}` },
        ...(usState ? [{ label: "On the US States page", to: `/dashboard/states?open=${usState.id}` }] : []),
      ]
    : [];
  // Its type of government: the Factbook's words, from the law file the site keeps for each country.
  const [gov, setGov] = useState<{ code: string; type: string } | null>(null);
  useEffect(() => {
    let off = false;
    if (!COUNTRY_LAW_HELD.has(code) || GOV_TYPES.has(code)) return;
    fetch(`/law/${code}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: CountryLawFile) => {
        if (!j.gov?.type) return;
        GOV_TYPES.set(code, j.gov.type);
        if (!off) setGov({ code, type: j.gov.type });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [code]);
  const govType = GOV_TYPES.get(code) ?? (gov?.code === code ? gov.type : null);
  // Each person once, with every office the list gives them (Saudi Arabia's crown prince is its prime minister too).
  const leaders = (NATIONAL_HEADS.find((r) => r[0] === code)?.[4] ?? []).reduce<{ who: string; titles: string[] }[]>((all, [, said]) => {
    const at = said.indexOf(" – ");
    const who = at < 0 ? said : said.slice(at + 3);
    const title = at < 0 ? "" : said.slice(0, at);
    const had = all.find((l) => l.who === who);
    if (had) had.titles.push(title);
    else all.push({ who, titles: [title] });
    return all;
  }, []);
  const head = headlineOf(code);
  const figures = head.rows.filter((r) => ["GDP", "Life expectancy", "Inflation", "Human development"].includes(r.label));
  const tongues = COUNTRY_PEOPLE[code]?.languages;
  const resources = PRODUCED.flatMap(([what, table]) => {
    const row = table.countries.find((c) => countryForFeature(c.name)?.code === code);
    return row?.productionShare && row.productionShare.pct > 0 ? [{ what, share: row.productionShare, year: table.productionYear, sources: table.sources }] : [];
  }).sort((a, b) => b.share.pct - a.share.pct);
  // The column ends at its resources; the rest opens on a press.
  const [more, setMore] = useState(false);
  const SHOWN = 3;
  const sources = [
    ...(govType ? [COUNTRY_LAW_SOURCES.factbook] : []),
    ...(tongues ? [COUNTRY_PEOPLE_SOURCES.factbook] : []),
    ...head.sources,
    ...resources.flatMap((r) => r.sources),
    ...(leaders.length ? [REPRESENTATIVES_SOURCES.list] : []),
  ].filter((s, i, a) => a.findIndex((x) => x.label === s.label) === i);
  const label = "text-[9px] font-mono uppercase tracking-widest";
  const Block = ({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) => (
    <div className="break-inside-avoid flex flex-col gap-1 py-2 border-b" style={{ borderColor: t.gridLine }}>
      <p className={label} style={{ color: t.mutedText }}>
        {title}
        {meta && <span className="normal-case tracking-normal ml-1.5">{meta}</span>}
      </p>
      {children}
    </div>
  );
  // In place of Back while the column tells what the pointer is on: a press on the map keeps it.
  const pointedTag = <span className="px-2 h-6 inline-flex items-center rounded-full border border-dashed border-border text-[9px] font-mono uppercase tracking-wider text-muted-foreground shrink-0">Pointed at</span>;
  return (
    <div className={`flex flex-col gap-2 ${named ? "p-4" : "px-3 pt-1 pb-3"}`}>
      <div className={named ? "flex items-center gap-2.5" : "hidden"}>
        <img src={`https://flagcdn.com/w80/${code.toLowerCase()}.png`} alt="" className="w-9 h-6 rounded object-cover shrink-0" style={{ border: t.cardBorder }} />
        <div className="min-w-0">
          <p className="text-sm font-bold font-sans leading-tight truncate" style={{ color: t.headText }}>
            {name}
          </p>
          <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
            {pointing === "country" ? "under the pointer · press to pick it" : pointing === "within" ? "the country it is in" : "picked on the map"}
          </p>
        </div>
      </div>
      {/* One line under another beside the map; under it, on a narrower screen, two columns that fill evenly: the record of what is pressed first, then the country's lines. */}
      <div className="columns-1 sm:columns-2 min-[900px]:columns-1 gap-x-8">
      {/* A county or a city pressed on the map: its own record, and the country's figures below it. */}
      {pressed && (
        <div className="break-inside-avoid mb-2 rounded-lg px-3 py-2.5 flex flex-col gap-1.5" style={{ background: t.tile, border: `1px solid ${t.gridLine}` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-sans font-semibold leading-tight" style={{ color: t.headText }}>
                {pressed.name}
              </p>
              <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
                {pressed.sub}
              </p>
            </div>
            {pointing ? (
              pointedTag
            ) : (
              <button type="button" onClick={onClearPressed} aria-label={`Back to the whole of ${name}`} title={`Back to ${name}`} className="px-2 h-6 rounded-full border border-border bg-background/70 text-[9px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer transition-colors shrink-0">
                Back
              </button>
            )}
          </div>
          {pressed.rows.length > 0 && (
            <ul className="flex flex-col">
              {pressed.rows.map(([k, v]) => (
                <li key={k} className="flex items-baseline justify-between gap-2 py-0.5">
                  <span className="text-[9px] font-mono uppercase tracking-widest shrink-0" style={{ color: t.mutedText }}>
                    {k}
                  </span>
                  <span className="text-[11px] font-sans font-semibold text-right" style={{ color: t.headText }}>
                    {v}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pressed.note && (
            <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
              {pressed.note}
            </p>
          )}
          {pressed.links?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {pressed.links.map((l) => (
                <Link key={l.to} to={l.to} className="inline-flex items-center px-2.5 py-1 rounded-full border border-border bg-background/70 text-[10px] leading-snug font-sans text-muted-foreground hover:text-foreground transition-colors">
                  {l.label} →
                </Link>
              ))}
            </div>
          ) : null}
          <SourceLink sources={pressed.sources} />
        </div>
      )}
      {/* The division pressed on the map: its own record, and the country's figures below it. */}
      {region && !pressed && (
        <div className="break-inside-avoid mb-2 rounded-lg px-3 py-2.5 flex flex-col gap-1.5" style={{ background: t.tile, border: `1px solid ${t.gridLine}` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-sans font-semibold leading-tight" style={{ color: t.headText }}>
                {region}
              </p>
              <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
                {rec?.kind ? `${rec.kind}, ${name}` : `a division of ${name}`}
              </p>
            </div>
            {pointing ? (
              pointedTag
            ) : (
              <button type="button" onClick={onClearRegion} aria-label={`Back to the whole of ${name}`} title={`Back to ${name}`} className="px-2 h-6 rounded-full border border-border bg-background/70 text-[9px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer transition-colors shrink-0">
                Back
              </button>
            )}
          </div>
          {rec ? (
            <ul className="flex flex-col">
              {[
                ...(rec.capital ? [["Capital", rec.capital]] : []),
                ...(rec.pop ? [["People", `${rec.pop[1].toLocaleString("en-US")} · ${rec.pop[0]}`]] : []),
                ...(rec.areaKm2 ? [["Area", `${rec.areaKm2.toLocaleString("en-US")} km²`]] : []),
                ...(rec.legislature ? [["Legislature", rec.legislature]] : []),
                ...(rec.founded ? [["Formed", String(rec.founded)]] : []),
              ].map(([k, v]) => (
                <li key={k} className="flex items-baseline justify-between gap-2 py-0.5">
                  <span className="text-[9px] font-mono uppercase tracking-widest shrink-0" style={{ color: t.mutedText }}>
                    {k}
                  </span>
                  <span className="text-[11px] font-sans font-semibold text-right" style={{ color: t.headText }}>
                    {v}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            subs && (
              <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
                No record of it is held.
              </p>
            )
          )}
          {rec && subs && (
            <SourceLink
              sources={[
                subs.sources.naturalEarth,
                subs.sources.wikidata,
                ...(rec.capitalBy === "gn" ? [subs.sources.geonames] : []),
                ...(rec.capitalBy === "wp" || rec.areaBy === "wp" || rec.popBy ? [subs.sources.wikipedia] : []),
              ]}
            />
          )}
          <p className="text-[10px] font-sans" style={{ color: t.mutedText }}>
            {name}'s own figures follow: the site holds them for the country.
          </p>
          {regionLinks?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {regionLinks.map((l) => (
                <Link key={l.to} to={l.to} className="inline-flex items-center px-2.5 py-1 rounded-full border border-border bg-background/70 text-[10px] leading-snug font-sans text-muted-foreground hover:text-foreground transition-colors">
                  {l.label} →
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      )}
        {govType && (
          <Block title="Government">
            <p className="text-[12px] font-sans font-semibold leading-snug first-letter:uppercase" style={{ color: t.headText }}>
              {govType}
            </p>
          </Block>
        )}
        {leaders.length > 0 && (
          <Block title="Leadership">
            {leaders.map((l) => (
              <p key={l.who} className="text-[12px] font-sans leading-snug">
                <span className="font-semibold" style={{ color: t.headText }}>
                  {l.who}
                </span>
                {l.titles.some(Boolean) && <span className="block text-[10px]" style={{ color: t.mutedText }}>{l.titles.filter(Boolean).join(" · ")}</span>}
              </p>
            ))}
          </Block>
        )}
        {figures.length > 0 && (
          <ul className="break-inside-avoid flex flex-col py-1 border-b" style={{ borderColor: t.gridLine }}>
            {figures.map((r) => (
              <li key={r.label} className="flex items-baseline justify-between gap-2 py-1">
                <span className={label} style={{ color: t.mutedText }}>
                  {r.label}
                </span>
                <span className="text-[12px] font-mono font-semibold text-right" style={{ color: t.headText }}>
                  {r.text}
                  {r.y && <span className="text-[9px] font-normal ml-1" style={{ color: t.mutedText }}>{r.y}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {tongues && (tongues.parts?.length || tongues.text) && (
          <Block title="Languages" meta={tongues.year}>
            <p className="text-[11px] font-sans leading-snug" style={{ color: t.headText }}>
              {tongues.parts?.length
                ? tongues.parts
                    .filter(([n]) => !/^(other|unspecified)/i.test(n))
                    .slice(0, 5)
                    .map(([n, pct, under]) => `${n} ${under ? "<" : ""}${pct}%`)
                    .join(" · ")
                : (() => {
                    const items = (tongues.text ?? "").split(";")[0].split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
                    return items.slice(0, 5).join(" · ") + (items.length > 5 ? " …" : "");
                  })()}
            </p>
          </Block>
        )}
        {resources.length > 0 && (
          <Block title="Resources" meta="share of world output">
            {/* The first three, and the rest on a press; where every line is from, folded under its own pill below. */}
            <ul className="flex flex-col gap-0.5">
              {resources.slice(0, more ? resources.length : SHOWN).map((r) => (
                <li key={r.what} className="flex items-baseline justify-between gap-2 text-[11px] font-sans" style={{ color: t.headText }}>
                  <span>{r.what}</span>
                  <span className="font-mono font-semibold">
                    {shareText(r.share)}
                    <span className="text-[9px] font-normal ml-1" style={{ color: t.mutedText }}>{r.year}</span>
                  </span>
                </li>
              ))}
            </ul>
            {resources.length > SHOWN && (
              <button
                type="button"
                onClick={() => setMore((m) => !m)}
                aria-expanded={more}
                className="self-start mt-1 px-2.5 h-7 rounded-full border border-border bg-background/70 text-[10px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
              >
                {more ? "Fewer" : `${resources.length - SHOWN} more resources`}
              </button>
            )}
          </Block>
        )}
      </div>
      {sources.length > 0 && <SourceLink sources={sources} />}
    </div>
  );
}

/**
 * A miniature map of what is picked on the Worldview map, as asked, set above its figures: the country with its divisions
 * (its far-off parts a swipe away), or the state or province pressed with its counties or districts, or the county itself,
 * or the city marked on its country - as the windows draw their maps, in this map's one colour.
 */
function AreaMiniMap({ t, code, country, place, city }: { t: Tokens; code: string; country: string; place: PressedPlace | null; city?: { name: string; lon: number; lat: number } }) {
  const what =
    place?.kind === "region" ? place.name : place?.kind === "county" ? [place.name, place.parent].filter(Boolean).join(", ") : place?.kind === "city" ? place.name : country;
  const countyGeo = place?.kind === "county" ? (place.geo as { geometry?: Outline["geometry"] } | undefined) : undefined;
  /* The 2026 midterms on the United States, as asked: each state in the colour of whoever leads its count, the counts under the map. */
  const usWhole = code === "US" && !place;
  // On while election season is on (Settings), and pressed on or off here for this map.
  const [season] = useElectionSeason();
  const [midterms, setMidterms] = useState(season);
  const [office, setOffice] = useState<Office>("senate");
  const counts = useMidterms(usWhole && midterms);
  /* The figures the country's divisions - and its counties, where those hold them, as asked - can be drawn by: one at a time, pressed again for the plain map. */
  const whole = !place;
  const figures = useDivisionFigures(whole ? code : null);
  const [measure, setMeasure] = useState<DivisionMeasureId | null>(null);
  useEffect(() => setMeasure(null), [code]);
  const measures = DIVISION_MEASURES.filter((m) => (figures?.[m.id]?.by.size ?? 0) >= 2);
  const shown = whole && measure && (figures?.[measure]?.by.size ?? 0) >= 2 ? DIVISION_MEASURES.find((m) => m.id === measure)! : null;
  const held = shown ? (figures?.[shown.id] ?? null) : null;
  /* Where the counties hold the figure, they are drawn - every one at every distance, the states' edges over them - and found by their FIPS codes. */
  const second = useSecondOrder(whole ? code : null);
  const partKey = partKeyOf(code);
  const byCounty = held?.level === "counties" && partKey ? partKey : null;
  const drawnCounties = byCounty && second ? second.lines.filter((l) => /^(0\d|[1-4]\d|5[0-6])/.test(byCounty(l) ?? "")) : null;
  const countiesHeld = byCounty && held && drawnCounties ? drawnCounties.filter((l) => held.by.has(byCounty(l) ?? "")).length : 0;
  const ys = held ? yearsAndSources(held.by) : null;
  /** Black and white, as the site's other chips are. */
  const chip = (on: boolean) => `px-2.5 py-0.5 rounded-full text-[10px] font-sans border transition-colors cursor-pointer shrink-0 ${on ? "chip-selected" : "border-border text-muted-foreground hover:text-foreground"}`;
  return (
    <section className="rounded-xl flex flex-col min-w-0" style={{ background: t.cardBg, border: t.cardBorder }} aria-label={`Where ${what} is`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 px-3.5 pt-3 pb-2 border-b" style={{ borderColor: t.gridLine }}>
        <h3 className="text-[10px] font-mono uppercase tracking-widest flex-1 min-w-0 truncate" style={{ color: t.headText }}>
          Where it is · {what}
        </h3>
        {/* The figures its divisions can be drawn by, as asked: a chip each, beside the midterms on the United States. */}
        {whole &&
          measures.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMeasure((v) => (v === m.id ? null : m.id));
                setMidterms(false);
              }}
              aria-pressed={measure === m.id}
              className={chip(measure === m.id)}
              title={`Draw ${country}'s divisions by ${m.chip.toLowerCase()}`}
            >
              {m.chip}
            </button>
          ))}
        {usWhole && (
          <button
            type="button"
            onClick={() => {
              setMidterms((v) => !v);
              setMeasure(null);
            }}
            aria-pressed={midterms}
            className={chip(midterms)}
          >
            Midterms 2026
          </button>
        )}
      </div>
      <div className="p-3.5 w-full max-w-2xl mx-auto">
        {place?.kind === "region" ? (
          <DivisionOutline code={code} name={place.name} color={MAP_INK} className="" />
        ) : place?.kind === "county" && countyGeo?.geometry ? (
          <OutlineMap shapes={[{ type: "Feature", properties: { n: place.name }, geometry: countyGeo.geometry }]} color={MAP_INK} label={`The outline of ${what}`} />
        ) : (
          <CountryOutline code={code} name={country} color={MAP_INK} className="" fillOf={shown && held && !byCounty ? figureFill(held.by, MAP_INK) : usWhole && midterms ? midtermFill(counts, office) : undefined} figureOf={shown && held && !byCounty ? (s) => { const fg = s.properties.n ? held.by.get(s.properties.n) : undefined; return fg ? shown.say(fg) : "not held"; } : undefined} partFillOf={shown && held && byCounty ? figureFill(held.by, MAP_INK, byCounty) : undefined} partFigureOf={shown && held && byCounty ? (s) => { const k = byCounty(s); const fg = k ? held.by.get(k) : undefined; return fg ? shown.say(fg) : "not held"; } : undefined} mark={place?.kind === "city" && city ? { id: city.name, name: city.name, lon: city.lon, lat: city.lat } : undefined} />
        )}
        {usWhole && midterms && <MidtermsPanel t={t} data={counts} office={office} onOffice={setOffice} />}
        {/* What the map is drawn by: its years and sources, how the shading is read, and how many divisions or counties hold it. */}
        {shown && held && ys && (
          <div className="mt-2">
            <p className="text-[10px] font-sans leading-snug" style={{ color: t.mutedText }}>
              {shown.note(ys.years, ys.sources, byCounty ? "counties" : "divisions")}{" "}
              {byCounty
                ? drawnCounties
                  ? `${countiesHeld.toLocaleString("en-US")} of the ${drawnCounties.length.toLocaleString("en-US")} counties and county equivalents of the states and the District of Columbia on this map hold it.${held.plain && countiesHeld < drawnCounties.length ? ` ${held.plain}` : ""}`
                  : ""
                : `${held.by.size} of ${country}'s divisions on this map hold it.`}
            </p>
            <SourceLink sources={held.sources} className="mt-1" />
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * `onPlace` is told the place chosen on the map - its country, and the region and county or city pressed within it, the
 * nearest first - for the page's other sections to follow (the climate strip and the species, as asked).
 * `finder` is given the map's own way of being drawn to a place, for the search in the page's sticky bar.
 */
export default function WorldviewMap({ onPlace, worldFoot, finder }: { onPlace?: (where: { cc: string; country: string; divisions: string[]; state?: string } | undefined) => void; worldFoot?: ReactNode; finder?: MutableRefObject<FindPlace | null> } = {}) {
  const t = useTokens();
  const [hover, setHover] = useState<string | null>(null);
  // On a Dashboard the map stands alone, with no page under it to fill.
  const alone = usePane() !== null;
  // A link can ask for either: ?drawn=starburst or ?drawn=map, as the header's search does.
  const { search, key: visit } = useLocation();
  const asked = new URLSearchParams(search).get("drawn");
  /** Drawn as the starburst, as the page opens, as asked, and not as the flat map. */
  const [globe, setGlobe] = useState(asked ? asked === "starburst" : !alone);
  useEffect(() => {
    const drawn = new URLSearchParams(search).get("drawn");
    if (!drawn) return;
    setGlobe(drawn === "starburst");
    const url = new URL(window.location.href);
    url.searchParams.delete("drawn");
    window.history.replaceState(window.history.state, "", url);
  }, [search, visit]);
  const [overAlaska, setOverAlaska] = useState(false);
  /** The country whose figures fill the panels under the map: "" is the whole world, picked when the page opens, as asked. */
  const [picked, setPicked] = useState("");
  /* The small countries the coarse world leaves out - island nations of the Pacific and the Caribbean, Malta, Singapore and
     the like - as asked: from Natural Earth's finer 1:50m tracing, fetched once the map is drawn, each drawn, pointed at and
     pressed as every other country is. */
  const [isles, setIsles] = useState<Shape[]>([]);
  useEffect(() => {
    let off = false;
    import("world-atlas/countries-50m.json")
      .then((m) => {
        if (off) return;
        const fine = (m.default ?? m) as unknown as Topology;
        const have = new Set(WORLD.features.map((f) => f.properties.name));
        const features = (feature(fine, fine.objects.countries as never) as unknown as { features: { properties: { name: string } }[] }).features;
        setIsles(
          features.flatMap((f) => {
            if (have.has(f.properties.name) || f.properties.name === "Antarctica") return [];
            const d = PATH(f as never);
            if (!d) return [];
            const c = countryForFeature(f.properties.name);
            return [{ name: c?.name ?? f.properties.name, code: c?.code ?? null, d, b: PATH.bounds(f as never), main: mainBox(f), a: anchorOf(PATH, f as never), area: PATH.area(f as never) }];
          }),
        );
      })
      // Without them the map still draws every country the coarse world holds.
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  /** Every country drawn: the coarse world's, and the small ones from the finer tracing. */
  const shapes = useMemo(() => [...SHAPES, ...isles], [isles]);
  const shapeOf = (code: string | null) => (code ? shapes.find((s) => s.code === code) : undefined);
  /* How close the map is drawn and where its middle is, in the map's own units - 1 is the whole of it - as the Dashboard's map does. */
  const [view, setView] = useState({ k: 1, x: W / 2, y: H / 2 });
  /* The countries as they are drawn at this scale, so that every border meets (lib/mapEdges): all from one file at a time, finer the
     closer the map is, each fetched when it is first needed; until it is in, the one before it stands. Only those in view. */
  const [lands, setLands] = useState<{ "50m"?: Land[]; "10m"?: Land[] }>({});
  const fineness = finenessAt(view.k);
  useEffect(() => {
    if (fineness === "110m") return;
    let off = false;
    const get = (f: "50m" | "10m") => loadLand(f, PATH).then((l) => !off && l.length > 0 && setLands((was) => (was[f] ? was : { ...was, [f]: l })));
    // The finest sets apart a few pieces of ground the others do not, told by their not being in the one before it.
    void get("50m").then(() => fineness === "10m" && get("10m"));
    return () => {
      off = true;
    };
  }, [fineness]);
  const seen: Box = [
    [view.x - W / (2 * view.k), view.y - H / (2 * view.k)],
    [view.x + W / (2 * view.k), view.y + H / (2 * view.k)],
  ];
  const finest = (fineness === "10m" ? (lands["10m"] ?? lands["50m"]) : fineness === "50m" ? lands["50m"] : undefined) ?? null;
  const land: Land[] = finest ? finest.filter((s) => boxesMeet(s.b, seen, 4 / view.k)) : shapes.map((s, i) => ({ key: `${s.name}-${i}`, name: s.name, code: s.code, geo: null, b: s.b as Box, area: s.area, d: () => s.d }));
  /* The divisions of the country picked - its states, provinces, regions - as the World Maps page's files draw them; the one pressed, and the one pointed at. */
  type Region = { name: string; d: string; b: Box; geo: Geo; a?: ReturnType<typeof anchorOf>; /** It has no district of its own, and is drawn over the ones put together from theirs. */ within?: boolean };
  const [listed, setRegions] = useState<{ code: string; list: Region[] } | null>(null);
  /* Each put together from its own counties or districts where they are held, so that its edge is theirs. */
  const second = useSecondOrder(picked || null);
  const regions = useMemo(() => {
    const made = listed && listed.code === picked ? matchedTo(second, listed.list.map((r) => r.geo as unknown as Outline)) : null;
    if (!listed || !made) return listed;
    // In the order they are drawn: those with no district of their own last, over the ones they lie in.
    const own = new Map(listed.list.map((r) => [r.geo as unknown as Outline, r]));
    const named = new Map(listed.list.map((r) => [r.name, r]));
    return { code: listed.code, list: made.flatMap((o): Region[] => {
      const kept = own.get(o);
      if (kept) return [{ ...kept, within: true }];
      const r = named.get(o.properties.n ?? "");
      const d = PATH(o as never);
      return r ? [d ? { ...r, d, b: PATH.bounds(o as never) as Box, geo: o as unknown as Geo } : r] : [];
    }) };
  }, [listed, second, picked]);
  const [region, setRegion] = useState<string | null>(null);
  const [hoverRegion, setHoverRegion] = useState<string | null>(null);
  const [pressed, setPressed] = useState<Pressed | null>(null);
  /* The conflicts and the disasters going on, as asked: each on the map while its chip is pressed, and the one pressed told under it. */
  const [live, setLive] = useState({ conflicts: false, hazards: false, critical: false });
  const [occurrence, setOccurrence] = useState<Occurrence | null>(null);
  const [hoverPin, setHoverPin] = useState<string | null>(null);
  const [hoverArea, setHoverArea] = useState<string | null>(null);
  // The critical zones read the conflicts and the disasters too, without pinning them.
  const conflictData = useConflictEvents(live.conflicts || live.critical);
  const gdacs = useGdacsLive(live.hazards || live.critical);
  const critical = useCriticalZones(live.critical, conflictData.data, gdacs.events);
  /* The regions the conflicts were in, shaded red while the Conflicts chip is pressed, as asked. A county or district is
     shaded where UCDP placed the events that closely, a province where it knew only the province. They are drawn only
     where they were worked out from the same month's places as the layer's. The places are no longer pinned over them,
     as asked: a region tells its own figures by the pointer, and pressed gives the account of its deadliest place. */
  const conflictAreas = useConflictAreas(live.conflicts);
  const conflictAreaPaths = useMemo(() => {
    const data = conflictData.data;
    if (!conflictAreas || !data || conflictAreas.month !== data.month || conflictAreas.version !== data.version) return null;
    return conflictAreas.areas.flatMap((a, i) => {
      const d = PATH(a as never);
      const p = a.properties;
      const deadliest = p.r.reduce((best, j) => ((data.rows[j]?.[4] ?? -1) > (data.rows[best]?.[4] ?? -1) ? j : best), p.r[0]);
      return d && data.rows[deadliest] ? [{ key: `${p.c}-${p.l}-${i}`, d, county: p.l === 2, cc: p.c, name: p.p ? `${p.n}, ${p.p}` : p.n, rows: p.r, deaths: p.d, deadliest }] : [];
    });
  }, [conflictAreas, conflictData.data]);
  /* Each country's conflicts and disasters, for the card by the pointer, as asked: said while their layers - or the critical zones - are on. */
  const conflictOf = useMemo(() => (conflictData.data ? conflictsByCountry(conflictData.data) : null), [conflictData.data]);
  const disastersOf = useMemo(() => (gdacs.events ? disastersByCountry(gdacs.events) : null), [gdacs.events]);
  const layerRows = (code: string): [string, string][] => {
    const named = live.critical ? critical?.zones.get(code) : undefined;
    const rows: [string, string][] = named ? criticalRows(named).slice(0, 1) : [];
    const c = conflictOf?.get(code);
    if (c && conflictData.data && (live.conflicts || named?.some((r) => r.by === "conflict"))) rows.push(countryConflictRow(c, conflictData.data.month));
    const hs = disastersOf?.get(code);
    if (hs && live.hazards) rows.push(countryDisastersRow(hs));
    if (named) rows.push(...criticalRows(named).slice(1).filter(([label]) => !(live.hazards && hs && label === "Disaster")));
    return rows;
  };
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    setRegion(null);
    setPressed(null);
    setHoverRegion(null);
    setTrail({});
    let off = false;
    if (!picked) {
      setRegions(null);
      return;
    }
    fetch(`/geo/admin1/${picked}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((topo: Topology) => {
        if (off) return;
        const key = Object.keys(topo.objects)[0];
        const list = (feature(topo, topo.objects[key] as never) as unknown as { features: Geo[] }).features.flatMap((f) => {
          const d = f.properties.n ? PATH(rewind(f) as never) : null;
          return d ? [{ name: f.properties.n!, d, b: PATH.bounds(f as never) as Box, geo: f, a: anchorOf(PATH, f) }] : [];
        });
        setRegions({ code: picked, list });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [picked]);
  /* The country picked, by the outline it is drawn by: what lies inside it is trimmed to this. */
  const ownLand = picked ? land.filter((s) => s.code === picked) : [];
  const ownClip = ownLand.length ? "url(#worldview-picked)" : undefined;
  /* The borders inside the countries at their full fineness, each end met to its country's edge: the country picked's as soon as the
     finest land is in, and every other in view once the map is drawn very close. */
  const [innerFine, setInnerFine] = useState<Map<string, InnerLines>>(new Map());
  const wantInner = lands["10m"] && fineness === "10m" ? [...new Set(land.flatMap((s) => (s.code && (s.code === picked || view.k >= FINE_LINES_FROM) ? [s.code] : [])))].sort().join(",") : "";
  useEffect(() => {
    if (!wantInner || !lands["10m"]) return;
    let off = false;
    for (const code of wantInner.split(",")) {
      const own = lands["10m"].filter((s) => s.code === code).sort((a, b) => b.area - a.area)[0];
      if (own) void loadInner(code, own, PATH, PROJECTION).then((l) => !off && setInnerFine((was) => (was.has(code) ? was : new Map(was).set(code, l))));
    }
    return () => {
      off = true;
    };
  }, [wantInner, lands]);
  /* What a press on the map selects, as asked - the bar over the map, as the Dashboard's Find a place has it: a country, a
     state or province of the country picked, a county or district of it, or a city of it. Until one is chosen it follows
     how close the map is drawn, as it always did; once chosen it holds, and the map is drawn as close as that kind of place
     needs. A place found by the search chooses its own kind. */
  const [manualPress, setManualPress] = useState<PressKind | null>(null);
  /* The way down, as asked: a country pressed, a press selects its states; a state pressed, its counties; a county pressed, its
     towns - each drawn closer. What has been gone through is kept here, for the trail over the map, by which a reader goes back up. */
  const [trail, setTrail] = useState<{ state?: string; county?: County }>({});
  const autoPress: PressKind = view.k >= CITIES_FROM ? "city" : view.k >= COUNTIES_PICK_FROM ? "county" : view.k >= REGIONS_FROM ? "state" : "country";
  // What was chosen holds while the map is drawn close enough for it; further out, there is nothing of the kind to press.
  const press = manualPress && view.k >= PRESS_NEEDS[manualPress] ? manualPress : autoPress;
  /* The counties, districts and municipalities of the country picked, fetched once it is drawn close enough to press them: the
     United States' are the Census Bureau's, by us-atlas; every other country's geoBoundaries', as the World Maps page draws them. */
  const [counties, setCounties] = useState<{ code: string; list: County[] } | null>(null);
  const admin2 = useAdmin2Manifest();
  const wantCounties = view.k >= COUNTIES_PICK_FROM;
  useEffect(() => {
    if (!wantCounties || !picked || counties?.code === picked) return;
    let off = false;
    const shape = (f: { id?: string | number; geometry: unknown }, name: string, parent?: string, at?: number, full?: string): County[] => {
      const d = PATH(f as never);
      return d ? [{ name, full, parent, id: String(f.id ?? name), d, b: PATH.bounds(f as never) as County["b"], geo: f, at, a: anchorOf(PATH, f) }] : [];
    };
    if (picked === "US") {
      Promise.all([import("us-atlas/counties-10m.json"), import("../data/usCounties")]).then(([m, { US_COUNTIES }]) => {
        if (off) return;
        const fulls = new Map(US_COUNTIES.map((c) => [c[0], c[1]]));
        const topo = (m.default ?? m) as unknown as Topology;
        type F = { id?: string | number; properties: { name: string }; geometry: unknown };
        const states = new Map((feature(topo, topo.objects.states as never) as unknown as { features: F[] }).features.map((f) => [String(f.id), f.properties.name]));
        const list = (feature(topo, topo.objects.counties as never) as unknown as { features: F[] }).features.flatMap((f) => shape(f, f.properties.name, states.get(String(f.id).slice(0, 2)), undefined, fulls.get(String(f.id))));
        setCounties({ code: "US", list });
      });
    } else {
      loadAdmin2(picked).then((file) => {
        if (off) return;
        setCounties({ code: picked, list: file ? file.shapes.flatMap((f, i) => shape({ ...f, id: f.id ?? `${f.properties.n}-${i}` }, f.properties.n, f.properties.p, i)) : [] });
      });
    }
    return () => {
      off = true;
    };
  }, [wantCounties, picked, counties?.code]);
  const countiesShown = wantCounties && counties?.code === picked && counties.list.length > 0;
  /* Each country's towns and villages - GeoNames' places of more than 500 people - read once, for its counties' and cities' records. */
  type PlacesFile = { places: [string, number, number, number, number, number, number][] };
  const placesFiles = useRef(new Map<string, Promise<PlacesFile | null>>());
  const placesOf = (cc: string) => {
    let p = placesFiles.current.get(cc);
    if (!p) {
      p = fetch(`/places/${cc}.json`).then((res) => (res.ok ? (res.json() as Promise<PlacesFile>) : null));
      placesFiles.current.set(cc, p);
      // A file that did not come is asked for again the next time.
      p.catch(() => placesFiles.current.delete(cc));
    }
    return p;
  };
  /** A press: its record set beside the map at once, and each part that comes in later only while the same place is pressed. */
  const toPressed = () => {
    let first = true;
    return (p: Pressed) => {
      if (first) {
        first = false;
        setPressed(p);
      } else setPressed((cur) => (cur?.key === p.key ? p : cur));
    };
  };
  /** A county's record, told to `emit` as each part comes in - the Census Bureau's in the United States; elsewhere what its
   *  boundaries' publisher records - the same for a press and for the pointer. */
  const countyRecord = (c: County, emit: (p: Pressed) => void) => {
    const country = shapeOf(picked)?.name ?? picked;
    if (picked === "US") {
      import("../data/usCounties").then((m) => {
        const r = m.US_COUNTIES.find((x) => x[0] === c.id);
        const years = m.US_COUNTY_YEARS;
        const people = r?.[7] ?? [];
        const st = usStatesData.find((s) => s.name === c.parent);
        emit({
          kind: "county",
          key: c.id,
          links: [
            { label: "Its window on the Municipalities page", to: `/dashboard/subnations?open=county:${c.id}` },
            ...(st ? [{ label: `${st.name} on the US States page`, to: `/dashboard/states?open=${st.id}` }] : []),
          ],
          name: r?.[1] ?? c.name,
          sub: `${c.parent ? `${c.parent}, ` : ""}${country}`,
          parent: c.parent,
          rows: r
            ? [
                ...(people.length ? [["People", `${people[people.length - 1].toLocaleString("en-US")} · ${years[years.length - 1]}`] as [string, string]] : []),
                ...(people.length > 1 ? [[`Since ${years[0]}`, `${people[people.length - 1] >= people[0] ? "+" : ""}${(people[people.length - 1] - people[0]).toLocaleString("en-US")}`] as [string, string]] : []),
                ...(r[5] !== null ? [["Land", `${r[5].toLocaleString("en-US")} km²`] as [string, string]] : []),
                ...(r[6] !== null ? [["Water", `${r[6].toLocaleString("en-US")} km²`] as [string, string]] : []),
                ["Births, the year", r[8].toLocaleString("en-US")],
                ["Deaths, the year", r[9].toLocaleString("en-US")],
              ]
            : [],
          note: r ? `Births and deaths in the year to 1 July ${years[years.length - 1]}; the change since ${years[0]} is worked out here.` : "No record of it is held.",
          sources: [m.US_COUNTY_SOURCES.estimates, m.US_COUNTY_SOURCES.gazetteer, US_COUNTY_LINES],
        });
      });
      return;
    }
    const info = admin2?.[picked];
    // What can be measured and counted of it from its outline: its area, and the cities of 100,000 or more inside it.
    const area = Math.round(geoArea(c.geo as never) * 6371.0088 * 6371.0088);
    // Its bounds in longitude and latitude, a little wide: only the places inside them are tried against its outline. The
    // longitudes are measured round from its western edge, for a division across the 180th meridian, or one whose file holds
    // it past it (Kiribati's Kiritimati, at 202°).
    const [[w, s], [e, n]] = geoBounds(c.geo as never);
    const wide = (((e - w) % 360) + 360) % 360;
    const near = (lon: number, lat: number) =>
      ![w, s, e, n].every(Number.isFinite) || e - w >= 359 || (lat >= s - 0.01 && lat <= n + 0.01 && (((lon - w + 0.01) % 360) + 360) % 360 <= wide + 0.02);
    const big = cities.filter((x) => x.cc === picked && near(x.lon, x.lat) && geoContains(c.geo as never, [x.lon, x.lat])).sort((a, b) => b.people - a.people);
    const base: [string, string][] = [
      ["Area", `${area.toLocaleString("en-US")} km², from its outline`],
      ...(c.parent ? [["In", c.parent] as [string, string]] : []),
      ["Cities of 100,000+", big.length ? `${big.length} · ${big[0].name}, ${big[0].people.toLocaleString("en-US")}` : "none"],
    ];
    const card = (rows: [string, string][], counted: boolean) =>
      emit({
        kind: "county",
        key: c.id,
        name: c.name,
        parent: c.parent,
        links: [
          ...(c.at !== undefined ? [{ label: "Its window on the Municipalities page", to: `/dashboard/subnations?open=district:${picked}:${c.at}` }] : []),
          ...(c.parent ? [{ label: `${c.parent}'s record`, to: `/dashboard/subnations?country=${picked}&name=${encodeURIComponent(c.parent)}` }] : []),
        ],
        sub: `${info?.kind ? `${info.kind.charAt(0).toUpperCase()}${info.kind.slice(1)}` : "A division"}${c.parent ? ` in ${c.parent}` : ""}, ${country}`,
        rows: [...rows, ...(info ? [["Boundaries", `${info.by}, ${info.year}`] as [string, string]] : [])],
        note: counted
          ? "Measured and counted here from its outline: GeoNames' places inside it, each its own people. Below, all that is held of it."
          : "Measured here from its outline; counting its towns and villages…",
        sources: [ADMIN2_SOURCE, { label: "GeoNames — cities500 (CC BY 4.0)", url: "https://download.geonames.org/export/dump/" }],
      });
    card(base, false);
    // Its towns and villages: GeoNames' places of more than 500 people inside its outline.
    placesOf(picked)
      .then((file) => {
        const inside = (file?.places ?? []).filter((p) => near(p[2], p[1]) && geoContains(c.geo as never, [p[2], p[1]]));
        const peopled = inside.filter((p) => p[3] > 0).sort((a, b) => b[3] - a[3]);
        card(
          [
            ...base,
            ["Towns and villages", inside.length.toLocaleString("en-US")],
            ...(peopled[0] ? [["The largest", `${peopled[0][0]}, ${peopled[0][3].toLocaleString("en-US")}`] as [string, string]] : []),
            ...(peopled.length ? [["People in them", `${peopled.reduce((n, p) => n + p[3], 0).toLocaleString("en-US")}, added here`] as [string, string]] : []),
          ],
          true,
        );
      })
      .catch(() => card(base, true));
  };
  /** A county pressed: its record, and what is pressed next is a town or city in it. */
  const pressCounty = (c: County) => {
    setRegion(null);
    countyRecord(c, toPressed());
    setTrail({ state: c.parent, county: c });
    setManualPress("city");
    drawTo(c.b, CITIES_FROM, 0.6);
  };
  /** A city's record: GeoNames' count of its people, and the windows the other pages have for it. */
  const cityRecord = (c: { name: string; country: string; people: number }, emit: (p: Pressed) => void) => {
    const profile = citiesData.find((x) => x.countryCode === picked && x.name === c.name);
    const base = { kind: "city" as const, key: `${c.name}-${c.country}`, name: c.name, people: c.people, sub: `City, ${c.country}`, rows: [["People", c.people.toLocaleString("en-US")]] as [string, string][], note: "GeoNames' count of its people, of the city itself.", sources: [GEONAMES] };
    const links = profile ? [{ label: "Its profile on the Cities page", to: `/dashboard/cities?open=${profile.id}` }] : [];
    emit({ ...base, links });
    // Its place's window on the Municipalities page, by the GeoNames id its row in the country's list of places carries.
    placesOf(picked)
      .then((file) => {
        const row = file?.places.filter((p) => p[0] === c.name).sort((a, b) => b[3] - a[3])[0];
        if (row) emit({ ...base, links: [...links, { label: "Its window on the Municipalities page", to: `/dashboard/subnations?open=place:${picked}:${row[6]}` }] });
      })
      .catch(() => {});
  };
  /* The towns and villages of the county gone into, as asked: GeoNames' places of more than 500 people inside its outline, the largest first. */
  const [towns, setTowns] = useState<Town[]>([]);
  useEffect(() => {
    setTowns([]);
    const c = trail.county;
    if (!c || !picked) return;
    let off = false;
    placesOf(picked)
      .then((file) => {
        if (off || !file) return;
        const [[w, s], [e, n]] = geoBounds(c.geo as never);
        setTowns(
          file.places
            .filter((p) => p[1] >= s - 0.01 && p[1] <= n + 0.01 && (e - w >= 359 || w > e || (p[2] >= w - 0.01 && p[2] <= e + 0.01)) && geoContains(c.geo as never, [p[2], p[1]]))
            .sort((a, b) => b[3] - a[3])
            .flatMap((p) => {
              const at = PROJECTION([p[2], p[1]]);
              return at ? [{ id: p[6], name: p[0], lat: p[1], lon: p[2], people: p[3], x: at[0], y: at[1], county: c.full ?? c.name, state: c.parent }] : [];
            }),
        );
      })
      .catch(() => {});
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trail.county?.id, picked]);
  /** A town's record: GeoNames' count of its people, where it lies, and its window on the Municipalities page. */
  const townRecord = (c: Town, emit: (p: Pressed) => void) =>
    emit({
      kind: "city",
      key: `town:${c.id}`,
      name: c.name,
      people: c.people,
      town: c,
      sub: [`In ${c.county}`, c.state, shapeOf(picked)?.name].filter(Boolean).join(", "),
      rows: [["People", c.people ? c.people.toLocaleString("en-US") : "not counted"], ...(c.state ? [["In", `${c.county}, ${c.state}`] as [string, string]] : [])],
      note: "GeoNames' record of the place; its count of the people is of the place itself, and carries no date.",
      sources: [{ label: "GeoNames — cities500 (CC BY 4.0)", url: "https://download.geonames.org/export/dump/" }],
      links: [{ label: "Its window on the Municipalities page", to: `/dashboard/subnations?open=place:${picked}:${c.id}` }],
    });
  const pressTown = (c: Town) => {
    setRegion(null);
    townRecord(c, toPressed());
  };
  const pressCity = (c: { name: string; country: string; people: number }) => {
    setRegion(null);
    // A large city outside the county gone into: the way down starts again from its country.
    setTrail({});
    cityRecord(c, toPressed());
  };
  const keep = (k: number, x: number, y: number) => {
    const z = Math.max(1, Math.min(MAX_K, k));
    const hw = W / (2 * z);
    const hh = H / (2 * z);
    return { k: z, x: Math.max(hw, Math.min(W - hw, x)), y: Math.max(hh, Math.min(H - hh, y)) };
  };
  const viewRef = useRef(view);
  viewRef.current = view;
  const gliding = useRef<number | null>(null);
  /* A glide over a fifth of a second, eased, closer and further by equal steps of scale; at once in a tab not being drawn. */
  const glideTo = useCallback((to: { k: number; x: number; y: number }) => {
    if (gliding.current !== null) cancelAnimationFrame(gliding.current);
    const from = viewRef.current;
    const target = keep(to.k, to.x, to.y);
    if (document.hidden) return setView(target);
    let began: number | null = null;
    const tick = (now: number) => {
      if (began === null) began = now;
      const p = Math.min(1, (now - began) / 220);
      const e = 1 - Math.pow(1 - p, 3);
      const k = Math.exp(Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e);
      setView(keep(k, from.x + (target.x - from.x) * e, from.y + (target.y - from.y) * e));
      gliding.current = p < 1 ? requestAnimationFrame(tick) : null;
    };
    gliding.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => () => void (gliding.current !== null && cancelAnimationFrame(gliding.current)), []);
  const svgRef = useRef<SVGSVGElement | null>(null);
  /* The card by the pointer over a country, as asked: its name, its time and zone, and the point under the pointer. */
  const card = useRef<CountryHoverHandle>(null);
  /* The borders inside the countries - states and provinces, then counties and districts - and the cities: the World Maps
     page's own files, fetched after the map is drawn. A file that does not come leaves the map without that layer. */
  const [inner, setInner] = useState<{ one: { c: string; d: string }[]; two: { c: string; d: string }[] }>({ one: [], two: [] });
  const [cities, setCities] = useState<{ name: string; country: string; cc: string | null; people: number; x: number; y: number; lon: number; lat: number }[]>([]);
  // The largest first, sorted once: not at every step of a pan.
  const citiesByPeople = useMemo(() => [...cities].sort((a, b) => b.people - a.people), [cities]);
  const cityByKey = useMemo(() => new Map(cities.map((c) => [cityKeyOf(c), c])), [cities]);
  /* The names on the map, as asked: the countries' at every zoom; drawn closer, the picked country's divisions, then its
     counties and districts; and the cities once they show - as many as fit in view without meeting (MapLabels). */
  const labels = useMemo(() => {
    const cands: LabelCandidate[] = [];
    for (const s of SHAPES) if (s.code && s.a) cands.push({ key: `c-${s.name}`, text: s.name, ...s.a, size: 10, weight: 700, rank: 1 });
    // Alaska's, as asked, until it is named among the states of the country picked.
    if (ALASKA?.a && !(picked === "US" && view.k >= REGIONS_FROM)) cands.push({ key: "alaska", text: "Alaska", ...ALASKA.a, size: 10, weight: 700, rank: 1 });
    if (!countiesShown && view.k >= REGIONS_FROM && regions?.code === picked)
      for (const [i, r] of regions.list.entries()) if (r.a) cands.push({ key: `r-${r.name}-${i}`, text: r.name, ...r.a, size: 8.5, weight: 500, rank: 3 });
    if (countiesShown) for (const c of counties!.list) if (c.a) cands.push({ key: `k-${c.id}`, text: c.name, ...c.a, size: 8, weight: 500, rank: 4 });
    if (press === "city") for (const c of towns.slice(0, 80)) cands.push({ key: `w-${c.id}`, text: c.name, x: c.x + 3.4 / view.k, y: c.y, size: 8.5, rank: 2, town: true });
    if (view.k >= CITIES_FROM)
      for (const c of citiesByPeople)
        if (!(press === "city" && towns.some((x) => x.name === c.name)))
        cands.push({ key: `t-${c.name}-${c.country}-${c.x}`, text: c.name, x: c.x + (c.people >= 1e6 ? 2.6 : 1.6) / view.k, y: c.y, size: 8.5, rank: 2, town: true });
    return placeLabels(cands, { x0: view.x - W / (2 * view.k), y0: view.y - H / (2 * view.k), x1: view.x + W / (2 * view.k), y1: view.y + H / (2 * view.k), k: view.k });
  }, [view, regions, picked, counties, countiesShown, citiesByPeople, towns, press]);
  useEffect(() => {
    let off = false;
    const lines = (url: string) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((topo: Topology) =>
          (feature(topo, topo.objects.b as never) as unknown as { features: { properties: { c: string; o?: number } }[] }).features.flatMap((f) => {
            const d = PATH(f as never);
            return d ? [{ c: f.properties.c, o: f.properties.o ?? 1, d }] : [];
          }),
        )
        .catch(() => [] as { c: string; o: number; d: string }[]);
    Promise.all([lines("/geo/admin1-borders.json"), lines("/geo/admin2-borders.json")]).then(([a, b]) => {
      // The counties' file carries its states' borders too (o 1): the Natural Earth ones stand for every country it does not.
      const own = new Set(b.flatMap((l) => (l.o === 1 ? [l.c] : [])));
      if (!off) setInner({ one: [...a.filter((l) => !own.has(l.c)), ...b.filter((l) => l.o === 1)], two: b.filter((l) => l.o === 2) });
    });
    fetch("/geo/cities.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { rows: [string, string, number, number, number][] }) => {
        if (off) return;
        setCities(
          j.rows.flatMap(([name, country, people, lon, lat]) => {
            const p = PROJECTION([lon, lat]);
            return p ? [{ name, country, cc: countryForFeature(country)?.code ?? null, people, x: p[0], y: p[1], lon, lat }] : [];
          }),
        );
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  /* The wheel and a pinch draw it closer or further about the pointer; a turn that would change nothing scrolls the page. */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      const closer = e.deltaY < 0;
      const k0 = viewRef.current.k;
      if (e.deltaY === 0 || (closer ? k0 >= MAX_K : k0 <= 1)) return;
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const notches = Math.min(4, Math.abs(e.deltaY) * (e.deltaMode === 1 ? 1 / 3 : e.deltaMode === 2 ? 1 : 1 / 100));
      const factor = Math.pow(1.25, closer ? notches : -notches);
      setView((v) => {
        const k = Math.max(1, Math.min(MAX_K, v.k * factor));
        const px = v.x - W / (2 * v.k) + ((e.clientX - r.left) / r.width) * (W / v.k);
        const py = v.y - H / (2 * v.k) + ((e.clientY - r.top) / r.height) * (H / v.k);
        return keep(k, px - (px - v.x) * (v.k / k), py - (py - v.y) * (v.k / k));
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);
  /* A drag moves a map drawn closer; the press that ends a drag is not a press on a country. */
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  /** Picks a country, and glides to it. */
  const pick = (code: string) => {
    setPicked(code);
    setRegion(null);
    setPressed(null);
    setTrail({});
    setManualPress("state");
    const s = shapeOf(code);
    if (!s) return;
    const [[x0, y0], [x1, y1]] = s.main;
    const k = Math.min(MAX_K, 0.8 * Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)));
    glideTo({ k: Math.max(1.4, k), x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
  };
  /** Draws the map to an outline, at least so close, and never so close that nothing around it is seen. */
  const drawTo = (b: County["b"], least: number, share: number) => {
    const [[x0, y0], [x1, y1]] = b;
    const k = Math.min(MAX_K, share * Math.min(W / Math.max(1e-6, x1 - x0), H / Math.max(1e-6, y1 - y0)));
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    glideTo({ k: centred(Math.max(least + 0.05, k), x, y), x, y });
  };
  /** A state, province or region pressed: its record, and what is pressed next is its counties - or its cities, where no districts are held for the country. */
  const pressRegion = (name: string, geo?: Geo) => {
    setPressed(null);
    setRegion(name);
    setTrail({ state: name });
    const next: PressKind = picked === "US" || !admin2 || admin2[picked] ? "county" : "city";
    setManualPress(next);
    const r = geo ?? regions?.list.find((x) => x.name === name)?.geo;
    if (r) drawTo(mainBox(r), PRESS_NEEDS[next], 0.85);
  };
  /** Alaska pressed on the map of the world, as asked: into it, as a press on a state goes once its country is picked. */
  const pressAlaska = () => {
    if (!ALASKA) return;
    setOverAlaska(false);
    card.current?.hide();
    setPicked("US");
    setManualPress("state");
    drawTo(ALASKA.b, REGIONS_FROM, 0.85);
    setToFind({ cc: "US", kind: "region", name: "Alaska", pressed: true });
  };
  /* A place found by the search in the page's sticky bar, as asked: the map drawn to it, centred - a country picked, as a press
     on it picks it; a state or province picked out in its country, its details beside the map; a county pressed once its
     country's counties are drawn, its record beside the map; a city drawn to where the United Nations has its people
     centred - with a ring round where it lies. A place near the map's edge (Japan) is drawn as close as centring it needs.
     Where a place cannot be found on this map, its own page opens instead. */
  const [found, setFound] = useState<{ x: number; y: number } | null>(null);
  const [toFind, setToFind] = useState<{ cc: string; kind: "region" | "county"; name?: string; fips?: string; at?: { x: number; y: number }; /** Pressed on the map, not searched for: no ring is needed to show where it lies. */ pressed?: boolean } | null>(null);
  /** As close as a place at x, y must be drawn for the map, which is never moved past its edge, to be centred on it. */
  const centred = (k: number, x: number, y: number) => Math.min(MAX_K, Math.max(k, W / (2 * Math.max(1e-6, Math.min(x, W - x))), H / (2 * Math.max(1e-6, Math.min(y, H - y)))));
  const pointOf = (lon: number, lat: number) => {
    const p = PROJECTION([lon, lat]);
    return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? { x: p[0], y: p[1] } : null;
  };
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const findPlace = async (h: Hit & { at: Locate }): Promise<boolean> => {
    const a = h.at;
    // A country is found on the starburst while it is what is drawn, the globe turning to it. A state, a county or a town is
    // shown on the map, which has them.
    if (a.kind === "country" && globe && COUNTRY_POINTS[a.cc]) {
      setToFind(null);
      pick(a.cc);
      return true;
    }
    setGlobe(false);
    const glideOn = (k: number, p: { x: number; y: number }) => {
      glideTo({ k: centred(k, p.x, p.y), x: p.x, y: p.y });
      setFound(p);
    };
    if (a.kind === "country") {
      const s = shapeOf(a.cc);
      if (!s?.a) return false;
      setToFind(null);
      setPicked(a.cc);
      setManualPress("state");
      // Sized to the whole country, as a press on it draws it; centred on its mainland.
      const [[x0, y0], [x1, y1]] = s.main;
      glideOn(Math.max(1.4, Math.min(MAX_K, 0.8 * Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)))), s.a);
      return true;
    }
    if (a.kind === "state" || a.kind === "division") {
      const cc = a.kind === "state" ? "US" : a.cc;
      const s = shapeOf(cc);
      if (!s?.a) return false;
      setPicked(cc);
      setManualPress("state");
      // Drawn first to its point where its record gives one, else to its country, until its country's divisions are in to draw it to its own outline.
      const at = a.kind === "division" ? (pointOf(a.lon, a.lat) ?? undefined) : undefined;
      if (at) glideOn(2.2, at);
      else glideOn(Math.max(1.4, Math.min(MAX_K, 0.7 * Math.min(W / Math.max(1, s.a.w), H / Math.max(1, s.a.h)))), s.a);
      setToFind({ cc, kind: "region", name: a.name, at });
      return true;
    }
    if (a.kind === "county") {
      const p = pointOf(a.lon, a.lat);
      if (!p) return false;
      setPicked("US");
      setManualPress("county");
      glideOn(5, p);
      setToFind({ cc: "US", kind: "county", fips: a.fips });
      return true;
    }
    const m = await import("../data/unCities");
    const c = m.UN_CITIES.find((r) => r[0] === a.cc && fold(r[2]) === fold(a.name)) ?? m.UN_CITIES.find((r) => r[0] === a.cc && fold(r[2]).startsWith(fold(a.name)));
    const p = c && c[3] !== null && c[4] !== null ? pointOf(c[4], c[3]) : null;
    if (!p) return false;
    setToFind(null);
    setPicked(a.cc);
    setManualPress("city");
    glideOn(6, p);
    return true;
  };
  // The search stands in the page's sticky bar, as asked, and asks the map for the place through this; gone with the map.
  useEffect(() => {
    if (finder) finder.current = findPlace;
  });
  useEffect(
    () => () => {
      if (finder) finder.current = null;
    },
    [finder],
  );
  /** A chip on the bar pressed: that kind of place is what a press selects, and the map is drawn as close as it needs - to the
   *  country picked, where the map is further out than its states are pressed from - and left as it is where it is already. */
  const choosePress = (p: PressKind) => {
    setManualPress(p);
    const now = viewRef.current;
    const need = p === "state" ? REGIONS_FROM : p === "county" ? COUNTIES_PICK_FROM : p === "city" ? CITIES_FROM : 0;
    if (now.k >= need) return;
    if (p === "state") return pick(picked);
    const s = shapeOf(picked);
    const at = now.k >= REGIONS_FROM || !s ? { x: now.x, y: now.y } : (s.a ?? { x: (s.b[0][0] + s.b[1][0]) / 2, y: (s.b[0][1] + s.b[1][1]) / 2 });
    glideTo({ k: centred(need + 0.05, at.x, at.y), x: at.x, y: at.y });
  };
  /** What a press does now, said on the bar: led by the country picked, by its name as the map has it. */
  const here = picked ? (shapeOf(picked)?.name ?? picked) : "Pick a country first";
  const pressHint =
    globe
      ? `A ray for every country and territory, as long as its figure. Press one to pick it${alone ? "" : ", and the page below fills with its figures"}; press it twice to open its window.`
      : press === "country"
      ? `Point at a country and the panel by the map tells it; press it to pick it${alone ? "." : ", and the page below fills with its figures."}`
      : press === "state"
        ? regions?.code !== picked
          ? `${here}: drawing its states and provinces…`
          : regions.list.length
            ? "Point at a state, province or region to see it by the map; press it to go into it."
            : `${here}: no states or provinces are held.`
        : press === "county"
          ? counties?.code !== picked
            ? `${here}: drawing its counties and districts…`
            : counties.list.length
              ? "Point at a county or district to see it by the map; press it to go into it."
              : `${here}: no county or district outlines are held.`
          : trail.county
            ? "Press one of its towns for its record, or another county."
            : "Press a city of 100,000 people or more for its record, or a county.";

  /* A pin pressed, on the map or in the list under it: told under the map, and the map drawn to it when pressed in the list.
     Pressed on the map with the account out of sight below, the page moves just far enough to show the account's head. */
  const choose = (o: Occurrence, lon?: number, lat?: number) => {
    setOccurrence(o);
    if (lon !== undefined && lat !== undefined) {
      const p = PROJECTION([lon, lat]);
      if (p) glideTo({ k: Math.max(viewRef.current.k, 3), x: p[0], y: p[1] });
      return;
    }
    const top = panelRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top > window.innerHeight - 160) window.scrollBy({ top: top - (window.innerHeight - 280), behavior: "smooth" });
  };
  /* The disasters' pins, made once for a scale so the map's redrawing on hover passes over them; the biggest first, so none
     hides a smaller. The conflicts are no longer pinned, as asked: the regions they were in are shaded instead. */
  const pins = useMemo(() => {
    const z = view.k;
    const halo = t.isLight ? "#ffffff" : "#000000";
    const aInk = alertInks(t.isLight);
    const order: HazardAlert[] = ["Green", "Orange", "Red"];
    const hazards =
      live.hazards && gdacs.events
        ? [...gdacs.events]
            .sort((a, b) => order.indexOf(a.alert) - order.indexOf(b.alert))
            .map((h) => {
              const p = PROJECTION([h.lon, h.lat]);
              if (!p) return null;
              const r = (h.alert === "Red" ? 6.2 : h.alert === "Orange" ? 4.6 : 3.2) / z;
              return (
                <g
                  key={h.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragged.current) choose({ kind: "hazard", id: h.id });
                  }}
                  onMouseEnter={() => setHoverPin(`${h.name}: ${h.alert} alert`)}
                  // Described in the card by the pointer, as asked: what its alert means, its severity, its days, where it reaches.
                  onMouseMove={(e) => card.current?.show(e, { name: hazardName(h), kicker: `${HAZARD_KINDS[h.kind]} · ${h.alert} alert`, zone: { kind: "country", cc: h.codes[0] ?? "" }, figures: hazardPinRows(h) }, PROJECTION)}
                  onMouseLeave={() => {
                    setHoverPin(null);
                    card.current?.hide();
                  }}
                >
                  <circle cx={p[0]} cy={p[1]} r={r} fill="none" stroke={halo} strokeWidth={2.6 / z} />
                  <circle cx={p[0]} cy={p[1]} r={r} fill={aInk[h.alert]} fillOpacity={0.25} stroke={aInk[h.alert]} strokeWidth={1.3 / z} />
                </g>
              );
            })
        : null;
    return { hazards };
    // The inks follow the theme, so the theme stands for them here.
  }, [view.k, live.hazards, gdacs.events, t.isLight]);
  /* The one pressed, ringed in the map's ink over the pins. */
  const chosenAt = (() => {
    if (occurrence?.kind === "conflict" && live.conflicts && conflictData.data) {
      const r = conflictData.data.rows[occurrence.i];
      const p = r && PROJECTION([r[0], r[1]]);
      return p ? { p, r: Math.min(14, 1.6 + Math.sqrt(r[4]) * 0.35) } : null;
    }
    if (occurrence?.kind === "hazard" && live.hazards && gdacs.events) {
      const h = gdacs.events.find((x) => x.id === occurrence.id);
      const p = h && PROJECTION([h.lon, h.lat]);
      return p ? { p, r: h.alert === "Red" ? 6.2 : h.alert === "Orange" ? 4.6 : 3.2 } : null;
    }
    return null;
  })();
  /* A state, province or county found by the search, once its country's divisions or counties are in: drawn to its own
     outline and picked out, or pressed. */
  useEffect(() => {
    if (!toFind || picked !== toFind.cc) return;
    if (toFind.kind === "region") {
      if (regions?.code !== toFind.cc) return;
      const r = regions.list.find((x) => fold(x.name) === fold(toFind.name ?? ""));
      if (r?.a) {
        if (!toFind.pressed) setFound({ x: r.a.x, y: r.a.y });
        pressRegion(r.name, r.geo);
      }
      setToFind(null);
    } else if (countiesShown && counties?.code === "US") {
      const c = counties.list.find((x) => x.id === toFind.fips);
      if (c) pressCounty(c);
      setToFind(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toFind, picked, regions, counties, countiesShown]);
  const shown = hover ? shapeOf(hover) : null;
  const pickedName = picked ? (shapeOf(picked)?.name ?? picked) : "The world";
  /* What the pointer is on, as asked, for the panel by the map to tell: a country other than the one picked, or - where
     a press selects them - a state or province, a county or district, or a city of the country picked (named with it, so
     that one of the country picked before is never told as this one's). Settled a little after the pointer stops, so that
     crossing the map does not flicker the column; off the map, the column tells the place picked again. */
  const pointedNow = overAlaska
    ? "alaska"
    : hoverRegion
    ? hoverRegion.startsWith("town:")
      ? `town:${picked}:${hoverRegion.slice(5)}`
      : hoverRegion.startsWith("city:")
      ? press === "city"
        ? `city:${picked}:${hoverRegion.slice(5)}`
        : null
      : (press === "county" || press === "city") && countiesShown
        ? `county:${picked}:${hoverRegion}`
        : press === "state"
          ? `region:${picked}:${hoverRegion}`
          : null
    : hover && hover !== picked
      ? `country:${hover}`
      : null;
  const [pointed, setPointed] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setPointed(pointedNow), 120);
    return () => window.clearTimeout(id);
  }, [pointedNow]);
  /** The name of the place of this kind pointed at in the country picked, or nothing. */
  const pointedIn = (kind: "region" | "county" | "city" | "town") => (pointed?.startsWith(`${kind}:${picked}:`) ? pointed.slice(kind.length + picked.length + 2) : null);
  /* The record of the county or city pointed at - the same a press gives - kept with what it is the record of. */
  const [pointedRecord, setPointedRecord] = useState<{ at: string; p: Pressed } | null>(null);
  const pointedRef = useRef<string | null>(null);
  useEffect(() => {
    pointedRef.current = pointed;
    if (!pointed) return;
    const emit = (p: Pressed) => {
      if (pointedRef.current === pointed) setPointedRecord({ at: pointed, p });
    };
    const county = pointedIn("county");
    const city = pointedIn("city");
    const town = towns.find((x) => String(x.id) === pointedIn("town"));
    if (town) townRecord(town, emit);
    else if (county !== null) {
      const c = counties?.code === picked ? counties.list.find((x) => x.id === county) : undefined;
      if (c) countyRecord(c, emit);
    } else if (city !== null) {
      const c = cityByKey.get(city);
      if (c && c.cc === picked) cityRecord(c, emit);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointed]);
  /* What the panel by the map tells: what the pointer is on, while it is on something other than what is picked; else what is picked. */
  const pointedCountry = pointed?.startsWith("country:") ? pointed.slice(8) : null;
  const pointedRegion = regions?.code === picked ? pointedIn("region") : null;
  const pointedPlace = pointed && pointedRecord?.at === pointed ? pointedRecord.p : null;
  const column =
    pointed === "alaska" && !(picked === "US" && region === "Alaska")
      ? { code: "US", name: shapeOf("US")?.name ?? "United States", region: "Alaska", pressed: null, pointing: picked === "US" ? ("place" as const) : ("within" as const) }
      : pointedCountry && pointedCountry !== picked && shapeOf(pointedCountry)
      ? { code: pointedCountry, name: shapeOf(pointedCountry)!.name, region: null, pressed: null, pointing: "country" as const }
      : pointedRegion && !(region === pointedRegion && !pressed)
        ? { code: picked, name: pickedName, region: pointedRegion, pressed: null, pointing: "place" as const }
        : pointedPlace && pointedPlace.key !== pressed?.key
          ? { code: picked, name: pickedName, region: null, pressed: pointedPlace, pointing: "place" as const }
          : { code: picked, name: pickedName, region, pressed, pointing: null };
  /* It is read from its top again whenever it tells another place. */
  const columnRef = useRef<HTMLDivElement | null>(null);
  const told = [column.code, column.region, column.pressed?.key].join("|");
  useEffect(() => {
    columnRef.current?.scrollTo({ top: 0 });
  }, [told]);
  /* The state a county or city pressed lies in: a county of Pennsylvania's is named Delaware, so its own name does not say. */
  const inState = useMemo(() => {
    if (region || !pressed) return region ?? undefined;
    if (pressed.kind === "county") return pressed.parent;
    if (pressed.town) return pressed.town.state;
    const at = cities.find((c) => `${c.name}-${c.country}` === pressed.key);
    return at && regions?.code === picked ? [...regions.list].reverse().find((r) => geoContains(r.geo as never, [at.lon, at.lat]))?.name : undefined;
  }, [region, pressed, cities, regions, picked]);
  useEffect(() => {
    onPlace?.(picked ? { cc: picked, country: pickedName, divisions: [pressed?.name, region].filter((n): n is string => Boolean(n)), state: inState } : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, pickedName, region, pressed?.name, inState]);
  return (
    <>
    <CountryHoverCard ref={card} />
    <section id="world-map" className="scroll-mt-36 rounded-2xl overflow-hidden" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }} aria-label="The world, country by country">
      {/* One line, as asked: the whole world and what is drawn over it, then what a press on the map selects. Where it runs out of room it scrolls, as every row of chips does. */}
      <div className={globe ? "hidden" : "px-4 py-2.5 border-b"} style={{ borderColor: t.gridLine }}>
        <ChipRow label="The map">
        <p className="hidden xl:block text-[10px] font-mono uppercase tracking-widest mr-2" style={{ color: t.mutedText }}>
          The world, country by country
        </p>
        {/* The whole world, as the page opens on it, as asked: pressed, it lets the country go and draws the whole map again. */}
        <button
          type="button"
          onClick={() => {
            setPicked("");
            setManualPress("country");
            glideTo({ k: 1, x: W / 2, y: H / 2 });
          }}
          aria-pressed={!picked}
          title="The whole world: its own figures by the map and under it"
          className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer ${!picked ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"}`}
        >
          The whole world
        </button>
        {!globe && (
        <>
        {/* The conflicts and the disasters going on, as asked: each switched on and off here, in the layers' own chip. */}
        <div className="flex items-center gap-1.5" role="group" aria-label="What is drawn over the map">
          {(
            [
              ["conflicts", "Conflicts", conflictInks(t.isLight)[0], conflictData, "Shade in red the counties, districts and provinces of the armed conflicts of the latest month: where someone was killed, as the Uppsala Conflict Data Program recorded it"],
              ["hazards", "Disasters", alertInks(t.isLight).Red, gdacs, "Pin the disasters going on now - earthquakes, cyclones, floods, volcanoes, droughts, forest fires - read live from GDACS"],
              [
                "critical",
                "Critical zones",
                criticalInk(t.isLight),
                { loading: live.critical && (!critical?.read.travel || conflictData.loading || gdacs.loading), failed: false },
                "Draw in red every country a travel ban, deadly conflict, a red disaster alert or a UN humanitarian appeal names - each its body's own word, listed under the map",
              ],
            ] as const
          ).map(([id, label, ink, state, title]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setLive((l) => ({ ...l, [id]: !l[id] }));
                setOccurrence((o) => (o && (o.kind === "conflict" ? "conflicts" : "hazards") === id ? null : o));
              }}
              aria-pressed={live[id]}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
                live[id] ? "border-transparent" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
              style={live[id] ? { background: `${ink}26`, borderColor: `${ink}66`, color: ink } : undefined}
              title={title}
            >
              <span aria-hidden className="shrink-0 w-2 h-2 rounded-full" style={{ background: live[id] ? ink : "currentColor", opacity: live[id] ? 1 : 0.45 }} />
              {label}
              {/* Only the chip pressed says it is reading: the critical zones read the conflicts and the disasters without their chips. */}
              {live[id] && state.loading && <span className="font-mono opacity-70">…</span>}
              {live[id] && state.failed && <span className="font-mono opacity-70">unavailable</span>}
            </button>
          ))}
        </div>
        <span aria-hidden className="w-px h-5 mx-1.5" style={{ background: t.gridLine }} />
        {/* What a press on the map selects, as asked - the bar the Dashboard's Find a place has. */}
        <div className="flex items-center gap-1.5" role="group" aria-label="What a press on the map selects">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mr-0.5" aria-hidden>
            <span className="xl:hidden">Select</span>
            <span className="hidden xl:inline">A press selects</span>
          </span>
          {PRESS_KINDS.map(([id, label, says]) => (
            <button
              key={id}
              type="button"
              aria-pressed={press === id}
              onClick={() => choosePress(id)}
              title={says}
              aria-label={`${label}: ${says}`}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                press === id ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        </>
        )}
        </ChipRow>
      </div>
      {/* Where the map has gone down to, and what a press does now. The search of every place stood here; it is in the page's sticky bar now, as asked. */}
      <div className="px-4 py-2 border-b flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2" style={{ borderColor: t.gridLine }}>
        {/* The trail and the words in a space of one height, whatever they say, so that the map under them does not move. */}
        <div className={`min-w-0 sm:flex-1 flex flex-col justify-center gap-0.5 ${globe ? "min-h-10" : "h-10"}`}>
        {/* The way down gone so far, as asked: each step pressed goes back up to it. */}
        {picked && !globe && (
          <nav aria-label="Where the map is" className="cs-chip-row flex items-center gap-1 overflow-x-auto text-[11px] font-sans" style={{ color: t.mutedText }}>
            {[
              { name: pickedName, go: () => pick(picked), on: !trail.state && !trail.county && pressed?.kind !== "city" },
              ...(trail.state ? [{ name: trail.state, go: () => pressRegion(trail.state!), on: !trail.county && pressed?.kind !== "city" }] : []),
              ...(trail.county ? [{ name: trail.county.full ?? trail.county.name, go: () => pressCounty(trail.county!), on: pressed?.kind !== "city" }] : []),
              ...(pressed?.kind === "city" ? [{ name: pressed.name, go: undefined, on: true }] : []),
            ].map((x, i) => (
              <span key={`${i}-${x.name}`} className="inline-flex items-center gap-1">
                {i > 0 && <CaretRight size={10} aria-hidden />}
                {x.go && !x.on ? (
                  <button type="button" onClick={x.go} className="underline decoration-dotted underline-offset-2 hover:text-foreground cursor-pointer" title={`Back to ${x.name}`}>
                    {x.name}
                  </button>
                ) : (
                  <span className="font-semibold" style={{ color: t.headText }} aria-current="location">
                    {x.name}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        <p className={`min-w-0 text-[12px] font-sans leading-snug ${globe ? "" : picked ? "truncate" : "line-clamp-2"}`} style={{ color: t.bodyText }} title={pressHint} aria-live="polite">
          {pressHint}
        </p>
        </div>
        {/* The flat map, or the Dashboard's starburst in its place, as asked. */}
        <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="How the world is drawn">
          {(
            [
              [false, "Map", MapTrifold, "The world on a flat map, down to the county and the town"],
              [true, "Starburst", GlobeHemisphereWest, "The world on a globe that turns, with a ray for every country as long as its figure"],
            ] as const
          ).map(([to, label, Icon, title]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setGlobe(to);
                if (!to) return;
                // What is drawn over the map, and told under it, goes with it.
                setLive({ conflicts: false, hazards: false, critical: false });
                setOccurrence(null);
                setHover(null);
                setHoverRegion(null);
                setOverAlaska(false);
                card.current?.hide();
              }}
              aria-pressed={globe === to}
              title={title}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${globe === to ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"}`}
            >
              <Icon size={12} weight="fill" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>
      {/* What the map tells of a place on its right, as asked, and under it on a narrower screen. The map alone sets the height:
          the column takes it and scrolls inside, so that the map and its container keep one size whatever is picked. */}
      {globe && (
        <Suspense fallback={<div className="h-[36rem] flex items-center justify-center"><SiteLoading /></div>}>
          <CountryBurst
            inMap={{
              picked,
              onPick: (code) => {
                if (code) return pick(code);
                setPicked("");
                setManualPress("country");
                glideTo({ k: 1, x: W / 2, y: H / 2 });
              },
              told: picked ? <PickedColumn named={false} code={picked} name={pickedName} t={t} region={region} onClearRegion={() => setRegion(null)} pressed={pressed} onClearPressed={() => setPressed(null)} /> : null,
            }}
          />
        </Suspense>
      )}
      {/* The map keeps its place, unseen, while the starburst stands in it: as close, and on what it was on, when it comes back. */}
      <div className={globe ? "hidden" : "grid grid-cols-1 min-[900px]:grid-cols-[minmax(0,1fr)_16rem] min-[900px]:min-h-[19rem] xl:grid-cols-[minmax(0,1fr)_19rem]"}>
        <div className="relative p-3 min-w-0">
          <svg
            ref={svgRef}
            viewBox={`${view.x - W / (2 * view.k)} ${view.y - H / (2 * view.k)} ${W / view.k} ${H / view.k}`}
            className={`w-full h-auto block touch-none select-none ${view.k > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
            role="img"
            aria-label="World map, every country in one colour. Scroll or pinch to zoom, drag to move, press a country for its figures."
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, moved: false };
              dragged.current = false;
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || viewRef.current.k <= 1) return;
              const r = svgRef.current!.getBoundingClientRect();
              const dx = e.clientX - d.x;
              const dy = e.clientY - d.y;
              if (!d.moved && Math.hypot(dx, dy) < 4) return;
              d.moved = true;
              dragged.current = true;
              d.x = e.clientX;
              d.y = e.clientY;
              setView((v) => keep(v.k, v.x - (dx / r.width) * (W / v.k), v.y - (dy / r.height) * (H / v.k)));
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerLeave={() => {
              drag.current = null;
            }}
          >
            <path strokeWidth={1 / view.k} d={SPHERE} fill={t.isLight ? "rgba(0,0,0,0.02)" : "rgba(255,255,255,0.015)"} stroke={t.gridLine} />
            <path d={GRID} fill="none" stroke={t.isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.07)"} strokeWidth={(0.6) / view.k} />
            {land.map((s) => {
              const on = (hover !== null && hover === s.code) || s.code === picked;
              return (
                <path
                  key={s.key}
                  d={s.d()}
                  className={s.code ? "cursor-pointer" : undefined}
                  onClick={() => {
                    if (dragged.current) return;
                    // Gone into the country, its own ground between two places is not a press on the country again.
                    if (s.code && !(s.code === picked && press !== "country" && view.k >= REGIONS_FROM)) pick(s.code);
                  }}
                  // Translucent inside a bright edge of its own colour, as the World Maps page draws; a little more solid when picked or pointed at.
                  fill={s.code || s.extra ? inkOf(s.code) : t.isLight ? "#e5e7eb" : "#1a1a20"}
                  fillOpacity={s.code || s.extra ? (on ? FILL_ON : FILL) : 1}
                  stroke={s.code || s.extra ? inkOf(s.code) : t.isLight ? "#cbd5e1" : "#3a3a44"}
                  // A country too small to see at this distance has a heavier edge, so that its islands' own shapes show; every other the usual.
                  strokeWidth={(s.area * view.k * view.k < 6 ? 1.6 : 0.7) / view.k}
                  onMouseEnter={() => s.code && setHover(s.code)}
                  onMouseMove={(e) => s.code && !drag.current?.moved && card.current?.show(e, { name: s.name, zone: { kind: "country", cc: s.code }, ...(live.critical || live.conflicts || live.hazards ? { figures: layerRows(s.code) } : {}) }, PROJECTION)}
                  onMouseLeave={() => {
                    setHover(null);
                    card.current?.hide();
                  }}
                />
              );
            })}
            {/* Alaska, as asked: pointed at and pressed as itself, by the United States' own outline as it is drawn at this scale. Its states drawn, it is one of them. */}
            {ALASKA && !(picked === "US" && view.k >= REGIONS_FROM) && (
              <g clipPath="url(#worldview-alaska)">
                <clipPath id="worldview-alaska">
                  <rect x={0} y={0} width={ALASKA.part.w} height={ALASKA.part.h} />
                </clipPath>
                {land.flatMap((s) =>
                  s.code === "US"
                    ? [
                        <path
                          key={`alaska-${s.key}`}
                          d={s.d()}
                          className="cursor-pointer"
                          fill={MAP_INK}
                          fillOpacity={overAlaska ? 0.32 : 0}
                          onClick={() => {
                            if (!dragged.current) pressAlaska();
                          }}
                          onMouseEnter={() => setOverAlaska(true)}
                          onMouseMove={(e) => !drag.current?.moved && card.current?.show(e, { name: "Alaska", kicker: s.name, zone: { kind: "division", cc: "US", name: "Alaska" } }, PROJECTION)}
                          onMouseLeave={() => {
                            setOverAlaska(false);
                            card.current?.hide();
                          }}
                        />,
                      ]
                    : [],
                )}
              </g>
            )}
            {/* The critical zones, as asked: each country named drawn in red over its own colour - the more of the four that name it, the more solid - and not pressed itself. */}
            {live.critical && critical && (
              <g pointerEvents="none" aria-hidden>
                {land.map((s) => {
                  const rs = s.code ? critical.zones.get(s.code) : undefined;
                  if (!rs) return null;
                  const n = namedBy(rs);
                  // Named by one of the four, a faint red; by each more, more solid and a heavier edge.
                  return <path key={`crit-${s.key}`} d={s.d()} fill={criticalInk(t.isLight)} fillOpacity={0.06 + 0.13 * (n - 1)} stroke={criticalInk(t.isLight)} strokeOpacity={0.45 + 0.18 * (n - 1)} strokeWidth={(0.6 + 0.5 * (n - 1)) / view.k} strokeLinejoin="round" />;
                })}
              </g>
            )}
            {/* The counties, districts and provinces the conflicts were in, as asked: in the Conflicts layer's red. A county or
                district is more solid, a province UCDP could place its events only in fainter. With no pins over them now, as
                asked, each tells its own figures by the pointer, and pressed gives the account of its deadliest place. */}
            {live.conflicts && conflictAreaPaths && conflictData.data && (
              <g clipPath="url(#worldview-land)">
                {conflictAreaPaths.map((a) => (
                  <path
                    key={a.key}
                    d={a.d}
                    fill={conflictInks(t.isLight)[0]}
                    fillOpacity={(a.county ? 0.5 : 0.22) + (hoverArea === a.key ? 0.2 : 0)}
                    stroke={conflictInks(t.isLight)[0]}
                    strokeOpacity={0.85}
                    strokeWidth={(a.county ? 0.4 : 0.7) / view.k}
                    strokeLinejoin="round"
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!dragged.current) choose({ kind: "conflict", i: a.deadliest });
                    }}
                    onMouseEnter={() => {
                      setHover(a.cc);
                      setHoverArea(a.key);
                      setHoverPin(`${a.name}: ${a.deaths.toLocaleString("en")} killed`);
                    }}
                    onMouseMove={(e) =>
                      conflictData.data &&
                      !drag.current?.moved &&
                      card.current?.show(e, { name: a.name, kicker: `${a.county ? "County or district" : "Province"} · ${shapeOf(a.cc)?.name ?? a.cc}`, zone: { kind: "country", cc: a.cc }, figures: conflictAreaRows(conflictData.data, a.rows, a.county) }, PROJECTION)
                    }
                    onMouseLeave={() => {
                      setHover(null);
                      setHoverArea(null);
                      setHoverPin(null);
                      card.current?.hide();
                    }}
                  />
                ))}
              </g>
            )}
            {/* The borders inside each country, in its own colour and dimmer than its edge, kept inside the land as drawn here: inside all
                of it while the map is far out; drawn closer, each country's inside its own outline, so that none runs over a border. */}
            <defs>
              {(!finest || live.conflicts) && (
                <clipPath id="worldview-land">
                  <path d={joined(land)} />
                </clipPath>
              )}
              <clipPath id="worldview-picked">
                <path d={joined(ownLand)} />
              </clipPath>
              {finest &&
                [...new Set(land.flatMap((s) => (s.code ? [s.code] : [])))].map((code) => (
                  <clipPath key={code} id={`worldview-in-${code}`}>
                    <path d={joined(land.filter((s) => s.code === code))} />
                  </clipPath>
                ))}
            </defs>
            {!finest ? (
              <g clipPath="url(#worldview-land)" fill="none" strokeLinejoin="round" pointerEvents="none">
                {inner.one.map((l, i) => (
                  <path key={`b1-${i}`} d={l.d} stroke={inkOf(l.c)} strokeOpacity={0.6} strokeWidth={0.5 / view.k} />
                ))}
              </g>
            ) : (
              [...new Set(land.flatMap((s) => (s.code ? [s.code] : [])))].map((code) => {
                const fine = fineness === "10m" ? innerFine.get(code) : undefined;
                const two = fine ? fine.county.filter((c) => boxesMeet(c.b, seen)) : inner.two.filter((l) => l.c === code);
                const one = fine ? fine.state.filter((c) => boxesMeet(c.b, seen)) : inner.one.filter((l) => l.c === code);
                return (
                  <g key={code} clipPath={`url(#worldview-in-${code})`} fill="none" stroke={inkOf(code)} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none">
                    {view.k >= COUNTIES_FROM && two.map((l, i) => <path key={`2-${i}`} d={l.d} strokeOpacity={Math.min(0.75, 0.3 + 0.05 * view.k)} strokeWidth={0.35 / view.k} />)}
                    {/* The states' a little heavier than their counties', the two being lines of one tracing. */}
                    {one.map((l, i) => (
                      <path key={`1-${i}`} d={l.d} strokeOpacity={view.k >= COUNTIES_FROM ? 0.95 : 0.6} strokeWidth={(view.k >= COUNTIES_FROM ? 0.9 : 0.5) / view.k} />
                    ))}
                  </g>
                );
              })
            )}
            {/* The country picked, by its divisions, once drawn closer: each lit when pointed at and pressed. */}
            {/* Closer still, the country picked by its counties, districts and municipalities, where they are held: those in view. */}
            {countiesShown && (
              // Pressed where a county is what a press selects, and - so that a reader can go across to the next one - under the towns; drawn all the same.
              <g pointerEvents={press === "county" || press === "city" ? undefined : "none"} clipPath={ownClip}>
                {counties!.list.map((c) => {
                  const hw = W / (2 * view.k);
                  const hh = H / (2 * view.k);
                  if (c.b[1][0] < view.x - hw || c.b[0][0] > view.x + hw || c.b[1][1] < view.y - hh || c.b[0][1] > view.y + hh) return null;
                  return (
                    <path
                      key={c.id}
                      d={c.d}
                      className="cursor-pointer"
                      fill={inkOf(picked)}
                      fillOpacity={0}
                      onClick={() => {
                        if (!dragged.current) pressCounty(c);
                      }}
                      onMouseEnter={() => setHoverRegion(c.id)}
                      // The card by the pointer, as for a country: its name, what it lies in, its time and zone, and the point.
                      onMouseMove={(e) =>
                        !drag.current?.moved &&
                        card.current?.show(
                          e,
                          { name: c.name, kicker: [c.parent, pickedName].filter(Boolean).join(", "), zone: picked === "US" ? { kind: "county", state: c.parent ?? "", fips: c.id } : { kind: "district", cc: picked, parent: c.parent, name: c.name } },
                          PROJECTION,
                        )
                      }
                      onMouseLeave={() => {
                        setHoverRegion(null);
                        card.current?.hide();
                      }}
                    />
                  );
                })}
              </g>
            )}
            {/* Over the counties where a state is what a press selects, however close the map is drawn. */}
            {(press === "state" || !countiesShown) && view.k >= REGIONS_FROM && regions?.code === picked && (
              <g pointerEvents={press === "state" ? undefined : "none"} clipPath={ownClip}>
                {regions.list.map((r, i) => (
                  <path
                    key={`${r.name}-${i}`}
                    d={r.d}
                    className="cursor-pointer"
                    fill={inkOf(picked)}
                    fillOpacity={0}
                    onClick={() => {
                      if (!dragged.current) pressRegion(r.name, r.geo);
                    }}
                    onMouseEnter={() => setHoverRegion(r.name)}
                    onMouseMove={(e) => !drag.current?.moved && card.current?.show(e, { name: r.name, kicker: pickedName, zone: { kind: "division", cc: picked, name: r.name } }, PROJECTION)}
                    onMouseLeave={() => {
                      setHoverRegion(null);
                      card.current?.hide();
                    }}
                  />
                ))}
              </g>
            )}
            {/* What is lit: the state gone into, faintly, while its counties and towns are pressed; the state or county pressed; and the one pointed at. */}
            {regions?.code === picked &&
              view.k >= REGIONS_FROM &&
              regions.list.flatMap((r, i) => {
                const opacity = press === "state" ? (region === r.name ? 0.5 : hoverRegion === r.name ? 0.28 : 0) : trail.state === r.name ? 0.2 : 0;
                return opacity ? [<Lit key={`lit-r-${i}`} id={`worldview-lit-r-${i}`} d={r.d} b={r.b} seen={seen} others={regions.list} clip={ownClip} ink={inkOf(picked)} opacity={opacity} within={r.within} />] : [];
              })}
            {countiesShown &&
              press !== "state" &&
              press !== "country" &&
              counties!.list.flatMap((c) => {
                const on = (pressed?.kind === "county" && pressed.key === c.id) || (press === "city" && trail.county?.id === c.id);
                const opacity = on ? (press === "city" ? 0.42 : 0.6) : hoverRegion === c.id ? 0.32 : 0;
                return opacity ? [<Lit key={`lit-c-${c.id}`} id={`worldview-lit-c-${c.at ?? c.id}`} d={c.d} b={c.b as Box} seen={seen} others={counties!.list as { d: string; b: Box }[]} clip={ownClip} ink={inkOf(picked)} opacity={opacity} />] : [];
              })}
            {/* The towns and villages of the county gone into, each pressed for its record. */}
            {press === "city" &&
              towns.map((c) => {
                const on = pressed?.key === `town:${c.id}`;
                return (
                  <circle
                    key={c.id}
                    cx={c.x}
                    cy={c.y}
                    r={(on ? 5 : c.people >= 20000 ? 3.6 : 2.6) / view.k}
                    className="cursor-pointer"
                    fill={on ? inkOf(picked) : t.headText}
                    fillOpacity={0.9}
                    stroke={t.isLight ? "#ffffff" : "#000000"}
                    strokeWidth={0.8 / view.k}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!dragged.current) pressTown(c);
                    }}
                    onMouseEnter={() => setHoverRegion(`town:${c.id}`)}
                    onMouseMove={(e) => !drag.current?.moved && card.current?.show(e, { name: c.name, kicker: [c.county, c.state].filter(Boolean).join(", "), zone: { kind: "country", cc: picked }, figures: [["People", c.people ? c.people.toLocaleString("en-US") : "not counted"]] }, PROJECTION)}
                    onMouseLeave={() => {
                      setHoverRegion(null);
                      card.current?.hide();
                    }}
                  />
                );
              })}
            {/* The cities, as points named on pointing at them, once the map is drawn close enough to tell them apart. */}
            {view.k >= CITIES_FROM &&
              cities.map((c) => {
                // One of the county gone into is among its towns.
                if (press === "city" && towns.some((x) => x.name === c.name && Math.hypot(x.x - c.x, x.y - c.y) < 0.6)) return null;
                // Only those in view, so that a close map draws few.
                const hw = W / (2 * view.k);
                const hh = H / (2 * view.k);
                if (Math.abs(c.x - view.x) > hw || Math.abs(c.y - view.y) > hh) return null;
                return (
                  <circle key={`${c.name}-${c.country}-${c.x}`} cx={c.x} cy={c.y} r={((c.people >= 1e6 ? 2.6 : 1.6) * (pressed?.kind === "city" && pressed.key === `${c.name}-${c.country}` ? 1.8 : 1)) / view.k} fill={pressed?.kind === "city" && pressed.key === `${c.name}-${c.country}` ? inkOf(picked) : t.headText} fillOpacity={0.9} stroke={t.cardBg} strokeWidth={0.6 / view.k} className={c.cc === picked && press === "city" ? "cursor-pointer" : undefined} pointerEvents={press === "city" ? undefined : "none"} onClick={() => press === "city" && c.cc === picked && !dragged.current && pressCity(c)} onMouseEnter={() => c.cc === picked && setHoverRegion(`city:${cityKeyOf(c)}`)} onMouseLeave={() => setHoverRegion(null)}>
                    <title>{`${c.name}, ${c.country}: ${c.people.toLocaleString("en-US")} people (GeoNames)`}</title>
                  </circle>
                );
              })}
            {/* The names of the places on it, as asked. */}
            {/* The conflicts and the disasters going on, as asked: over the countries and under the names. */}
            {pins.hazards && <g>{pins.hazards}</g>}
            {chosenAt && (
              <circle cx={chosenAt.p[0]} cy={chosenAt.p[1]} r={(chosenAt.r + 3) / view.k} fill="none" stroke={t.headText} strokeWidth={1.6 / view.k} pointerEvents="none" />
            )}
            {/* The place the search found: a ring round where it lies, until another is found. */}
            {found && (
              <g pointerEvents="none" aria-hidden>
                <circle cx={found.x} cy={found.y} r={10 / view.k} fill="none" stroke={t.headText} strokeWidth={1.6 / view.k}>
                  <animate attributeName="r" values={`${7 / view.k};${15 / view.k};${7 / view.k}`} dur="1.6s" repeatCount="indefinite" />
                  <animate attributeName="stroke-opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite" />
                </circle>
                <circle cx={found.x} cy={found.y} r={2.4 / view.k} fill={t.headText} stroke={t.isLight ? "#ffffff" : "#000000"} strokeWidth={0.8 / view.k} />
              </g>
            )}
            <MapLabels labels={labels} k={view.k} />
          </svg>
          {/* Closer and further, and the whole map again: the outline map's round buttons, at the map's corner. */}
          <div className="absolute top-5 right-5 flex items-center gap-1">
            <button type="button" onClick={() => glideTo({ ...viewRef.current, k: viewRef.current.k / 1.6 })} disabled={view.k <= 1} aria-label="Draw the map further out" title="Further out" className={TOOL}>
              <MagnifyingGlassMinus size={13} aria-hidden />
            </button>
            <button type="button" onClick={() => glideTo({ ...viewRef.current, k: viewRef.current.k * 1.6 })} disabled={view.k >= MAX_K} aria-label="Draw the map closer" title="Closer" className={TOOL}>
              <MagnifyingGlassPlus size={13} aria-hidden />
            </button>
            {view.k > 1 && (
              <button type="button" onClick={() => glideTo({ k: 1, x: W / 2, y: H / 2 })} aria-label="The whole map again" title="The whole map" className={TOOL}>
                <ArrowCounterClockwise size={13} aria-hidden />
              </button>
            )}
          </div>
          {/* What the pointer is on, in the map's corner: a pill of the same make as the zoom buttons, as asked. */}
          <div className="absolute left-5 bottom-5 max-w-[calc(100%-2.5rem)] h-7 px-3 rounded-full border border-border bg-background/70 flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground truncate">
            {hoverPin ? (
              <>
                <span className="font-sans font-semibold text-foreground truncate">{hoverPin}</span>
                <span>{hoverArea ? "press for its deadliest place" : "press for its account"}</span>
              </>
            ) : hoverRegion && view.k >= REGIONS_FROM ? (
              <>
                <span className="font-sans font-semibold text-foreground truncate">{hoverRegion.startsWith("town:") ? (towns.find((x) => `town:${x.id}` === hoverRegion)?.name ?? "") : hoverRegion.startsWith("city:") ? (cityByKey.get(hoverRegion.slice(5))?.name ?? "") : countiesShown ? (counties!.list.find((c) => c.id === hoverRegion)?.name ?? hoverRegion) : hoverRegion}</span>
                <span>press for its record</span>
              </>
            ) : overAlaska ? (
              <>
                <span className="font-sans font-semibold text-foreground truncate">Alaska</span>
                <span>press to go into it</span>
              </>
            ) : shown ? (
              <>
                <span className="font-sans font-semibold text-foreground truncate">{shown.name}</span>
                <span>press for its figures</span>
              </>
            ) : (
              <span className="truncate">Scroll to zoom, drag to move · press a country, then its state, its county and its town</span>
            )}
          </div>
        </div>
        {/* The place pointed at or picked, or the world until one is: what it is and who leads it, as asked. */}
        <div className="relative min-w-0 border-t min-[900px]:border-t-0 min-[900px]:border-l" style={{ borderColor: t.gridLine }}>
          <div ref={columnRef} className="min-[900px]:absolute min-[900px]:inset-0 min-[900px]:overflow-y-auto" role="region" tabIndex={0} aria-label="The place on the map">
            {globe ? null : column.code ? (
              <PickedColumn code={column.code} name={column.name} t={t} region={column.region} onClearRegion={() => setRegion(null)} pressed={column.pressed} onClearPressed={() => setPressed(null)} pointing={column.pointing} />
            ) : (
              <WorldColumn overviewFoot={worldFoot} />
            )}
          </div>
        </div>
      </div>
      <div className={globe ? "hidden" : "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-t"} style={{ borderColor: t.gridLine }}>
        <p className="text-[10px] font-sans flex-1 min-w-[12rem]" style={{ color: t.mutedText }}>
          Every country in one colour, the one picked drawn more solid; point at one and the panel by the map tells it, press it for its own figures. The {new Set(shapes.flatMap((s) => (s.code ? [s.code] : []))).size} countries the map draws; the smallest, the island nations among them, from a finer tracing, each with a heavier edge so that it shows.
        </p>
        <SourceLink sources={[{ label: "Natural Earth, via world-atlas — country outlines (public domain)", url: "https://github.com/topojson/world-atlas" }, { label: "geoBoundaries (gbOpen, each country's under its publisher's open licence) and Natural Earth (public domain) — state, province, county and district borders", url: "https://www.geoboundaries.org/" }, { label: "GeoNames — cities of 100,000 or more (CC BY 4.0)", url: "https://www.geonames.org/" }]} />
      </div>
    </section>
    {/* The account of the conflict or disaster pressed, as asked: under the map, while either is on it. */}
    {/* The critical zones listed, as asked: under the map while their chip is pressed. */}
    {live.critical && critical && (
      <CriticalZonesPanel
        t={t}
        data={critical}
        ink={criticalInk(t.isLight)}
        nameOf={nameOfCode}
        onPick={(code) => {
          pick(code);
          document.getElementById("world-map")?.scrollIntoView({ block: "start", behavior: "smooth" });
        }}
      />
    )}
    {(live.conflicts || live.hazards) && (
      <div ref={panelRef} className="scroll-mt-36">
        <OccurrencePanel
          t={t}
          show={live}
          conflicts={live.conflicts ? conflictData.data : null}
          hazards={live.hazards ? gdacs.events : null}
          hazardsAt={gdacs.at}
          hazardsFailed={gdacs.failed}
          occurrence={occurrence}
          onSelect={(o, lon, lat) => choose(o, lon, lat)}
          countryAt={countryAt}
          picked={{ code: picked, name: pickedName }}
          onPickCountry={(code) => {
            pick(code);
            document.getElementById("world-map")?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        />
      </div>
    )}
    <PageOnly>
    {/* The world as one place, as asked: the Dashboard's World card - the same card and the same window - under the map, while
        the whole world is shown only, as asked; a country picked has its own figures there instead. */}
    {/* First what is happening now, as asked: the world's status, until a country is picked - which has its own there. */}
    {!picked && (
      <Suspense fallback={<div className="rounded-2xl h-[5rem] modal-tile" aria-hidden />}>
        <CurrentStatus card of={{ kind: "world" }} name="the world" />
      </Suspense>
    )}
    {!picked && <WorldCard overviewFoot={worldFoot} />}
    {/* While no country is picked - as the page opens, as asked - the world's own figures, every one the site holds, by subject:
        the World window's body, set out here. A country picked fills the panels under the map with its own instead. */}
    {!picked ? (
      <WorldFigures inline />
    ) : (
      <>
    {/* The country picked: its own figures, filled in under the map. */}
    {/* The state, county or city pressed on the map: its own figures, above its country's, as asked. */}
    {(() => {
      // What lies in a shape, and how large it is: the cities of 100,000 or more inside its outline (GeoNames'), and its area worked out from the outline.
      const inside = (geo: unknown) =>
        cities
          .filter((c) => c.cc === picked && geoContains(geo as never, [c.lon, c.lat]))
          .sort((a, b) => b.people - a.people)
          .slice(0, 10)
          .map((c) => ({ name: c.name, people: c.people }));
      const km2 = (geo: unknown) => Math.round(geoArea(geo as never) * 6371.0088 * 6371.0088);
      const countyShape = pressed?.kind === "county" ? counties?.list.find((c) => c.id === pressed.key) : undefined;
      const regionShape = region ? regions?.list.find((r) => r.name === region) : undefined;
      const cityAt = pressed?.kind === "city" ? (pressed.town ?? cities.find((c) => `${c.name}-${c.country}` === pressed.key)) : undefined;
      const cityRegion = cityAt && regions?.code === picked ? [...regions.list].reverse().find((r) => geoContains(r.geo as never, [cityAt.lon, cityAt.lat]))?.name : undefined;
      const place: PressedPlace | null = pressed
        ? pressed.kind === "county"
          ? { kind: "county", cc: picked, id: pressed.key, name: pressed.name, parent: pressed.parent, sub: pressed.sub, cities: countyShape ? inside(countyShape.geo) : [], areaKm2: countyShape ? km2(countyShape.geo) : undefined, geo: countyShape?.geo, at: countyShape?.at }
          : { kind: "city", cc: picked, name: pressed.name, people: pressed.people ?? 0, region: pressed.town?.state ?? cityRegion, at: cityAt && [cityAt.lon, cityAt.lat], district: pressed.town?.county, id: pressed.town?.id }
        : region
          ? { kind: "region", cc: picked, name: region, cities: regionShape ? inside(regionShape.geo) : [], geo: regionShape?.geo }
          : null;
      return (
        <>
          {/* A miniature map of what is picked, as asked, above its figures: the country, or the state, county or city pressed in it. */}
          <AreaMiniMap t={t} code={picked} country={pickedName} place={place} city={cityAt ? { name: cityAt.name, lon: cityAt.lon, lat: cityAt.lat } : undefined} />
          {/* Its current status, as asked: the state's where one of the United States is picked or pressed in; elsewhere the
              country's, which says that it is, since the site gathers none for the parts of other countries. */}
          {(() => {
            const inState = picked === "US" && place ? usStatesData.find((s) => s.name === (place.kind === "region" ? place.name : place.kind === "county" ? place.parent : place.region)) : undefined;
            const within = !place || (inState && place.kind === "region") ? undefined : place.name;
            return (
              <Suspense fallback={<div className="rounded-2xl h-[5rem] modal-tile" aria-hidden />}>
                <CurrentStatus
                  card
                  key={inState?.id ?? picked}
                  of={inState ? { kind: "state", state: inState } : { kind: "country", code: picked, name: pickedName }}
                  name={inState?.name ?? inSentence(pickedName)}
                  within={within}
                />
              </Suspense>
            );
          })()}
          {place && <PlaceFigures key={`${place.kind}-${place.name}`} place={place} country={pickedName} />}
        </>
      );
    })()}
    <CountryDashboard code={picked} name={pickedName} />
    {/* The country's policy areas, as the Policy page draws them, as asked: its cards, sideways, and what it spends on each. */}
    <section id="policy-areas" className="scroll-mt-36 rounded-2xl overflow-hidden" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }} aria-label={`${pickedName}'s policy areas`}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 border-b" style={{ borderColor: t.gridLine }}>
        <p className="text-[10px] font-mono uppercase tracking-widest flex-1" style={{ color: t.mutedText }}>
          Policy areas · {pickedName}
        </p>
        <Link to="/dashboard/policy" className="text-[10px] font-sans hover:underline" style={{ color: t.mutedText }}>
          Every country's, on the Policy page
        </Link>
      </div>
      <div className="px-4 pb-4 pt-1 min-w-0">
        <Suspense fallback={<SiteLoading label="Loading its policy areas" />}>
          <CountryPolicyAreas key={picked} code={picked} />
        </Suspense>
      </div>
    </section>
    {/* The History page's historic accounts, for the country picked here, as asked: its unrest, revolutions, wars, terrorism, disasters and epidemics as the records hold them. */}
    <NewsHistory id="place-history" initial={picked} under='nav[aria-label="Worldview sections"]' />
      </>
    )}
    </PageOnly>
    </>
  );
}
