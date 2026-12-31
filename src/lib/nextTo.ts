/**
 * What is next to what, on the World Maps page's map of the regions (RegionsMap): which country, which of a country's divisions,
 * which county or district and which town stands at each side of the one drawn out, as asked - its neighbours.
 *
 * At its right is the one it has a border with that lies most nearly east of it, at its left the one most nearly west: the
 * larger place it lies in is kept to where it can be, and where it has no border left to follow on a side, the nearest on that
 * side. One already gone through is not offered again until all have been, so that swiping one way goes on through them all;
 * and what was come from stays at the side it was left by, so that swiping back goes back.
 *
 * Who has a border with whom is read from the outlines themselves: two that hold the same line are neighbours. A country's
 * districts that do not share their lines (data/admin2Untiled) cannot say so, and are given as near each other and no more.
 */
import { geoCentroid } from "d3-geo";
import { useEffect, useState } from "react";
import { ADMIN2_UNTILED } from "../data/admin2Untiled";
import { loadAdmin1, loadAdmin1Near } from "./outlines";
import { loadSecondList } from "./secondOrder";

/** A place that can be gone to. Its key is its country's code; that and its division's name; or those and its place in the country's file of districts - set apart by a bar. */
export type Unit = { k: string; n: string; /** The larger place it lies in. */ in: string; /** Longitude and latitude; or, `flat`, where it is on a map, down the page. */ at: [number, number]; near: string[] };
export type Round = { by: Map<string, Unit>; flat: boolean; /** Whether the outlines cannot say who has a border with whom. */ loose: boolean };
/** The places gone through, in their order from left to right, and which of them is in the middle. */
export type Walk = { keys: string[]; i: number };
export const NOWHERE: Walk = { keys: [], i: 0 };

export const levelOf = (key: string | null) => (key ? key.split("|").length : 0);
export const parentOf = (key: string) => key.split("|").slice(0, -1).join("|");

const RAD = Math.PI / 180;
/** The way from one to another: how far east and how far north, and how far in all, in units that serve only to be compared. */
function way(round: Round, a: Unit, b: Unit): { east: number; north: number; far: number } {
  let [east, north] = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
  if (round.flat) north = -north;
  else {
    if (east > 180) east -= 360;
    else if (east < -180) east += 360;
    east *= Math.cos(((a.at[1] + b.at[1]) / 2) * RAD);
  }
  return { east, north, far: Math.hypot(east, north) || 1e-9 };
}
/** The bearing from one to another, in degrees clockwise from north. */
export const bearing = (round: Round, a: Unit, b: Unit) => {
  const w = way(round, a, b);
  return (Math.atan2(w.east, w.north) / RAD + 360) % 360;
};

/** The two at the sides of the one in the middle: at its left and at its right, or null where nothing is left to go to. */
export function sidesOf(round: Round | null, walk: Walk): { left: string | null; right: string | null } {
  const key = walk.keys[walk.i];
  const here = round?.by.get(key);
  if (!round || !here) return { left: walk.keys[walk.i - 1] ?? null, right: walk.keys[walk.i + 1] ?? null };
  const got: Record<1 | -1, string | null> = { [1]: walk.keys[walk.i + 1] ?? null, [-1]: walk.keys[walk.i - 1] ?? null };
  const taken = new Set(walk.keys);
  const near = new Set(here.near);
  const all = got[1] && got[-1] ? [] : [...round.by.values()].filter((u) => !taken.has(u.k)).map((u) => {
    const w = way(round, here, u);
    return { k: u.k, border: near.has(u.k), same: u.in === here.in, east: w.east / w.far, far: w.far };
  });
  type On = (typeof all)[number];
  /* What is looked for first, and what in its place where there is none: a neighbour on that side in the same larger place, a
     neighbour on that side, any neighbour; then, with no border left to follow, the nearest on that side, and the nearest. */
  const wants: [(u: On, s: number) => boolean, "side" | "near"][] = [
    [(u, s) => u.border && u.same && u.east * s > 0.15, "side"],
    [(u, s) => u.border && u.east * s > 0.15, "side"],
    [(u) => u.border && u.same, "side"],
    [(u) => u.border, "side"],
    [(u, s) => u.same && u.east * s > 0, "near"],
    [(u) => u.same, "near"],
    [(u, s) => u.east * s > 0, "near"],
    [() => true, "near"],
  ];
  for (const [want, by] of wants)
    for (const s of [1, -1] as const) {
      if (got[s]) continue;
      let best: On | null = null;
      for (const u of all) if (!taken.has(u.k) && want(u, s) && (!best || (by === "side" ? u.east * s > best.east * s : u.far < best.far))) best = u;
      if (best) {
        got[s] = best.k;
        taken.add(best.k);
      }
    }
  // All gone through: the last is next to the first again.
  if (walk.keys.length > 2) {
    if (!got[1]) got[1] = walk.keys[0];
    if (!got[-1]) got[-1] = walk.keys[walk.keys.length - 1];
  }
  return { left: got[-1], right: got[1] === got[-1] ? null : got[1] };
}

/** On to the one at a side. */
export function stepped(walk: Walk, to: string, by: number): Walk {
  const at = walk.keys.indexOf(to);
  if (at >= 0) return { keys: walk.keys, i: at };
  return by > 0 ? { keys: [...walk.keys, to], i: walk.i + 1 } : { keys: [to, ...walk.keys], i: 0 };
}

/** What has a border with a place, clockwise from the north; or, where nothing has, the few nearest to it. */
export function nextTo(round: Round | null, key: string, most = 6): { border: boolean; list: { u: Unit; bearing: number; far: number }[] } {
  const here = round?.by.get(key);
  if (!round || !here) return { border: false, list: [] };
  const on = (u: Unit) => ({ u, bearing: bearing(round, here, u), far: way(round, here, u).far });
  const list = here.near.flatMap((k) => (round.by.has(k) ? [on(round.by.get(k)!)] : []));
  if (list.length) return { border: true, list: list.sort((a, b) => a.bearing - b.bearing) };
  return { border: false, list: [...round.by.values()].filter((u) => u !== here).map(on).sort((a, b) => a.far - b.far).slice(0, most) };
}

const DIVISIONS = new Map<string, Promise<Round | null>>();
/** A country's divisions. Two outlines under one name are one place. */
const divisionsOf = (cc: string) => {
  if (!DIVISIONS.has(cc)) {
    const got = Promise.all([loadAdmin1(cc), loadAdmin1Near(cc)]).then(([shapes, near]): Round | null => {
      if (!shapes?.length) return null;
      const key = (i: number) => `${cc}|${shapes[i].properties.n}`;
      const by = new Map<string, Unit>();
      shapes.forEach((f, i) => {
        if (!f.properties.n) return;
        const next = (near[i] ?? []).filter((j) => shapes[j].properties.n && key(j) !== key(i)).map(key);
        const was = by.get(key(i));
        by.set(key(i), was ? { ...was, near: [...new Set([...was.near, ...next])] } : { k: key(i), n: f.properties.n, in: cc, at: geoCentroid(f as never), near: [...new Set(next)] });
      });
      return { by, flat: false, loose: false };
    });
    DIVISIONS.set(cc, got);
    got.then((r) => r || DIVISIONS.delete(cc), () => DIVISIONS.delete(cc));
  }
  return DIVISIONS.get(cc)!;
};

const DISTRICTS = new Map<string, Promise<Round | null>>();
/** The counties or districts of a whole country: one's neighbours can lie in another division. Null where none are held. */
const districtsOf = (cc: string) => {
  if (!DISTRICTS.has(cc)) {
    const got = loadSecondList(cc).then((second): Round | null => {
      if (!second) return null;
      const key = (i: number) => `${cc}|${second.parent(i)}|${i}`;
      const near = second.near();
      const by = new Map<string, Unit>();
      second.shapes.forEach((f, i) => {
        if (second.parent(i)) by.set(key(i), { k: key(i), n: second.name(i), in: second.parent(i)!, at: geoCentroid(f as never), near: near[i].filter((j) => second.parent(j)).map(key) });
      });
      return { by, flat: false, loose: cc in ADMIN2_UNTILED };
    });
    DISTRICTS.set(cc, got);
    got.catch(() => DISTRICTS.delete(cc));
  }
  return DISTRICTS.get(cc)!;
};

/** A country's divisions (order 1) or its counties and districts (order 2), as places to go between: undefined while they are fetched, null where there are none. Nothing is fetched for no country. */
export function useRound(cc: string | null, order: 1 | 2, tries: number): Round | null | undefined {
  const [got, setGot] = useState<{ cc: string; round: Round | null } | null>(null);
  useEffect(() => {
    if (!cc) return;
    let on = true;
    (order === 1 ? divisionsOf : districtsOf)(cc).then(
      (round) => on && setGot({ cc, round }),
      () => on && setGot({ cc, round: null }),
    );
    return () => {
      on = false;
    };
  }, [cc, order, tries]);
  return !cc ? null : got?.cc === cc ? got.round : undefined;
}
