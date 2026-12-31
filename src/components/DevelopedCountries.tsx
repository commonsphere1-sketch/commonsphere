/**
 * The most developed countries, from everywhere, as asked, on the Dashboard under its carousel: the site's own cards on one row
 * that moves sideways, and one line of what it shows - every region, one of them, the US states or the world's cities.
 *
 * "Everywhere" takes each region's in turn, so that no part of the world waits behind another; a region alone is in the order the
 * UN Development Programme ranks its countries on the Human Development Index. The rank over a card is the UNDP's in the world, not
 * counted here, so countries it ties share one; those it does not rank come last and are said not to be ranked.
 */
import { type ComponentType, type ReactNode, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Buildings, CaretLeft, CaretRight, City, GlobeHemisphereWest } from "@phosphor-icons/react";
import { useLiveCountries, useLiveStates } from "../contexts/LiveDataContext";
import { COUNTRY_INDEXES, INDEX_DEFS } from "../data/countryIndexes";
import { STATE_SOURCES } from "../data/stateIndicators";
import { has } from "../lib/na";
import { CONTINENTS } from "../lib/newsSubjects";
import { useSideways } from "../lib/useSideways";
import { ChipLine } from "./ChipLine";
import { CountryFaceCard } from "./CountryFaceCard";
import { CategoryMark } from "./NewsCustomize";
import { SourceLink } from "./SourceLink";
import { StateFaceCard } from "./StateFaceCard";

const HDI = INDEX_DEFS.find((d) => d.id === "hdi")!;
const HDI_WORDS = `the UN Development Programme's Human Development Index for ${HDI.years}, which takes health, schooling and income together`;

type Region = (typeof CONTINENTS)[number];
type Scope = "all" | Region | "states" | "cities";
const mark = (icon: ReactNode) => (
  <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white bg-neutral-600" aria-hidden>
    {icon}
  </span>
);
const SCOPES: { k: Scope; label: string; icon: ReactNode }[] = [
  { k: "all", label: "Everywhere", icon: mark(<GlobeHemisphereWest size={11} weight="fill" />) },
  ...CONTINENTS.map((c) => ({ k: c, label: c, icon: <CategoryMark label={c} /> })),
  { k: "states", label: "US states", icon: mark(<Buildings size={11} weight="fill" />) },
  { k: "cities", label: "Cities", icon: mark(<City size={11} weight="fill" />) },
];

/** The first of each region, by rank, then the second of each, and on. `list` is in its order already. */
function inTurn<T extends { rank: number; continent: string }>(list: T[]): T[] {
  const n = new Map<string, number>();
  return list
    .map((x) => {
      const round = n.get(x.continent) ?? 0;
      n.set(x.continent, round + 1);
      return { x, round };
    })
    .sort((a, b) => a.round - b.round || a.x.rank - b.x.rank)
    .map(({ x }) => x);
}

/* The world's cities are read with the Cities page's code, once they are asked for. */
type CityList = { list: { id: string; rank: number; country: string; continent: string }[]; year: number; source: { label: string; url: string }; Card: ComponentType<{ id: string; gone: ReactNode }> };

/** How many cards are drawn at first, and how many more each time the end of them comes near. */
const FIRST = 18;

type Item = { key: string; over: string; card: ReactNode };

export default function DevelopedCountries() {
  const navigate = useNavigate();
  const countries = useLiveCountries();
  const states = useLiveStates();
  const side = useSideways();
  const { ref } = side;
  const [scope, setScope] = useState<Scope>("all");
  const [count, setCount] = useState(FIRST);
  const [cities, setCities] = useState<CityList | "failed" | null>(null);

  const pick = (k: Scope) => {
    setScope(k);
    setCount(FIRST);
  };
  // A new pick begins at its first card: the cards are drawn anew for it (their keys), or the row would stay with the one it was resting on.
  useLayoutEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [scope, ref]);
  useEffect(() => {
    if (scope !== "cities" || (cities && cities !== "failed")) return;
    let on = true;
    import("./AllCities").then(
      (m) => on && setCities({ list: inTurn(m.cityOrder()), ...m.CITY_ORDER_OF, Card: m.CityPlaced }),
      () => on && setCities("failed"),
    );
    return () => {
      on = false;
    };
    // Tried again each time the cities are picked, not each time it fails.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const items = useMemo((): Item[] => {
    if (scope === "cities")
      return cities && cities !== "failed" ? cities.list.map((c) => ({ key: c.id, over: `No. ${c.rank.toLocaleString("en-US")} · ${c.country}`, card: <cities.Card id={c.id} gone={null} /> })) : [];
    if (scope === "states")
      return states
        .filter((s) => has(s.gdp))
        .sort((a, b) => b.gdp - a.gdp)
        .map((s, i) => ({ key: s.id, over: `No. ${i + 1} by GDP`, card: <StateFaceCard state={s} onOpen={() => navigate(`/dashboard/states?open=${encodeURIComponent(s.id)}`)} /> }));
    const here = countries
      .filter((c) => !c.uninhabited && (scope === "all" || c.continent === scope))
      .map((c) => ({ c, continent: c.continent as string, rank: COUNTRY_INDEXES[c.code.toUpperCase()]?.hdi?.rank ?? 0 }))
      .sort((a, b) => a.rank - b.rank || a.c.name.localeCompare(b.c.name));
    const ranked = here.filter((x) => x.rank);
    return [...(scope === "all" ? inTurn(ranked) : ranked), ...here.filter((x) => !x.rank)].map(({ c, rank }) => ({
      key: c.id,
      over: rank ? `No. ${rank} in the world` : "Not ranked by the UNDP",
      card: <CountryFaceCard country={c} onOpen={() => navigate(`/dashboard/countries?open=${encodeURIComponent(c.id)}`)} />,
    }));
  }, [scope, countries, states, cities, navigate]);

  const said: { title: string; how: string; to: string; all: string; source: { label: string; url: string } | null } =
    scope === "cities"
      ? {
          title: "The world's largest cities",
          how: `Each region's in turn, each with its place in the world by the people the United Nations counts in it${cities && cities !== "failed" ? ` in ${cities.year}` : ""}.`,
          to: "/dashboard/cities",
          all: "All cities",
          source: cities && cities !== "failed" ? cities.source : null,
        }
      : scope === "states"
        ? { title: "The US states", how: "The largest economies first, by GDP.", to: "/dashboard/states", all: "All US states", source: STATE_SOURCES.bea }
        : {
            title: scope === "all" ? "The most developed countries, everywhere" : `The most developed countries of ${scope}`,
            how: scope === "all" ? `Each region's in turn, by ${HDI_WORDS}.` : `In the order of ${HDI_WORDS}.`,
            to: "/dashboard/countries",
            all: "All countries",
            source: HDI.source,
          };

  return (
    <section aria-labelledby="developed-countries" className="min-w-0">
      <div className="flex items-end gap-3 flex-wrap mb-2 px-1">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="developed-countries" className="text-base font-bold font-sans text-foreground">
            {said.title}
          </h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">{said.how}</p>
        </div>
        <Link to={said.to} className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          {said.all} <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
        <div className="flex gap-1.5">
          {([-1, 1] as const).map((by) => (
            <button
              key={by}
              type="button"
              onClick={() => side.step(by)}
              disabled={by < 0 ? !side.left : !side.right}
              aria-label={by < 0 ? "Back along the row" : "On along the row"}
              title={by < 0 ? "Back" : "On"}
              className="flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
            >
              {by < 0 ? <CaretLeft size={14} weight="bold" aria-hidden /> : <CaretRight size={14} weight="bold" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      <ChipLine items={SCOPES} value={scope} onPick={pick} label="Where the cards are from" noun="places" className="mb-2 px-1" />
      <div
        ref={ref}
        role="group"
        aria-label={`${said.title} - scrolls sideways`}
        tabIndex={0}
        // More cards are drawn before the last of them is reached.
        onScroll={(e) => {
          const el = e.currentTarget;
          if (count < items.length && el.scrollLeft + el.clientWidth * 2 > el.scrollWidth) setCount((n) => n + FIRST);
        }}
        className="overflow-x-auto snap-x scroll-px-1 px-1 pt-1 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ol className={`flex gap-4 w-max ${items.length ? "" : "min-h-[14rem]"}`}>
          {items.slice(0, count).map((x) => (
            <li key={`${scope}:${x.key}`} className="w-[17rem] shrink-0 snap-start flex flex-col gap-1">
              <p className="text-[11px] font-mono font-semibold text-muted-foreground px-1 truncate" title={x.over}>
                {x.over}
              </p>
              <div className="grow grid">{x.card}</div>
            </li>
          ))}
          {scope === "cities" && !items.length && (
            <li className="text-[11px] font-sans text-muted-foreground p-1">{cities === "failed" ? "The cities could not be read just now. Pick Cities again to try once more." : "Reading the cities…"}</li>
          )}
        </ol>
      </div>
      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap px-1">
        {said.source && <SourceLink sources={[said.source]} />}
        <p className="text-[11px] font-sans text-muted-foreground">
          {items.length > 0 && `${items.length.toLocaleString("en-US")} ${scope === "cities" ? "cities" : scope === "states" ? "states" : "countries and territories"} on this row.`}
        </p>
      </div>
    </section>
  );
}
