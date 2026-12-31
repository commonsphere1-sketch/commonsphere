/**
 * The most developed countries, from everywhere, as asked, on the Dashboard under its carousel: the site's own cards on one row
 * that moves sideways, and one line of what it shows - every region, one of them, the US states or the world's cities.
 *
 * "Everywhere" takes each region's in turn, so that no part of the world waits behind another; a region alone is in the order the
 * UN Development Programme ranks its countries on the Human Development Index. The rank over a card is the UNDP's in the world, not
 * counted here, so countries it ties share one; those it does not rank come last and are said not to be ranked.
 */
import { type ComponentType, type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Buildings, City, GlobeHemisphereWest } from "@phosphor-icons/react";
import { useLiveCountries, useLiveStates } from "../contexts/LiveDataContext";
import { COUNTRY_INDEXES, INDEX_DEFS } from "../data/countryIndexes";
import { STATE_SOURCES } from "../data/stateIndicators";
import { has } from "../lib/na";
import { inTurn } from "../lib/inTurn";
import { CONTINENTS } from "../lib/newsSubjects";
import { CardRow, RowMark, type RowCard } from "./CardRow";
import type { LineChip } from "./ChipLine";
import { CountryFaceCard } from "./CountryFaceCard";
import { CategoryMark } from "./NewsCustomize";
import { StateFaceCard } from "./StateFaceCard";

const HDI = INDEX_DEFS.find((d) => d.id === "hdi")!;
const HDI_WORDS = `the UN Development Programme's Human Development Index for ${HDI.years}, which takes health, schooling and income together`;

type Region = (typeof CONTINENTS)[number];
type Scope = "all" | Region | "states" | "cities";
const SCOPES: LineChip<Scope>[] = [
  { k: "all", label: "Everywhere", icon: <RowMark><GlobeHemisphereWest size={11} weight="fill" /></RowMark> },
  ...CONTINENTS.map((c) => ({ k: c, label: c, icon: <CategoryMark label={c} /> })),
  { k: "states", label: "US states", icon: <RowMark><Buildings size={11} weight="fill" /></RowMark> },
  { k: "cities", label: "Cities", icon: <RowMark><City size={11} weight="fill" /></RowMark> },
];

/* The world's cities are read with the Cities page's code, once they are asked for. */
type CityList = { list: { id: string; rank: number; country: string; continent: string }[]; year: number; source: { label: string; url: string }; Card: ComponentType<{ id: string; gone: ReactNode }> };

export default function DevelopedCountries() {
  const navigate = useNavigate();
  const countries = useLiveCountries();
  const states = useLiveStates();
  const [scope, setScope] = useState<Scope>("all");
  const [cities, setCities] = useState<CityList | "failed" | null>(null);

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

  const items = useMemo((): RowCard[] => {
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
    <CardRow
      id="developed-countries"
      title={said.title}
      how={said.how}
      to={said.to}
      all={said.all}
      scopes={SCOPES}
      scope={scope}
      onPick={setScope}
      items={items}
      width="w-[17rem]"
      sources={said.source ? [said.source] : []}
      counted={scope === "cities" ? "cities" : scope === "states" ? "states" : "countries and territories"}
      waiting={scope !== "cities" ? undefined : cities === "failed" ? "The cities could not be read just now. Pick another place, then Cities again, to try once more." : "Reading the cities…"}
    />
  );
}
