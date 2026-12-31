/** The world's outlines as pieces, a continent each, worked out ahead of time (build-region-map.cjs): read once, by the World Maps page's map of the regions and by the small maps that shade countries. */
import { fetchAgain } from "./fetchAgain";
export type Box = [x0: number, y0: number, x1: number, y1: number];
export type LandShape = { /** Its name. */ n: string; /** Its country's code and the site's id for it; none for ground that is no country of the site's. */ c?: string; id?: string; d: string; /** Its largest piece: the middle, and how wide and tall. */ a: [number, number, number, number] };
export type CityDot = { n: string; c: string; u: number; p: number; at: [number, number] };
export type Region = { name: string; box: Box; frame: Box; at: [number, number]; lands: LandShape[]; cities: CityDot[]; /** Its countries that can be drawn out on their own: each one's code, where it is, and which it has a border with, on this continent or another. */ own: { c: string; at: [number, number]; near: string[] }[]; /** Antarctica from above the Pole, as it is drawn on its own: along the foot of the world it is stretched wide. */ pole?: { box: Box; frame: Box; at: [number, number]; lands: LandShape[] } };
/** The world but for Antarctica, for the maps that shade countries. */
export const WORLD_BOX: Box = [-3980, -2090, 4740, 1720];
/** The world, all seven put together. */
export const GLOBE_BOX: Box = [-3980, -2090, 4740, 2110];

let held: Promise<Region[]> | null = null;
export const loadRegions = () =>
  (held ??= fetchAgain("/geo/regions.json")
    .then((r) => (r.ok ? (r.json() as Promise<{ regions: Region[] }>) : Promise.reject(new Error(String(r.status)))))
    .then((x) => x.regions)
    .catch((e) => {
      held = null;
      throw e;
    }));
