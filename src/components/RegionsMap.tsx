/**
 * The world's continents as pieces, on the Dashboard as asked: one at a time in the middle with the one next to it on either
 * side, three in all, swiped through left and right; and the world put together from them and taken apart again, a continent
 * pressed in it drawn out on its own.
 *
 * The continent in the middle is drawn as the site's other small maps are (OutlineMap): the borders inside it, its largest
 * cities as dots, its countries' names where they fit and its cities' once it is drawn closer.
 *
 * And each country of it on its own, as asked: one pressed, or picked from the list at the map's corner, is drawn out as the
 * others fly apart, with its divisions and its largest cities, and the countries next to it at its sides to be swiped to
 * (RegionLands). A division pressed opens where it is told of; Escape, the list or the button under the map goes back.
 *
 * "Next to" is the way round the world: Africa, Europe, Asia, Oceania, North America, South America, and Africa again - each
 * meets the one after it by land or across one sea (MEETS). The outlines, the frames and the cities are worked out ahead of
 * time, on one projection and one tracing, so that the pieces fit (build-region-map.cjs, static/geo/regions.json).
 */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowsInSimple, ArrowsOutSimple, CaretLeft, CaretRight, MagnifyingGlassMinus, MagnifyingGlassPlus, SelectionForeground } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { useTokens } from "../lib/cardTokens";
import { economyCode } from "../lib/economyFace";
import { countryPeople, peopleSource, peopleSources } from "../lib/countryPeople";
import { REGION_COLOR, WITHIN, citesOf, globalEconomy } from "../lib/globalEconomy";
import { WORLD_BOX as WORLD, loadRegions, type Region } from "../lib/regionShapes";
import { still } from "../lib/useSideways";
import { ChipLine, chipLook } from "./ChipLine";
import { FloatingTip } from "./FloatingTip";
import { MapLabels, placeLabels, type LabelCandidate } from "./MapLabels";
import { CategoryMark } from "./NewsCustomize";
import { Divisions, useLands, type LandDrawn } from "./RegionLands";
import { SourceLink } from "./SourceLink";
import { StyledSelect } from "./StyledSelect";

/** How each continent meets the one after it. */
const MEETS = ["across the Mediterranean", "by land", "by land, on New Guinea", "across the Pacific", "by land, at Panama and Colombia", "across the South Atlantic"];
/** Which way each goes when the world is taken apart, in shares of the map's width and height. */
const APART: [number, number][] = [[-0.012, 0.075], [0.004, -0.055], [0.03, 0.035], [0.03, 0.05], [-0.03, -0.05], [-0.035, 0.07]];
const MODES = [
  { k: "one", label: "One region", icon: <SelectionForeground size={12} weight="bold" aria-hidden /> },
  { k: "apart", label: "Taken apart", icon: <ArrowsOutSimple size={12} weight="bold" aria-hidden /> },
  { k: "together", label: "Put together", icon: <ArrowsInSimple size={12} weight="bold" aria-hidden /> },
] as const;
type Mode = (typeof MODES)[number]["k"];
/** What is pointed at: a continent, by its place; in the one in the middle a country or a city; and, with a country on its own, that country or one beside it (`at`), and in it a division or a city. */
type Over = { r: number; land?: number; city?: number; div?: number; at?: string };
const MOST_K = 6;
const SLIDE = "transform 750ms cubic-bezier(.22,.75,.25,1), opacity 550ms ease";
const ROUND = "w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default";
const SOURCES = [
  { label: "Natural Earth - country outlines, 1:50m, via world-atlas", url: "https://www.naturalearthdata.com/" },
  { label: "United Nations - World Urbanization Prospects: The 2025 Revision", url: "https://population.un.org/wup/" },
];

const LAND_SOURCES = [{ label: "Natural Earth - admin-1 divisions", url: "https://www.naturalearthdata.com/" }, SOURCES[1]];
const COUNTRY = new Map(countriesData.map((c) => [c.code, c]));
/** How far the other countries fly from the one drawn out, in shares of how far they are from it. */
const FLY = 0.9;
/** How close one drawn out on its own can be drawn. */
const MOST_LAND = 12;

const people = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-US"));
const dollars = (t: number) => (t >= 1 ? `$${t.toFixed(t >= 10 ? 1 : 2)} trillion` : t >= 0.01 ? `$${Math.round(t * 1000)} billion` : t >= 0.001 ? `$${(t * 1000).toFixed(1)} billion` : `$${Math.round(t * 1e6)} million`);

/** A continent's borders: drawn once, and not again as it is moved. */
const Lands = memo(function Lands({ r, k, from }: { r: Region; k: number; /** The one the others are flying from, by its place in the list. */ from: number | null }) {
  const at = from === null ? null : r.lands[from].a;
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
  const navigate = useNavigate();
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [regions, setRegions] = useState<Region[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<Mode>("one");
  /** The country drawn out on its own, by its code, and which of its parts that lie apart. */
  const [land, setLand] = useState<string | null>(null);
  const [part, setPart] = useState(0);
  /** The one the others are flying from, by its place in the continent's list, until it stands alone. */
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
    if (!el || regions) return;
    let off = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        loadRegions().then(
          (r) => !off && setRegions(r),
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
  }, [regions, tries]);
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
  const n = regions?.length ?? 6;
  const next = (by: number) => (((at + by) % n) + n) % n;

  const show = (i: number) => {
    clearTimeout(timer.current);
    setOver(null);
    setView({ z: 1, x: 0, y: 0 });
    setLand(null);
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
    setView({ z: 1, x: 0, y: 0 });
    setLand(null);
    setLeaving(null);
    setMode(m);
  };

  /* The countries at the sides of the one drawn out: the one before it and the one after it in its continent's round. */
  const ring = regions?.[at].ring ?? [];
  const spot = land ? ring.indexOf(land) : -1;
  const beside = (by: number) => (spot < 0 ? null : ring[(spot + by + ring.length) % ring.length]);
  const trio = land ? [land, beside(1)!, beside(-1)!] : [];
  const [lands, landsAgain] = useLands(trio, part);
  const alone = land ? lands[land] : undefined;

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
      if (Math.abs(d) === 1) return { fx, fy, x: W / 2 + s * (narrow ? W * 0.31 : half + room / 2), y: narrow ? H * 0.84 : H * 0.47, k, o: 1, side: s, kWorld };
      return { fx, fy, x: W / 2 + s * W * 0.75, y: narrow ? H * 0.84 : H * 0.47, k: k * 0.6, o: 0, side: 0, kWorld };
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
      const l = lands[trio[side > 0 ? 1 : 2]];
      if (!l || l.code === alone.code || (side < 0 && trio[1] === trio[2])) continue;
      const k = narrow ? Math.min((W * 0.32) / l.w, (H * 0.15) / l.h) : Math.min(Math.min(room - 28, W * 0.2) / l.w, (H * 0.4) / l.h);
      out.push({ l, side, x: W / 2 + side * (narrow ? W * 0.31 : half + room / 2), y: narrow ? H * 0.79 : H * 0.47, k });
    }
    return out;
  }, [alone, lands, W, H, narrow, land]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Draws one country of the continent in the middle out on its own: the others fly from it as it comes closer, and it stands alone. */
  const isolate = (code: string) => {
    if (!regions) return;
    clearTimeout(timer.current);
    setOver(null);
    setPart(0);
    const r = regions[at];
    const i = r.lands.findIndex((l) => l.c === code);
    if (land || i < 0 || !mid || still()) {
      setView({ z: 1, x: 0, y: 0 });
      setLeaving(null);
      setLand(code);
      return;
    }
    const [lx, ly, lw, lh] = r.lands[i].a;
    const z = Math.min(30, Math.max(1, Math.min((W * 0.5) / (Math.max(lw, 8) * mid.k), (H * 0.8) / (Math.max(lh, 8) * mid.k))));
    setLeaving(i);
    setView({ z, x: (mid.fx - lx) * mid.k * z, y: (mid.fy - ly) * mid.k * z + H / 2 - mid.y });
    timer.current = window.setTimeout(() => {
      setLand(code);
      setLeaving(null);
      setView({ z: 1, x: 0, y: 0 });
    }, 650);
  };
  const back = () => {
    clearTimeout(timer.current);
    setOver(null);
    setLeaving(null);
    setLand(null);
    setView({ z: 1, x: 0, y: 0 });
  };
  /** On to what is next: a country's neighbour, or a continent's. */
  const onward = (by: number) => {
    const code = land && beside(by);
    if (code) isolate(code);
    else show(next(by));
  };

  /** Drawn closer or further about its middle, and never moved so far that it leaves the map. */
  const keep = (z: number, x: number, y: number) => {
    const to = Math.max(1, Math.min(land ? MOST_LAND : MOST_K, z));
    if (to === 1 || !regions || !mid || (land && !alone)) return { z: 1, x: 0, y: 0 };
    const [x0, y0, x1, y1] = alone ? [0, 0, alone.w, alone.h] : regions[at].frame;
    const kAt = alone ? (landPlaces[0]?.k ?? 1) : mid.k;
    const mx = Math.max(0, ((x1 - x0) * kAt * to) / 2 - W * 0.2);
    const my = Math.max(0, ((y1 - y0) * kAt * to) / 2 - H * 0.2);
    return { z: to, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  const zoom = (by: number) => setView((v) => keep(v.z * by, v.x * by, v.y * by));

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
  /* The names on a country drawn out: its largest city's first, its divisions' where they fit, and its other cities'. */
  const kLand = (landPlaces[0]?.k ?? 0) * view.z;
  const landLabels = useMemo(() => {
    if (!alone || !kLand) return [];
    const cands: LabelCandidate[] = alone.divs.flatMap((x, i) => (x.a && x.n ? [{ key: `d${i}`, text: x.n, ...x.a, size: 10, rank: 1 }] : []));
    alone.cities.forEach((c, i) => cands.push({ key: `c${i}`, text: c.name.replace(/ \(.*\)$/, ""), x: c.x, y: c.y, size: 9, rank: i ? 2 : 0, town: true }));
    return placeLabels(cands, { x0: 0, y0: 0, x1: alone.w, y1: alone.h, k: kLand });
  }, [alone, kLand]);

  /* A continent's figures: its places counted, and the published ones of its countries added up. With the world whole or apart, all six's together. */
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
    const city = (whole ? regions : [regions[at]]).flatMap((r) => r.cities.slice(0, 1)).sort((a, b) => b.p - a.p)[0];
    return { name, whole, city, count: here.length, total: counted.reduce((s, x) => s + x.v, 0), most, gdp, first, codes: counted.map((x) => x.c.code) };
  }, [regions, at, economy, mode]);

  /* A country's own figures. */
  const own = useMemo(() => {
    const c = land ? COUNTRY.get(land) : undefined;
    if (!c || !land) return null;
    const p = countryPeople(land);
    const e = economy.list.find((x) => economyCode(x.economy) === land);
    const within = e ? undefined : economy.within.find((x) => economyCode(x.economy) === land);
    return { c, p, gdp: e ? { v: e.gdp, sub: `no. ${e.rank} in the world, ${e.year}`, from: citesOf(e.economy) } : within ? { v: within.economy.gdpTrillions, sub: `counted within ${within.of}'s`, from: citesOf(within.economy) } : null, color: REGION_COLOR(c.continent) };
  }, [land, economy]);
  /** Whether a country at the side has a border with the one in the middle. */
  const borders = (side: number) => regions![at].by[side > 0 ? spot : (spot - 1 + ring.length) % ring.length] === "1";

  const said = (() => {
    if (land) {
      const m = landPlaces[0];
      if (!m || !over) return null;
      const on = (x: number, y: number) => ({ left: m.x + view.x + (x - m.l.w / 2) * m.k * view.z, top: m.y + view.y + (y - m.l.h / 2) * m.k * view.z });
      if (over.city !== undefined && m.l.cities[over.city]) {
        const c = m.l.cities[over.city];
        return { ...on(c.x, c.y), name: c.name, sub: `${people(c.people)} people, 2025` };
      }
      const x = over.div !== undefined ? m.l.divs[over.div] : undefined;
      return x?.a && x.n ? { ...on(x.a.x, x.a.y), name: x.n, sub: "Press to open it" } : null;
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
    return { ...spot(l.a[0], l.a[1]), name: l.n, sub: l.c && r.ring.includes(l.c) ? "Press to draw it out on its own" : undefined };
  })();

  const hit = (e: { target: EventTarget }): Over | null => {
    const el = e.target as Element;
    const lone = el.closest("[data-alone]")?.getAttribute("data-alone");
    if (lone) {
      const div = el.closest("[data-div]")?.getAttribute("data-div");
      const town = el.closest("[data-city]")?.getAttribute("data-city");
      return { r: at, at: lone, ...(town ? { city: +town } : div ? { div: +div } : {}) };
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

  const nameBeside = (by: number) => (land ? (COUNTRY.get(beside(by) ?? "")?.name ?? "the next country") : (regions?.[next(by)].name ?? "the next region"));
  const head = figures ?? { name: "", count: 0 };
  const fact = (label: string, value: ReactNode, sub: ReactNode) => (
    <div className="py-2 min-w-0">
      <p className="text-[9px] font-mono uppercase tracking-wider" style={{ color: t.mutedText }}>{label}</p>
      <p className="text-base font-bold font-mono leading-tight mt-0.5" style={{ color: t.headText }}>{value}</p>
      <p className="text-[10px] font-sans leading-snug mt-0.5" style={{ color: t.mutedText }}>{sub}</p>
    </div>
  );

  return (
    <section ref={root} aria-labelledby="regions-map" className="rounded-2xl p-4 sm:p-5 min-w-0" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      <div className="flex items-end gap-3 flex-wrap mb-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="regions-map" className="text-base font-bold font-sans text-foreground">The world, region by region</h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">{own ? `Swipe to the country next to it, or go back to ${regions?.[at].name ?? "its region"}.` : "Swipe to the region next to it, press a country to draw it out on its own, or put the world together and take it apart."}</p>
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
              disabled={mode !== "one" || !regions}
              aria-label={`${by < 0 ? "Back" : "On"} to ${nameBeside(by)}`}
              title={nameBeside(by)}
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
        aria-label={own ? `${own.c.name} on its own, with ${nameBeside(-1)} and ${nameBeside(1)} beside it. The left and right arrow keys go to the one next to it; plus and minus draw it closer and further; Escape goes back to ${regions?.[at].name ?? ""}.` : `${mode === "one" ? `${head.name}, with ${regions?.[next(-1)].name ?? ""} and ${regions?.[next(1)].name ?? ""} beside it. The left and right arrow keys go to the one next to it; plus and minus draw it closer and further.` : mode === "apart" ? "The world taken apart, continent by continent." : "The world put together from its continents."}`}
        className="relative overflow-hidden select-none mt-2 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
        style={{ height: W ? H : 340, touchAction: view.z > 1 ? "none" : "pan-y", cursor: mode === "one" ? (holding ? "grabbing" : "grab") : undefined }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (e.key === "Escape" && land) back();
          else if (e.key === "+" || e.key === "=") mode === "one" && zoom(1.5);
          else if (e.key === "-" || e.key === "_") mode === "one" && zoom(1 / 1.5);
          else if (e.key === "0") setView({ z: 1, x: 0, y: 0 });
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
            if (h?.r !== over?.r || h?.land !== over?.land || h?.city !== over?.city || h?.div !== over?.div || h?.at !== over?.at) setOver(h);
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
            if (h.at !== land) return isolate(h.at);
            // A city says its name and people where there is no pointer to point with.
            if (h.city !== undefined) return setOver(h);
            const name = h.div !== undefined ? alone?.divs[h.div]?.n : undefined;
            if (name) navigate(`/dashboard/subnations?country=${land}&name=${encodeURIComponent(name)}`);
            return;
          }
          if (mode !== "one" || h.r !== at) return show(h.r);
          const code = h.city !== undefined ? regions[at].cities[h.city].c : h.land !== undefined ? regions[at].lands[h.land].c : undefined;
          if (code && ring.includes(code)) isolate(code);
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
              key={r.name}
              data-region={i}
              viewBox={`${r.box[0]} ${r.box[1]} ${w} ${h}`}
              width={w * p.kWorld}
              height={h * p.kWorld}
              aria-hidden
              className="absolute left-0 top-0 overflow-visible pointer-events-none motion-reduce:!transition-none"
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
                <Lands r={r} k={kNow} from={middle ? leaving : null} />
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
              style={{ width: W * (narrow ? 0.34 : 0.19), transform: `translate(${p.x + pull * 0.7}px, ${p.y + ((r.frame[3] - r.frame[1]) * p.k) / 2 + 6}px) translateX(-50%)` }}
            >
              <span className="block text-xs font-bold font-sans text-foreground underline-offset-2 group-hover:underline">{r.name}</span>
              <span className="block text-[10px] font-sans text-muted-foreground">{MEETS[p.side > 0 ? at : i]}</span>
            </button>
          );
        })}
        {/* A country on its own, and the two next to it. */}
        {land && regions && landPlaces.map(({ l, side, x: px, y: py, k: kl }) => {
          const ink = t.ink(REGION_COLOR(regions[at].name));
          const kNow = kl * (side ? 1 : view.z);
          const gone = side !== 0 && view.z > 1;
          const x = px + (side ? 0 : view.x) + pull * 0.7 - (l.w / 2) * kNow;
          const y = py + (side ? 0 : view.y) - (l.h / 2) * kNow;
          return (
            <svg
              key={l.code}
              data-alone={l.code}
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
                strokeWidth={(side ? 0.45 : 0.8) / kNow}
                fillOpacity={side ? (over?.at === l.code ? 0.5 : 0.18) : 0.28}
                strokeOpacity={side ? 0.55 : 1}
                style={{ transition: "fill-opacity 200ms" }}
              >
                <Divisions land={l} />
              </g>
              {!side && over?.at === l.code && over.div !== undefined && l.divs[over.div] && <path d={l.divs[over.div].d} fill={ink} fillOpacity={0.35} stroke={ink} strokeWidth={2 / kNow} strokeLinejoin="round" />}
              {!side && (
                <>
                  {l.cities.map((c, j) => (
                    <circle key={j} data-city={j} cx={c.x} cy={c.y} r={2.6 / kNow} className="fill-foreground pointer-events-auto" fillOpacity={0.85} stroke="transparent" strokeWidth={6 / kNow} />
                  ))}
                  <MapLabels labels={landLabels} k={kNow} />
                </>
              )}
            </svg>
          );
        })}
        {land && view.z === 1 && landPlaces.map(({ l, side, x: px, y: py, k: kl }) =>
          side ? (
            <button
              key={l.code}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                isolate(l.code);
              }}
              className="cs-land-in absolute left-0 top-0 z-[3] cursor-pointer text-center leading-tight group"
              style={{ width: W * (narrow ? 0.36 : 0.19), transform: `translate(${px + pull * 0.7}px, ${py + (l.h * kl) / 2 + 6}px) translateX(-50%)` }}
            >
              <span className="block text-xs font-bold font-sans text-foreground underline-offset-2 group-hover:underline">{COUNTRY.get(l.code)?.name ?? l.code}</span>
              <span className="block text-[10px] font-sans text-muted-foreground">{borders(side) ? "shares a border" : "no shared border"}</span>
            </button>
          ) : null,
        )}
        {land && !alone && (
          <div className="absolute inset-0 z-[3] flex flex-col items-center justify-center gap-2 text-[11px] font-sans" style={{ color: t.mutedText }}>
            <p>{alone === null ? `The outline of ${COUNTRY.get(land)?.name ?? "this place"} did not load.` : `Drawing ${COUNTRY.get(land)?.name ?? "it"}…`}</p>
            {alone === null && <button type="button" onClick={(e) => { e.stopPropagation(); landsAgain(); }} className={chipLook(true)}>Try again</button>}
          </div>
        )}
        {/* Any country of the continent, by its name: for one too small to press, and without a pointer. */}
        {mode === "one" && regions && (
          <div className="absolute top-1 left-1 z-[4]" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <StyledSelect
              value={land ?? "all"}
              onValueChange={(v) => (v === "all" ? back() : isolate(v))}
              ariaLabel={`A country of ${regions[at].name} to draw out on its own`}
              options={[{ value: "all", label: `All of ${regions[at].name}` }, ...ring.map((c) => ({ value: c, label: COUNTRY.get(c)?.name ?? c })).sort((a, b) => a.label.localeCompare(b.label))]}
            />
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

      {own && (
        <div className="mt-3" aria-live="polite">
          <div className="flex items-center gap-x-3 gap-y-1.5 flex-wrap">
            <h3 className="text-sm font-bold font-sans text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: own.color }}>{own.c.name}</h3>
            <button type="button" onClick={back} className={chipLook(false)}>
              <ArrowLeft size={11} weight="bold" aria-hidden /> Back to {regions?.[at].name}
            </button>
            <Link to={`/dashboard/countries?open=${encodeURIComponent(own.c.id)}`} className={chipLook(true)}>
              Open its page <ArrowRight size={11} weight="bold" aria-hidden />
            </Link>
            {alone && alone.parts.length > 1 && (
              <span className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Its parts that lie apart">
                {alone.parts.map((name, i) => (
                  <button key={i} type="button" aria-pressed={alone.part === i} onClick={() => { setView({ z: 1, x: 0, y: 0 }); setPart(i); }} className={chipLook(alone.part === i)}>
                    {i ? name : "Main part"}
                  </button>
                ))}
              </span>
            )}
          </div>
          <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-x-4 divide-border sm:divide-x [&>*]:sm:pl-3 [&>*:first-child]:sm:pl-0">
            {fact("People", own.p ? people(own.p.v) : "Not published", own.p ? `${own.p.y}` : "")}
            {fact("GDP", own.gdp ? dollars(own.gdp.v) : "Not published", own.gdp?.sub ?? "")}
            {fact("Capital", own.c.capital || "None", alone ? `${alone.divs.length} ${alone.divs.length === 1 ? "division" : "divisions"} drawn` : "")}
            {fact("Largest city", alone?.top ? people(alone.top.people) : alone?.counted ? "None counted" : alone ? "Not loaded" : "…", alone?.top ? `${alone.top.name}, 2025` : alone?.counted ? "the United Nations counts cities of 50,000 people or more" : alone ? "the list of cities did not come" : "")}
          </div>
          <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2">
            {own.c.name} and its divisions as the site's maps draw them{alone?.cities.length ? `, with ${alone.cities.length === 1 ? "the one city the United Nations counts there as a dot" : `the ${alone.cities.length} largest cities the United Nations counts there as dots`}` : ""}: press a division to open it. The two beside it are the next on the shortest way round {regions?.[at].name} that keeps to shared borders where it can, worked out here.
          </p>
          <SourceLink sources={[...LAND_SOURCES, ...(own.p ? [peopleSource(own.p)] : []), ...(own.gdp?.from ?? [])]} className="mt-1" />
        </div>
      )}
      {figures && !land && (
        <div className="mt-3" aria-live="polite">
          <h3 className="text-sm font-bold font-sans text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: figures.whole ? "currentColor" : REGION_COLOR(figures.name) }}>{figures.name}</h3>
          <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-x-4 divide-border sm:divide-x [&>*]:sm:pl-3 [&>*:first-child]:sm:pl-0">
            {fact("Countries and territories", figures.count, figures.first ? `largest economy ${figures.first.economy.name}` : "")}
            {fact("People", people(figures.total), figures.most ? `most in ${figures.most.c.name}, ${people(figures.most.v)}` : "")}
            {fact("GDP", figures.gdp ? dollars(figures.gdp.gdp) : "Not published", figures.gdp?.said ?? "")}
            {fact("Largest city", people(figures.city.p), `${figures.city.n}, 2025`)}
          </div>
          <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2">
            {figures.whole
              ? "The six regions as the site files their countries and territories, each in its own colour: press one to draw it out on its own. "
              : `${figures.name} with the borders of its countries and territories, as the site files them, and its ${regions![at].cities.length} largest cities as dots, by the United Nations' count - point at one for its name, and press a country to draw it out on its own. `}
            People and GDP are each place's latest published figure added up here; France's overseas departments and Åland are counted within France and Finland. Russia is drawn whole, with Europe; Antarctica is not drawn.
          </p>
          <SourceLink sources={[...SOURCES, ...peopleSources(figures.codes), ...economy.sources]} className="mt-1" />
        </div>
      )}
    </section>
  );
}
