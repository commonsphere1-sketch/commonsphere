/**
 * The largest economies, from everywhere, for a reader to place on their Dashboard (it stood there until it was taken off), in a row just like its countries': the
 * Economies page's own cards, the global economy first, then each region's largest in turn; or one region's alone - Europe's
 * after the European Union's, the one group of countries with an economy of its own here.
 *
 * In the order of their GDP, as the global economy's window ranks them (lib/globalEconomy): each its latest published one, in
 * US dollars. The places counted inside another's GDP, and those nobody publishes one for, come last and are said to be.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GlobeHemisphereWest } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { economiesData, type Economy } from "../data/economiesData";
import { economyCode, isGroup } from "../lib/economyFace";
import { globalEconomy } from "../lib/globalEconomy";
import { inTurn } from "../lib/inTurn";
import { has } from "../lib/na";
import { CONTINENTS } from "../lib/newsSubjects";
import { CardRow, RowMark, type RowCard } from "./CardRow";
import type { LineChip } from "./ChipLine";
import { EconomyFaceCard } from "./EconomyFaceCard";
import { CategoryMark } from "./NewsCustomize";
import { WorldEconomyCard } from "./WorldEconomyCard";

type Scope = "all" | (typeof CONTINENTS)[number];
const SCOPES: LineChip<Scope>[] = [
  { k: "all", label: "Everywhere", icon: <RowMark><GlobeHemisphereWest size={11} weight="fill" /></RowMark> },
  ...CONTINENTS.map((c) => ({ k: c, label: c, icon: <CategoryMark label={c} /> })),
];
const CONTINENT = new Map(countriesData.map((c) => [c.code, c.continent as string]));
const UNION = economiesData.find((e) => isGroup(e) && economyCode(e) === "EU" && has(e.gdpTrillions));
const continentOf = (e: Economy) => CONTINENT.get(economyCode(e) ?? "") ?? "";

export default function LargestEconomies() {
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>("all");
  const g = useMemo(() => globalEconomy(), []);

  const items = useMemo((): RowCard[] => {
    const card = (e: Economy, over: string): RowCard => ({ key: e.id, over, card: <EconomyFaceCard economy={e} onOpen={() => navigate(`/dashboard/economies?open=${encodeURIComponent(e.id)}`)} /> });
    const here = (e: Economy) => scope === "all" || continentOf(e) === scope;
    const ranked = g.list.filter((c) => here(c.economy)).map((c) => ({ ...c, continent: c.region }));
    return [
      ...(scope === "all" ? [{ key: "world", over: "Every economy added up", card: <WorldEconomyCard short onOpen={() => navigate("/dashboard/economies?open=world")} /> }] : []),
      ...(scope === "Europe" && UNION ? [card(UNION, "Its member countries together")] : []),
      ...(scope === "all" ? inTurn(ranked) : ranked).map((c) => card(c.economy, `No. ${c.rank} in the world`)),
      ...g.within.filter((w) => here(w.economy)).map((w) => card(w.economy, `Counted within ${w.of}`)),
      ...g.none.filter(here).map((e) => card(e, "No GDP published")),
    ];
  }, [scope, g, navigate]);

  return (
    <CardRow
      id="largest-economies"
      title={scope === "all" ? "The largest economies, everywhere" : `The largest economies of ${scope}`}
      how={
        scope === "all"
          ? "The global economy, then each region's largest in turn, by GDP in US dollars."
          : `${scope === "Europe" ? "The European Union, then the largest first" : "The largest first"}, by GDP in US dollars.`
      }
      to="/dashboard/economies"
      all="All economies"
      scopes={SCOPES}
      scope={scope}
      onPick={setScope}
      items={items}
      width="w-[min(26rem,calc(100vw-3.5rem))]"
      sources={g.sources}
      counted={scope === "all" || scope === "Europe" ? "cards" : "economies"}
    />
  );
}
