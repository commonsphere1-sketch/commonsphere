/**
 * The world's continents as pieces, at the top of the World Maps page as asked (it stood on the Dashboard): one at a time in the middle with the one next to it on either
 * side, three in all, swiped through left and right; and the world put together from them and taken apart again, a continent
 * pressed in it drawn out on its own.
 *
 * The continent in the middle is drawn as the site's other small maps are (OutlineMap): the borders inside it, its largest
 * cities as dots, its countries' names where they fit and its cities' once it is drawn closer.
 *
 * And each country of it on its own, as asked, and so on down: one pressed, or picked from the lists at the map's corner, is
 * drawn out as the others fly apart, with its divisions and its largest cities; a division pressed in it is drawn out with its
 * counties or districts and its towns; and a county pressed in that, with its towns (RegionLands). A town pressed is drawn
 * closer and told of. At the sides of each stand its neighbours, to be swiped to (lib/nextTo), and under the map what is on
 * record of it (RegionBelow). Escape, the lists or the button under the map goes back a step.
 *
 * For the continents "next to" is the way round the world: Africa, Europe, Asia, Oceania, North America, South America,
 * Antarctica and Africa again - each meets the one after it by land or across one sea (MEETS). Antarctica, added as asked, lies
 * along the foot of the world put together, and is drawn from above the Pole when it stands on its own or beside another. The outlines, the frames and the cities are
 * worked out ahead of time, on one projection and one tracing, so that the pieces fit (build-region-map.cjs,
 * static/geo/regions.json).
 */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowsInSimple, ArrowsOutSimple, CaretLeft, CaretRight, MagnifyingGlassMinus, MagnifyingGlassPlus, SelectionForeground } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { useTokens } from "../lib/cardTokens";
import { countryPeople, peopleSources } from "../lib/countryPeople";
import { REGION_COLOR, WITHIN, globalEconomy } from "../lib/globalEconomy";
import { NOWHERE, levelOf, parentOf, sidesOf, stepped, useRound, type Round, type Walk } from "../lib/nextTo";
import { GLOBE_BOX as WORLD, loadRegions, type Region } from "../lib/regionShapes";
import { still } from "../lib/useSideways";
import { ChipLine, chipLook } from "./ChipLine";
import { FloatingTip } from "./FloatingTip";
import { MapLabels, placeLabels, type LabelCandidate } from "./MapLabels";
import { CategoryMark } from "./NewsCustomize";
import { COUNTRY, Facts, RegionBelow, UN_SOURCE, dollars, people } from "./RegionBelow";
import { Divisions, useLands, useTowns, useTries, type LandDrawn } from "./RegionLands";
import { SourceLink } from "./SourceLink";
import { StyledSelect } from "./StyledSelect";

/** How each continent meets the one after it. */
const MEETS = ["across the Mediterranean", "by land", "by land, on New Guinea", "across the Pacific", "by land, at Panama and Colombia", "across the Drake Passage", "across the Southern Ocean"];
/** Which way each goes when the world is taken apart, in shares of the map's width and height. */
const APART: [number, number][] = [[-0.012, 0.05], [0.004, -0.03], [0.03, 0.03], [0.03, 0.03], [-0.03, -0.035], [-0.035, 0.03], [0, 0]];
const MODES = [
  { k: "one", label: "One region", icon: <SelectionForeground size={12} weight="bold" aria-hidden /> },
  { k: "apart", label: "Taken apart", icon: <ArrowsOutSimple size={12} weight="bold" aria-hidden /> },
  { k: "together", label: "Put together", icon: <ArrowsInSimple size={12} weight="bold" aria-hidden /> },
] as const;
type Mode = (typeof MODES)[number]["k"];
/** What is pointed at: a continent, by its place; in the one in the middle a country or a city; and, with a place on its own, that place or one beside it (`at`, its key), and in it a piece of it or a town. */
type Over = { r: number; land?: number; city?: number; div?: number; town?: string; at?: string };
const MOST_K = 6;
const HOME = { z: 1, x: 0, y: 0 };
const SLIDE = "transform 750ms cubic-bezier(.22,.75,.25,1), opacity 550ms ease";
const ROUND = "w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default";
const SOURCES = [
  { label: "Natural Earth - country outlines, 1:50m, via world-atlas", url: "https://www.naturalearthdata.com/" },
  UN_SOURCE,
];

/** Antarctica's own facts: it has no country, no residents and no city to be counted. */
const ICE = "Antarctica";
const ICE_FACTS = [
  { label: "Land", value: "14.2 million km²", sub: "13.9 million of it under ice" },
  { label: "People", value: "No residents", sub: "staff at research stations, some of them all year" },
  { label: "Governed by", value: "Antarctic Treaty", sub: "58 countries; claims to land are frozen by it" },
  { label: "Highest point", value: "4,892 m", sub: "Vinson Massif" },
];
const ICE_SOURCES = [
  { label: "Secretariat of the Antarctic Treaty - the Treaty and its Parties", url: "https://www.ats.aq/e/antarctictreaty.html" },
  { label: "CIA World Factbook, final edition (January 2026) - Geography (public domain)", url: "https://github.com/factbook/factbook.json" },
];

/** How far the other countries fly from the one drawn out, in shares of how far they are from it. */
const FLY = 0.9;
/** How close one drawn out on its own can be drawn. */
const MOST_LAND = 12;
/** How many cities are dots on a country, a division and a county at first: more come in as it is drawn closer. */
const DOTS = [0, 15, 20, 40];
/** How close a town picked is drawn. */
const TOWN_Z = 2.4;

/** The places of a round that are in one larger place, as a list to pick from. */
const choices = (round: Round | null | undefined, want: (u: { in: string }) => boolean) =>
  [...(round?.by.values() ?? [])].filter(want).map((u) => ({ value: u.k, label: u.n })).sort((a, b) => a.label.localeCompare(b.label));

/** A continent's borders: drawn once, and not again as it is moved. */
const Lands = memo(function Lands({ r, k, from }: { r: Region; k: number; /** The one the others are flying from, by its place in the list. */ from: number | null }) {
  const at = from === null ? null : (r.lands[from]?.a ?? null);
  return (
    <>
      {r.lands.map((l, i) => (
        <g
          key={l.n}
          data-land={i}
          className="motion-reduce:!transition-none"
          style={{ transition: "transform 650ms ease-in, opacity 550ms ease", ...(at && i !== from ? { transform: `translate(${(l.a[0] - at[0]) * FLY}px, ${(l.a[1] - at[1]) * FLY}px)`, opacity: 0 } : {}) }}
        >
          {l.d && <path d={l.d} />}
          {/* One too small to be seen is marked, with room round the mark to point at it. */}
          {Math.max(l.a[2], l.a[3]) * k < 5 && <circle cx={l.a[0]} cy={l.a[1]} r={2.2 / k} strokeWidth={1 / k} />}
          {Math.max(l.a[2], l.a[3]) * k < 14 && <circle cx={l.a[0]} cy={l.a[1]} r={7 / k} fill="transparent" stroke="none" />}
        </g>
      ))}
    </>
  );
});

export default function RegionsMap() {
  const t = useTokens();
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Region[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<Mode>("one");
  /* One at a time, Antarctica is drawn from above the Pole. */
  const regions = useMemo(() => held?.map((r) => (r.pole && mode === "one" ? { ...r, ...r.pole } : r)) ?? null, [held, mode]);
  /** The place drawn out on its own, by its key, among those gone through to it from side to side (lib/nextTo); and which of its parts that lie apart. */
  const [walk, setWalk] = useState<Walk>(NOWHERE);
  const land = walk.keys[walk.i] ?? null;
  const level = levelOf(land);
  const [part, setPart] = useState(0);
  /** The town picked on it, among those gone through to it. */
  const [towned, setTowned] = useState<Walk>(NOWHERE);
  const town = towned.keys[towned.i] ?? null;
  /** The piece the others are flying from, by its place in the continent's list or in that of what is drawn out, until it stands alone. */
  const [leaving, setLeaving] = useState<number | null>(null);
  /** How close the continent in the middle is drawn, and how far it has been moved. */
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  /** How far a finger or the mouse has drawn the row aside, before it is let go. */
  const [pull, setPull] = useState(0);
  const [holding, setHolding] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [W, setW] = useState(0);
  const press = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const spread = useRef(0);
  const timer = useRef(0);

  /* The outlines are fetched when the section is near being read. */
  useEffect(() => {
    const el = root.current;
    if (!el || held) return;
    let off = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        loadRegions().then(
          (r) => !off && setHeld(r),
          () => !off && setFailed(true),
        );
      },
      { rootMargin: "900px" },
    );
    io.observe(el);
    return () => {
      off = true;
      io.disconnect();
    };
  }, [held, tries]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const narrow = W > 0 && W < 560;
  const H = narrow ? Math.round(Math.min(480, W * 1.2)) : Math.round(Math.min(600, Math.max(340, W * 0.48)));
  const n = regions?.length ?? 7;
  const next = (by: number) => (((at + by) % n) + n) % n;

  const show = (i: number) => {
    clearTimeout(timer.current);
    setOver(null);
    setView(HOME);
    setWalk(NOWHERE);
    setTowned(NOWHERE);
    setLeaving(null);
    // Pressed in the world put together, it is first taken apart, and then the one is drawn out.
    if (mode === "together" && !still()) {
      setMode("apart");
      timer.current = window.setTimeout(() => {
        setAt(i);
        setMode("one");
      }, 700);
      return;
    }
    setAt(i);
    setMode("one");
  };
  const turn = (m: Mode) => {
    clearTimeout(timer.current);
    setOver(null);
    setView(HOME);
    setWalk(NOWHERE);
    setTowned(NOWHERE);
    setLeaving(null);
    setMode(m);
  };

  /* What can be gone between: every country, by the continent it is on; the divisions of the one drawn out; and, once one of them is, its country's counties or districts. */
  const [landTries, landsAgain] = useTries();
  const [cc, division] = land?.split("|") ?? [];
  const homeOf = useMemo(() => new Map((regions ?? []).flatMap((r, i) => r.own.map((x) => [x.c, i] as const))), [regions]);
  const countries = useMemo((): Round | null => {
    if (!regions) return null;
    const by = new Map(regions.flatMap((r) => r.own.map((x) => [x.c, { k: x.c, n: COUNTRY.get(x.c)?.name ?? x.c, in: r.name, at: x.at, near: x.near }] as const)));
    return { by, flat: true, loose: false };
  }, [regions]);
  const divisions = useRound(cc ?? null, 1, landTries);
  const districts = useRound(division ? cc : null, 2, landTries);
  const round = level === 1 ? countries : level === 2 ? divisions : level === 3 ? districts : null;
  const nameOf = (key: string | null) => {
    if (!key) return "";
    const [c, d, i] = key.split("|");
    return i !== undefined ? (districts?.by.get(key)?.n ?? "it") : d ?? COUNTRY.get(c)?.name ?? c;
  };
  /* The neighbours at the sides of the one drawn out. */
  const sides = useMemo(() => sidesOf(round ?? null, walk), [round, walk]);
  const beside = (by: number) => (by > 0 ? sides.right : sides.left);
  const trio = land ? [land, ...[sides.right, sides.left].filter((x): x is string => !!x)] : [];
  const lands = useLands(trio, part, landTries);
  const alone = land ? lands[land] : undefined;
  const towns = useTowns(alone, landTries);

  /** Where each continent is and how large it is drawn: `x`, `y` its frame's middle on the map in pixels, `k` pixels to a unit. */
  const places = useMemo(() => {
    if (!regions || !W) return [];
    const kWorld = Math.min((W - 16) / (WORLD[2] - WORLD[0]), (H - 16) / (WORLD[3] - WORLD[1]));
    const [wx, wy] = [(WORLD[0] + WORLD[2]) / 2, (WORLD[1] + WORLD[3]) / 2];
    // The two beside the one in the middle have the room it leaves them.
    const [ax0, ay0, ax1, ay1] = regions[at].frame;
    const kMid = narrow ? Math.min((W * 0.86) / (ax1 - ax0), (H * 0.68) / (ay1 - ay0)) : Math.min((W * 0.56) / (ax1 - ax0), (H * 0.9) / (ay1 - ay0));
    const half = ((ax1 - ax0) * kMid) / 2;
    const room = W / 2 - half;
    return regions.map((r, i) => {
      const [x0, y0, x1, y1] = r.frame;
      const [fx, fy, fw, fh] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
      const fit = (w: number, h: number) => Math.min(w / fw, h / fh);
      const inWorld = { x: W / 2 + (fx - wx) * kWorld, y: H / 2 + (fy - wy) * kWorld };
      if (mode === "together") return { fx, fy, ...inWorld, k: kWorld, o: 1, side: 0, kWorld };
      if (mode === "apart") return { fx, fy, x: inWorld.x + APART[i][0] * W, y: inWorld.y + APART[i][1] * H, k: kWorld * 0.8, o: 1, side: 0, kWorld };
      // How far round the world it is from the one in the middle: 1 the next, -1 the one before.
      let d = i - at;
      if (d > n / 2) d -= n;
      if (d <= -n / 2) d += n;
      if (!d) return { fx, fy, x: W / 2, y: narrow ? H * 0.4 : H / 2, k: kMid, o: 1, side: 0, kWorld };
      const k = narrow ? fit(W * 0.36, H * 0.16) : fit(Math.min(room - 28, W * 0.27), H * 0.52);
      const s = Math.sign(d);
      if (Math.abs(d) === 1) return { fx, fy, x: W / 2 + s * (narrow ? W * 0.31 : half + room / 2), y: narrow ? H * 0.81 : H * 0.47, k, o: 1, side: s, kWorld };
      return { fx, fy, x: W / 2 + s * W * 0.75, y: narrow ? H * 0.81 : H * 0.47, k: k * 0.6, o: 0, side: 0, kWorld };
    });
  }, [regions, W, H, narrow, mode, at, n]);
  const mid = places[at];

  /** The country drawn out and the two at its sides, placed as the continents are. */
  const landPlaces = useMemo(() => {
    if (!alone || !W) return [];
    const kMid = narrow ? Math.min((W * 0.84) / alone.w, (H * 0.6) / alone.h) : Math.min((W * 0.56) / alone.w, (H * 0.84) / alone.h);
    const half = (alone.w * kMid) / 2;
    const room = W / 2 - half;
    const out: { l: LandDrawn; side: -1 | 0 | 1; x: number; y: number; k: number }[] = [{ l: alone, side: 0, x: W / 2, y: narrow ? H * 0.38 : H / 2, k: kMid }];
    for (const side of [1, -1] as const) {
      const key = beside(side);
      const l = key ? lands[key] : null;
      if (!l || l.key === alone.key) continue;
      const k = narrow ? Math.min((W * 0.32) / l.w, (H * 0.15) / l.h) : Math.min(Math.min(room - 28, W * 0.2) / l.w, (H * 0.4) / l.h);
      out.push({ l, side, x: W / 2 + side * (narrow ? W * 0.31 : half + room / 2), y: narrow ? H * 0.79 : H * 0.47, k });
    }
    return out;
  }, [alone, lands, W, H, narrow, sides]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Stands a place on its own in the middle, gone to from side to side or afresh. */
  const stand = (to: Walk) => {
    clearTimeout(timer.current);
    setOver(null);
    setTowned(NOWHERE);
    setLeaving(null);
    setPart(0);
    setView(HOME);
    setWalk(to);
    const home = homeOf.get((to.keys[to.i] ?? "").split("|")[0]);
    if (home !== undefined) setAt(home);
  };
  /** Draws a place out on its own: where it is a piece of what is in the middle, the others fly from it as it comes closer, and it stands alone. */
  const drawOut = (key: string) => {
    if (!regions) return;
    const to = { keys: [key], i: 0 };
    let i = -1;
    let from: { a: [number, number, number, number]; k: number; fx: number; fy: number; y: number } | null = null;
    if (!land && mid) {
      i = regions[at].lands.findIndex((l) => l.c === key);
      if (i >= 0) from = { a: regions[at].lands[i].a, k: mid.k, fx: mid.fx, fy: mid.fy, y: mid.y };
    } else if (alone && landPlaces[0] && parentOf(key) === land) {
      i = alone.divs.findIndex((x) => x.to === key);
      const a = alone.divs[i]?.a;
      if (a) from = { a: [a.x, a.y, a.w, a.h], k: landPlaces[0].k, fx: alone.w / 2, fy: alone.h / 2, y: landPlaces[0].y };
    }
    if (!from || still()) return stand(to);
    clearTimeout(timer.current);
    setOver(null);
    setTowned(NOWHERE);
    const { a, k: k0, fx, fy, y } = from;
    const z = Math.min(30, Math.max(1, Math.min((W * 0.5) / (Math.max(a[2], 8) * k0), (H * 0.8) / (Math.max(a[3], 8) * k0))));
    setLeaving(i);
    setView({ z, x: (fx - a[0]) * k0 * z, y: (fy - a[1]) * k0 * z + H / 2 - y });
    timer.current = window.setTimeout(() => stand(to), 650);
  };
  /** Back a step: from a town to where it is, from a county to its division, and so on up to the continent. */
  const back = () => {
    if (town) {
      setTowned(NOWHERE);
      setView(HOME);
    } else stand(level > 1 ? { keys: [parentOf(land!)], i: 0 } : NOWHERE);
  };

  /** Drawn closer or further about its middle, and never moved so far that it leaves the map. */
  const keep = (z: number, x: number, y: number) => {
    const to = Math.max(1, Math.min(land ? MOST_LAND : MOST_K, z));
    if (to === 1 || !regions || !mid || (land && !alone)) return HOME;
    const [x0, y0, x1, y1] = alone ? [0, 0, alone.w, alone.h] : regions[at].frame;
    const kAt = alone ? (landPlaces[0]?.k ?? 1) : mid.k;
    const mx = Math.max(0, ((x1 - x0) * kAt * to) / 2 - W * 0.2);
    const my = Math.max(0, ((y1 - y0) * kAt * to) / 2 - H * 0.2);
    return { z: to, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  const zoom = (by: number) => setView((v) => keep(v.z * by, v.x * by, v.y * by));

  /* The towns as places to go between: the one nearest on either side is next. */
  const between = useMemo((): Round | null => (towns ? { by: new Map(towns.list.map((x) => [x.id, { k: x.id, n: x.name, in: "", at: [x.x, x.y], near: [] }])), flat: true, loose: false } : null), [towns]);
  const townSides = useMemo(() => sidesOf(town ? between : null, towned), [between, town, towned]);
  /** Goes to a town: it is brought to the middle, drawn closer. */
  const toTown = (id: string, to: Walk = { keys: [id], i: 0 }) => {
    const x = towns?.list.find((o) => o.id === id);
    const m = landPlaces[0];
    if (!x || !m) return;
    setOver(null);
    setTowned(to);
    setView((v) => {
      const z = Math.max(TOWN_Z, v.z);
      return keep(z, (m.l.w / 2 - x.x) * m.k * z, (m.l.h / 2 - x.y) * m.k * z + H / 2 - m.y);
    });
  };
  /** On to what is next: a town's neighbour, a place's, or a continent's. */
  const onward = (by: number) => {
    if (leaving !== null) return;
    if (town) {
      const id = by > 0 ? townSides.right : townSides.left;
      if (id) toTown(id, stepped(towned, id, by));
    } else if (land) {
      const key = beside(by);
      if (key) stand(stepped(walk, key, by));
    } else show(next(by));
  };

  /* A sideways turn of a trackpad goes to the next one, once a turn; a pinch on it draws the map closer. The page's own scroll is left alone. */
  const go = useRef({ onward, zoom, on: false });
  go.current = { onward, zoom, on: mode === "one" && view.z === 1 };
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        go.current.zoom(Math.exp(-e.deltaY / 120));
        return;
      }
      if (!go.current.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      const fresh = now - last > 260;
      last = now;
      if (fresh && Math.abs(e.deltaX) > 4) go.current.onward(e.deltaX > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  /* The names on the continent in the middle: its countries' where they fit, and its cities' too once it is drawn closer. */
  const k = mode === "one" && mid ? mid.k * view.z : 0;
  const labels = useMemo(() => {
    if (!regions || !k || land || leaving !== null) return [];
    const r = regions[at];
    const cands: LabelCandidate[] = r.lands.map((l, i) => ({ key: `l${i}`, text: l.n, x: l.a[0], y: l.a[1], w: l.a[2], h: l.a[3], size: 9.5, rank: 1 }));
    if (view.z > 1) for (const c of r.cities) cands.push({ key: `c${c.u}`, text: c.n.replace(/ \(.*\)$/, ""), x: c.at[0], y: c.at[1], size: 9, rank: 2, town: true });
    return placeLabels(cands, { x0: r.box[0], y0: r.box[1], x1: r.box[2], y1: r.box[3], k });
  }, [regions, at, k, view.z, land, leaving]);
  /* The towns that are dots: the largest, more of them the closer it is drawn, and the one picked. */
  const dots = useMemo(() => {
    if (!towns || !level) return [];
    const most = Math.round(DOTS[level] * view.z ** 1.6);
    const shown = towns.list.slice(0, most);
    const own = town && !shown.some((x) => x.id === town) ? towns.list.find((x) => x.id === town) : undefined;
    return own ? [...shown, own] : shown;
  }, [towns, level, view.z, town]);
  /* The names on a place drawn out: the town picked and the largest city's first, its pieces' where they fit, and its other towns'. */
  const kLand = (landPlaces[0]?.k ?? 0) * view.z;
  const landLabels = useMemo(() => {
    if (!alone || !kLand || leaving !== null) return [];
    // What is drawn by its own outline has its name under the map.
    const cands: LabelCandidate[] = alone.are ? alone.divs.flatMap((x, i) => (x.a && x.n ? [{ key: `d${i}`, text: x.n, ...x.a, size: 10, rank: 2 }] : [])) : [];
    dots.forEach((c, i) => cands.push({ key: `c${c.id}`, text: c.name.replace(/ \(.*\)$/, ""), x: c.x, y: c.y, size: 9, rank: c.id === town ? 0 : i ? 3 : 1, town: true }));
    return placeLabels(cands, { x0: 0, y0: 0, x1: alone.w, y1: alone.h, k: kLand });
  }, [alone, kLand, dots, town, leaving]);

  /* A continent's figures: its places counted, and the published ones of its countries added up. With the world whole or apart, all of theirs together. */
  const economy = useMemo(() => globalEconomy(), []);
  const figures = useMemo(() => {
    if (!regions) return null;
    const whole = mode !== "one";
    const name = whole ? "The world" : regions[at].name;
    const here = countriesData.filter((c) => !c.uninhabited && (whole ? regions.some((r) => r.name === c.continent) : c.continent === name));
    const counted = here.filter((c) => !WITHIN[c.code]).flatMap((c) => (countryPeople(c.code) ? [{ c, v: countryPeople(c.code)!.v }] : []));
    const most = [...counted].sort((a, b) => b.v - a.v)[0];
    const gdp = whole ? { gdp: economy.total, said: `${economy.list.length} economies added up` } : economy.regions.filter((x) => x.name === name).map((x) => ({ gdp: x.gdp, said: `${x.share.toFixed(1)}% of the world's` }))[0];
    const first = whole ? economy.list[0] : economy.list.find((x) => x.region === name);
    const city = (whole ? regions : [regions[at]]).flatMap((r) => r.cities.slice(0, 1)).sort((a, b) => b.p - a.p)[0] as Region["cities"][number] | undefined;
    return { name, whole, city, count: here.length, total: counted.reduce((s, x) => s + x.v, 0), most, gdp, first, codes: counted.map((x) => x.c.code) };
  }, [regions, at, economy, mode]);

  /** How the one at a side is next to the one in the middle, and the larger place it lies in where that is another. */
  const meets = (key: string) => {
    const [here, there] = [round?.by.get(land!), round?.by.get(key)];
    if (!here || !there) return "";
    return [there.in !== here.in ? there.in : "", here.near.includes(key) ? "shares a border" : round!.loose ? "near it" : "no shared border"].filter(Boolean).join(" · ");
  };
  /** What "back" goes to. */
  const up = town ? nameOf(land) : level > 1 ? nameOf(parentOf(land!)) : (regions?.[at].name ?? "its region");

  const said = (() => {
    if (land) {
      const m = landPlaces[0];
      if (!m || !over || leaving !== null) return null;
      const on = (x: number, y: number) => ({ left: m.x + view.x + (x - m.l.w / 2) * m.k * view.z, top: m.y + view.y + (y - m.l.h / 2) * m.k * view.z });
      const c = over.town !== undefined ? dots.find((x) => x.id === over.town) : undefined;
      if (c) return { ...on(c.x, c.y), name: c.name, sub: c.people ? `${people(c.people)} people${towns?.by === "un" ? ", 2025" : ""}` : "no count of its people listed" };
      const x = over.div !== undefined ? m.l.divs[over.div] : undefined;
      return x?.a && x.n && x.to ? { ...on(x.a.x, x.a.y), name: x.n, sub: "Press to draw it out" } : null;
    }
    if (leaving !== null) return null;
    if (!over || !regions || !places[over.r]) return null;
    const [r, p] = [regions[over.r], places[over.r]];
    const middle = over.r === at && mode === "one";
    const spot = (x: number, y: number) => ({ left: p.x + (middle ? view.x : 0) + (x - p.fx) * p.k * (middle ? view.z : 1), top: p.y + (middle ? view.y : 0) + (y - p.fy) * p.k * (middle ? view.z : 1) });
    if (!middle) return { ...spot(p.side ? p.fx : r.at[0], p.side ? p.fy : r.at[1]), name: r.name, sub: p.side ? "Press to bring it to the middle" : "Press to draw it out on its own" };
    if (over.city !== undefined) {
      const c = r.cities[over.city];
      return { ...spot(...c.at), name: c.n, sub: `${countriesData.find((x) => x.code === c.c)?.name ?? ""} · ${people(c.p)} people` };
    }
    if (over.land === undefined) return null;
    const l = r.lands[over.land];
    return { ...spot(l.a[0], l.a[1]), name: l.n, sub: l.c && homeOf.has(l.c) ? "Press to draw it out on its own" : undefined };
  })();

  const hit = (e: { target: EventTarget }): Over | null => {
    const el = e.target as Element;
    const lone = el.closest("[data-alone]")?.getAttribute("data-alone");
    if (lone) {
      const div = el.closest("[data-div]")?.getAttribute("data-div");
      const dot = el.closest("[data-town]")?.getAttribute("data-town");
      return { r: at, at: lone, ...(dot ? { town: dot } : div ? { div: +div } : {}) };
    }
    const r = el.closest("[data-region]")?.getAttribute("data-region");
    if (r === null || r === undefined) return null;
    const land = el.closest("[data-land]")?.getAttribute("data-land");
    const city = el.closest("[data-city]")?.getAttribute("data-city");
    return { r: +r, ...(land ? { land: +land } : {}), ...(city ? { city: +city } : {}) };
  };
  const gap = () => {
    const [a, b] = [...touches.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  /** What is next on a side: the name of it, and none where there is nothing to go on to. */
  const nameBeside = (by: number) => {
    if (town) return between?.by.get((by > 0 ? townSides.right : townSides.left) ?? "")?.n ?? null;
    if (land) return beside(by) ? nameOf(beside(by)) : null;
    return regions?.[next(by)].name ?? null;
  };
  const head = figures ?? { name: "", count: 0 };
  const guide = town
    ? `Go on to the nearest place on either side of it, or back to ${up}.`
    : level === 1
      ? `Swipe to its neighbour on either side, press a division to go into its counties and cities, or go back to ${up}.`
      : level
        ? `Swipe to its neighbour on either side, press ${level === 2 && alone?.are ? "a county or a town" : "a town"} to go into it, or go back to ${up}.`
        : "Swipe to the region next to it, press a country to go into it, or put the world together and take it apart.";

  return (
    <section ref={root} aria-labelledby="regions-map" className="rounded-2xl p-4 sm:p-5 min-w-0" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      <div className="flex items-end gap-3 flex-wrap mb-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="regions-map" className="text-base font-bold font-sans text-foreground">The world, region by region</h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">{guide}</p>
        </div>
        <Link to="/dashboard/worldview" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          Open the Worldview <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
        <div className="flex gap-1.5">
          {([-1, 1] as const).map((by) => (
            <button
              key={by}
              type="button"
              onClick={() => onward(by)}
              disabled={mode !== "one" || !nameBeside(by)}
              aria-label={`${by < 0 ? "Back" : "On"} to ${nameBeside(by) ?? "what is next to it"}`}
              title={nameBeside(by) ?? undefined}
              className="flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
            >
              {by < 0 ? <CaretLeft size={14} weight="bold" aria-hidden /> : <CaretRight size={14} weight="bold" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
        <ChipLine
          items={(regions ?? []).map((r) => ({ k: r.name, label: r.name, icon: <CategoryMark label={r.name} /> }))}
          value={mode === "one" && regions ? regions[at].name : null}
          onPick={(name) => show(regions!.findIndex((r) => r.name === name))}
          label="The region in the middle"
          noun="regions"
          className="flex-1 basis-72"
        />
        <div className="flex items-center gap-1.5" role="group" aria-label="How the map stands">
          {MODES.map((m) => (
            <button key={m.k} type="button" onClick={() => turn(m.k)} aria-pressed={mode === m.k} disabled={!regions} className={chipLook(mode === m.k)}>
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={stage}
        role="group"
        tabIndex={0}
        aria-label={land ? `${nameOf(land)} on its own${[beside(-1), beside(1)].some(Boolean) ? `, with ${[beside(-1), beside(1)].filter(Boolean).map(nameOf).join(" and ")} beside it` : ""}. The left and right arrow keys go to the one next to it; plus and minus draw it closer and further; Escape goes back to ${up}.` : `${mode === "one" ? `${head.name}, with ${regions?.[next(-1)].name ?? ""} and ${regions?.[next(1)].name ?? ""} beside it. The left and right arrow keys go to the one next to it; plus and minus draw it closer and further.` : mode === "apart" ? "The world taken apart, continent by continent." : "The world put together from its continents."}`}
        className="relative overflow-hidden select-none mt-2 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
        style={{ height: W ? H : 340, touchAction: view.z > 1 ? "none" : "pan-y", cursor: mode === "one" ? (holding ? "grabbing" : "grab") : undefined }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (e.key === "Escape" && land) back();
          else if (town && step?.[0]) onward(step[0]);
          else if (e.key === "+" || e.key === "=") mode === "one" && zoom(1.5);
          else if (e.key === "-" || e.key === "_") mode === "one" && zoom(1 / 1.5);
          else if (e.key === "0") setView(HOME);
          else if (step && view.z > 1) setView((v) => keep(v.z, v.x - step[0] * 50, v.y - step[1] * 50));
          else if (step?.[0] && mode === "one") onward(step[0]);
          else return;
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          if (e.button || mode !== "one") return;
          touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (touches.current.size === 2) spread.current = gap();
          press.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: touches.current.size > 1 };
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && !press.current?.moved) {
            const h = hit(e);
            if (h?.r !== over?.r || h?.land !== over?.land || h?.city !== over?.city || h?.div !== over?.div || h?.town !== over?.town || h?.at !== over?.at) setOver(h);
          }
          if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (touches.current.size === 2) {
            const now = gap();
            if (spread.current) zoom(now / spread.current);
            spread.current = now;
            return;
          }
          const p = press.current;
          if (!p) return;
          const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
          if (!p.moved) {
            if (Math.hypot(dx, dy) < 6) return;
            p.moved = true;
            setHolding(true);
            setOver(null);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (view.z > 1) setView((v) => keep(v.z, p.vx + dx, p.vy + dy));
          else setPull(dx);
        }}
        onPointerUp={(e) => {
          touches.current.delete(e.pointerId);
          spread.current = 0;
          const p = press.current;
          setHolding(false);
          setPull(0);
          if (p?.moved && view.z === 1 && !touches.current.size) {
            const dx = e.clientX - p.x;
            if (Math.abs(dx) > Math.min(70, W * 0.12)) onward(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={(e) => {
          touches.current.delete(e.pointerId);
          press.current = null;
          setHolding(false);
          setPull(0);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setOver(null);
        }}
        onClick={(e) => {
          const moved = press.current?.moved;
          press.current = null;
          if (moved || !regions) return;
          const h = hit(e);
          if (!h || leaving !== null) return;
          if (h.at) {
            if (h.at !== land) return onward(h.at === sides.right ? 1 : -1);
            if (h.town !== undefined) return toTown(h.town);
            const to = h.div !== undefined ? alone?.divs[h.div]?.to : undefined;
            if (to) drawOut(to);
            return;
          }
          if (mode !== "one" || h.r !== at) return show(h.r);
          const code = h.city !== undefined ? regions[at].cities[h.city].c : h.land !== undefined ? regions[at].lands[h.land].c : undefined;
          if (code && homeOf.has(code)) drawOut(code);
        }}
      >
        {!regions && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[11px] font-sans" style={{ color: t.mutedText }}>
            <p>{failed ? "The map did not load." : "Drawing the map…"}</p>
            {failed && <button type="button" onClick={() => { setFailed(false); setTries((x) => x + 1); }} className={chipLook(true)}>Try again</button>}
          </div>
        )}
        {regions && places.map((p, i) => {
          const r = regions[i];
          const middle = mode === "one" && i === at;
          const ink = t.ink(REGION_COLOR(r.name));
          const kNow = p.k * (middle ? view.z : 1);
          const [w, h] = [r.box[2] - r.box[0], r.box[3] - r.box[1]];
          // Drawn closer, the ones beside it make way; and all of them, for a country on its own.
          const o = land || (view.z > 1 && !middle) ? 0 : p.o;
          const x = p.x + (middle ? view.x : 0) + pull * 0.7 - (p.fx - r.box[0]) * kNow;
          const y = p.y + (middle ? view.y : 0) - (p.fy - r.box[1]) * kNow;
          return (
            <svg
              // Seen from another side it is another drawing, which comes in where the last one was.
              key={r.pole ? `${r.name} ${mode === "one"}` : r.name}
              data-region={i}
              viewBox={`${r.box[0]} ${r.box[1]} ${w} ${h}`}
              width={w * p.kWorld}
              height={h * p.kWorld}
              aria-hidden
              className={`${r.pole ? "cs-land-in " : ""}absolute left-0 top-0 overflow-visible pointer-events-none motion-reduce:!transition-none`}
              style={{ transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${kNow / p.kWorld})`, opacity: o, transition: holding ? "none" : SLIDE, zIndex: middle ? 2 : 1 }}
            >
              <g
                className={o ? `pointer-events-auto ${middle ? "" : "cursor-pointer"}` : undefined}
                fill={ink}
                stroke={ink}
                strokeLinejoin="round"
                strokeWidth={(middle ? 0.8 : 0.45) / kNow}
                fillOpacity={middle ? 0.28 : over?.r === i ? 0.55 : p.side ? 0.18 : 0.34}
                strokeOpacity={middle ? 1 : p.side ? 0.55 : 0.8}
                style={{ transition: "fill-opacity 200ms" }}
              >
                <Lands r={r} k={kNow} from={middle && !land ? leaving : null} />
              </g>
              {middle && leaving === null && !land && over?.land !== undefined && over.r === i && <path d={r.lands[over.land].d} fill={ink} fillOpacity={0.35} stroke={ink} strokeWidth={2 / kNow} strokeLinejoin="round" />}
              {middle && leaving === null && !land && (
                <>
                  {r.cities.map((c, j) => (
                    <circle key={c.u} data-city={j} cx={c.at[0]} cy={c.at[1]} r={2.3 / kNow} className="fill-foreground pointer-events-auto" fillOpacity={0.85} stroke="transparent" strokeWidth={6 / kNow} />
                  ))}
                  <MapLabels labels={labels} k={kNow} />
                </>
              )}
            </svg>
          );
        })}
        {/* The continents' names: on them where the world is whole or apart, and under the two beside the one in the middle, each a button. */}
        {regions && places.map((p, i) => {
          const r = regions[i];
          if (mode !== "one")
            return (
              <span
                key={r.name}
                aria-hidden
                className="absolute left-0 top-0 z-[3] pointer-events-none whitespace-nowrap font-sans font-bold text-foreground motion-reduce:!transition-none"
                style={{ fontSize: narrow ? 9.5 : 13, textShadow: "0 0 3px var(--color-background), 0 0 3px var(--color-background), 0 0 6px var(--color-background)", transform: `translate(${p.x + (r.at[0] - p.fx) * p.k}px, ${p.y + (r.at[1] - p.fy) * p.k}px) translate(-50%, -50%)`, transition: SLIDE }}
              >
                {r.name}
              </span>
            );
          if (!p.side || view.z > 1 || land || leaving !== null) return null;
          return (
            <button
              key={r.name}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                show(i);
              }}
              className="absolute left-0 top-0 z-[3] cursor-pointer text-center leading-tight group"
              style={{ width: W * (narrow ? 0.44 : 0.19), transform: `translate(${(narrow ? Math.max(W * 0.22, Math.min(W * 0.78, p.x)) : p.x) + pull * 0.7}px, ${p.y + ((r.frame[3] - r.frame[1]) * p.k) / 2 + 6}px) translateX(-50%)` }}
            >
              <span className="block text-xs font-bold font-sans text-foreground underline-offset-2 group-hover:underline">{r.name}</span>
              <span className="block text-[10px] font-sans text-muted-foreground">{MEETS[p.side > 0 ? at : i]}</span>
            </button>
          );
        })}
        {/* A place on its own, and the two next to it. */}
        {land && regions && landPlaces.map(({ l, side, x: px, y: py, k: kl }) => {
          const ink = t.ink(REGION_COLOR(regions[at].name));
          const kNow = kl * (side ? 1 : view.z);
          const gone = side !== 0 && (view.z > 1 || !!town);
          const x = px + (side ? 0 : view.x) + pull * 0.7 - (l.w / 2) * kNow;
          const y = py + (side ? 0 : view.y) - (l.h / 2) * kNow;
          return (
            <svg
              key={l.key}
              data-alone={l.key}
              viewBox={`0 0 ${l.w} ${l.h}`}
              width={l.w}
              height={l.h}
              aria-hidden
              className="cs-land-in absolute left-0 top-0 overflow-visible pointer-events-none motion-reduce:!transition-none"
              style={{ transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${kNow})`, opacity: gone ? 0 : 1, transition: holding ? "none" : SLIDE, zIndex: side ? 1 : 2 }}
            >
              <g
                className={gone ? undefined : "pointer-events-auto cursor-pointer"}
                fill={ink}
                stroke={ink}
                strokeLinejoin="round"
                strokeWidth={(side ? 0.45 : l.divs.length > 150 ? 0.55 : 0.8) / kNow}
                fillOpacity={side ? (over?.at === l.key ? 0.5 : 0.18) : 0.28}
                strokeOpacity={side ? 0.55 : 1}
                style={{ transition: "fill-opacity 200ms" }}
              >
                <Divisions land={l} from={side ? null : leaving} />
              </g>
              {!side && leaving === null && over?.at === l.key && over.div !== undefined && l.divs[over.div]?.to && <path d={l.divs[over.div].d} fill={ink} fillOpacity={0.35} stroke={ink} strokeWidth={2 / kNow} strokeLinejoin="round" />}
              {!side && leaving === null && (
                <>
                  {dots.map((c) => (
                    <circle key={c.id} data-town={c.id} cx={c.x} cy={c.y} r={(c.id === town ? 4.2 : 2.6) / kNow} className="fill-foreground pointer-events-auto cursor-pointer" fillOpacity={c.id === town ? 1 : 0.85} stroke="transparent" strokeWidth={7 / kNow} />
                  ))}
                  {dots.filter((c) => c.id === town).map((c) => <circle key="picked" cx={c.x} cy={c.y} r={9 / kNow} fill="none" className="stroke-foreground pointer-events-none" strokeWidth={1.4 / kNow} />)}
                  <MapLabels labels={landLabels} k={kNow} />
                </>
              )}
            </svg>
          );
        })}
        {land && view.z === 1 && !town && leaving === null && landPlaces.map(({ l, side, x: px, y: py, k: kl }) =>
          side ? (
            <button
              key={l.key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onward(side);
              }}
              className="cs-land-in absolute left-0 top-0 z-[3] cursor-pointer text-center leading-tight group"
              style={{ width: W * (narrow ? 0.36 : 0.19), transform: `translate(${px + pull * 0.7}px, ${py + (l.h * kl) / 2 + 6}px) translateX(-50%)` }}
            >
              <span className="block text-xs font-bold font-sans text-foreground underline-offset-2 group-hover:underline">{nameOf(l.key)}</span>
              <span className="block text-[10px] font-sans text-muted-foreground">{meets(l.key)}</span>
            </button>
          ) : null,
        )}
        {land && !alone && (
          <div className="absolute inset-0 z-[3] flex flex-col items-center justify-center gap-2 text-[11px] font-sans" style={{ color: t.mutedText }}>
            <p>{alone === null ? `The outline of ${nameOf(land)} did not load.` : `Drawing ${nameOf(land)}…`}</p>
            {alone === null && <button type="button" onClick={(e) => { e.stopPropagation(); landsAgain(); }} className={chipLook(true)}>Try again</button>}
          </div>
        )}
        {/* Any place of a step, by its name - the continent's countries, a country's divisions, a division's counties: for one too small to press, and without a pointer. */}
        {mode === "one" && regions && (
          <div className="absolute top-1 left-1 z-[4] flex items-center gap-x-2 gap-y-1 flex-wrap" style={{ maxWidth: W - 84 }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <StyledSelect
              value={cc ?? "all"}
              onValueChange={(v) => (v === "all" ? stand(NOWHERE) : drawOut(v))}
              ariaLabel={`A country of ${regions[at].name} to draw out on its own`}
              options={[{ value: "all", label: `All of ${regions[at].name}` }, ...choices(countries, (u) => u.in === regions[at].name)]}
            />
            {cc && divisions && (
              <>
                <CaretRight size={9} weight="bold" className="text-muted-foreground opacity-70" aria-hidden />
                <StyledSelect
                  value={division ? `${cc}|${division}` : "all"}
                  onValueChange={(v) => (v === "all" ? stand({ keys: [cc], i: 0 }) : drawOut(v))}
                  ariaLabel={`A division of ${nameOf(cc)} to draw out on its own`}
                  options={[{ value: "all", label: `All of ${nameOf(cc)}` }, ...choices(divisions, () => true)]}
                />
              </>
            )}
            {division && districts && choices(districts, (u) => u.in === division).length > 0 && (
              <>
                <CaretRight size={9} weight="bold" className="text-muted-foreground opacity-70" aria-hidden />
                <StyledSelect
                  value={level === 3 ? land! : "all"}
                  onValueChange={(v) => (v === "all" ? stand({ keys: [`${cc}|${division}`], i: 0 }) : drawOut(v))}
                  ariaLabel={`A ${cc === "US" ? "county" : "district"} of ${division} to draw out on its own`}
                  options={[{ value: "all", label: `All of ${division}` }, ...choices(districts, (u) => u.in === division)]}
                />
              </>
            )}
          </div>
        )}
        {said && (
          <FloatingTip left={said.left} top={said.top} shift="translate(-50%, calc(-100% - 10px))" className="modal-glass border rounded-lg px-2.5 py-1.5 shadow-lg">
            <p className="text-[11px] font-bold font-sans text-foreground whitespace-nowrap">{said.name}</p>
            {said.sub && <p className="text-[10px] font-sans text-muted-foreground whitespace-nowrap">{said.sub}</p>}
          </FloatingTip>
        )}
        {mode === "one" && regions && (
          <div className="absolute top-1 right-1 z-[4] flex gap-1.5" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => zoom(1 / 1.6)} disabled={view.z === 1} aria-label="Draw the region further out" title="Further" className={ROUND}>
              <MagnifyingGlassMinus size={14} aria-hidden />
            </button>
            <button type="button" onClick={() => zoom(1.6)} disabled={view.z >= (land ? MOST_LAND : MOST_K)} aria-label="Draw the region closer" title="Closer" className={ROUND}>
              <MagnifyingGlassPlus size={14} aria-hidden />
            </button>
          </div>
        )}
      </div>

      {land && regions && (
        <RegionBelow
          spot={land}
          name={nameOf(land)}
          up={up}
          color={REGION_COLOR(regions[at].name)}
          land={alone}
          round={round}
          towns={towns}
          town={town}
          tries={landTries}
          economy={economy}
          onBack={back}
          onPart={(i) => {
            setView(HOME);
            setTowned(NOWHERE);
            setPart(i);
          }}
          onGo={drawOut}
          onTown={(id) => toTown(id)}
        />
      )}
      {figures && !land && (
        <div className="mt-3" aria-live="polite">
          <h3 className="text-sm font-bold font-sans text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: figures.whole ? "currentColor" : REGION_COLOR(figures.name) }}>{figures.name}</h3>
          <Facts
            list={figures.name === ICE ? ICE_FACTS : [
              { label: "Countries and territories", value: figures.count, sub: figures.first ? `largest economy ${figures.first.economy.name}` : "" },
              { label: "People", value: people(figures.total), sub: figures.most ? `most in ${figures.most.c.name}, ${people(figures.most.v)}` : "" },
              { label: "GDP", value: figures.gdp ? dollars(figures.gdp.gdp) : "Not published", sub: figures.gdp?.said },
              { label: "Largest city", value: figures.city ? people(figures.city.p) : "None counted", sub: figures.city ? `${figures.city.n}, 2025` : "" },
            ]}
          />
          <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2">
            {figures.name === ICE ? (
              <>
                Antarctica from above the South Pole, with Greenwich at the top. The islands the site files with it - Bouvet Island, Heard Island and McDonald Islands, and the French Southern and Antarctic Lands - are in the list at the map's corner, each to draw out on its own.
              </>
            ) : (
              <>
                {figures.whole
                  ? "The seven regions as the site files their countries and territories, each in its own colour: press one to draw it out on its own. Antarctica runs along the foot of the map, stretched wide but of its true area; on its own it is seen from above the Pole. North America is drawn about its own middle, so that Alaska keeps its shape. "
                  : `${figures.name} with the borders of its countries and territories, as the site files them, and its ${regions![at].cities.length} largest cities as dots, by the United Nations' count - point at one for its name, and press a country to draw it out on its own. `}
                People and GDP are each place's latest published figure added up here; France's overseas departments and Åland are counted within France and Finland. Russia is drawn whole, with Europe.
              </>
            )}
          </p>
          <SourceLink sources={figures.name === ICE ? [...ICE_SOURCES, SOURCES[0]] : [...SOURCES, ...peopleSources(figures.codes), ...economy.sources]} className="mt-1" />
        </div>
      )}
    </section>
  );
}
