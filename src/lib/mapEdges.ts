/**
 * The borders of a world map that is drawn closer, made to meet.
 *
 * A border is only one line if everything beside it is cut from one tracing. This map's come from several: the countries are
 * Natural Earth's, at three finenesses (world-atlas), and what lies inside them geoBoundaries' districts and Natural Earth's
 * provinces, each its publisher's own drawing. Mixed as they came, a country's districts stopped short of its border here and
 * ran over it there. So:
 *
 *   countries    are always all drawn from one of the three files, finer the closer the map: in each, two neighbours hold the
 *                very same line, so there is never a gap or an overlap between them;
 *   inside       everything within a country is trimmed to that country's own outline, and laid over its land;
 *   states       are lines of the same tracing as their districts - the edges between districts of two of them - so that the
 *                two sets of lines are one set (lib/secondOrder puts the states' outlines together the same way);
 *   ends         where an inside border stops a little short of the country's edge, because the two publishers drew that edge
 *                a few kilometres apart, it is carried on to the nearest point of it, as edges are matched on printed maps.
 *                Nothing is moved: a border's own line stays where its publisher has it.
 *
 * Everything here is in the map's own units, by the projection it is given.
 */
import { geoArea, type GeoPath, type GeoProjection } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { Topology } from "topojson-specification";
import { ADMIN2_UNTILED } from "../data/admin2Untiled";
import { countryForFeature } from "../data/mapJoin";
import { loadAdmin2 } from "./admin2";

export type Box = [[x0: number, y0: number], [x1: number, y1: number]];
type Pt = [number, number];
export const boxesMeet = (a: Box, b: Box, room = 0) => a[0][0] - room <= b[1][0] && a[1][0] + room >= b[0][0] && a[0][1] - room <= b[1][1] && a[1][1] + room >= b[0][1];

/** A country as one of the world's files draws it; `extra`, ground only the finest file sets apart (a base, a buffer zone), which is drawn as land and not pressed. */
export type Land = { key: string; name: string; code: string | null; geo: unknown; b: Box; area: number; extra?: boolean; /** Its outline, worked out when it is first drawn. */ d: () => string };
export type Fineness = "110m" | "50m" | "10m";
/** The file to draw the countries from at a scale: the coarse one is a few pixels out from about these on. */
export const finenessAt = (k: number): Fineness => (k < 2.5 ? "110m" : k < 9 ? "50m" : "10m");

/* A ring wound backwards is "everything but this island" to d3, and would be drawn over the whole sea: turned round. */
function wound(f: Feat): Feat {
  const fix = (rings: number[][][]) => {
    if (geoArea({ type: "Polygon", coordinates: rings } as never) > 2 * Math.PI) for (const ring of rings) ring.reverse();
  };
  if (f.geometry?.type === "Polygon") fix(f.geometry.coordinates as number[][][]);
  else if (f.geometry?.type === "MultiPolygon") for (const p of f.geometry.coordinates as number[][][][]) fix(p);
  return f;
}

type Feat = { type: string; properties: { name: string }; geometry: { type: string; coordinates: unknown } };
const COARSE_NAMES = new Set<string>();
const LANDS = new Map<string, Promise<Land[]>>();
/** Every country of one of the two finer files, projected once and kept. */
export function loadLand(fine: "50m" | "10m", path: GeoPath): Promise<Land[]> {
  if (!LANDS.has(fine))
    LANDS.set(
      fine,
      (fine === "50m" ? import("world-atlas/countries-50m.json") : import("world-atlas/countries-10m.json"))
        .then((m) => {
          const topo = (m.default ?? m) as unknown as Topology;
          const list = (feature(topo, topo.objects.countries as never) as unknown as { features: Feat[] }).features;
          if (fine === "50m") for (const f of list) COARSE_NAMES.add(f.properties.name);
          return list.flatMap((f, i): Land[] => {
            if (f.properties.name === "Antarctica" || !f.geometry) return [];
            wound(f);
            const c = countryForFeature(f.properties.name);
            const b = path.bounds(f as never) as Box;
            if (!Number.isFinite(b[0][0])) return [];
            let d: string | undefined;
            return [{ key: `${fine}-${i}`, name: c?.name ?? f.properties.name, code: c?.code ?? null, geo: f, b, area: path.area(f as never), extra: fine === "10m" && !c && COARSE_NAMES.size > 0 && !COARSE_NAMES.has(f.properties.name), d: () => (d ??= path(f as never) ?? "") }];
          });
        })
        .catch(() => {
          // Asked for again the next time; until then the map keeps the file it has.
          LANDS.delete(fine);
          return [];
        }),
    );
  return LANDS.get(fine)!;
}

/** A piece of a country's inside borders: the lines of one part of it, drawn only while that part is in view. */
export type Cell = { d: string; b: Box };
export type InnerLines = { state: Cell[]; county: Cell[] };

/** Every ring of an outline, projected. */
function edgesOf(geo: unknown, projection: GeoProjection): Pt[][] {
  const g = (geo as Feat).geometry;
  const polys = g.type === "Polygon" ? [g.coordinates as Pt[][]] : g.type === "MultiPolygon" ? (g.coordinates as Pt[][][]) : [];
  return polys.flatMap((p) => p.map((ring) => ring.map((c) => projection(c) as Pt).filter((c) => c && Number.isFinite(c[0]))));
}
/** As far as an end is carried on to the country's edge, in the map's units: about 15 km. */
const REACH = 0.36;
/** The nearest point of a country's edge to each of some points, where one is within reach. The edge is sorted into squares first, so that each point tries only what is near it. */
function nearestOn(edges: Pt[][]) {
  const size = REACH * 2;
  const at = new Map<string, [Pt, Pt][]>();
  const cell = (v: number) => Math.floor(v / size);
  for (const ring of edges)
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      // A stretch longer than a square is entered in every square its box touches.
      for (let x = cell(Math.min(a[0], b[0])); x <= cell(Math.max(a[0], b[0])); x++)
        for (let y = cell(Math.min(a[1], b[1])); y <= cell(Math.max(a[1], b[1])); y++) {
          const k = `${x},${y}`;
          const l = at.get(k);
          if (l) l.push([a, b]);
          else at.set(k, [[a, b]]);
        }
    }
  return (p: Pt): Pt | null => {
    let best: Pt | null = null;
    let far = REACH * REACH;
    for (let x = cell(p[0]) - 1; x <= cell(p[0]) + 1; x++)
      for (let y = cell(p[1]) - 1; y <= cell(p[1]) + 1; y++)
        for (const [a, b] of at.get(`${x},${y}`) ?? []) {
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
          const q: Pt = [a[0] + dx * t, a[1] + dy * t];
          const d2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
          if (d2 < far) {
            far = d2;
            best = q;
          }
        }
    return best;
  };
}

const n3 = (v: number) => String(Math.round(v * 1000) / 1000);
/** A country's lines set in squares, each a path of its own. */
function cellsOf(lines: { d: string; b: Box }[], whole: Box): Cell[] {
  const side = Math.max((whole[1][0] - whole[0][0]) / 8, (whole[1][1] - whole[0][1]) / 8, 0.5);
  const at = new Map<string, Cell>();
  for (const l of lines) {
    const k = `${Math.floor((l.b[0][0] + l.b[1][0]) / 2 / side)},${Math.floor((l.b[0][1] + l.b[1][1]) / 2 / side)}`;
    const c = at.get(k);
    if (!c) at.set(k, { d: l.d, b: [[...l.b[0]], [...l.b[1]]] });
    else {
      c.d += l.d;
      c.b = [
        [Math.min(c.b[0][0], l.b[0][0]), Math.min(c.b[0][1], l.b[0][1])],
        [Math.max(c.b[1][0], l.b[1][0]), Math.max(c.b[1][1], l.b[1][1])],
      ];
    }
  }
  return [...at.values()];
}

type Geometry = { id?: string | number; properties?: { p?: string } };
type Lines = { coordinates: Pt[][] };
const INNER = new Map<string, Promise<InnerLines>>();
/**
 * The borders inside a country at their full fineness, each end that stops short of its edge carried on to it: its districts',
 * and - from the same lines - its states'. A country whose districts do not share their edges (admin2Untiled), or has none held,
 * has its states' from Natural Earth's provinces.
 */
export function loadInner(code: string, land: Land, path: GeoPath, projection: GeoProjection): Promise<InnerLines> {
  if (!INNER.has(code))
    INNER.set(
      code,
      (async (): Promise<InnerLines> => {
        const provinces = async (): Promise<Lines | null> => {
          const r = await fetch(`/geo/admin1/${code}.json`).catch(() => null);
          if (!r?.ok || !/json/.test(r.headers.get("content-type") ?? "")) return null;
          const topo = (await r.json()) as Topology;
          return mesh(topo, topo.objects[Object.keys(topo.objects)[0]] as never, (a, b) => a !== b) as unknown as Lines;
        };
        let state: Lines | null;
        let county: Lines | null = null;
        if (code === "US") {
          const m = await import("us-atlas/counties-10m.json");
          const topo = (m.default ?? m) as unknown as Topology;
          const of = (g: unknown) => String((g as Geometry).id).padStart(5, "0").slice(0, 2);
          state = mesh(topo, topo.objects.counties as never, (a, b) => a !== b && of(a) !== of(b)) as unknown as Lines;
          county = mesh(topo, topo.objects.counties as never, (a, b) => a !== b && of(a) === of(b)) as unknown as Lines;
        } else {
          const file = await loadAdmin2(code);
          const of = (g: unknown) => (g as Geometry).properties?.p;
          if (!file) state = await provinces();
          else if (code in ADMIN2_UNTILED) {
            state = await provinces();
            county = mesh(file.topo, file.topo.objects.a as never) as unknown as Lines;
          } else {
            state = mesh(file.topo, file.topo.objects.a as never, (a, b) => a !== b && Boolean(of(a) || of(b)) && of(a) !== of(b)) as unknown as Lines;
            county = mesh(file.topo, file.topo.objects.a as never, (a, b) => a !== b && Boolean(of(a)) && of(a) === of(b)) as unknown as Lines;
          }
        }
        // An end that no other of these lines shares is one that runs out at the country's edge - or should.
        const ends = new Map<string, number>();
        const key = (p: Pt) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
        for (const l of [...(state?.coordinates ?? []), ...(county?.coordinates ?? [])]) for (const p of [l[0], l[l.length - 1]]) ends.set(key(p), (ends.get(key(p)) ?? 0) + 1);
        // A line may also end in the middle of another.
        for (const l of [...(state?.coordinates ?? []), ...(county?.coordinates ?? [])]) for (let i = 1; i < l.length - 1; i++) if (ends.has(key(l[i]))) ends.set(key(l[i]), 2);
        const near = nearestOn(edgesOf(land.geo, projection));
        const drawn = (lines: Lines | null) =>
          (lines?.coordinates ?? []).flatMap((l) => {
            let d = path({ type: "LineString", coordinates: l } as never) ?? "";
            if (!d) return [];
            const pts = l.map((p) => projection(p) as Pt).filter(Boolean);
            for (const [i, p] of [[0, l[0]], [pts.length - 1, l[l.length - 1]]] as [number, Pt][]) {
              if (ends.get(key(p)) !== 1) continue;
              const q = near(pts[i]);
              if (q) {
                d += `M${n3(pts[i][0])},${n3(pts[i][1])}L${n3(q[0])},${n3(q[1])}`;
                pts.push(q);
              }
            }
            const b: Box = [
              [Infinity, Infinity],
              [-Infinity, -Infinity],
            ];
            for (const [x, y] of pts) {
              if (x < b[0][0]) b[0][0] = x;
              if (y < b[0][1]) b[0][1] = y;
              if (x > b[1][0]) b[1][0] = x;
              if (y > b[1][1]) b[1][1] = y;
            }
            return [{ d, b }];
          });
        return { state: cellsOf(drawn(state), land.b), county: cellsOf(drawn(county), land.b) };
      })().catch(() => {
        INNER.delete(code);
        return { state: [], county: [] };
      }),
    );
  return INNER.get(code)!;
}
