/**
 * What more is told of a district or a county pressed on the Worldview map, as asked: what it borders, where in its country it
 * lies and how far it is from the places that matter to it, what runs through it, the fighting recorded there, and how its
 * article opens. The figures of its outline are measured here (lib/districtPlace.ts); each panel names whose the rest are, and
 * one with nothing behind it is left out.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { geoBounds, geoContains } from "d3-geo";
import type { Topology } from "topojson-specification";
import { COUNTRY_GEOGRAPHY } from "../data/countryGeography";
import { countryForFeature } from "../data/mapJoin";
import type { PlaceRow, PlacesFile } from "../data/placesIndex";
import { loadAdmin2 } from "../lib/admin2";
import { CONFLICT_KIND_SAID, monthOf, sidesOf, type ConflictLayer } from "../lib/conflictEvents";
import { crossingOf, districtRecord, kmBetween, placeOfDistrict, windFrom, type Crossing, type DistrictPlace, type DistrictRecord } from "../lib/districtPlace";
import { inSentence } from "../lib/inSentence";
import { usePlacePostal, POSTAL_PARTIAL, POSTAL_SOURCE, type PostalEntry } from "../lib/placePostal";
import { Foot, INK, Note, Panel, SeriesRows, Tiles } from "./CountryFigures";
import type { Tokens } from "./DataExplorer";
import { SLIM_TRACK, slimFill } from "./SlimBars";

type Source = { label: string; url: string };
type Shape = { id?: string | number; geometry: { type: string; coordinates: unknown }; properties: Record<string, string | undefined> };
type Point = [lon: number, lat: number];

export const COUNTY_LINES: Source = { label: "US Census Bureau — cartographic boundary files, via us-atlas", url: "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html" };
const WORLD_LINES: Source = { label: "Natural Earth, via world-atlas — country outlines (public domain)", url: "https://github.com/topojson/world-atlas" };
const PLACES: Source = { label: "GeoNames — cities500 (CC BY 4.0)", url: "https://download.geonames.org/export/dump/" };
const whole = (v: number) => Math.round(v).toLocaleString("en-US");
/** A distance as it is worth giving: whole kilometres, and tenths only near. */
const kms = (v: number) => `${v < 10 ? v.toFixed(1) : whole(v)} km`;
const pct = (share: number) => (share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`);
const listed = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
/** A country of Natural Earth's by the name the site gives it. */
const countryName = (n: string) => countryForFeature(n)?.name ?? n;

export type District = {
  /** Where it lies, and what it borders: undefined while it is measured, null where it cannot be. */
  place?: DistrictPlace | null;
  record?: { read: string; rec: DistrictRecord } | null;
  crossing?: Crossing | null;
  postal?: PostalEntry;
  far?: { from: string; km: number; wind: string }[];
  airport?: { name: string; km: number; wind: string } | null;
  fighting?: { month: string; events: number; deaths: number; sides: { text: string; kind: number }[]; from: string } | null;
};

/** Gathers it: a district by its place in its country's file, a county of the United States by its FIPS code. */
export function useDistrict(cc: string, id: { at?: number; fips?: string }, geo: unknown, parent?: string): District {
  const [got, setGot] = useState<District>({});
  const postal = usePlacePostal(cc);
  const { at, fips } = id;
  useEffect(() => {
    let off = false;
    const put = (d: District) => !off && setGot((g) => ({ ...g, ...d }));
    setGot({});
    (async () => {
      let topo: Topology;
      let object = "a";
      let i: number;
      let shapes: Shape[];
      let named: (n: number) => { name: string; in?: string };
      if (cc === "US") {
        const [m, { feature }, { US_COUNTIES }] = await Promise.all([import("us-atlas/counties-10m.json"), import("topojson-client"), import("../data/usCounties")]);
        // By the Census Bureau's names, which tell Baltimore County from Baltimore city.
        const fulls = new Map(US_COUNTIES.map((c) => [c[0], c[1]]));
        topo = (m.default ?? m) as unknown as Topology;
        object = "counties";
        const of = (o: string) => (feature(topo, topo.objects[o] as never) as unknown as { features: Shape[] }).features;
        shapes = of("counties");
        const states = new Map(of("states").map((s) => [String(s.id), s.properties.name]));
        named = (n) => ({ name: fulls.get(String(shapes[n].id)) ?? shapes[n].properties.name ?? "", in: states.get(String(shapes[n].id).slice(0, 2)) });
        i = shapes.findIndex((s) => String(s.id) === fips);
      } else {
        const file = await loadAdmin2(cc);
        if (!file || at === undefined) return put({ place: null, record: null });
        topo = file.topo;
        shapes = file.shapes as unknown as Shape[];
        named = (n) => ({ name: shapes[n].properties.n ?? "", in: shapes[n].properties.p });
        i = at;
        districtRecord(cc, at).then((record) => put({ record }));
      }
      if (i < 0 || !shapes[i]) return put({ place: null });
      const place = await placeOfDistrict(topo, object, i, shapes, named, /^0 km/.test(COUNTRY_GEOGRAPHY[cc]?.coastline ?? "")).catch(() => null);
      put({ place });
      if (!place || off) return;

      // How far it is from its larger division's seat, its country's capital, and the nearest city of 100,000 and airport.
      const json = <T,>(u: string): Promise<T | null> => fetch(u).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<T>) : null)).catch(() => null);
      const [places, infra, conflicts] = await Promise.all([json<PlacesFile>(`/places/${cc}.json`), json<{ airports: [string, number, number, number][] }>("/geo/infrastructure.json"), json<ConflictLayer>("/geo/conflicts.json")]);
      const c = place.centre;
      const to = (name: string, p: Point) => ({ from: name, km: kmBetween(c, p), wind: windFrom(p, c) });
      const rows = places?.places ?? [];
      const spot = (r: PlaceRow): Point => [r[2], r[1]];
      const nearest = (l: PlaceRow[]) => l.reduce<PlaceRow | null>((b, r) => (!b || kmBetween(c, spot(r)) < kmBetween(c, spot(b)) ? r : b), null);
      const capital = rows.find((r) => r[5] === 0);
      const parentShape = parent ? shapes.filter((_, n) => named(n).in === parent) : [];
      // The seat of the larger division it lies in: the one seat of a first-order division GeoNames has inside that division's own districts,
      // or, where it has since been split and there are more, the one of its name.
      const seats = rows.filter((r) => r[5] === 2 && parentShape.some((s) => geoContains(s as never, spot(r))));
      const seat = seats.length === 1 ? seats[0] : seats.find((r) => r[0] === parent);
      const city = nearest(rows.filter((r) => r[3] >= 100_000));
      const inside = (p: Point) => geoContains(geo as never, p);
      const far = [
        ...(seat ? [to(seat[0], spot(seat))] : []),
        ...(capital && capital[6] !== seat?.[6] ? [to(capital[0], spot(capital))] : []),
        ...(city && city[6] !== seat?.[6] && city[6] !== capital?.[6] ? [to(city[0], spot(city))] : []),
      ];
      const airport = (infra?.airports ?? []).filter((a) => a[0]).reduce<{ name: string; km: number; wind: string } | null>((b, a) => {
        const p: Point = [a[1], a[2]];
        const km = kmBetween(c, p);
        return !b || km < b.km ? { name: a[0], km, wind: windFrom(p, c) } : b;
      }, null);

      // The fighting UCDP recorded there in the latest month it has released: only what it could place to the district or closer.
      const [[w, s], [e, n]] = geoBounds(geo as never);
      const here = (conflicts?.rows ?? []).filter((r) => r[11] === cc && r[10] <= 3 && r[1] >= s && r[1] <= n && (w > e || (r[0] >= w && r[0] <= e)) && inside([r[0], r[1]]));
      const sides = new Map<number, number>();
      for (const r of here) for (const p of r[6]) sides.set(p[0], (sides.get(p[0]) ?? 0) + p[1]);
      put({
        far,
        airport,
        fighting: here.length
          ? {
              month: conflicts!.month,
              from: conflicts!.version,
              events: here.reduce((t, r) => t + r[3], 0),
              deaths: here.reduce((t, r) => t + r[4], 0),
              sides: [...sides].sort((a, b) => b[1] - a[1]).map(([d]) => ({ text: sidesOf(conflicts!.dyads[d]), kind: conflicts!.dyads[d][3] })),
            }
          : null,
      });
      crossingOf(shapes[i] as never).then((crossing) => put({ crossing }));
    })().catch(() => put({ place: null }));
    return () => {
      off = true;
    };
    // The outline is the district's own: it does not change while the district does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cc, at, fips, parent]);
  return { ...got, postal: cc === "US" ? postal?.counties?.[fips ?? ""] : at === undefined ? undefined : postal?.districts?.[at] };
}

/** Where it lies and what it borders, in a sentence or three: each clause from the outlines, and none for what was not found. */
export function districtSentence(name: string, country: string, parent: string | undefined, d: DistrictPlace): string {
  const same = d.neighbours.filter((n) => !n.in).map((n) => n.name);
  const other = d.neighbours.filter((n) => n.in);
  const by = new Map<string, string[]>();
  for (const n of other) by.set(n.in!, [...(by.get(n.in!) ?? []), n.name]);
  const inland = [
    ...(same.length ? [`${listed(same)}${parent && by.size ? ` in ${parent}` : ""}`] : []),
    ...[...by].map(([where, l]) => (l.length === 1 && l[0] === where ? where : `${listed(l)} in ${where}`)),
  ];
  const abroad = d.countries.map((c) => `${inSentence(countryName(c.name))} to the ${c.wind}`);
  return [
    d.part ? `${name} lies in ${d.part} of ${inSentence(country)}.` : "",
    inland.length ? `It borders ${inland.join("; ")}.` : "",
    abroad.length ? `${inland.length ? "It also meets" : "It meets"} ${listed(abroad)}.` : "",
    d.coast ? "Part of its edge is coast or shore." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A district's neighbours, each with the share of its edge along it. */
export function BordersPanel({ t, cc, d, lines }: { t: Tokens; cc: string; d: DistrictPlace; lines: Source }) {
  const rows = [
    ...d.neighbours.map((n) => ({ key: `d${n.at}`, name: n.name, sub: [n.in, `to the ${n.wind}`].filter(Boolean).join(" · "), share: n.share, to: cc === "US" ? undefined : `/dashboard/subnations?open=district:${cc}:${n.at}` })),
    ...d.countries.map((c) => ({ key: `c${c.name}`, name: countryName(c.name), sub: `another country · to the ${c.wind}`, share: c.share, to: undefined })),
    ...(d.coast ? [{ key: "coast", name: "Coast or shore", sub: "no land past it", share: d.coast, to: undefined }] : []),
  ].sort((a, b) => b.share - a.share);
  if (!rows.length) return null;
  const top = rows[0].share;
  const count = d.neighbours.length;
  return (
    <Panel t={t} title="What it borders" meta={[count ? `${count} ${count === 1 ? "neighbour" : "neighbours"}` : "", d.countries.length ? `${d.countries.length} ${d.countries.length === 1 ? "country" : "countries"}` : ""].filter(Boolean).join(" · ") || undefined}>
      <SeriesRows rows={rows.map((r) => [r.name, pct(r.share), Number((r.share * 100).toFixed(1)), r.sub])} />
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 items-baseline">
            <span className="text-[11px] font-sans leading-snug" style={{ color: t.bodyText }}>
              {r.to ? (
                <Link to={r.to} className="underline decoration-dotted underline-offset-2 hover:no-underline" title={`Open ${r.name} on the Municipalities page`}>
                  {r.name}
                </Link>
              ) : (
                r.name
              )}
              <span style={{ color: t.mutedText }}> · {r.sub}</span>
            </span>
            <span className="text-[11px] font-mono font-semibold tabular-nums text-right" style={{ color: t.headText }}>
              {pct(r.share)}
            </span>
            <span className="col-span-2 h-1.5 rounded-full overflow-hidden mt-1" style={{ background: SLIM_TRACK }} aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${Math.max(1, (r.share / top) * 100)}%`, background: slimFill(INK[i % INK.length]) }} />
            </span>
          </li>
        ))}
      </ul>
      <Note t={t}>The share of its edge along each, worked out here from the outlines the map draws; a meeting at a corner alone is not counted.</Note>
      <Foot sources={[lines, d.countries.length ? WORLD_LINES : undefined]} />
    </Panel>
  );
}

/** Its middle, how far across it is, and how far from its seat, its capital, a large city and an airport. */
export function LiesPanel({ t, d, lines }: { t: Tokens; d: District; lines: Source }) {
  const p = d.place;
  if (!p) return null;
  const [lon, lat] = p.centre;
  return (
    <Panel t={t} title="Where it lies" meta="from its middle, in a straight line">
      <Tiles
        t={t}
        items={[
          { label: "Its middle", text: `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}` },
          { label: "North to south", text: kms(p.northSouth) },
          { label: "East to west", text: kms(p.eastWest) },
          ...(d.far ?? []).map((f) => ({ label: `From ${f.from}`, text: kms(f.km), y: `to the ${f.wind} of it` })),
          ...(d.airport ? [{ label: "Nearest larger airport", text: kms(d.airport.km), y: d.airport.name }] : []),
        ]}
      />
      <Note t={t}>Measured here from its outline. The distances are from its middle, not by road; the airports are the larger ones Natural Earth maps.</Note>
      <Foot sources={[lines, d.far?.length ? PLACES : undefined, d.airport ? { label: "Natural Earth 1:10m airports", url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/" } : undefined]} />
    </Panel>
  );
}

/** What is near a town or city: its country's capital, the nearest city of 100,000 and airport, and the nearest other places GeoNames lists. */
export function NearPanel({ t, cc, name, at, id }: { t: Tokens; cc: string; name: string; at: Point; id?: number }) {
  const [got, setGot] = useState<{ far: { label: string; km: number; y: string }[]; near: { id: number; name: string; km: number; people: number }[]; airport: boolean } | null>(null);
  const [lon, lat] = at;
  useEffect(() => {
    let off = false;
    setGot(null);
    const json = <T,>(u: string): Promise<T | null> => fetch(u).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<T>) : null)).catch(() => null);
    Promise.all([json<PlacesFile>(`/places/${cc}.json`), json<{ airports: [string, number, number, number][] }>("/geo/infrastructure.json")]).then(([places, infra]) => {
      if (off) return;
      const me: Point = [lon, lat];
      // Its own row is not among those near it: by its id, or - a city the map holds without one - by its name close by.
      const rows = (places?.places ?? []).map((r) => ({ r, km: kmBetween(me, [r[2], r[1]]) })).filter(({ r, km }) => r[6] !== id && !(r[0] === name && km < 15)).sort((a, b) => a.km - b.km);
      const capital = rows.find(({ r }) => r[5] === 0);
      const city = rows.find(({ r }) => r[3] >= 100_000);
      const airport = (infra?.airports ?? []).filter((a) => a[0]).map((a) => ({ name: a[0], km: kmBetween(me, [a[1], a[2]]), wind: windFrom(me, [a[1], a[2]]) })).sort((a, b) => a.km - b.km)[0];
      setGot({
        far: [
          ...(capital ? [{ label: `To ${capital.r[0]}`, km: capital.km, y: "the capital" }] : []),
          ...(city && city !== capital ? [{ label: `To ${city.r[0]}`, km: city.km, y: "nearest city of 100,000+" }] : []),
          ...(airport ? [{ label: "Nearest larger airport", km: airport.km, y: `${airport.name}, to the ${airport.wind}` }] : []),
        ],
        near: rows.slice(0, 6).map(({ r, km }) => ({ id: r[6], name: r[0], km, people: r[3] })),
        airport: !!airport,
      });
    });
    return () => {
      off = true;
    };
  }, [cc, name, lon, lat, id]);
  if (!got || !(got.far.length || got.near.length)) return null;
  return (
    <Panel t={t} title="What is near it" meta="in a straight line">
      <Tiles t={t} items={got.far.map((f) => ({ label: f.label, text: kms(f.km), y: f.y }))} />
      <SeriesRows rows={got.near.map((n) => [n.name, kms(n.km), Number(n.km.toFixed(1)), n.people ? `${whole(n.people)} people` : undefined])} />
      <ul className="flex flex-col">
        {got.near.map((n) => (
          <li key={n.id} className="flex items-baseline justify-between gap-3 py-1 border-b last:border-b-0" style={{ borderColor: t.gridLine }}>
            <Link to={`/dashboard/subnations?open=place:${cc}:${n.id}`} className="text-[11px] font-sans underline decoration-dotted underline-offset-2 hover:no-underline" style={{ color: t.bodyText }} title={`Open ${n.name} on the Municipalities page`}>
              {n.name}
            </Link>
            <span className="text-[11px] font-mono tabular-nums text-right" style={{ color: t.headText }}>
              {kms(n.km)}
              {n.people > 0 && <span style={{ color: t.mutedText }}> · {whole(n.people)} people</span>}
            </span>
          </li>
        ))}
      </ul>
      <Note t={t}>Distances worked out here, not by road; the nearest places are those GeoNames lists in the same country.</Note>
      <Foot sources={[PLACES, got.airport ? { label: "Natural Earth 1:10m airports", url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/" } : undefined]} />
    </Panel>
  );
}

/** The rivers, lakes, main roads and railways of Natural Earth's that lie in it. */
export function CrossingPanel({ t, c }: { t: Tokens; c?: Crossing | null }) {
  if (!c || !(c.rivers.length || c.lakes.length || c.road || c.rail)) return null;
  const rows: [string, string][] = [
    ...(c.rivers.length ? [[c.rivers.length === 1 ? "River" : "Rivers", c.rivers.join(", ")] as [string, string]] : []),
    ...(c.lakes.length ? [[c.lakes.length === 1 ? "Lake" : "Lakes", c.lakes.join(", ")] as [string, string]] : []),
    ...(c.road ? [["Main road", "One runs through it"] as [string, string]] : []),
    ...(c.rail ? [["Railway", "One runs through it"] as [string, string]] : []),
  ];
  return (
    <Panel t={t} title="What runs through it" meta="water, roads and rail">
      <SeriesRows rows={rows.map(([k, v]) => [k, v, null, undefined])} />
      <ul className="flex flex-col">
        {rows.map(([k, v]) => (
          <li key={k} className="flex items-baseline justify-between gap-3 py-1.5 border-b last:border-b-0" style={{ borderColor: t.gridLine }}>
            <span className="text-[11px] font-sans shrink-0" style={{ color: t.mutedText }}>
              {k}
            </span>
            <span className="text-[11px] font-sans font-semibold text-right" style={{ color: t.headText }}>
              {v}
            </span>
          </li>
        ))}
      </ul>
      <Note t={t}>Those Natural Earth maps at its 1:10m scale: the larger rivers and lakes it names, main highways and principal railways, not every one.</Note>
      <Foot sources={[c.rivers.length || c.lakes.length ? c.sources.water : undefined, c.road ? c.sources.road : undefined, c.rail ? c.sources.rail : undefined]} />
    </Panel>
  );
}

/** The deadly fighting UCDP recorded in it in the latest month. */
export function FightingPanel({ t, f }: { t: Tokens; f?: District["fighting"] }) {
  if (!f) return null;
  return (
    <Panel t={t} title="Fighting recorded in it" meta={monthOf(f.month)}>
      <Tiles
        t={t}
        items={[
          { label: "Deadly events", text: whole(f.events), y: monthOf(f.month) },
          { label: "Deaths", text: whole(f.deaths), y: "UCDP's best estimate" },
        ]}
      />
      <ul className="flex flex-col gap-0.5">
        {f.sides.slice(0, 5).map((s) => (
          <li key={s.text} className="text-[11px] font-sans leading-snug" style={{ color: t.bodyText }} title={CONFLICT_KIND_SAID[s.kind]}>
            {s.text}
          </li>
        ))}
      </ul>
      <Note t={t}>Only events UCDP could place to the district or closer; it checks its latest months and may revise them.</Note>
      <Foot sources={[{ label: `Uppsala Conflict Data Program — Candidate Events Dataset ${f.from} (CC BY 4.0)`, url: "https://ucdp.uu.se/downloads/" }]} />
    </Panel>
  );
}

/** How many postal codes it has, and which. */
export function PostalPanel({ t, cc, p }: { t: Tokens; cc: string; p?: PostalEntry }) {
  if (!p) return null;
  const [n, from, to, codes] = p;
  return (
    <Panel t={t} title="Its postal codes" meta={`${whole(n)}`}>
      <p className="text-sm font-bold font-mono" style={{ color: t.headText }}>
        {codes?.length ? codes.join(", ") : n === 1 ? from : `${from} to ${to}`}
      </p>
      <Note t={t}>
        {cc === "US" ? "Those GeoNames files under the county." : "Those whose point GeoNames places inside its outline."} {POSTAL_PARTIAL[cc] ?? ""}
      </Note>
      <Foot sources={[POSTAL_SOURCE]} />
    </Panel>
  );
}

type Opening = { extract: string; description?: string };
/** How the English Wikipedia article its record names opens, last among its panels. */
export function OpeningPanel({ t, article }: { t: Tokens; article?: string }) {
  const [got, setGot] = useState<Opening | null>(null);
  useEffect(() => {
    setGot(null);
    if (!article) return;
    let off = false;
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(article.replace(/ /g, "_"))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { type?: string; extract?: string; description?: string } | null) => !off && j?.type === "standard" && j.extract && setGot({ extract: j.extract, description: j.description }))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [article]);
  if (!article || !got) return null;
  return (
    <Panel t={t} title="As its article opens" meta={got.description}>
      <p className="text-[12px] font-sans leading-relaxed" style={{ color: t.bodyText }}>
        {got.extract}
      </p>
      <Note t={t}>Wikipedia's own words, not checked against another source (CC BY-SA 4.0).</Note>
      <Foot sources={[{ label: `Wikipedia — ${article} (CC BY-SA 4.0)`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, "_"))}` }]} />
    </Panel>
  );
}
