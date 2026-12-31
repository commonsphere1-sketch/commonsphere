/**
 * One country drawn out on its own on the Dashboard's map of the regions (RegionsMap), as asked: its divisions as the site's
 * maps draw them, its largest cities as dots, with the country before it and the one after it in its continent's round at its
 * sides. The outlines are the ones a country's window has (static/geo/admin1), fine enough for the smallest of them.
 */
import { geoAzimuthalEqualArea, geoCentroid, geoPath } from "d3-geo";
import { memo, useCallback, useEffect, useState } from "react";
import type { UnCity } from "../data/unCities";
import { loadAdmin1, outlineParts, type Outline } from "../lib/outlines";
import { anchorOf, type Anchor } from "./MapLabels";

/** A country laid flat about its own middle, in a box whose longer side is SIDE. */
const SIDE = 1000;
export type LandDrawn = {
  code: string;
  w: number;
  h: number;
  divs: { n: string; d: string; a?: Anchor }[];
  cities: { name: string; people: number; x: number; y: number }[];
  /** The largest city of the whole country, whichever part is drawn. */
  top?: { name: string; people: number };
  /** Whether the list of cities came with it: without it the country is drawn all the same, and nothing is said of its cities. */
  counted: boolean;
  /** Its parts that lie apart, by name, the main one first; `part` is the one drawn. */
  parts: string[];
  part: number;
};
const CITIES = 15;

/** The part of a label after "Main part · ". */
const short = (s: string) => s.replace(/^Main part · /, "");

function draw(code: string, all: Outline[], un: UnCity[] | null, part: number): LandDrawn {
  const cities = (un ?? []).filter((c) => c[0] === code);
  const parts = outlineParts(all);
  const at = Math.min(part, parts.length - 1);
  const shapes = parts[at].features;
  const whole = { type: "FeatureCollection", features: shapes } as never;
  const [lon, lat] = geoCentroid(whole);
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).fitSize([SIDE, SIDE], whole);
  const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(whole);
  const [tx, ty] = projection.translate();
  projection.translate([tx - x0, ty - y0]);
  const path = geoPath(projection).digits(1);
  const [w, h] = [x1 - x0, y1 - y0];
  return {
    code,
    w,
    h,
    counted: !!un,
    top: cities[0] && { name: cities[0][2], people: cities[0][8] },
    divs: shapes.map((f) => ({ n: f.properties.n ?? "", d: path(f as never) ?? "", a: anchorOf(path as never, f) })),
    cities: cities
      .filter((c) => c[3] !== null && c[4] !== null)
      .flatMap((c) => {
        const p = projection([c[4]!, c[3]!]);
        // Those of another part lie outside the box.
        return p && p[0] >= -5 && p[1] >= -5 && p[0] <= w + 5 && p[1] <= h + 5 ? [{ name: c[2], people: c[8], x: p[0], y: p[1] }] : [];
      })
      .slice(0, CITIES),
    parts: parts.map((p, i) => (i ? p.label : parts.length > 1 ? short(p.label) : "")),
    part: at,
  };
}

const held = new Map<string, Promise<LandDrawn | null>>();
const load = (code: string, part: number) => {
  const key = `${code}:${part}`;
  let p = held.get(key);
  if (!p) {
    p = Promise.all([loadAdmin1(code), import("../data/unCities").catch(() => null)]).then(([shapes, un]) => (shapes?.length ? draw(code, shapes, un?.UN_CITIES ?? null, part) : null));
    held.set(key, p);
    // Only a country drawn whole is kept: one that did not come is asked for again the next time.
    p.then((l) => l?.counted || held.delete(key), () => held.delete(key));
  }
  return p;
};

/** The countries asked for, drawn: undefined while one is on its way, null where it did not come; and the means to ask for those again, which is done unasked when the line comes back. */
export function useLands(codes: string[], part: number): [lands: Record<string, LandDrawn | null | undefined>, again: () => void] {
  const [got, setGot] = useState<Record<string, LandDrawn | null>>({});
  const [tries, setTries] = useState(0);
  const again = useCallback(() => {
    setGot((was) => Object.fromEntries(Object.entries(was).filter(([, l]) => l)));
    setTries((n) => n + 1);
  }, []);
  useEffect(() => {
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [again]);
  const wanted = codes.map((c, i) => `${c}:${i ? 0 : part}`).join(",");
  useEffect(() => {
    let on = true;
    for (const w of wanted.split(",").filter(Boolean)) {
      const [code, n] = w.split(":");
      load(code, +n).then(
        (l) => on && setGot((was) => (was[code] === l ? was : { ...was, [code]: l })),
        () => on && setGot((was) => ({ ...was, [code]: null })),
      );
    }
    return () => {
      on = false;
    };
  }, [wanted, tries]);
  return [got, again];
}

/** A country's divisions: drawn once, and not again as it is moved. */
export const Divisions = memo(function Divisions({ land }: { land: LandDrawn }) {
  return (
    <>
      {land.divs.map((x, i) => (
        <path key={i} data-div={i} d={x.d} />
      ))}
    </>
  );
});
