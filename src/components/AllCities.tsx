/**
 * Every city the United Nations counts, under the Cities page's profiled
 * few - laid out as the Subnations page is: a card for each country, drawn
 * as the Countries page draws its own; a country's card opens a window
 * holding every one of its cities, a card each; and a city's card opens the
 * city's own window over it.
 *
 * The profiled cities above have a window of their own, written and sourced
 * city by city. These have what one body publishes for every city alike
 * (unCities.ts: the UN's World Urbanization Prospects, 2025 Revision): where
 * the city is, whether it is its country's capital, its population in 1975,
 * 2000 and 2025 and the UN's projection for 2050, its land area and its
 * density. A change is worked out here from two of those figures, and says
 * so. What the UN does not publish for every city is not shown, and the
 * window says which parts those are.
 *
 * A city's window is laid out as a profiled city's is: its country, continent
 * and rank at the head, the "see also" row, and three tabs - Overview,
 * Laws, Map. The Overview opens on its people and place, then its
 * country's economy and quality of life, named as the country's; the plain
 * record the window first held - identity, geography, demographics - is one
 * of the Overview's sections.
 *
 * The Laws tab is the law the city is under (PlaceLaws): its country's legal
 * system, constitution, courts, citizenship and vote, as the CIA World
 * Factbook wrote them, said to be the country's - no body gathers the
 * by-laws of the world's cities. It stands where a History tab stood, which
 * looked for the city's Wikipedia article and for many cities found none;
 * useArticle, which did the looking, is kept below and is not called.
 *
 * What is listed, and in what order, is the page's to say (its sticky bar):
 * the search, the continent and the order are passed in. The countries open
 * in the order of their largest city, so that the countries of the world's
 * great cities come first: no body measures how well a city is known, and
 * its size is what the UN publishes for every one. They can also be put in
 * order of the people in all their cities, of the country's income a person
 * (the World Bank's, the country's and not its cities'), of how many cities
 * they have, or of name.
 *
 * A city is what the UN's method draws - built-up land of at least 1,500
 * people to a km² holding 50,000 or more - not the administrative city, so
 * its figure can differ from the one its own council gives.
 *
 * Loaded when the page reaches it: the list is some twelve thousand cities.
 * `openId` ("un-<country>-<code>") opens one city's window - the Dashboard's
 * map sends its presses here that way.
 */
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { SLIM_TRACK, slimFill } from "./SlimBars";
import { useNavigate } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "@/lib/charts";
import { ArrowLeft, ArrowRight, ArrowsIn, ArrowsOut, ListBullets, MagnifyingGlass, MapPin, MapTrifold, Scales, Star, X } from "@phosphor-icons/react";
import { ECONOMY_INDICATORS, ECONOMY_INDICATORS_SOURCE } from "../data/economyIndicators";
import { ECONOMY_OF } from "../data/placeIndex";
import { countriesData } from "../data/countriesData";
import { COUNTRY_INDICATORS } from "../data/countryIndicators";
import { byPeople, countryPeople, peopleSource, peopleSources } from "../lib/countryPeople";
import { UN_CITIES, UN_CITIES_SOURCE, UN_CITY_YEARS, type UnCity } from "../data/unCities";
import { CHIP_TEXT, TONE } from "@/lib/chipTone";
import { flagColor } from "../lib/flagColor";
import { lockScroll } from "../lib/scrollLock";
import { ChartNote, FigureRow } from "./ModalCharts";
import { FollowStar } from "./FollowStar";
import PeoplePanel from "./PeoplePanel";
import { WindowGroup } from "./WindowGroup";
import { WindowTitle } from "./WindowTitle";
import { LocalTime } from "./LocalTime";
import { PROFILED, PROFILES, namesOf, plain, unCityId } from "../lib/profiledCities";
import CityAnalysis from "./CityAnalysis";
import PostalCodes from "./PostalCodes";
import PlaceIndexes from "./PlaceIndexes";
import TaxPanel from "./TaxPanel";
import { cityPostal, usePlacePostal } from "../lib/placePostal";
import { CountryOutline } from "./PlaceOutlines";
import { SeeAlso } from "./SeeAlso";
import { figureText } from "./FigureText";

/** The city's country's quality of life, as a profiled city's window gives it: loaded when a window opens. */
const CountryQuality = lazy(() => import("./CountryQuality"));
/** The law a city is under, its country's: fetched when its Laws tab is opened. */
const PlaceLaws = lazy(() => import("./PlaceLaws"));
import { SourceLink } from "./SourceLink";
import { AgainstAverage, stats, type AvgRow } from "./AgainstAverage";
import { GoogleMap } from "./GoogleMap";
import { quiet } from "../lib/quiet";

const COLOR = "#10b981";
const PAGE = 48;
const COUNTRY = new Map(countriesData.map((c) => [c.code, c]));
const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const people = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}bn` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : whole(v));
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(0)}%`;
const flag = (cc: string, w = 40) => `https://flagcdn.com/w${w}/${cc.toLowerCase()}.png`;
const coords = (lat: number, lon: number) => `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
/** Its place among all the UN's cities by 2025 population: the list is written largest first. */
const RANK = new Map(UN_CITIES.map((c, i) => [unCityId(c), i + 1]));
const BY_ID = new Map(UN_CITIES.map((c) => [unCityId(c), c]));
const COUNTRIES = [...new Set(UN_CITIES.map((c) => c[0]))].map((cc) => ({ cc, name: COUNTRY.get(cc)?.name ?? cc, count: UN_CITIES.filter((c) => c[0] === cc).length })).sort((a, b) => a.name.localeCompare(b.name));
const [Y0, Y1, Y2, Y3] = UN_CITY_YEARS;
/** A change between two of a city's populations, as a percentage of the earlier. */
const change = (from: number | null, to: number | null) => (from && to ? (100 * (to - from)) / from : null);

const Section = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => (
  <section>
    <div className="flex items-center gap-2 mb-1.5">
      <h3 className="text-[10px] font-bold font-sans text-muted-foreground uppercase tracking-widest">{quiet(title)}</h3>
      <div className="flex-1 h-px bg-border/60" />
    </div>
    {note && <p className="text-[11px] font-sans text-muted-foreground leading-snug mb-1.5">{note}</p>}
    {children}
  </section>
);
const none = <span className="font-normal text-muted-foreground">Not held</span>;

/** The article found for a city, once looked for: its title, or null where none answers. */
const ARTICLES = new Map<string, string | null>();
/**
 * The city's Wikipedia article: the profile's where the page profiles it, and otherwise the nearest article within ten
 * kilometres whose title is the city's own name. Looked for only when asked; undefined while it is.
 */
export function useArticle(c: UnCity, wanted: boolean): string | null | undefined {
  const id = unCityId(c);
  const [title, setTitle] = useState<string | null | undefined>(() => PROFILED.get(id)?.wiki ?? ARTICLES.get(id));
  useEffect(() => {
    if (!wanted || title !== undefined) return;
    if (c[3] === null || c[4] === null) return setTitle(null);
    let off = false;
    fetch(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${c[3]}%7C${c[4]}&gsradius=10000&gslimit=50&format=json&origin=*`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { query?: { geosearch?: { title: string }[] } }) => {
        const names = namesOf(c[2]);
        // The title before any comma or bracket is the place's name: "Sidon", "Springfield, Illinois", "Córdoba (Argentina)".
        const hit = (j.query?.geosearch ?? []).find((p) => names.includes(plain(p.title.replace(/[,(].*$/, ""))));
        ARTICLES.set(id, hit ? hit.title : null);
        if (!off) setTitle(hit ? hit.title : null);
      })
      .catch(() => !off && setTitle(null));
    return () => {
      off = true;
    };
  }, [wanted, title, id, c]);
  return title;
}

const nth = (n: number) => `${n.toLocaleString("en-US")}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** A figure in a tile, with a line under it saying whose it is and for when: as a profiled city's window draws them. */
const Tile = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="modal-tile rounded-lg p-3 min-w-0">
    <p className="text-xs text-muted-foreground font-sans">{label}</p>
    <p className="text-base font-bold font-mono text-foreground">{figureText(value)}</p>
    {sub && <p className="text-[10px] text-muted-foreground font-sans mt-0.5 leading-snug">{sub}</p>}
  </div>
);
type Tab = "overview" | "laws" | "map";

/* The averages of every city the UN counts, each counted once: worked out here, for the window's comparison. */
const pctChange = (a: number | null, b: number | null) => (a && b ? (100 * (b - a)) / a : undefined);
const CITY_AVG = {
  pop: stats(UN_CITIES.map((x) => x[8])),
  area: stats(UN_CITIES.map((x) => x[10])),
  density: stats(UN_CITIES.map((x) => x[11])),
  change: stats(UN_CITIES.map((x) => pctChange(x[7], x[8]))),
};
const UN_RULE = "The United Nations draws every city by one rule - contiguous 1 km² cells of at least 1,500 people, holding 50,000 or more - so the cities are measured alike, but not as their own boundaries draw them: a city's own figure can differ a good deal.";
function cityAverageRows(c: UnCity): AvgRow[] {
  const [, , , , , , , p1, p2, , area, density] = c;
  return [
    { key: "pop", label: "Population", value: p2, fmt: (v) => Math.round(v).toLocaleString("en-US"), here: `UN estimate · ${Y2}`, ...CITY_AVG.pop, how: `People living in the city as the UN draws it. ${UN_RULE}` },
    { key: "area", label: "Land area", value: area ?? undefined, fmt: (v) => `${Math.round(v).toLocaleString("en-US")} km²`, here: `UN · ${Y2}`, ...CITY_AVG.area, how: "The built-up land the UN's rule draws for the city, not the land within its own boundary." },
    { key: "density", label: "People to a km²", value: density ?? undefined, fmt: (v) => Math.round(v).toLocaleString("en-US"), here: `UN · ${Y2}`, ...CITY_AVG.density, how: "Its people over its land, both as the UN draws the city - which is why it is higher than a figure over the whole of a city's own area." },
    { key: "change", label: `Change since ${Y1}`, value: pctChange(p1, p2), fmt: (v) => `${v > 0 ? "+" : ""}${v.toFixed(0)}%`, here: "worked out here", ...CITY_AVG.change, how: `From the UN's estimates for ${Y1} and ${Y2}. The land the UN draws grows with the city, so a change can include towns it has grown to take in.` },
  ];
}

function CityWindow({ c, onBack, onClose }: { c: UnCity; /** Back to its country's window. */ onBack: () => void; /** Out of every window. */ onClose: () => void }) {
  const navigate = useNavigate();
  const [cc, code, name, lat, lon, capital, p0, p1, p2, p3, area, density] = c;
  const country = COUNTRY.get(cc);
  const land = country?.name ?? cc;
  const rank = RANK.get(unCityId(c))!;
  const since = change(p1, p2);
  const ahead = change(p2, p3);
  const points = ([[Y0, p0], [Y1, p1], [Y2, p2], [Y3, p3]] as [number, number | null][]).filter((x): x is [number, number] => x[1] !== null);
  /** The economy of the country the city is in: what stands in for a city's own, which nobody publishes. */
  const eco = ECONOMY_OF[cc] ? ECONOMY_INDICATORS[ECONOMY_OF[cc]] : undefined;
  const tone = CONTINENT_TONE[country?.continent ?? ""] ?? "text-muted-foreground border-border bg-muted";
  const [tab, setTab] = useState<Tab>("overview");
  const [wide, setWide] = useState(false);
  const profile = PROFILED.get(unCityId(c));
  const postal = usePlacePostal(cc);
  /* The city on its country's outline: where the UN centres it. */
  const mark = useMemo(() => (lat !== null && lon !== null ? { id: unCityId(c), name, lon, lat, sub: `${land} · ${whole(p2)} people in ${Y2}, as the UN estimates${capital ? " · the capital" : ""}` } : undefined), [c, name, lat, lon, land, p2, capital]);
  useEffect(() => {
    // Escape goes back one window, as the back arrow does.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onBack();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onBack]);
  useEffect(() => lockScroll(), []);
  const chart = (
    <div className="modal-tile rounded-lg p-4">
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart aria-label={`${name}'s population`} data={points.map(([year, v]) => ({ year, v }))} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="currentColor" strokeOpacity={0.08} vertical={false} />
          <XAxis dataKey="year" type="number" domain={[Y0, Y3]} ticks={[...UN_CITY_YEARS]} tick={{ fontSize: 9, fontFamily: "monospace", fill: "currentColor" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 9, fontFamily: "monospace", fill: "currentColor" }} axisLine={false} tickLine={false} width={48} tickFormatter={(v: number) => people(v)} domain={[0, "auto"]} />
          <Tooltip formatter={(v: number) => [whole(v), "People"]} labelFormatter={(y) => (y === Y3 ? `${y} (projected)` : String(y))} contentStyle={{ background: "var(--color-background)", border: "1px solid var(--color-border)", borderRadius: 10, fontSize: 11 }} />
          <Area type="linear" dataKey="v" stroke={flagColor(cc) ?? COLOR} strokeWidth={1.75} fill={flagColor(cc) ?? COLOR} fillOpacity={0.12} dot={{ r: 2.5 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={name} className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${wide ? "max-w-full max-h-full m-0" : "max-w-2xl max-h-[90vh]"}`}>
        <div className="p-6">
          {/* Header: as a profiled city's */}
          {/* Its name, where it is and the window's buttons: one bar above the flag, in sight as the window is scrolled - the same in every place's window. */}
          <WindowTitle title={name} where={land} time={<LocalTime of={{ kind: "un", cc, code: c[1] }} />}>
            {/* Follow, as in a country's and a state's window. */}
            <FollowStar where="window" id={profile?.id ?? unCityId(c)} name={name} />
            {/* On the map, as every other place's window has it: the Maps page, opened on its country. */}
            <button onClick={() => navigate(`/dashboard/maps?country=${cc}`)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={`Show ${land} on the map`} title="Show on map">
              <MapTrifold size={18} />
            </button>
            {/* The place's buttons before this rule, the window's after it: the same order in every window. */}
            <span aria-hidden className="w-px h-5 bg-border mx-0.5 shrink-0" />
            <button onClick={() => setWide((v) => !v)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={wide ? "Collapse the window" : "Expand the window to full screen"} title={wide ? "Collapse" : "Expand to full screen"}>
              {wide ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onBack} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={`Back to the cities of ${land}`} title="Back">
              <ArrowLeft size={18} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
              <X size={18} />
            </button>
          </WindowTitle>

          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-16 h-11 rounded-xl overflow-hidden shrink-0 border border-border shadow-md bg-muted">
                <img src={flag(cc, 160)} alt={`${land} flag`} className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {country?.continent && <span className={`text-xs border px-2 py-0.5 rounded-full font-sans ${tone}`}>{country.continent}</span>}
                  {capital ? <span className={CHIP_TEXT}>Capital</span> : null}
                  <span className={CHIP_TEXT} title={`By population in ${Y2}, among the ${UN_CITIES.length.toLocaleString("en-US")} cities the United Nations counts`}>
                    {nth(rank)} largest city in the world
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Through to the same place on the other pages, as every window offers; and to its country's divisions. */}
          <SeeAlso code={cc} name={land} className="mb-2" />
          <div className="flex flex-wrap gap-2 mb-4">
            <button type="button" onClick={() => navigate(`/dashboard/subnations?country=${cc}`)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium font-sans border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer">
              {land} · its divisions <ArrowRight size={11} weight="bold" aria-hidden />
            </button>
            {/* A city the page profiles by hand has more said of it there. */}
            {profile && (
              <button type="button" onClick={() => navigate(`/dashboard/cities?open=${profile.id}`)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium font-sans border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer">
                Its full profile <ArrowRight size={11} weight="bold" aria-hidden />
              </button>
            )}
          </div>

          {/* Tab bar */}
          <div className="flex gap-1 p-1 bg-muted/40 rounded-xl border border-border/50 mb-5 modal-tabs">
            {(
              [
                { key: "overview", label: "Overview", icon: <ListBullets size={14} /> },
                { key: "laws", label: "Laws", icon: <Scales size={14} /> },
                { key: "map", label: "Map", icon: <MapTrifold size={14} /> },
              ] as const
            ).map((x) => (
              <button
                key={x.key}
                onClick={() => setTab(x.key)}
                aria-pressed={tab === x.key}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium font-sans transition-all duration-200 ${tab === x.key ? "bg-card text-foreground shadow-sm border border-border/60" : "text-muted-foreground hover:text-foreground"}`}
              >
                {x.icon}
                {x.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="space-y-4">
              {mark && <CountryOutline code={cc} name={land} mark={mark} className="" />}

              <Section title="👥 People & place" note="A city, to the UN, is contiguous 1 km² cells of at least 1,500 people each, holding 50,000 people or more - one rule for every city, whatever its boundary. That is why its figure and the city's own differ.">
                <div className="tile-fill gap-3">
                  <Tile label="Population" value={whole(p2)} sub={`UN estimate, ${Y2}`} />
                  <Tile label="Country" value={land} sub={country?.continent} />
                  <Tile label="Among the UN's cities" value={`#${rank.toLocaleString("en-US")}`} sub={`of ${UN_CITIES.length.toLocaleString("en-US")}, by ${Y2} population`} />
                </div>
              </Section>

              <WindowGroup title="The city in figures" bodyClass="space-y-4">
                {/* The city's own figures, set out and worked through: everything the UN gives for it, year by year. Until its file is in, or where it has none, the four figures the list carries are drawn. */}
                <CityAnalysis
                  c={c}
                  color={flagColor(cc) ?? COLOR}
                  fallback={
                    <Section title={`📈 Population, ${Y0} to ${Y3}`} note={`The UN's figures for ${Y0}, ${Y1} and ${Y2}, and its projection for ${Y3}, on an axis from zero.`}>
                      {chart}
                    </Section>
                  }
                />

                {/* The plain record the window first held: one of the Overview's sections. */}
                <Section title="📋 Its record" note="What the United Nations publishes for every city alike. A change is worked out here from two of its figures.">
                  <div className="flex flex-col gap-3">
                    <div className="modal-tile rounded-xl px-4 py-1.5">
                      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground pt-1.5">Identity</p>
                      <FigureRow label="Name" value={name} sub="as the United Nations writes it" />
                      <FigureRow label="Country" value={land} sub={`ISO 3166-1: ${cc}`} />
                      <FigureRow label="Its country's capital" value={capital ? "Yes" : "No"} />
                      <FigureRow label="The UN's code for it" value={String(code)} />
                    </div>
                    <div className="modal-tile rounded-xl px-4 py-1.5">
                      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground pt-1.5">Geography</p>
                      <FigureRow label="Coordinates" value={lat !== null && lon !== null ? coords(lat, lon) : none} sub={lat !== null ? "where its people are centred" : undefined} />
                      <FigureRow label="Land area" value={area !== null ? `${whole(area)} km²` : none} sub={area !== null ? String(Y2) : undefined} />
                      <FigureRow label="People to a km²" value={density !== null ? whole(density) : none} sub={density !== null ? String(Y2) : undefined} />
                    </div>
                    <div className="modal-tile rounded-xl px-4 py-1.5">
                      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground pt-1.5">Demographics</p>
                      <FigureRow label={`Population, ${Y2}`} value={whole(p2)} sub="the UN's last estimate" />
                      <FigureRow label={`Population, ${Y1}`} value={p1 !== null ? whole(p1) : none} />
                      <FigureRow label={`Population, ${Y0}`} value={p0 !== null ? whole(p0) : none} />
                      <FigureRow label={`Change, ${Y1} to ${Y2}`} value={since !== null ? signed(since) : none} sub={since !== null ? "worked out here from the two figures" : undefined} />
                      <FigureRow label={`Projected for ${Y3}`} value={p3 !== null ? whole(p3) : none} sub={ahead !== null ? `the UN's projection · ${signed(ahead)} on ${Y2}, worked out here` : undefined} />
                    </div>
                  </div>
                  <SourceLink sources={[UN_CITIES_SOURCE]} className="mt-2" />
                </Section>

                <PostalCodes entry={cityPostal(postal, code)} cc={cc} name={name} how="city" />
              </WindowGroup>

              <WindowGroup title="Its country · people & society" bodyClass="space-y-4">
                {/* Its country's people: their ages, the peoples they are, their languages and their beliefs - the country's, as nobody publishes them city by city. */}
                <PeoplePanel code={cc} country={land} place={name} parts={["people", "belief"]} />
              </WindowGroup>

              <WindowGroup title="Its country · money & work" bodyClass="space-y-4">
                {eco && (
                  <Section title="💰 Economy & institutions" note={`These are ${land}'s figures, not ${name}'s: no body publishes them city by city.`}>
                    <div className="tile-fill gap-3">
                      {eco.gdpPerCapita && <Tile label="GDP per person" value={`$${eco.gdpPerCapita.v.toLocaleString("en-US")}`} sub={`${land}, current US$, ${eco.gdpPerCapita.y}`} />}
                      {eco.gdpGrowthRate && <Tile label="Real GDP growth" value={`${eco.gdpGrowthRate.v > 0 ? "+" : ""}${eco.gdpGrowthRate.v}%`} sub={`${land}, ${eco.gdpGrowthRate.y}`} />}
                      {eco.unemploymentRate && <Tile label="Unemployment" value={`${eco.unemploymentRate.v}%`} sub={`${land}, of the labour force, ${eco.unemploymentRate.y}`} />}
                      {eco.inflationRate && <Tile label="Inflation" value={`${eco.inflationRate.v}%`} sub={`${land}, consumer prices, ${eco.inflationRate.y}`} />}
                    </div>
                    <SourceLink sources={[ECONOMY_INDICATORS_SOURCE.worldBank, ECONOMY_INDICATORS_SOURCE.debt]} className="mt-2" />
                  </Section>
                )}

                <TaxPanel code={cc} country={land} place={name} />

                {/* How its country's income is shared among its people, and how many are poor. */}
                <PeoplePanel code={cc} country={land} place={name} parts={["income", "poverty"]} />
              </WindowGroup>

              <WindowGroup title="Its country · quality of life" bodyClass="space-y-4">
                {/* Quality of life: its country's, said to be so - as a profiled city's window gives it. */}

                <Suspense fallback={<p className="text-xs font-sans text-muted-foreground">Loading {land}'s figures…</p>}>
                  <CountryQuality code={cc} country={land} place={name} city={unCityId(c)} />
                </Suspense>
              </WindowGroup>

              <WindowGroup title="Its country · how it scores" bodyClass="space-y-4">
                {/* The indexes its country is scored on: the reference detail, last. */}
                <PlaceIndexes code={cc} country={land} place={name} />
              </WindowGroup>

              {/* Each of its figures beside the average of every city the UN counts, with how each is measured: at the foot of the window, as asked. */}
              <AgainstAverage rows={cityAverageRows(c)} peers={`the ${UN_CITIES.length.toLocaleString("en-US")} cities the UN counts`} color={flagColor(cc) ?? COLOR} />
            </div>
          )}

          {/* Laws: the law the city is under - its country's, said to be so. It stands where the History tab stood. */}
          {tab === "laws" && (
            <Suspense fallback={<p className="text-xs font-sans text-muted-foreground py-6 text-center">Fetching the law of {land}…</p>}>
              <PlaceLaws code={cc} country={land} place={name} />
            </Suspense>
          )}

          {tab === "map" && (
            <div className="space-y-4">
              <div className={`rounded-xl p-4 flex items-center gap-4 border ${tone}`}>
                <div>
                  <p className="text-xs font-semibold font-sans uppercase tracking-wide opacity-80">{country?.continent}</p>
                  <p className="font-bold font-sans text-lg leading-tight">{name}</p>
                  <p className="text-xs font-sans opacity-80">{land}</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-xs font-sans opacity-80">Population</p>
                  <p className="font-mono font-bold text-sm">{figureText(people(p2))}</p>
                  <p className="font-mono text-xs opacity-80">UN estimate, {Y2}</p>
                </div>
              </div>
              {lat !== null && lon !== null ? (
                <div className="rounded-xl overflow-hidden border border-border" style={{ height: 320 }}>
                  <GoogleMap title={`Map of ${name}`} src={`https://maps.google.com/maps?q=${lat},${lon}&z=11&output=embed`} />
                </div>
              ) : (
                <p className="text-xs font-sans text-muted-foreground py-6 text-center">No position is held for {name}.</p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Land area", value: area !== null ? `${whole(area)} km²` : "Not held" },
                  { label: "Density", value: density !== null ? `${whole(density)}/km²` : "Not held" },
                  { label: "A capital", value: capital ? "Yes" : "No" },
                  { label: "Coordinates", value: lat !== null && lon !== null ? coords(lat, lon) : "Not held" },
                ].map((f) => (
                  <div key={f.label} className="modal-tile rounded-lg p-3 text-center min-w-0">
                    <p className="text-xs text-muted-foreground font-sans">{f.label}</p>
                    <p className="text-sm font-bold font-mono text-foreground mt-0.5 break-words">{figureText(f.value)}</p>
                  </div>
                ))}
              </div>
              <ChartNote>
                The city as the United Nations draws it, {Y2}. The map is Google's and is opened on the point where the UN centres the city's people, not on the UN's outline.
              </ChartNote>
              <SourceLink sources={[UN_CITIES_SOURCE]} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


/** A continent's chip, in the tones the Countries page gives them. */
const CONTINENT_TONE: Record<string, string> = { "North America": TONE.blue, Asia: TONE.amber, Europe: TONE.violet, "South America": TONE.emerald, Africa: TONE.orange, Oceania: TONE.teal, Antarctica: TONE.sky };
const field = "bg-transparent border border-border rounded-full px-3 py-1.5 text-[12px] font-sans text-foreground focus:outline-none focus:border-foreground/40";

/** A country as the list has it: its cities, largest first, and what can be said of them together. */
type Row = { cc: string; name: string; continent: string; cities: UnCity[]; /** The people of all its cities, added up here. */ people: number; capital?: UnCity; /** How many hold a million people or more. */ big: number };
const ROWS: Row[] = COUNTRIES.map(({ cc, name }) => {
  const cities = UN_CITIES.filter((c) => c[0] === cc);
  return { cc, name, continent: COUNTRY.get(cc)?.continent ?? "", cities, people: cities.reduce((t, c) => t + c[8], 0), capital: cities.find((c) => c[5] === 1), big: cities.filter((c) => c[8] >= 1e6).length };
});
const ROW_OF = new Map(ROWS.map((r) => [r.cc, r]));
/** Whose figures the countries' own populations are: what the list's first order goes by. */
const POP_SOURCES = peopleSources(ROWS.map((r) => r.cc));

/** A city's card, inside its country's window. */
function CityCard({ c, onOpen }: { c: UnCity; onOpen: () => void }) {
  const since = change(c[7], c[8]);
  return (
    // The whole card opens on a click; for the keyboard and screen readers the control is the button on its name, as on a
    // country's card - the card is no button itself, so its follow star is not a button inside a button.
    <article onClick={onOpen} className="cs-glow-card modal-tile relative isolate overflow-hidden rounded-xl p-4 text-left cursor-pointer transition-colors flex flex-col gap-2 min-w-0 focus-within:ring-2 focus-within:ring-ring" style={{ "--glow": flagColor(c[0]) ?? undefined } as React.CSSProperties}>
      {/* Its country's flag behind the whole card, dimmed, as the country's own card has it: for every country's cities alike. */}
      <img src={flag(c[0], 640)} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 -z-10 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none" onError={(e) => (e.currentTarget.style.display = "none")} />
      <span className="flex items-center gap-2.5 min-w-0">
        <span className="min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="block w-full text-left text-sm font-bold font-sans text-foreground truncate cursor-pointer focus-visible:outline-none"
          >
            {c[2]}
          </button>

          <span className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground truncate">
            <MapPin size={9} aria-hidden /> {c[5] ? "The capital" : "City"}
          </span>
        </span>
        {/* One of the cities the site profiles by hand: the site's own choice of the best known, and no ranking. */}
        {PROFILED.has(unCityId(c)) && (
          <span
            className="inline-flex items-center gap-1 text-[9px] font-sans font-semibold px-1.5 py-0.5 rounded-full border border-secondary/50 bg-secondary/15 text-foreground shrink-0"
            title={`One of the ${PROFILES} cities this site profiles in full - the site's own choice, not a ranking`}
          >
            <Star size={9} weight="fill" aria-hidden /> Featured
          </span>
        )}
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full border border-border text-muted-foreground shrink-0" title="Its place among all the UN's cities, by population">
          #{RANK.get(unCityId(c))!.toLocaleString("en-US")}
        </span>
        {/* Follow, as on a country's card: by its profile's id where the site profiles it, so that the star in its profile's window is the same one. */}
        <FollowStar id={PROFILED.get(unCityId(c))?.id ?? unCityId(c)} name={c[2]} />
      </span>
      <span className="flex flex-col border-t border-border/40 pt-1.5">
        {(
          [
            [`Population · ${Y2}`, people(c[8])],
            [`Since ${Y1}`, since !== null ? signed(since) : undefined],
            ["Land area", c[10] !== null ? `${whole(c[10])} km²` : undefined],
            ["People to a km²", c[11] !== null ? whole(c[11]) : undefined],
          ] as [string, string | undefined][]
        ).map(([k, v]) => (
          <span key={k} className="flex items-baseline justify-between gap-2 py-0.5 min-w-0">
            <span className="text-[11px] font-sans text-muted-foreground shrink-0">{k}</span>
            <span className={`text-[11px] font-mono truncate ${v ? "font-bold text-foreground" : "text-muted-foreground"}`}>{v ?? "Not held"}</span>
          </span>
        ))}
      </span>
    </article>
  );
}

/** A city's card on a reader's Dashboard (DashboardPlaced), as asked: the one its country's window has, opening its window here. `gone` is what stands where it is no longer listed. */
export function CityPlaced({ id, gone }: { id: string; gone: ReactNode }) {
  const navigate = useNavigate();
  const c = BY_ID.get(id);
  return c ? <CityCard c={c} onOpen={() => navigate(`/dashboard/cities?open=${encodeURIComponent(id)}`)} /> : <>{gone}</>;
}

/** Every city by the people in it, the most first, with its country and region: the Dashboard's row of them. A city's place in the list is its rank. */
export const cityOrder = () => UN_CITIES.map((c, i) => ({ id: unCityId(c), rank: i + 1, country: COUNTRY.get(c[0])?.name ?? c[0], continent: COUNTRY.get(c[0])?.continent ?? "" }));
export const CITY_ORDER_OF = { year: Y2, source: UN_CITIES_SOURCE };

/** A country's card of its cities on a reader's Dashboard (DashboardPane), as asked: this list's own, opening its cities here. */
export function CityCountryPlaced({ cc, gone }: { cc: string; gone: ReactNode }) {
  const navigate = useNavigate();
  const row = ROW_OF.get(cc);
  return row ? <CountryCard row={row} matching={0} onOpen={() => navigate(`/dashboard/cities?country=${cc}`)} /> : <>{gone}</>;
}

/** A country's card, drawn as the Countries page draws a country: its flag behind its name, four facts, a bar and its chips. */
function CountryCard({ row, matching, onOpen }: { row: Row; /** How many of its cities answer the search, where it is they and not its name that do. */ matching: number; onOpen: () => void }) {
  const largest = row.cities[0];
  const slots: { label: string; value: string; text?: boolean }[] = [
    { label: "Cities", value: row.cities.length.toLocaleString("en-US") },
    { label: "People in them", value: people(row.people) },
    { label: "Largest", value: largest[2], text: true },
    { label: "Capital", value: row.capital?.[2] ?? "Not among them", text: true },
  ];
  const share = (100 * largest[8]) / row.people;
  const pop = countryPeople(row.cc);
  return (
    // The whole card opens on a click; for the keyboard and screen readers the control is the button on the country's name,
    // so what is said is what is shown (WCAG 2.5.3), and the card's figures are read as its text, not squeezed into a label.
    <article
      onClick={onOpen}
      // Lit in its country's flag colour when pointed at, as asked: the flag the card is drawn on.
      className="cs-glow-card modal-tile relative isolate overflow-hidden rounded-xl p-5 cursor-pointer transition-all duration-200 hover:scale-[1.01] focus-within:ring-2 focus-within:ring-ring"
      style={{ "--glow": flagColor(row.cc) ?? undefined } as React.CSSProperties}
    >
      {/* The country's flag behind the whole card, top to bottom, dimmed as it was behind the head alone: under the writing, which stays as it was, and over the card's own ground. */}
      <img src={flag(row.cc, 640)} alt="" aria-hidden="true" className="absolute inset-0 -z-10 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none" onError={(e) => (e.currentTarget.style.display = "none")} />
      <div className="relative flex items-start justify-between gap-2 mb-3 -mx-5 -mt-5 px-5 pt-5 pb-4">
        <div className="relative flex items-center gap-3 min-w-0">
          <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/20 shadow-md bg-muted">
            <img src={flag(row.cc, 80)} alt={`${row.name} flag`} className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold font-sans text-foreground text-sm">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen();
                }}
                aria-describedby={`cities-of-${row.cc}`}
                className="text-left cursor-pointer focus-visible:outline-none"
              >
                {row.name}
              </button>
              <span id={`cities-of-${row.cc}`} className="sr-only">
                Opens its {row.cities.length} cities
              </span>
            </h2>
            <p className="text-xs text-muted-foreground font-sans flex items-center gap-1">
              <MapPin size={10} />
              {[COUNTRY.get(row.cc)?.capital, row.continent].filter((x) => x && x !== "None").join(" · ")}
            </p>
            {matching > 0 && (
              <span className="inline-block mt-1 text-[10px] font-sans px-2 py-0.5 rounded-full border border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                {matching} of its cities {matching === 1 ? "matches" : "match"}
              </span>
            )}
          </div>
        </div>
        <span className="relative shrink-0 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-background/60 text-foreground">{row.cc}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-3">
        {slots.map(({ label, value, text }) => (
          <div key={label} className="min-w-0">
            <p className="text-xs text-muted-foreground font-sans">{label}</p>
            <p className={`text-sm font-bold text-foreground truncate ${text ? "font-sans leading-snug" : "font-mono"}`} title={value}>
              {value}
            </p>
          </div>
        ))}
      </div>
      {/* How much of the people of its cities live in the largest: out of all of them, in the country's own colour. Worked out here from the UN's figures. */}
      <div className="mb-2">
        <div className="flex justify-between text-[10px] mb-1">
          <span className="text-muted-foreground font-sans">In its largest city</span>
          <span className="font-mono font-semibold text-foreground">{share.toFixed(0)}% of its cities' people</span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: SLIM_TRACK }}>
          <div className="h-full rounded-full" style={{ width: `${share}%`, background: slimFill(flagColor(row.cc) ?? COLOR) }} />
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {row.continent && <span className={`text-[10px] border px-2 py-0.5 rounded-full font-sans ${CONTINENT_TONE[row.continent] ?? "text-muted-foreground border-border bg-muted"}`}>{row.continent}</span>}
        {/* The country's own population, which the list's first order goes by. */}
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-foreground" title={pop ? `${row.name}'s population, ${pop.y} · ${peopleSource(pop).label}` : `No population is held for ${row.name}`}>
          {pop ? `${people(pop.v)} people · ${pop.y}` : "Population not held"}
        </span>
        {/* The count of its cities of a million or more stood here; taken off, as asked. */}
      </div>
    </article>
  );
}

type Sort = "population" | "name" | "growth";

/** A country's window: every one of its cities, a card each. */
function CountryWindow({ row, top, asked, onOpen, onClose }: { row: Row; /** Whether it is the window on top: a city's opens over it. */ top: boolean; asked: string; onOpen: (c: UnCity) => void; onClose: () => void }) {
  const navigate = useNavigate();
  const country = COUNTRY.get(row.cc);
  const [query, setQuery] = useState(asked);
  const [sort, setSort] = useState<Sort>("population");
  const [shown, setShown] = useState(PAGE);
  /* Its cities as the dots of the map at the head of its window: the largest three hundred, each where the UN centres it. */
  const cityDots = useMemo(
    () =>
      row.cities
        .filter((c) => c[3] !== null && c[4] !== null)
        .slice(0, 300)
        .map((c) => ({ id: unCityId(c), name: c[2], lon: c[4] as number, lat: c[3] as number, sub: `${whole(c[8])} people in ${Y2}, as the UN estimates${c[5] ? " · the capital" : ""}` })),
    [row],
  );
  useEffect(() => {
    if (!top) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, top]);
  useEffect(() => lockScroll(), []);
  /** Whether it is opened to the whole screen. */
  const [wide, setWide] = useState(false);
  const cities = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? row.cities.filter((c) => c[2].toLowerCase().includes(q)) : [...row.cities];
    if (sort === "name") list.sort((a, b) => a[2].localeCompare(b[2]));
    if (sort === "growth") list.sort((a, b) => (change(b[7], b[8]) ?? -Infinity) - (change(a[7], a[8]) ?? -Infinity));
    return list;
  }, [row, query, sort]);
  return (
    // Out of sight while one of its cities has its window open: one window at a time. It keeps its place for the way back.
    <div className={`fixed inset-0 z-50 items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in ${top ? "flex" : "hidden"}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`${row.name}: its cities`} className={`relative z-10 rounded-2xl w-full shadow-2xl modal-glass border overflow-y-auto transition-all duration-300 ${wide ? "max-w-full max-h-full m-0" : "max-w-2xl max-h-[90vh]"}`}>
        <div className="p-6 flex flex-col gap-5">
          {/* Its name, what the window is and the window's buttons: the bar every place's window has, with the button that opens it to the whole screen. It was a wider window with neither. */}
          <WindowTitle title={row.name} where="Country · its cities" time={<LocalTime of={{ kind: "country", cc: row.cc, at: COUNTRY.get(row.cc)?.capital }} />}>
            <button onClick={() => setWide((v) => !v)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={wide ? "Collapse the window" : "Expand the window to full screen"} title={wide ? "Collapse" : "Expand to full screen"}>
              {wide ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close" title="Close">
              <X size={18} />
            </button>
          </WindowTitle>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-16 h-11 rounded-xl overflow-hidden shrink-0 border border-border shadow-md bg-muted">
                <img src={flag(row.cc, 160)} alt="" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[`${row.cities.length.toLocaleString("en-US")} cities`, `${people(row.people)} people in them`, ...(row.continent ? [row.continent] : [])].map((x) => (
                    <span key={x} className="text-[11px] font-sans border border-border px-2 py-0.5 rounded-full text-muted-foreground">
                      {x}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {country && (
              <button type="button" onClick={() => navigate(`/dashboard/countries?open=${country.id}`)} className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans px-3 py-1.5 rounded-full border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer">
                Open {country.name} on the Countries page <ArrowRight size={11} weight="bold" aria-hidden />
              </button>
            )}
            <button type="button" onClick={() => navigate(`/dashboard/subnations?country=${row.cc}`)} className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans px-3 py-1.5 rounded-full border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer">
              Its divisions <ArrowRight size={11} weight="bold" aria-hidden />
            </button>
          </div>
          <CountryOutline
            code={row.cc}
            name={row.name}
            dots={cityDots}
            dotsAre={`${cityDots.length < row.cities.length ? `the ${cityDots.length} largest of the ${row.cities.length.toLocaleString("en-US")}` : `the ${cityDots.length}`} cities the United Nations counts there`}
            dotsSource={UN_CITIES_SOURCE}
            className=""
            // A city's dot, pressed, opens the city's own window.
            onDot={(d) => {
              const hit = BY_ID.get(String(d.id));
              if (hit) onOpen(hit);
            }}

          />
          <div className="flex flex-wrap items-center gap-2">
            <label className={`flex items-center gap-1.5 ${field}`}>
              <MagnifyingGlass size={13} className="text-muted-foreground shrink-0" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShown(PAGE);
                }}
                placeholder="Search its cities"

                aria-label={`Search the cities of ${row.name}`}
                className="bg-transparent w-44 sm:w-56 focus:outline-none placeholder:text-muted-foreground"
              />
            </label>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="The order of the cities" className={field}>
              <option value="population">By population</option>
              <option value="name">By name</option>
              <option value="growth">By growth since {Y1}</option>
            </select>
          </div>
          <section aria-label="Cities">
            <h3 className="text-sm font-bold font-sans text-foreground mb-3">
              {query.trim() ? `${cities.length.toLocaleString("en-US")} of its ${row.cities.length.toLocaleString("en-US")} cities ${cities.length === 1 ? "matches" : "match"} "${query.trim()}"` : `The ${row.cities.length.toLocaleString("en-US")} cities the United Nations counts there`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cities.slice(0, shown).map((c) => (
                <CityCard key={unCityId(c)} c={c} onOpen={() => onOpen(c)} />
              ))}
            </div>
            {cities.length === 0 && <p className="text-[12px] font-sans text-muted-foreground">Nothing matches.</p>}
            {cities.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + PAGE * 4)} className="show-more mt-4 text-[11px] font-semibold font-sans px-4 py-1.5 rounded-full border border-border text-foreground hover:bg-muted/60 cursor-pointer">
                Show more · {Math.min(shown, cities.length).toLocaleString("en-US")} of {cities.length.toLocaleString("en-US")} shown
              </button>
            )}
          </section>
          <SourceLink sources={[UN_CITIES_SOURCE]} />
        </div>
      </div>
    </div>
  );
}

export type CityOrder = "populous" | "largest" | "people" | "rich" | "cities" | "name";

export default function AllCities({
  openId,
  onOpened,
  openCountry = null,
  onCountryOpened,
  query,
  continent,
  order,
}: {
  /** A city to open, as a link names it. */
  openId: string | null;
  onOpened: () => void;
  /** A country to open, as a link names it: its two letters. */
  openCountry?: string | null;
  onCountryOpened?: () => void;
  /** What the page's bar asks for: a country's or a city's name, a continent ("" for every one), and the order of the countries. */
  query: string;
  continent: string;
  order: CityOrder;
}) {
  /** The country whose window is open, and the city whose window is open over it. */
  const [country, setCountry] = useState<string | null>(null);
  const [open, setOpen] = useState<UnCity | null>(null);
  useEffect(() => {
    if (!openId) return;
    const found = BY_ID.get(openId);
    if (found) setCountry(found[0]), setOpen(found);
    onOpened();
  }, [openId, onOpened]);
  useEffect(() => {
    if (!openCountry) return;
    if (ROW_OF.has(openCountry)) setCountry(openCountry), setOpen(null);
    onCountryOpened?.();
  }, [openCountry, onCountryOpened]);

  /* The countries that answer: by their own name, or by a city's. */
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ROWS.filter((r) => !continent || r.continent === continent).flatMap((r) => {
      if (!q || r.name.toLowerCase().includes(q)) return [{ row: r, matching: 0 }];
      const matching = r.cities.filter((c) => c[2].toLowerCase().includes(q)).length;
      return matching ? [{ row: r, matching }] : [];
    });
    /** The country's GDP per person, as the World Bank has it: the country's, standing in for a wealth no body publishes city by city. One with no figure goes last. */
    const income = (cc: string) => COUNTRY_INDICATORS[cc]?.gdpPerCapita?.v ?? -1;
    const by: Record<CityOrder, ((a: Row, b: Row) => number) | null> = {
      // The most populated country first, down to the least; one with no population held comes after them.
      populous: (a, b) => byPeople(a.cc, b.cc),
      largest: (a, b) => b.cities[0][8] - a.cities[0][8],
      people: (a, b) => b.people - a.people,
      rich: (a, b) => income(b.cc) - income(a.cc),
      cities: (a, b) => b.cities.length - a.cities.length,
      name: null,
    };
    const sorter = by[order];
    return sorter ? [...list].sort((a, b) => sorter(a.row, b.row) || a.row.name.localeCompare(b.row.name)) : list;
  }, [query, continent, order]);
  const openRow = country ? (ROW_OF.get(country) ?? null) : null;
  /** A city's search carried into its country's window, where it was the cities and not the country's name that answered. */
  const carried = openRow && rows.find((r) => r.row.cc === openRow.cc)?.matching ? query.trim() : "";
  return (
    <section id="all-cities" aria-label="Every city the United Nations counts" className="mt-10 scroll-mt-32">
      {/* The heading and the paragraph over the list were taken off as asked: the page's own header says what a city here is.
          What a search or a continent has left is still said, and only then. */}
      {(query.trim() || continent) && (
        <p className="text-[11px] font-mono text-muted-foreground mb-4">
          {rows.length} countries{query.trim() ? ` answer "${query.trim()}"` : ""}
          {continent ? ` in ${continent}` : ""}
        </p>
      )}

      {/* COUNTRY CARDS GRID: as the Countries page and the Subnations page lay theirs out */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {rows.map(({ row, matching }) => (
          <CountryCard key={row.cc} row={row} matching={matching} onOpen={() => setCountry(row.cc)} />
        ))}
      </div>
      {rows.length === 0 && <p className="text-[12px] font-sans text-muted-foreground">Nothing matches.</p>}
      <p className="text-[10px] font-sans leading-relaxed text-muted-foreground mt-4">
        The people in a country's cities, and its largest city's share of them, are added up and worked out here from the UN's figure for each city. A capital is "not among them"
        where the UN counts no city of 50,000 or more as the country's capital. A country's own population, on its card and in the order the list opens in, is the World Bank's
        latest figure with its year, or, where the World Bank reports none, the figure of the source the card names; a country with none held comes after the rest, by name.
      </p>
      <SourceLink sources={[UN_CITIES_SOURCE, ...POP_SOURCES]} className="mt-1" />

      {openRow && <CountryWindow key={openRow.cc} row={openRow} top={!open} asked={carried} onOpen={setOpen} onClose={() => setCountry(null)} />}
      {open && (
        <CityWindow
          c={open}
          onBack={() => setOpen(null)}
          onClose={() => {
            setOpen(null);
            setCountry(null);
          }}
        />
      )}

    </section>
  );
}

