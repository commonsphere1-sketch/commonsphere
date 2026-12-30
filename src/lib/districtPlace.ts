/**
 * Where a second-order division lies - a district, a county - read from the outlines the maps draw: what it borders, and how
 * much of its edge each neighbour takes; which part of its country it is in; how far across it is; and where it stands among
 * the others by size. All of it is measured here, and the pages say so.
 *
 * Its neighbours in its own country share its very line: the outlines of a country's divisions are one tracing
 * (static/geo/admin2, a topology; the United States' counties, by us-atlas), so two that meet hold the same arcs. A shared
 * corner is not a border. What of its edge no other division shares is the country's own edge. Which country lies past it
 * is found by stepping a few kilometres outward and seeing whose outline is there (Natural Earth 1:50m, by world-atlas) -
 * only among the countries that border its own in that same file, so that a coast across a strait is not one. Where no
 * country is there, it is coast, or the shore of a lake.
 *
 * The lines are simplified for the web, so a length along them falls short of the true one: only shares are given.
 */
import { geoArea, geoBounds, geoCentroid, geoContains, geoLength } from "d3-geo";
import { feature, mesh, neighbors } from "topojson-client";
import type { Topology } from "topojson-specification";

const EARTH_KM = 6371.0088;
const RAD = Math.PI / 180;
type Point = [lon: number, lat: number];

/** The straight-line distance between two points, in km. */
export const kmBetween = (a: Point, b: Point) => {
  const h = Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};
const WINDS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** Which way one point lies from another. */
export const windFrom = (from: Point, to: Point) => {
  const dl = (to[0] - from[0]) * RAD;
  const y = Math.sin(dl) * Math.cos(to[1] * RAD);
  const x = Math.cos(from[1] * RAD) * Math.sin(to[1] * RAD) - Math.sin(from[1] * RAD) * Math.cos(to[1] * RAD) * Math.cos(dl);
  return WINDS[Math.round((((Math.atan2(y, x) / RAD) % 360) + 360) / 45) % 8];
};
/** A point so many km from another, on a bearing in radians. */
const step = ([lon, lat]: Point, km: number, bearing: number): Point => {
  const d = km / EARTH_KM;
  const p = Math.asin(Math.sin(lat * RAD) * Math.cos(d) + Math.cos(lat * RAD) * Math.sin(d) * Math.cos(bearing));
  return [lon + Math.atan2(Math.sin(bearing) * Math.sin(d) * Math.cos(lat * RAD), Math.cos(d) - Math.sin(lat * RAD) * Math.sin(p)) / RAD, p / RAD];
};
const inBox = (b: [Point, Point], [x, y]: Point, slack = 0) =>
  y >= b[0][1] - slack && y <= b[1][1] + slack && (b[0][0] <= b[1][0] ? x >= b[0][0] - slack && x <= b[1][0] + slack : x >= b[0][0] - slack || x <= b[1][0] + slack);

export type Neighbour = { /** Its place among the country's divisions. */ at: number; name: string; /** The larger division it lies in, where that is another one. */ in?: string; wind: string; /** Its share of the whole edge, 0 to 1. */ share: number };
export type DistrictPlace = {
  neighbours: Neighbour[];
  countries: { name: string; wind: string; share: number }[];
  /** The share of its edge with no land past it: coast, or a lake's shore. */
  coast: number;
  centre: Point;
  northSouth: number;
  eastWest: number;
  areaKm2: number;
  /** Its rank by size among its country's, and among those of its larger division. */
  rank: { of: number; at: number };
  rankIn?: { of: number; at: number; share: number };
  /** The part of its country it lies in: "the north-east", "the centre". */
  part?: string;
};

type Geometry = { type: string; id?: string | number; arcs?: unknown; properties?: Record<string, string | undefined> };
type World = { list: { name: string; geo: unknown; box: [Point, Point]; next: number[] }[] };
let WORLD: Promise<World> | null = null;
/** Every country's outline, with which others it touches. */
const world = () =>
  (WORLD ??= import("world-atlas/countries-50m.json").then((m) => {
    const topo = (m.default ?? m) as unknown as Topology;
    const o = topo.objects.countries as unknown as { geometries: Geometry[] };
    const next = neighbors(o.geometries as never);
    const list = (feature(topo, o as never) as unknown as { features: { properties: { name: string } }[] }).features.map((f, i) => ({ name: f.properties.name, geo: f, box: geoBounds(f as never) as [Point, Point], next: next[i] }));
    return { list };
  }));

/** The rings of an outline, longest first. */
const polygons = (g: { type: string; coordinates: unknown }): Point[][][] => (g.type === "Polygon" ? [g.coordinates as Point[][]] : g.type === "MultiPolygon" ? (g.coordinates as Point[][][]) : []);

/**
 * @param topo the country's divisions, `object` the name they have in it, and `at` which of them it is
 * @param named what a division is called, and the larger one it lies in
 * @param landlocked whether its country has no coast: then none is said of it
 */
export async function placeOfDistrict(topo: Topology, object: string, at: number, shapes: { geometry: { type: string; coordinates: unknown } }[], named: (i: number) => { name: string; in?: string }, landlocked: boolean): Promise<DistrictPlace> {
  const all = topo.objects[object] as unknown as { type: string; geometries: Geometry[] };
  const own = all.geometries[at];
  const me = shapes[at];
  const mine = named(at);
  const centre = geoCentroid(me as never) as Point;
  const box = geoBounds(me as never) as [Point, Point];
  const whole = geoLength(mesh(topo, { type: "GeometryCollection", geometries: [own] } as never) as never) || 1;

  // Its neighbours in its own country: those holding some of the same arcs.
  const arcsOf = (g: Geometry) => new Set((JSON.stringify(g.arcs ?? []).match(/-?\d+/g) ?? []).map((n) => (Number(n) < 0 ? ~Number(n) : Number(n))));
  const ours = arcsOf(own);
  const neighbours = all.geometries
    .flatMap((g, i) => {
      if (i === at || ![...arcsOf(g)].some((a) => ours.has(a))) return [];
      const line = mesh(topo, { type: "GeometryCollection", geometries: [own, g] } as never, (a, b) => a !== b);
      const length = geoLength(line as never);
      if (!length) return [];
      const n = named(i);
      return [{ at: i, name: n.name, in: n.in && n.in !== mine.in ? n.in : undefined, wind: windFrom(centre, geoCentroid(line as never) as Point), share: length / whole }];
    })
    .sort((a, b) => b.share - a.share);

  // The rest of its edge is its country's own: which country is past each stretch of it, or none.
  const edge = mesh(topo, all as never, (a, b) => a === b && a === (own as never)) as unknown as { coordinates: Point[][] };
  const { list } = await world();
  const holds = (c: World["list"][number], p: Point) => inBox(c.box, p) && geoContains(c.geo as never, p);
  const home = list.find((c) => holds(c, centre)) ?? list.find((c) => polygons(me.geometry).some((p) => holds(c, geoCentroid({ type: "Polygon", coordinates: p } as never) as Point)));
  const past = new Map<string, { km: number; x: number; y: number }>();
  let open = 0;
  const near = home ? home.next.map((i) => list[i]) : [];
  for (const line of edge.coordinates)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const km = kmBetween(a, b);
      if (!(km > 0)) continue;
      const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const along = Math.atan2((b[0] - a[0]) * Math.cos(mid[1] * RAD), b[1] - a[1]);
      // Outward is whichever side is not its own ground.
      const sides = [along + Math.PI / 2, along - Math.PI / 2];
      const out = sides.find((s) => !geoContains(me as never, step(mid, 0.4, s))) ?? sides[0];
      const far = [4, 8].map((k) => step(mid, k, out));
      const hit = near.find((c) => far.some((p) => holds(c, p)));
      if (hit) {
        const h = past.get(hit.name) ?? { km: 0, x: 0, y: 0 };
        past.set(hit.name, { km: h.km + km, x: h.x + mid[0] * km, y: h.y + mid[1] * km });
      } else if (!home || !holds(home, far[1])) open += km;
    }
  const wholeKm = whole * EARTH_KM;
  const countries = [...past]
    .map(([name, h]) => ({ name, wind: windFrom(centre, [h.x / h.km, h.y / h.km]), share: h.km / wholeKm, km: h.km }))
    // A stretch too short to be sure of - the two files trace the same border a little apart - is not called a border.
    .filter((c) => c.share >= 0.02 || c.km >= 12)
    .sort((a, b) => b.share - a.share)
    .map(({ km: _km, ...c }) => c);
  const coast = !landlocked && open / wholeKm >= 0.02 ? open / wholeKm : 0;

  // Its size, and its place among the others.
  const areas = shapes.map((s) => geoArea(s as never) * EARTH_KM ** 2);
  const areaKm2 = areas[at];
  const mates = mine.in ? areas.filter((_, i) => named(i).in === mine.in) : [];
  const above = (l: number[]) => l.filter((a) => a > areaKm2).length + 1;

  // Which part of its country: by thirds of the country's largest piece, and not said of ground outside it.
  let part: string | undefined;
  if (home) {
    const main = polygons((home.geo as { geometry: { type: string; coordinates: unknown } }).geometry)
      .map((p) => ({ type: "Polygon", coordinates: p }))
      .sort((a, b) => geoArea(b as never) - geoArea(a as never))[0];
    const [[w, s], [e, n]] = geoBounds(main as never) as [Point, Point];
    const wide = (e - w + 360) % 360;
    const x = ((centre[0] - w + 360) % 360) / wide;
    const y = (centre[1] - s) / (n - s);
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      const ns = y > 2 / 3 ? "north" : y < 1 / 3 ? "south" : "";
      const ew = x > 2 / 3 ? "east" : x < 1 / 3 ? "west" : "";
      part = ns && ew ? `the ${ns}-${ew}` : ns || ew ? `the ${ns || ew}` : "the centre";
    }
  }
  const midLat = (box[0][1] + box[1][1]) / 2;
  return {
    neighbours,
    countries,
    coast,
    centre,
    northSouth: kmBetween([centre[0], box[0][1]], [centre[0], box[1][1]]),
    eastWest: ((box[1][0] - box[0][0] + 360) % 360) * RAD * EARTH_KM * Math.cos(midLat * RAD),
    areaKm2,
    rank: { of: areas.length, at: above(areas) },
    rankIn: mates.length > 1 ? { of: mates.length, at: above(mates), share: areaKm2 / mates.reduce((a, b) => a + b, 0) } : undefined,
    part,
  };
}

/** Whether any of a line lies inside an outline: its points, and points between them where it is drawn sparsely. */
function crosses(line: Point[], shape: unknown, box: [Point, Point]): boolean {
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    if (inBox(box, p) && geoContains(shape as never, p)) return true;
    const q = line[i + 1];
    if (!q || !(inBox(box, p, 1) || inBox(box, q, 1))) continue;
    const n = Math.min(40, Math.floor(kmBetween(p, q) / 2));
    for (let k = 1; k < n; k++) {
      const m: Point = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
      if (inBox(box, m) && geoContains(shape as never, m)) return true;
    }
  }
  return false;
}

type Lines = { type: "MultiLineString" | "LineString" | "Polygon" | "MultiPolygon"; coordinates: unknown };
const linesOf = (g: Lines | null): Point[][] =>
  !g ? [] : g.type === "LineString" ? [g.coordinates as Point[]] : g.type === "MultiLineString" || g.type === "Polygon" ? (g.coordinates as Point[][]) : (g.coordinates as Point[][][]).flat();

const FILES = new Map<string, Promise<unknown>>();
const file = <T>(url: string): Promise<T | null> => {
  if (!FILES.has(url)) FILES.set(url, fetch(url).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null)).catch(() => null));
  return FILES.get(url) as Promise<T | null>;
};

export type Crossing = { rivers: string[]; lakes: string[]; road: boolean; rail: boolean; sources: { water: Source; road: Source; rail: Source } };
type Source = { label: string; url: string };
/** The rivers and lakes Natural Earth names that lie in or run through an outline, and whether one of its main roads or railways does. */
export async function crossingOf(shape: { geometry: { type: string; coordinates: unknown } }): Promise<Crossing | null> {
  const [rivers, lakes, infra] = await Promise.all([file<Topology>("/geo/rivers.json"), file<Topology>("/geo/lakes.json"), file<Topology & { sources: Source[] }>("/geo/infrastructure.json")]);
  if (!rivers || !lakes || !infra) return null;
  const box = geoBounds(shape as never) as [Point, Point];
  const named = (topo: Topology) =>
    [
      ...new Set(
        (feature(topo, topo.objects[Object.keys(topo.objects)[0]]) as unknown as { features: { properties: { n?: string }; geometry: Lines | null }[] }).features
          .filter((f) => f.properties.n && linesOf(f.geometry).some((l) => crosses(l, shape, box)))
          .map((f) => f.properties.n!),
      ),
    ].sort((a, b) => a.localeCompare(b));
  const any = (key: string) => (feature(infra, infra.objects[key]) as unknown as { features?: { geometry: Lines | null }[]; geometry?: Lines }).features?.some((f) => linesOf(f.geometry).some((l) => crosses(l, shape, box))) ?? false;
  return {
    rivers: named(rivers),
    lakes: named(lakes),
    road: any("rd"),
    rail: any("rl"),
    sources: { water: { label: "Natural Earth — 1:10m rivers and lakes (public domain)", url: "https://www.naturalearthdata.com/downloads/10m-physical-vectors/" }, road: infra.sources[0], rail: infra.sources[1] },
  };
}

/** What is on record of a district (static/admin2-records, build-admin2-records.cjs): its Wikidata item, area, people with their year, seat, year formed, site and English Wikipedia article. */
export type DistrictRecord = { q: string; a?: number; p?: [year: number, people: number]; s?: string; f?: number; u?: string; w?: string };
export const districtRecord = async (cc: string, at: number): Promise<{ read: string; rec: DistrictRecord } | null> => {
  const f = await file<{ read: string; records: Record<string, DistrictRecord> }>(`/admin2-records/${cc}.json`);
  return f?.records[at] ? { read: f.read, rec: f.records[at] } : null;
};
