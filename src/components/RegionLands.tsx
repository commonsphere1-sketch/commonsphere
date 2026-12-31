/**
 * One place drawn out on its own on the World Maps page's map of the regions (RegionsMap), as asked: a country with its divisions, a
 * division with its counties or districts, or a county, each with its cities and towns as dots, and its neighbours at its
 * sides. The outlines are the ones the places' own windows have: a country's divisions Natural Earth's (static/geo/admin1),
 * its counties and districts the Census Bureau's and geoBoundaries' (lib/secondOrder). A division with none held is drawn by
 * its own outline.
 *
 * Its cities are the United Nations' for a country and GeoNames' for what lies in one. A town is a place's own where it falls
 * inside its outline. The outlines are simplified, so that some on the water fall just off them - New York, Lagos and Boston
 * among them: such a one is the division's that most of the towns under the same region in GeoNames fall inside, and the
 * county's whose outline is nearest.
 */
import { geoAzimuthalEqualArea, geoBounds, geoCentroid, geoContains, geoPath } from "d3-geo";
import { memo, useCallback, useEffect, useState } from "react";
import { PLACE_COUNTRIES, PLACE_KINDS, type PlaceRow } from "../data/placesIndex";
import { loadPlaces } from "../lib/finerShapes";
import { loadAdmin1, outlineParts, type Outline } from "../lib/outlines";
import { loadSecondList } from "../lib/secondOrder";
import { anchorOf, type Anchor } from "./MapLabels";

/** A place laid flat about its own middle, in a box whose longer side is SIDE. */
const SIDE = 1000;
type Source = { label: string; url: string };
export type LandDrawn = {
  key: string;
  w: number;
  h: number;
  /** What it is made of; `to` is the key of the one drawn out when it is pressed. */
  divs: { n: string; d: string; a?: Anchor; to?: string }[];
  /** What those are; none where a place is drawn by its own outline. */
  are?: "divisions" | "counties" | "districts";
  /** Its parts that lie apart, by name, the main one first; `part` is the one drawn. */
  parts: string[];
  part: number;
  project: (lon: number, lat: number) => [number, number] | null;
  source: Source;
};
export type Town = { id: string; name: string; people: number; kind: string; lon: number; lat: number; x: number; y: number; /** Its own window. */ page: string };
/** The towns of the part drawn, largest first, whose count of them it is, and that list's source. */
export type Towns = { list: Town[]; by: "un" | "geonames"; /** The largest city of the whole country, whichever part is drawn. */ top?: { name: string; people: number } };

export const NATURAL_EARTH: Source = { label: "Natural Earth - admin-1 divisions", url: "https://www.naturalearthdata.com/" };

/** The part of a label after "Main part · ". */
const short = (s: string) => s.replace(/^Main part · /, "");

type Piece = { shape: Outline; n: string; to?: string };
function draw(key: string, all: Piece[], part: number, source: Source, are?: LandDrawn["are"]): LandDrawn {
  const of = new Map(all.map((p) => [p.shape, p]));
  const parts = outlineParts(all.map((p) => p.shape));
  const at = Math.min(part, parts.length - 1);
  const shapes = parts[at].features;
  const whole = { type: "FeatureCollection", features: shapes } as never;
  const [lon, lat] = geoCentroid(whole);
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).fitSize([SIDE, SIDE], whole);
  const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(whole);
  const [tx, ty] = projection.translate();
  projection.translate([tx - x0, ty - y0]);
  const path = geoPath(projection).digits(1);
  return {
    key,
    w: x1 - x0,
    h: y1 - y0,
    divs: shapes.map((f) => ({ n: of.get(f)!.n, d: path(f as never) ?? "", a: anchorOf(path as never, f), to: of.get(f)!.to })),
    are,
    parts: parts.map((p, i) => (parts.length > 1 ? (i ? p.label : short(p.label)).replace(/ divisions$/, ` ${are ?? "pieces"}`) : "")),
    part: at,
    project: (x, y) => projection([x, y]) as [number, number] | null,
    source,
  };
}

const drawPlace = async (key: string, part: number): Promise<LandDrawn | null> => {
  const [cc, division, at] = key.split("|");
  if (at !== undefined) {
    const second = await loadSecondList(cc);
    const shape = second?.shapes[+at];
    return shape ? draw(key, [{ shape, n: second!.name(+at) }], part, second!.source) : null;
  }
  const first = await loadAdmin1(cc);
  if (!first?.length) return null;
  if (!division) return draw(key, first.map((shape) => ({ shape, n: shape.properties.n ?? "", to: shape.properties.n ? `${cc}|${shape.properties.n}` : undefined })), part, NATURAL_EARTH, "divisions");
  const second = await loadSecondList(cc);
  const own = second?.shapes.flatMap((shape, i): Piece[] => (second.parent(i) === division ? [{ shape, n: second.name(i), to: `${key}|${i}` }] : [])) ?? [];
  if (own.length) return draw(key, own, part, second!.source, second!.are);
  const alone = first.filter((f) => f.properties.n === division);
  return alone.length ? draw(key, alone.map((shape) => ({ shape, n: division })), part, NATURAL_EARTH) : null;
};

const held = new Map<string, Promise<LandDrawn | null>>();
const load = (key: string, part: number) => {
  const k = `${part} ${key}`;
  let p = held.get(k);
  if (!p) {
    p = drawPlace(key, part);
    held.set(k, p);
    // Only one drawn is kept: one that did not come is asked for again the next time.
    p.then((l) => l || held.delete(k), () => held.delete(k));
  }
  return p;
};

/** The places asked for, drawn: undefined while one is on its way, null where it did not come. Of the first, the part asked for. Asked for again at each turn of `tries`. */
export function useLands(keys: string[], part: number, tries: number): Record<string, LandDrawn | null | undefined> {
  const [got, setGot] = useState<Record<string, LandDrawn | null>>({});
  const wanted = JSON.stringify(keys);
  useEffect(() => {
    let on = true;
    (JSON.parse(wanted) as string[]).forEach((key, i) => {
      load(key, i ? 0 : part).then(
        (l) => on && setGot((was) => (was[key] === l ? was : { ...was, [key]: l })),
        () => on && setGot((was) => ({ ...was, [key]: null })),
      );
    });
    return () => {
      on = false;
    };
  }, [wanted, part, tries]);
  useEffect(() => {
    if (tries) setGot((was) => Object.fromEntries(Object.entries(was).filter(([, l]) => l)));
  }, [tries]);
  return got;
}

/** A count that goes up when what did not come is to be asked for again: when told to, and unasked when the line comes back. */
export function useTries(): [tries: number, again: () => void] {
  const [tries, setTries] = useState(0);
  const again = useCallback(() => setTries((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [again]);
  return [tries, again];
}

// ── The towns ────────────────────────────────────────────────────────────────
let PEN: CanvasRenderingContext2D | null = null;
const pen = () => (PEN ??= document.createElement("canvas").getContext("2d")!);
const PATHS = new WeakMap<LandDrawn, Path2D[]>();
const pathsOf = (l: LandDrawn) => {
  if (!PATHS.has(l)) PATHS.set(l, l.divs.map((x) => new Path2D(x.d)));
  return PATHS.get(l)!;
};
/** Which of the pieces a place is made of holds a point of it, or is within a little of it - a town just off a simplified shore; -1 where none is. */
export function pieceAt(l: LandDrawn, x: number, y: number): number {
  const c = pen();
  const all = pathsOf(l);
  const inside = all.findIndex((p) => c.isPointInPath(p, x, y));
  if (inside >= 0) return inside;
  for (const width of [10, 25, 50, 90]) {
    c.lineWidth = width;
    const near = all.findIndex((p) => c.isPointInStroke(p, x, y));
    if (near >= 0) return near;
  }
  return -1;
}

const contains = (f: Outline, lon: number, lat: number) => {
  const [[w, s], [e, n]] = geoBounds(f as never);
  return lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e) && geoContains(f as never, [lon, lat]);
};
/** How far a point is from an outline's nearest corner, in units that serve only to be compared. */
function fromEdge(f: Outline, lon: number, lat: number): number {
  const wide = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  const look = (x: unknown[]): void => {
    if (typeof x[0] !== "number") return x.forEach((y) => look(y as unknown[]));
    const dx = ((((x[0] as number) - lon + 540) % 360) - 180) * wide;
    const dy = (x[1] as number) - lat;
    best = Math.min(best, dx * dx + dy * dy);
  };
  look(f.geometry.coordinates);
  return best;
}

/** How far off its outline a town of a place may lie, in the units it is drawn in. */
const OFF = 60;
const townsOf = async (l: LandDrawn): Promise<Towns> => {
  const [cc, division, at] = l.key.split("|");
  const on = (lon: number, lat: number, off: number) => {
    const p = l.project(lon, lat);
    return p && p[0] >= -off && p[1] >= -off && p[0] <= l.w + off && p[1] <= l.h + off ? p : null;
  };
  if (!division) {
    const { UN_CITIES } = await import("../data/unCities");
    const own = UN_CITIES.filter((c) => c[0] === cc);
    return {
      by: "un",
      top: own[0] && { name: own[0][2], people: own[0][8] },
      list: own.flatMap((c) => {
        const p = c[3] !== null && c[4] !== null ? on(c[4], c[3], 5) : null;
        return p ? [{ id: `un-${c[0]}-${c[1]}`, name: c[2], people: c[8], kind: c[5] ? "Capital of the country" : "City", lon: c[4]!, lat: c[3]!, x: p[0], y: p[1], page: `/dashboard/cities?open=un-${c[0]}-${c[1]}` }] : [];
      }),
    };
  }
  const file = await loadPlaces(cc);
  if (!file) {
    if (cc in PLACE_COUNTRIES) throw new Error(`${cc}: its towns did not come`);
    return { by: "geonames", list: [] };
  }
  const whole = new Path2D();
  for (const p of pathsOf(l)) whole.addPath(p);
  const c = pen();
  const kept = new Map<PlaceRow, [number, number]>();
  const beside: [PlaceRow, [number, number]][] = [];
  for (const row of file.places) {
    const p = on(row[2], row[1], OFF);
    if (!p) continue;
    if (c.isPointInPath(whole, p[0], p[1])) kept.set(row, p);
    else beside.push([row, p]);
  }
  c.lineWidth = OFF * 2;
  const close = beside.filter(([, p]) => c.isPointInStroke(whole, p[0], p[1]));
  if (at === undefined) {
    // Off the shore: with the region most of whose towns are inside it, where no other division holds it.
    const all = new Map<number, number>();
    const mine = new Map<number, number>();
    for (const row of file.places) all.set(row[4], (all.get(row[4]) ?? 0) + 1);
    for (const row of kept.keys()) mine.set(row[4], (mine.get(row[4]) ?? 0) + 1);
    const own = (r: number) => Boolean(file.regions[r]) && (mine.get(r) ?? 0) > all.get(r)! / 2;
    const strays = close.filter(([row]) => own(row[4]));
    if (strays.length) {
      const others = ((await loadAdmin1(cc)) ?? []).filter((f) => f.properties.n !== division);
      for (const [row, p] of strays) if (!others.some((f) => contains(f, row[2], row[1]))) kept.set(row, p);
    }
  } else if (close.length) {
    const second = await loadSecondList(cc);
    if (second) {
      const i = +at;
      const near = second.near()[i];
      const others = second.shapes.filter((_, j) => j !== i && (near.includes(j) || second.parent(j) === division));
      for (const [row, p] of close) {
        if (others.some((f) => contains(f, row[2], row[1]))) continue;
        const off = fromEdge(second.shapes[i], row[2], row[1]);
        if (!others.some((f) => fromEdge(f, row[2], row[1]) < off)) kept.set(row, p);
      }
    }
  }
  return {
    by: "geonames",
    list: [...kept]
      .sort((a, b) => b[0][3] - a[0][3])
      .map(([row, p]) => ({ id: String(row[6]), name: row[0], people: row[3], kind: PLACE_KINDS[row[5]] ?? "Populated place", lon: row[2], lat: row[1], x: p[0], y: p[1], page: `/dashboard/subnations?open=place:${cc}:${row[6]}` })),
  };
};

const TOWNS = new WeakMap<LandDrawn, Promise<Towns>>();
/** The towns of a place drawn out: undefined while they are found, null where the list of them did not come. */
export function useTowns(l: LandDrawn | null | undefined, tries: number): Towns | null | undefined {
  const [got, setGot] = useState<{ l: LandDrawn; towns: Towns | null } | null>(null);
  useEffect(() => {
    if (!l) return;
    let on = true;
    if (!TOWNS.has(l)) {
      const p = townsOf(l);
      TOWNS.set(l, p);
      p.catch(() => TOWNS.delete(l));
    }
    TOWNS.get(l)!.then(
      (towns) => on && setGot({ l, towns }),
      () => on && setGot({ l, towns: null }),
    );
    return () => {
      on = false;
    };
  }, [l, tries]);
  return got && got.l === l ? got.towns : undefined;
}

/** What a place is made of: drawn once, and not again as it is moved. `from` is the one the others are flying from as it is drawn out. */
export const Divisions = memo(function Divisions({ land, from = null }: { land: LandDrawn; from?: number | null }) {
  const at = from === null ? undefined : land.divs[from]?.a;
  return (
    <>
      {land.divs.map((x, i) => (
        <path
          key={i}
          data-div={i}
          d={x.d}
          className="motion-reduce:!transition-none"
          style={at ? { transition: "transform 650ms ease-in, opacity 550ms ease", ...(i !== from ? { transform: x.a ? `translate(${(x.a.x - at.x) * 0.9}px, ${(x.a.y - at.y) * 0.9}px)` : undefined, opacity: 0 } : {}) } : undefined}
        />
      ))}
    </>
  );
});
