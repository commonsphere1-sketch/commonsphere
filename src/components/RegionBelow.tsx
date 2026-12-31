/**
 * What stands under the World Maps page's map of the regions (RegionsMap) when a place is drawn out on its own: its name, the way
 * back and to its own page; four figures of it; what it is next to, each a press away with the way it lies; and its cities and
 * towns by size. A country, one of its divisions, a county or district, or a town.
 *
 * Every figure is a published one, and none is worked out for a place that has none:
 *   a country          its people and GDP as the site's other pages have them;
 *   a division         its own record (data/subnations); a US state's people and land area the Census Bureau's counties of it
 *                      added up here;
 *   a county of the US the Census Bureau's 2025 estimate, its land area, and its median household income (SAIPE);
 *   a district         its Wikidata record (static/admin2-records);
 *   a town             GeoNames' count, which has no year; a city on a country's map the United Nations' for 2025.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUp } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { PLACES_SOURCE } from "../data/placesIndex";
import type { Subnation } from "../data/subnations";
import { useTokens } from "../lib/cardTokens";
import { countryPeople, peopleSource } from "../lib/countryPeople";
import { ESTIMATES, GAZETTEER, WIKIPEDIA, subnations, usHeld } from "../lib/divisionFigures";
import { districtRecord, kmBetween, windFrom } from "../lib/districtPlace";
import { economyCode } from "../lib/economyFace";
import { citesOf, type globalEconomy } from "../lib/globalEconomy";
import { levelOf, nextTo, type Round } from "../lib/nextTo";
import { loadAdmin1, outlinesOf } from "../lib/outlines";
import { loadSecondList } from "../lib/secondOrder";
import { ChipLine, chipLook } from "./ChipLine";
import { pieceAt, type LandDrawn, type Towns } from "./RegionLands";
import { SourceLink } from "./SourceLink";

type Source = { label: string; url: string };
export const UN_SOURCE: Source = { label: "United Nations - World Urbanization Prospects: The 2025 Revision", url: "https://population.un.org/wup/" };
export const COUNTRY = new Map(countriesData.map((c) => [c.code, c]));

export const people = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-US"));
export const dollars = (t: number) => (t >= 1 ? `$${t.toFixed(t >= 10 ? 1 : 2)} trillion` : t >= 0.01 ? `$${Math.round(t * 1000)} billion` : t >= 0.001 ? `$${(t * 1000).toFixed(1)} billion` : `$${Math.round(t * 1e6)} million`);
const km2 = (n: number) => `${n >= 10 ? Math.round(n).toLocaleString("en-US") : n.toFixed(1)} km²`;
const dense = (p: number, a: number) => `${p / a >= 10 ? Math.round(p / a).toLocaleString("en-US") : (p / a).toFixed(1)} people to a km², worked out here`;

export type Fact = { label: string; value: ReactNode; sub?: ReactNode };
/** Figures in a row, parted by lines. */
export function Facts({ list }: { list: Fact[] }) {
  const t = useTokens();
  return (
    <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-x-4 divide-border sm:divide-x [&>*]:sm:pl-3 [&>*:first-child]:sm:pl-0">
      {list.map((f) => (
        <div key={f.label} className="py-2 min-w-0">
          <p className="text-[9px] font-mono uppercase tracking-wider" style={{ color: t.mutedText }}>{f.label}</p>
          <p className="text-base font-bold font-mono leading-tight mt-0.5 break-words" style={{ color: t.headText }}>{f.value}</p>
          <p className="text-[10px] font-sans leading-snug mt-0.5" style={{ color: t.mutedText }}>{f.sub}</p>
        </div>
      ))}
    </div>
  );
}

/** What is on record of a division, a county or a district. */
type Rec = { name?: string; kind?: string; page: string; facts: [Fact, Fact, Fact]; sources: Source[] };
const NONE = "None on record";
const recordOf = async (key: string): Promise<Rec> => {
  const [cc, division, at] = key.split("|");
  if (at === undefined) {
    const [all, drawn] = await Promise.all([subnations(), loadAdmin1(cc)]);
    const own = all.filter((s) => s.cc === cc);
    const s: Subnation | undefined = own.find((x) => x.name === division) ?? own.find((x) => outlinesOf(drawn ?? [], cc, x, own).some((o) => o.properties.n === division));
    // Two records hold a count of another age (Sabah's of 1970): it is not given as the people there now.
    const counted = s?.pop && Number(s.pop[0]) >= 2000 ? s.pop : undefined;
    let [pop, year, area, land] = [counted?.[1], counted ? String(counted[0]) : "", s?.areaKm2, false];
    const sources: Source[] = [];
    if (cc === "US") {
      const second = await loadSecondList("US");
      const fips = second!.shapes.flatMap((_, i) => (second!.parent(i) === division ? [second!.fips!(i).slice(0, 2)] : []))[0];
      const rows = (await usHeld()).counties.filter((c) => c[0].slice(0, 2) === fips);
      if (rows.length) {
        pop = rows.reduce((n, c) => n + c[7][c[7].length - 1], 0);
        area = rows.reduce((n, c) => n + (c[5] ?? 0), 0);
        [year, land] = ["2025, its counties added up", true];
        sources.push(ESTIMATES, GAZETTEER);
      }
    }
    if (s?.qid) sources.push({ label: `Wikidata (CC0) - ${s.name}'s record, each figure with its own reference`, url: `https://www.wikidata.org/wiki/${s.qid}` });
    const wiki = [cc !== "US" && s?.popBy, s?.capitalBy === "wp", s?.areaBy].some(Boolean);
    if (wiki) sources.push(s?.article ? { label: `Wikipedia - ${s.article}, for what its record lacks`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.article.replace(/ /g, "_"))}` } : WIKIPEDIA);
    return {
      kind: s?.kind,
      page: `/dashboard/subnations?country=${cc}&name=${encodeURIComponent(division)}`,
      facts: [
        { label: "People", value: pop ? people(pop) : NONE, sub: pop ? `${year}${cc !== "US" && s?.popBy ? ", as Wikipedia gives it" : ""}` : "" },
        { label: land ? "Land area" : "Area", value: area ? km2(area) : NONE, sub: pop && area ? dense(pop, area) : "" },
        { label: "Capital", value: s?.capital || NONE },
      ],
      sources,
    };
  }
  const second = await loadSecondList(cc);
  const page = second!.open(+at);
  if (second!.fips) {
    const fips = second!.fips(+at);
    const held = await usHeld();
    const row = held.counties.find((c) => c[0] === fips);
    const income = held.place?.counties[fips]?.i;
    const pop = row?.[7][row[7].length - 1];
    return {
      name: row?.[1],
      kind: "County or its equal",
      page,
      facts: [
        { label: "People", value: pop ? people(pop) : NONE, sub: pop ? "2025" : row ? "" : "the map draws it on older lines than it is now counted on" },
        { label: "Land area", value: row?.[5] ? km2(row[5]) : NONE, sub: pop && row?.[5] ? dense(pop, row[5]) : "" },
        { label: "Median household income", value: income ? `$${income.toLocaleString("en-US")}` : NONE, sub: income ? held.place!.years.income : "" },
      ],
      sources: [...(row ? [ESTIMATES, GAZETTEER] : []), ...(income ? [held.place!.sources.saipe] : [])],
    };
  }
  const found = await districtRecord(cc, +at);
  const r = found?.rec;
  return {
    page,
    facts: [
      { label: "People", value: r?.p ? people(r.p[1]) : NONE, sub: r?.p ? String(r.p[0]) : "" },
      { label: "Area", value: r?.a ? km2(r.a) : NONE, sub: r?.p && r.a ? dense(r.p[1], r.a) : "" },
      { label: "Seat", value: r?.s || NONE },
    ],
    sources: r ? [{ label: "Wikidata (CC0) - its record, each figure with its own reference", url: `https://www.wikidata.org/wiki/${r.q}` }] : [],
  };
};

const RECORDS = new Map<string, Promise<Rec>>();
function useRecord(key: string | null, tries: number): Rec | null | undefined {
  const [got, setGot] = useState<{ key: string; rec: Rec | null } | null>(null);
  useEffect(() => {
    if (!key) return;
    let on = true;
    if (!RECORDS.has(key)) {
      const p = recordOf(key);
      RECORDS.set(key, p);
      p.catch(() => RECORDS.delete(key));
    }
    RECORDS.get(key)!.then(
      (rec) => on && setGot({ key, rec }),
      () => on && setGot({ key, rec: null }),
    );
    return () => {
      on = false;
    };
  }, [key, tries]);
  return got && got.key === key ? got.rec : undefined;
}

const Way = ({ to }: { to: number }) => <ArrowUp size={10} weight="bold" aria-hidden style={{ transform: `rotate(${Math.round(to)}deg)` }} />;
/** A line of what can be gone to, under its heading. */
const Row = ({ head, children }: { head: string; children: ReactNode }) => (
  <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-x-3 gap-y-1">
    <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground shrink-0 sm:w-28">{head}</span>
    {children}
  </div>
);
/** The most towns listed under the map. */
const LISTED = 60;

export function RegionBelow({ spot, name, up, color, land, round, towns, town, tries, economy, onBack, onPart, onGo, onTown }: {
  /** The key of the place drawn out (lib/nextTo). */
  spot: string;
  name: string;
  /** What "back" goes to. */
  up: string;
  color: string;
  land: LandDrawn | null | undefined;
  /** The places it can be gone from to. */
  round: Round | null | undefined;
  towns: Towns | null | undefined;
  /** The town picked, by its id. */
  town: string | null;
  tries: number;
  economy: ReturnType<typeof globalEconomy>;
  onBack: () => void;
  onPart: (i: number) => void;
  onGo: (key: string) => void;
  onTown: (id: string) => void;
}) {
  const level = levelOf(spot);
  const [cc, division] = spot.split("|");
  const rec = useRecord(level > 1 ? spot : null, tries);
  const c = COUNTRY.get(cc);
  const picked = town ? towns?.list.find((x) => x.id === town) : undefined;

  /* A country's own figures. */
  const own = useMemo(() => {
    if (level !== 1) return null;
    const e = economy.list.find((x) => economyCode(x.economy) === cc);
    const within = e ? undefined : economy.within.find((x) => economyCode(x.economy) === cc);
    const gdp = e ? { v: e.gdp, sub: `no. ${e.rank} in the world, ${e.year}`, from: citesOf(e.economy) } : within ? { v: within.economy.gdpTrillions, sub: `counted within ${within.of}'s`, from: citesOf(within.economy) } : null;
    return { p: countryPeople(cc), gdp };
  }, [cc, level, economy]);

  const largest = ((): Fact => {
    const top = level === 1 && towns?.top ? towns.top : towns?.list[0];
    const here = land && land.parts.length > 1 && level > 1;
    const label = `Largest ${level === 1 ? "city" : "city or town"}${here ? " in this part" : ""}`;
    if (towns === undefined) return { label, value: "…" };
    if (towns === null) return { label, value: "Not loaded", sub: "the list of its cities did not come" };
    if (!top) return { label, value: "None listed", sub: level === 1 ? "the United Nations counts cities of 50,000 people or more" : "GeoNames lists places of 500 people or more" };
    return { label, value: top.people ? people(top.people) : top.name, sub: top.people ? `${top.name}${level === 1 ? ", 2025" : ""}` : "GeoNames gives it no count" };
  })();

  /* The four figures, the note and the sources: the town's where one is picked, or the place's. */
  const facts: Fact[] = (() => {
    if (picked && land && towns) {
      const i = land.divs.some((x) => x.to) ? pieceAt(land, picked.x, picked.y) : -1;
      const within = i >= 0 ? land.divs[i] : undefined;
      const next = towns.list.filter((x) => x !== picked).map((x) => ({ x, km: kmBetween([picked.lon, picked.lat], [x.lon, x.lat]) })).sort((a, b) => a.km - b.km)[0];
      const press = "text-left underline decoration-dotted underline-offset-4 cursor-pointer hover:decoration-solid";
      return [
        { label: "People", value: picked.people ? people(picked.people) : "Not counted", sub: towns.by === "un" ? "2025, by the United Nations" : picked.people ? "as GeoNames lists it, with no year" : "GeoNames gives it no count" },
        { label: "It lies in", value: within?.to ? <button type="button" className={press} onClick={() => onGo(within.to!)}>{within.n}</button> : name, sub: within?.to ? "press to draw it out" : level > 1 ? [level === 3 ? division : "", c?.name].filter(Boolean).join(", ") : "" },
        { label: "Nearest on the map", value: next ? <button type="button" className={press} onClick={() => onTown(next.x.id)}>{next.x.name}</button> : "None", sub: next ? `${next.km < 10 ? next.km.toFixed(1) : Math.round(next.km).toLocaleString("en-US")} km to the ${windFrom([picked.lon, picked.lat], [next.x.lon, next.x.lat])}` : "" },
        { label: "By size", value: picked.people ? `no. ${towns.list.filter((x) => x.people > picked.people).length + 1}` : "Not ranked", sub: `of the ${towns.list.length.toLocaleString("en-US")} listed in ${land.parts.length > 1 ? "this part of " : ""}${name}` },
      ];
    }
    if (own)
      return [
        { label: "People", value: own.p ? people(own.p.v) : COUNTRY.get(cc)?.uninhabited ? "No residents" : "Not published", sub: own.p ? `${own.p.y}` : "" },
        { label: "GDP", value: own.gdp ? dollars(own.gdp.v) : "Not published", sub: own.gdp?.sub },
        { label: "Capital", value: c?.capital || "None", sub: land ? `${land.divs.length} ${land.divs.length === 1 ? "division" : "divisions"} drawn` : "" },
        largest,
      ];
    if (!rec) return [...["People", "Area", level === 2 ? "Capital" : "Seat"].map((label): Fact => ({ label, value: rec === null ? "Not loaded" : "…", sub: rec === null ? "its record did not come" : "" })), largest];
    const [a, b, d] = rec.facts;
    return [a, b, level === 2 && land ? { ...d, sub: land.are ? `${land.divs.length.toLocaleString("en-US")} ${land.divs.length === 1 ? (land.are === "counties" ? "county" : "district") : land.are} drawn` : "" } : d, largest];
  })();

  const beside = useMemo(() => nextTo(round ?? null, spot), [round, spot]);
  const near = picked && towns ? towns.list.filter((x) => x !== picked).map((x) => ({ x, km: kmBetween([picked.lon, picked.lat], [x.lon, x.lat]) })).sort((a, b) => a.km - b.km).slice(0, 10) : [];
  const turned = (x: { lon: number; lat: number }) => ((Math.atan2((((x.lon - picked!.lon + 540) % 360) - 180) * Math.cos((picked!.lat * Math.PI) / 180), x.lat - picked!.lat) * 180) / Math.PI + 360) % 360;
  const title = picked ? picked.name : (rec?.name ?? name);
  const page = picked ? picked.page : level === 1 ? `/dashboard/countries?open=${encodeURIComponent(c?.id ?? "")}` : rec?.page;
  const dots = towns?.list.length ? (towns.by === "un" ? "the largest cities the United Nations counts there as dots" : "its largest cities and towns as dots, from GeoNames") : "";
  const note = picked
    ? `${title} on the map of ${name}: the arrows go to the nearest place on either side of it.`
    : `${name}${land?.are ? ` and its ${land.are}` : ""} as the site's maps draw ${land?.are ? "them" : "it"}${dots ? `, with ${dots}: more come in as it is drawn closer` : ""}.${
        land?.are ? ` Press ${land.are === "counties" ? "a county" : land.are === "districts" ? "a district" : "a division"} to draw it out with ${land.are === "divisions" ? "its counties or districts and its towns" : "its towns"}, or a dot for its figures.` : level === 2 && land ? " No counties or districts of it are held, so it is drawn by its own outline." : ""
      } The ones at its sides are its neighbours to the west and to the east; where it has none left on a side, ${round?.loose ? "one near it" : "the nearest"}.`;

  return (
    <div className="mt-3" aria-live="polite">
      <div className="flex items-center gap-x-3 gap-y-1.5 flex-wrap">
        <h3 className="text-sm font-bold font-sans text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: color }}>{title}</h3>
        {(picked || level > 1) && <span className="text-[11px] font-sans text-muted-foreground">{picked ? picked.kind : [rec?.kind, level === 3 ? `${division}, ${c?.name}` : c?.name].filter(Boolean).join(" · ")}</span>}
        <button type="button" onClick={onBack} className={chipLook(false)}>
          <ArrowLeft size={11} weight="bold" aria-hidden /> Back to {up}
        </button>
        {page && (
          <Link to={page} className={chipLook(true)}>
            Open its page <ArrowRight size={11} weight="bold" aria-hidden />
          </Link>
        )}
        {!picked && land && land.parts.length > 1 && (
          <ChipLine items={land.parts.map((label, i) => ({ k: String(i), label: i ? label : "Main part" }))} value={String(land.part)} onPick={(k) => onPart(+k)} label="Its parts that lie apart" noun="parts" className="flex-1 basis-64" />
        )}
      </div>
      <Facts list={facts} />
      {picked && near.length > 0 && (
        <Row head="Nearest to it">
          <ChipLine items={near.map(({ x, km }) => ({ k: x.id, label: `${x.name} · ${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString("en-US")} km`, icon: <Way to={turned(x)} /> }))} value={null} onPick={onTown} label={`The nearest places to ${title}`} noun="places" className="flex-1" />
        </Row>
      )}
      {!picked && beside.list.length > 0 && (
        <Row head={beside.border ? "Has a border with" : round?.loose ? "Near it" : "Nearest to it"}>
          <ChipLine items={beside.list.map(({ u, bearing }) => ({ k: u.k, label: level === 3 && u.in !== division && u.in !== u.n ? `${u.n}, ${u.in}` : u.n, icon: <Way to={bearing} /> }))} value={null} onPick={onGo} label={`What ${name} is next to`} noun="neighbours" className="flex-1" />
        </Row>
      )}
      {towns && towns.list.length > 0 && (
        <Row head={level === 1 ? "Its cities" : "Cities and towns"}>
          <ChipLine items={towns.list.slice(0, LISTED).map((x) => ({ k: x.id, label: x.people ? `${x.name} · ${x.people.toLocaleString("en-US")}` : x.name }))} value={town} onPick={onTown} label={`The cities and towns of ${name}, largest first`} noun={level === 1 ? "cities" : "towns"} className="flex-1" />
        </Row>
      )}
      <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2">{note}</p>
      <SourceLink sources={[...(land ? [land.source] : []), ...(rec?.sources ?? []), ...(own?.p ? [peopleSource(own.p)] : []), ...(own?.gdp?.from ?? []), ...(towns?.list.length ? [towns.by === "un" ? UN_SOURCE : PLACES_SOURCE.geonames] : [])]} className="mt-1" />
    </div>
  );
}
