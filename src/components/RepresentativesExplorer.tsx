/**
 * The World Maps page's explorer of the world's countries, their towns and
 * villages, and who leads them: a list beside a map, in the pieces the site's
 * other explorers are made of (DataExplorer).
 *
 * Three layers, each from its own source, and the panel says which is which:
 *
 *   Every country   its head of state and of government as Wikipedia's "List
 *                   of current heads of state and government" gives them, at
 *                   the revision the sources link (representatives.ts).
 *   Every town      GeoNames' "cities500": each populated place of more than
 *   and village     500 people and each seat of an administrative division,
 *                   in every country and territory - 225,000 of them. A
 *                   country's are in /places/<code>.json, fetched when the
 *                   country is picked; the map of the whole world draws those
 *                   of 15,000 people or more (placesIndex.ts, build-places.cjs).
 *   Who leads a     no register says, for the world's municipalities. A head
 *   place           is shown only where three records agree on one living
 *                   person: the place's Wikidata record, the records of the
 *                   office's holders, and the infobox of the place's English
 *                   Wikipedia article (representatives.ts). Every other place
 *                   says that no head is verified; none is filled in.
 *
 * Around those: the continents the countries are filed under, each country's
 * states or provinces and counties or districts (GeoNames' first- and
 * second-order divisions, which the towns are listed and narrowed by), the
 * kind of place GeoNames says each is, who presides over each legislature
 * (Wikipedia's list of them, a row kept only where the assembly's own article
 * names the same person), and a territory's head where three records agree.
 * "What this covers" in the panel says, level by level, what is here and what
 * no source gives.
 *
 * The map draws the borders between countries (world-atlas, the page's own
 * source for them) and, once a country is picked, between its states and
 * provinces (the page's /geo/admin1-borders.json). It zooms as the page's
 * other maps do - the same three buttons, the wheel, and a drag to move - by
 * re-drawing at the new scale, so points stay points.
 *
 * A picked place says what it is (PlacePanel): the opening of its Wikipedia
 * article and each of its parts - history, geography, people, languages,
 * culture - from the article Wikidata links to the place's GeoNames record,
 * so none is guessed from a name. Under it, the languages and religions of
 * the country it is in, where the site holds them with their source.
 *
 * A verified head is set beside GeoNames' row for the place by GeoNames id,
 * or by the same name within a few kilometres. Nothing is typed in here, and
 * a count is the only thing worked out.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { Topology } from "topojson-specification";
import worldTopo from "world-atlas/countries-110m.json";
import { ArrowSquareOut, MagnifyingGlass, MagnifyingGlassMinus, MagnifyingGlassPlus, MapPin, X } from "@phosphor-icons/react";
import { LEGISLATURE_PRESIDENTS, NATIONAL_HEADS, REGIONAL_ASSEMBLIES, REPRESENTATIVES, REPRESENTATIVE_COUNTRIES, REPRESENTATIVES_SOURCES as SRC, TERRITORY_HEADS } from "../data/representatives";
import { CONTINENTS, PLACE_COUNTRIES, PLACE_KINDS, PLACES_LEVELS, PLACES_SOURCE, PLACES_TOTAL, PLACES_WORLD, type PlacesFile, type PlaceRow } from "../data/placesIndex";
import { countriesData } from "../data/countriesData";
import { Block, Empty, GoButton, Kpi, Label, Row, useTokens } from "./DataExplorer";
import { PlacePanel } from "./HistoryPanel";
import { SourceLink } from "./SourceLink";
import { commonsThumb } from "../lib/commons";

/** A place whose head three records agree on. */
type Head = { country: string; place: string; region: string; head: string; office: string; since: string; lat: number; lon: number; pop: number; id: string; article: string; geo: number };
const HEADS: Head[] = REPRESENTATIVES.map(([country, place, region, head, office, since, lat, lon, pop, id, article, geo]) => ({ country, place, region, head, office, since, lat, lon, pop, id, article, geo }));

type Line = { role: "state" | "government" | "both"; said: string; executive: boolean };
/** A country or territory: its lines in the list of heads of state and government, its places, and its verified heads. */
type Nation = { key: string; code: string; name: string; continent: string; at: [number, number] | null; lines: Line[]; places: number; recorded: number; confirmed: number };
const STATES: Nation[] = NATIONAL_HEADS.map(([code, name, lat, lon, lines]) => ({
  // A state with no ISO code is known by its name.
  key: code || name,
  code,
  name,
  continent: (code && PLACE_COUNTRIES[code]?.[2]) || "",
  at: [lon, lat],
  lines: lines.map(([role, said, executive]) => ({ role, said, executive: executive === 1 })),
  places: (code && PLACE_COUNTRIES[code]?.[1]) || 0,
  recorded: (code && REPRESENTATIVE_COUNTRIES[code]?.[1]) || 0,
  confirmed: (code && REPRESENTATIVE_COUNTRIES[code]?.[2]) || 0,
}));
/** The territories GeoNames gives places for that are not states of the list: Puerto Rico, Greenland, Hong Kong. */
const TERRITORIES: Nation[] = Object.entries(PLACE_COUNTRIES)
  .filter(([code]) => !STATES.some((s) => s.code === code))
  .map(([code, [name, places, continent]]) => ({ key: code, code, name, continent, at: null, lines: [], places, recorded: REPRESENTATIVE_COUNTRIES[code]?.[1] ?? 0, confirmed: REPRESENTATIVE_COUNTRIES[code]?.[2] ?? 0 }));
const NATIONS = [...STATES, ...TERRITORIES].sort((a, b) => a.name.localeCompare(b.name));
const NATION: Record<string, Nation> = Object.fromEntries(NATIONS.map((n) => [n.key, n]));
/** The line the list marks as holding executive power, or its first. */
const lead = (n: Nation) => (n.lines.find((l) => l.executive) ?? n.lines[0])?.said ?? "";
const ROLE: Record<Line["role"], string> = { state: "Head of state", government: "Head of government", both: "State and government" };

const ACCENT = "#0ea5e9";
const REGION = "#f59e0b";
const COUNTRY = "#a855f7";
const TOWN = "#64748b";
const W = 720;
const H = 360;
const LAND = feature(worldTopo as unknown as Topology, (worldTopo as unknown as Topology).objects.land);
/** The borders between countries: every line two of them share. */
const BORDERS = mesh(worldTopo as unknown as Topology, (worldTopo as unknown as Topology).objects.countries as Parameters<typeof mesh>[1], (a, b) => a !== b);
/** The borders inside each country - its states and provinces - as the page's other maps draw them: fetched when a country is first picked. */
type Inner = { features: { properties: { c: string } }[] };
let INNER: Promise<Inner> | null = null;
const innerBorders = () =>
  (INNER ??= fetch("/geo/admin1-borders.json")
    .then((r) => (r.ok ? (r.json() as Promise<Topology>) : Promise.reject(new Error(String(r.status)))))
    .then((topo) => feature(topo, topo.objects.b) as unknown as Inner));

/** How far the map zooms, and by how much a step: the page's other maps' step. */
const ZOOM_MIN = 1;
const ZOOM_MAX = 32;
const ZOOM_STEP = 1.6;
/** The zoom, and the point of the unzoomed map that sits at the middle. */
type View = { k: number; x: number; y: number };
const WHOLE: View = { k: 1, x: W / 2, y: H / 2 };
/** Kept inside the unzoomed map: zooming never shows what lies beyond its frame. */
const inFrame = (v: View): View => ({ k: v.k, x: Math.min(W - W / (2 * v.k), Math.max(W / (2 * v.k), v.x)), y: Math.min(H - H / (2 * v.k), Math.max(H / (2 * v.k), v.y)) });
/** How many rows of a list are drawn until it is searched, and when it is. */
const SHOWN = 60;
const FOUND = 200;

/** The kinds of place a country's towns are narrowed by: GeoNames' own, grouped by the order of the division a place is the seat of. */
const KIND_FILTERS: { id: string; label: string; has: (p: PlaceRow, verified: boolean) => boolean }[] = [
  { id: "all", label: "Every kind of place", has: () => true },
  { id: "capital", label: "The capital and seat of government", has: (p) => p[5] <= 1 },
  { id: "first", label: "Seats of states and provinces", has: (p) => p[5] === 2 },
  { id: "second", label: "Seats of counties and districts", has: (p) => p[5] === 3 },
  { id: "local", label: "Seats of municipalities and below", has: (p) => p[5] >= 4 && p[5] <= 6 },
  { id: "other", label: "Other towns and villages", has: (p) => p[5] >= 7 },
  { id: "verified", label: "Places with a verified head", has: (_, verified) => verified },
];

const whole = (n: number) => n.toLocaleString("en-US");
const flag = (code: string) => `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
/**
 * The flag of a place the list has no ISO code for, so the flag service has none: the file Wikidata records as its flag
 * (P41), served by Wikimedia Commons. Each is in the public domain, as Commons states - looked up on 13 October 2026.
 */
const FLAG_FILE: Record<string, string> = {
  Abkhazia: "Flag of the Republic of Abkhazia.svg",
  "Northern Cyprus": "Flag of the Turkish Republic of Northern Cyprus.svg",
  "Sahrawi Arab Democratic Republic": "Flag of the Sahrawi Arab Democratic Republic.svg",
  Somaliland: "Flag of Somaliland.svg",
  "South Ossetia": "Flag of South Ossetia.svg",
  Transnistria: "Flag of Transnistria (state).svg",
};
/** A place's flag: the flag service's by its code, or Commons' by its name (its thumbnail, which loads without cookies); null where neither has one. */
const flagOf = (code: string, name: string) => (code ? flag(code) : FLAG_FILE[name] ? commonsThumb(FLAG_FILE[name], 40) : null);
const COMMONS_FLAGS = { label: "Wikimedia Commons — the flags of the six places with no ISO code, each in the public domain", url: "https://commons.wikimedia.org/wiki/Category:Flags_of_unrecognized_states" };
const wiki = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
const since = (p: Head) => (p.since ? `since ${p.since}` : "");
/** A name as compared: without accents, case or punctuation. */
const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// A country's places are fetched once, when it is first picked; the world's larger places when the panel is first shown.
const FILES = new Map<string, Promise<PlacesFile>>();
const placesOf = (code: string) => {
  if (!FILES.has(code)) FILES.set(code, fetch(`/places/${code}.json`).then((r) => (r.ok ? (r.json() as Promise<PlacesFile>) : Promise.reject(new Error(String(r.status))))));
  return FILES.get(code)!;
};
let WORLD: Promise<number[]> | null = null;
const worldPlaces = () => (WORLD ??= fetch("/places/world.json").then((r) => (r.ok ? (r.json() as Promise<number[]>) : Promise.reject(new Error(String(r.status))))));

/** What `load` gives for `key`, once it has: null while it has not, or where there is nothing to load. */
function useLoaded<T>(key: string | null, load: () => Promise<T>): { data: T | null; failed: boolean } {
  const [got, setGot] = useState<{ key: string; data: T | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    load().then(
      (data) => live && setGot({ key, data, failed: false }),
      () => live && setGot({ key, data: null, failed: true }),
    );
    return () => {
      live = false;
    };
    // `load` is made from `key` alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got && got.key === key ? got : { data: null, failed: false };
}

/** What is picked: a GeoNames place by its id, or a place with a verified head by its Wikidata id. */
type Pick = { geo: number } | { head: string } | null;

function RepresentativesExplorer() {
  const t = useTokens();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState<string | null>(null);
  const [picked, setPicked] = useState<Pick>(null);
  /** What the lists are narrowed by: a continent for the countries; a first-order division and a kind of place for a country's towns. */
  const [continent, setContinent] = useState<string | null>(null);
  const [region, setRegion] = useState("");
  const [kind, setKind] = useState("all");
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Where each drawn town is on the map, for a click to find the nearest: x, y, and its row. */
  const drawn = useRef<[number, number, number][]>([]);
  const [view, setView] = useState<View>(WHOLE);
  const overlay = useRef<SVGSVGElement>(null);
  /** A press on the map, and whether it has become a drag: a drag moves the map, and is not a click on what it ends over. */
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const q = search.trim().toLowerCase();

  const c = country ? (NATION[country] ?? null) : null;
  const file = useLoaded(c?.code ? c.code : null, () => placesOf(c!.code));
  const world = useLoaded("world", worldPlaces);
  const heads = useMemo(() => (c?.code ? HEADS.filter((p) => p.country === c.code) : []), [c]);

  /** The verified head of each of the country's GeoNames places that has one: by GeoNames id, or by the same name within a few kilometres. */
  const headOf = useMemo(() => {
    const out = new Map<number, Head>();
    if (!file.data) return out;
    const ids = new Set(file.data.places.map((p) => p[6]));
    const byName = new Map<string, number[]>();
    file.data.places.forEach((p, i) => {
      const k = bare(p[0]);
      byName.set(k, [...(byName.get(k) ?? []), i]);
    });
    for (const h of heads) {
      if (h.region) continue;
      if (h.geo && ids.has(h.geo)) {
        out.set(h.geo, h);
        continue;
      }
      // The same name, and the nearest of them within about a tenth of a degree.
      const near = (byName.get(bare(h.place)) ?? []).map((i) => ({ i, d: Math.hypot(file.data!.places[i][1] - h.lat, file.data!.places[i][2] - h.lon) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 0.12 && !out.has(file.data.places[near.i][6])) out.set(file.data.places[near.i][6], h);
    }
    return out;
  }, [file.data, heads]);
  const matched = useMemo(() => new Set([...headOf.values()].map((h) => h.id)), [headOf]);

  // The lists. With a country picked: its subdivisions with a head, its towns and villages, and its other verified places.
  const subdivisions = heads.filter((h) => h.region && (!q || [h.place, h.head, h.office].some((s) => s.toLowerCase().includes(q))));
  const towns = useMemo(() => {
    const f = file.data;
    if (!f) return [];
    const has = KIND_FILTERS.find((k) => k.id === kind)?.has ?? (() => true);
    return f.places.filter(
      (p) =>
        (!region || f.regions[p[4]] === region) &&
        has(p, headOf.has(p[6])) &&
        (!q || p[0].toLowerCase().includes(q) || f.regions[p[4]]?.toLowerCase().includes(q) || f.districts[p[7]]?.toLowerCase().includes(q) || !!headOf.get(p[6])?.head.toLowerCase().includes(q)),
    );
  }, [file.data, q, headOf, region, kind]);
  /** The country's first-order divisions, each with how many of its places lie in it. */
  const regionsOf = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of file.data?.places ?? []) n.set(file.data!.regions[p[4]], (n.get(file.data!.regions[p[4]]) ?? 0) + 1);
    return [...n].filter(([name]) => name).sort((a, b) => a[0].localeCompare(b[0]));
  }, [file.data]);
  const narrowed = !!q || !!region || kind !== "all";
  const others = heads.filter((h) => !h.region && !matched.has(h.id) && (!q || [h.place, h.head, h.office].some((s) => s.toLowerCase().includes(q))));
  // With none picked, a search reads every country and every verified head.
  const foundNations = useMemo(() => (q && !c ? NATIONS.filter((n) => n.name.toLowerCase().includes(q) || n.lines.some((l) => l.said.toLowerCase().includes(q))) : []), [q, c]);
  const foundHeads = useMemo(() => (q && !c ? HEADS.filter((p) => [p.place, p.head, p.office].some((s) => s.toLowerCase().includes(q))) : []), [q, c]);

  const pickedHead = picked && "head" in picked ? (HEADS.find((h) => h.id === picked.head) ?? null) : picked && "geo" in picked ? (headOf.get(picked.geo) ?? null) : null;
  const pickedTown = picked && "geo" in picked ? (file.data?.places.find((p) => p[6] === picked.geo) ?? null) : null;

  // The map's projection before any zoom: the whole world, or the picked country with its places and room around them.
  const base = useMemo(() => {
    const p = geoEqualEarth();
    const lon = [...(c?.at ? [c.at[0]] : []), ...heads.map((h) => h.lon), ...(file.data?.places ?? []).map((x) => x[2])];
    const lat = [...(c?.at ? [c.at[1]] : []), ...heads.map((h) => h.lat), ...(file.data?.places ?? []).map((x) => x[1])];
    if (!c || !lon.length) return p.fitSize([W, H], { type: "Sphere" });
    // At least eight degrees each way, so that a country of one place is not drawn at the scale of a street. A country
    // that lies across the 180th meridian is drawn from its middle outwards.
    const pad = (lo: number, hi: number) => (hi - lo < 8 ? [(lo + hi) / 2 - 4, (lo + hi) / 2 + 4] : [lo, hi]);
    const lo = lon.reduce((a, b) => Math.min(a, b), 180);
    const hi = lon.reduce((a, b) => Math.max(a, b), -180);
    const [s, n] = pad(lat.reduce((a, b) => Math.min(a, b), 90), lat.reduce((a, b) => Math.max(a, b), -90));
    if (hi - lo > 300) p.rotate([180, 0]);
    const [w, e] = hi - lo > 300 ? [-180, 180] : pad(lo, hi);
    return p.fitExtent(
      [
        [24, 24],
        [W - 24, H - 24],
      ],
      { type: "MultiPoint", coordinates: [[w, s], [w, n], [e, s], [e, n]] },
    );
  }, [c, heads, file.data]);
  // A new map starts unzoomed.
  useEffect(() => setView(WHOLE), [base]);
  // Zoomed: the same projection at a larger scale, moved so that the view's point is at the middle.
  const proj = useMemo(() => {
    const [tx, ty] = base.translate();
    return geoEqualEarth()
      .rotate(base.rotate())
      .scale(base.scale() * view.k)
      .translate([(tx - view.x) * view.k + W / 2, (ty - view.y) * view.k + H / 2]);
  }, [base, view]);
  const land = useMemo(() => geoPath(proj)(LAND) ?? "", [proj]);
  const borders = useMemo(() => geoPath(proj)(BORDERS) ?? "", [proj]);
  const inner = useLoaded(c?.code ? "inner" : null, innerBorders);
  const innerPath = useMemo(() => {
    const mine = c?.code ? (inner.data?.features.filter((f) => f.properties.c === c.code) ?? []) : [];
    return mine.length ? (geoPath(proj)({ type: "FeatureCollection", features: mine } as unknown as GeoPermissibleObjects) ?? "") : "";
  }, [inner.data, c, proj]);
  const dots = useMemo(
    () =>
      (c ? heads : HEADS).flatMap((p) => {
        const at = proj([p.lon, p.lat]);
        // Only what is in the frame is drawn: zoomed in, that is a few of them.
        return at && at[0] > -8 && at[0] < W + 8 && at[1] > -8 && at[1] < H + 8 ? [{ p, x: at[0], y: at[1] }] : [];
      }),
    [c, heads, proj],
  );

  // The towns and villages are too many for the page to hold each as an element: they are painted.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = TOWN;
    ctx.globalAlpha = t.isLight ? 0.75 : 0.9;
    const seen: [number, number, number][] = [];
    if (c) {
      // A little larger as the map is zoomed, so that a town can be told from its neighbour and clicked.
      const size = ((file.data?.places.length ?? 0) > 4000 ? 1.1 : 1.8) * Math.min(3, Math.sqrt(view.k));
      (file.data?.places ?? []).forEach((p, i) => {
        const at = proj([p[2], p[1]]);
        if (!at) return;
        ctx.fillRect(at[0] - size / 2, at[1] - size / 2, size, size);
        seen.push([at[0], at[1], i]);
      });
    } else if (world.data) {
      const grow = 0.8 * Math.min(3, Math.sqrt(view.k));
      for (let i = 0; i < world.data.length; i += 2) {
        const at = proj([world.data[i] / 100, world.data[i + 1] / 100]);
        if (at) ctx.fillRect(at[0] - grow / 2, at[1] - grow / 2, grow, grow);
      }
    }
    drawn.current = seen;
  }, [c, file.data, world.data, proj, view.k, t.isLight]);

  const open = (n: Nation) => {
    setCountry(n.key);
    setPicked(null);
    setSearch("");
    setRegion("");
    setKind("all");
  };
  const pickHead = (h: Head) => {
    if (h.country !== c?.code && NATION[h.country]) setCountry(h.country);
    setPicked({ head: h.id });
  };
  /** Multiplies the zoom, holding still the point of the map at (sx, sy) - where the wheel is, or the middle for a button. */
  const zoomBy = useCallback((factor: number, sx = W / 2, sy = H / 2) => {
    setView((v) => {
      const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.k * factor));
      if (k === v.k) return v;
      const bx = (sx - W / 2) / v.k + v.x;
      const by = (sy - H / 2) / v.k + v.y;
      return inFrame({ k, x: bx - (sx - W / 2) / k, y: by - (sy - H / 2) / k });
    });
  }, []);
  // The wheel zooms the map instead of scrolling the page, as on the page's other maps: React's own wheel listener
  // cannot stop the scroll, so this one is attached by hand. A trackpad's small steps are scaled down to a wheel's.
  useEffect(() => {
    const el = overlay.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const perNotch = e.deltaMode === 1 ? 1 / 3 : e.deltaMode === 2 ? 1 : 1 / 100;
      zoomBy(Math.pow(ZOOM_STEP, -e.deltaY * perNotch), ((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);
  /** A drag moves a zoomed map. */
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || view.k === 1 || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / box.width) * W;
    const dy = ((e.clientY - d.y) / box.height) * H;
    drag.current = { x: e.clientX, y: e.clientY, moved: true };
    setView((v) => inFrame({ k: v.k, x: v.x - dx / v.k, y: v.y - dy / v.k }));
  };
  /** A click on the map that is on no dot: the nearest painted town, if one is within reach. */
  const nearest = (e: MouseEvent<SVGSVGElement>) => {
    if (!c || !file.data || (e.target as Element).tagName === "circle") return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    let best: [number, number] | null = null;
    for (const [px, py, i] of drawn.current) {
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < 64 && (!best || d < best[0])) best = [d, i];
    }
    if (best) setPicked({ geo: file.data.places[best[1]][6] });
  };
  const spot = pickedTown ? proj([pickedTown[2], pickedTown[1]]) : pickedHead ? proj([pickedHead.lon, pickedHead.lat]) : null;

  const nationRow = (n: Nation) => (
    <Row key={n.key} t={t} selected={false} color={COUNTRY} onClick={() => open(n)}>
      {flagOf(n.code, n.name) ? <img src={flagOf(n.code, n.name)!} alt="" width={20} height={14} className="rounded-[2px] shrink-0 object-cover" style={{ height: 14 }} loading="lazy" /> : <span className="w-5 h-3.5 rounded-[2px] shrink-0" style={{ background: t.tile, border: `1px solid ${t.gridLine}` }} aria-hidden />}
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold font-sans truncate" style={{ color: t.headText }}>
          {n.name}
        </span>
        <span className="block text-[10px] font-mono truncate" style={{ color: t.mutedText }}>
          {lead(n) || "A territory: not a state of the list of heads"}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[11px] font-mono font-bold" style={{ color: n.places ? t.headText : t.mutedText }}>
          {n.places ? whole(n.places) : "—"}
        </span>
        <span className="block text-[9px] font-mono" style={{ color: n.confirmed ? ACCENT : t.mutedText }}>
          {n.confirmed ? `${whole(n.confirmed)} heads verified` : "places"}
        </span>
      </span>
    </Row>
  );
  const headRow = (p: Head) => (
    <Row key={p.id} t={t} selected={pickedHead?.id === p.id} color={p.region ? REGION : ACCENT} onClick={() => pickHead(p)}>
      <span className="w-1.5 h-6 rounded-full shrink-0" style={{ background: p.region ? REGION : ACCENT }} aria-hidden />
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold font-sans truncate" style={{ color: t.headText }}>
          {p.head}
        </span>
        <span className="block text-[10px] font-mono truncate" style={{ color: t.mutedText }}>
          {p.office}
        </span>
      </span>
      <span className="shrink-0 text-right max-w-[40%]">
        <span className="block text-[10px] font-mono font-bold truncate" style={{ color: t.headText }}>
          {p.place}
          {!c && ` · ${p.country}`}
        </span>
        <span className="block text-[9px] font-mono" style={{ color: t.mutedText }}>
          {since(p) || (p.region ? "subdivision" : "municipality")}
        </span>
      </span>
    </Row>
  );

  return (
    <div className="explorer flex flex-col rounded-2xl overflow-hidden w-full mb-6" style={{ background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}>
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-3 border-b" style={{ borderColor: t.gridLine, color: ACCENT }}>
        <MapPin size={12} weight="fill" aria-hidden />
        <h2 className="text-[11px] font-bold font-sans">The world's countries, towns and villages, and who leads them</h2>
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full" style={{ background: COUNTRY + "22", color: t.headText }}>
          {NATIONS.length} countries and territories
        </span>
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full" style={{ background: TOWN + "33", color: t.headText }}>
          {whole(PLACES_TOTAL)} towns and villages
        </span>
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full" style={{ background: ACCENT + "15" }}>
          {whole(HEADS.length)} heads verified
        </span>
      </div>

      {/* Search */}
      <div className="px-4 py-2.5 border-b flex items-center gap-2" style={{ borderColor: t.gridLine }}>
        <MagnifyingGlass size={13} style={{ color: t.mutedText }} aria-hidden />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search countries, places, heads and offices"
          placeholder={c ? `Search ${c.name}'s ${whole(c.places)} towns and villages, its regions and heads…` : "Search every country and every verified head; pick a country to search its towns and villages…"}
          className="flex-1 bg-transparent text-[11px] font-sans outline-none border-none"
          style={{ color: t.bodyText }}
        />
        {search && (
          <button type="button" onClick={() => setSearch("")} aria-label="Clear the search" className="cursor-pointer" style={{ color: t.mutedText }}>
            <X size={11} weight="bold" />
          </button>
        )}
      </div>

      <div className="explorer-panes flex flex-col md:flex-row md:h-[600px]">
        {/* The list: every country, or a country's places, or what a search finds */}
        <div className="explorer-list flex flex-col overflow-y-auto max-h-[360px] md:max-h-none md:h-full md:w-[42%] border-b md:border-b-0 md:border-r" style={{ borderColor: t.gridLine }}>
          {c && (
            <button
              type="button"
              onClick={() => {
                setCountry(null);
                setPicked(null);
                setSearch("");
                setRegion("");
                setKind("all");
              }}
              className="px-4 pt-3 text-left text-[10px] font-semibold font-sans cursor-pointer hover:opacity-70 transition-opacity"
              style={{ color: ACCENT }}
            >
              ← Every country
            </button>
          )}
          {!c && !q && (
            <>
              <div className="flex flex-wrap gap-1.5 px-4 pt-3" role="group" aria-label="Continent">
                {Object.entries(CONTINENTS)
                  .filter(([code]) => NATIONS.some((n) => n.continent === code))
                  .map(([code, name]) => {
                    const on = continent === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setContinent(on ? null : code)}
                        className="text-[10px] font-sans font-semibold px-2 py-1 rounded-full cursor-pointer transition-opacity hover:opacity-80"
                        style={{ background: on ? ACCENT + "22" : t.tile, border: `1px solid ${on ? ACCENT + "88" : t.gridLine}`, color: t.headText }}
                      >
                        {name} · {NATIONS.filter((n) => n.continent === code).length}
                      </button>
                    );
                  })}
              </div>
              <div className="px-4 pt-3 pb-1">
                <Label t={t}>
                  {continent ? `${CONTINENTS[continent]} · ${NATIONS.filter((n) => n.continent === continent).length} countries and territories` : `Every country and territory · ${NATIONS.length}`} · the number is its towns and villages
                </Label>
              </div>
              {NATIONS.filter((n) => !continent || n.continent === continent).map(nationRow)}
            </>
          )}
          {!c && q && (
            <>
              {foundNations.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <Label t={t}>Countries · {foundNations.length}</Label>
                </div>
              )}
              {foundNations.map(nationRow)}
              {foundHeads.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <Label t={t}>
                    Places with a verified head · {whole(foundHeads.length)}
                    {foundHeads.length > FOUND ? ` · the first ${FOUND} shown` : ""}
                  </Label>
                </div>
              )}
              {foundHeads.slice(0, FOUND).map(headRow)}
              {foundNations.length + foundHeads.length === 0 && <Empty t={t}>No country or verified head matches. A town or village is found by picking its country first.</Empty>}
            </>
          )}
          {c && (
            <>
              {subdivisions.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <Label t={t}>States, provinces and other subdivisions with a verified head · {subdivisions.length}</Label>
                </div>
              )}
              {subdivisions.slice(0, q ? FOUND : SHOWN).map(headRow)}

              {file.data && (
                <div className="flex flex-wrap gap-2 px-4 pt-3">
                  <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label={`A state or province of ${c.name}`} className="flex-1 min-w-0 text-[11px] font-sans rounded-lg px-2 py-1.5 cursor-pointer" style={{ background: t.tile, border: `1px solid ${region ? ACCENT + "88" : t.gridLine}`, color: t.headText }}>
                    <option value="">Every state and province · {regionsOf.length}</option>
                    {regionsOf.map(([name, n]) => (
                      <option key={name} value={name}>
                        {name} · {whole(n)}
                      </option>
                    ))}
                  </select>
                  <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="A kind of place" className="flex-1 min-w-0 text-[11px] font-sans rounded-lg px-2 py-1.5 cursor-pointer" style={{ background: t.tile, border: `1px solid ${kind !== "all" ? ACCENT + "88" : t.gridLine}`, color: t.headText }}>
                    {KIND_FILTERS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="px-4 pt-3 pb-1">
                <Label t={t}>
                  Towns and villages{region ? ` of ${region}` : ""} · {file.data ? whole(towns.length) : "…"}
                  {file.data && towns.length > (narrowed ? FOUND : SHOWN) ? ` · the ${narrowed ? FOUND : SHOWN} largest shown${narrowed ? "" : "; narrow or search to find the rest"}` : ""}
                </Label>
              </div>
              {!c.code && <Empty t={t}>GeoNames files {c.name}'s places under another country's code, so none are listed here.</Empty>}
              {c.code && !file.data && <Empty t={t}>{file.failed ? `${c.name}'s towns and villages could not be loaded. Try again in a moment.` : `Loading ${c.name}'s ${whole(c.places)} towns and villages…`}</Empty>}
              {towns.slice(0, narrowed ? FOUND : SHOWN).map((p) => {
                const h = headOf.get(p[6]);
                const on = !!picked && "geo" in picked && picked.geo === p[6];
                return (
                  <Row key={p[6]} t={t} selected={on} color={h ? ACCENT : TOWN} onClick={() => setPicked({ geo: p[6] })}>
                    <span className="w-1.5 h-6 rounded-full shrink-0" style={{ background: h ? ACCENT : TOWN }} aria-hidden />
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold font-sans truncate" style={{ color: t.headText }}>
                        {p[0]}
                      </span>
                      <span className="block text-[10px] font-mono truncate" style={{ color: t.mutedText }}>
                        {[file.data!.districts[p[7]], file.data!.regions[p[4]], p[5] <= 6 ? PLACE_KINDS[p[5]] : ""].filter(Boolean).join(" · ") || "Populated place"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right max-w-[44%]">
                      <span className="block text-[10px] font-mono font-bold truncate" style={{ color: h ? ACCENT : t.headText }}>
                        {h ? h.head : p[3] ? whole(p[3]) : "—"}
                      </span>
                      <span className="block text-[9px] font-mono truncate" style={{ color: t.mutedText }}>
                        {h ? h.office : p[3] ? "people" : "no population given"}
                      </span>
                    </span>
                  </Row>
                );
              })}
              {file.data && towns.length === 0 && subdivisions.length + others.length === 0 && <Empty t={t}>{narrowed ? `Nothing in ${c.name} matches.` : `GeoNames lists no place of more than 500 people in ${c.name}.`}</Empty>}

              {others.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <Label t={t}>
                    Other places with a verified head · {whole(others.length)}
                    {others.length > (q ? FOUND : SHOWN) ? ` · the first ${q ? FOUND : SHOWN} shown` : ""}
                  </Label>
                </div>
              )}
              {others.slice(0, q ? FOUND : SHOWN).map(headRow)}
            </>
          )}
        </div>

        {/* The map and what is picked */}
        <div className="explorer-detail flex-1 overflow-y-auto p-4 flex flex-col gap-3 md:h-full">
          <Block>
            <div className="relative rounded-xl overflow-hidden" style={{ background: t.tile, border: `1px solid ${t.gridLine}` }}>
              {/* Closer and further, at the map's corner: the outline map's round buttons, as asked. The wheel and a drag still move it. */}
              <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                <button type="button" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={view.k <= ZOOM_MIN} aria-label="Draw the map of places further out" title="Further out" className="w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default">
                  <MagnifyingGlassMinus size={13} aria-hidden />
                </button>
                <button type="button" onClick={() => zoomBy(ZOOM_STEP)} disabled={view.k >= ZOOM_MAX} aria-label="Draw the map of places closer" title="Closer" className="w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default">
                  <MagnifyingGlassPlus size={13} aria-hidden />
                </button>
                {view.k > 1 && (
                  <button type="button" onClick={() => setView(WHOLE)} aria-label="Reset the zoom of the map of places" title="Back to the whole map" className="px-2.5 h-7 rounded-full border border-border bg-background/70 text-[10px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                    Reset · {view.k.toFixed(1)}×
                  </button>
                )}
              </div>
              <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" aria-hidden>
                <path d={land} fill={t.isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.07)"} stroke={t.isLight ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.32)"} strokeWidth={0.5} />
                {innerPath && <path d={innerPath} fill="none" stroke={t.isLight ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.28)"} strokeWidth={0.4} strokeDasharray="2 2" />}
                <path d={borders} fill="none" stroke={t.isLight ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.5)"} strokeWidth={0.6} strokeLinejoin="round" />
              </svg>
              <canvas ref={canvas} width={W * 2} height={H * 2} className="absolute inset-0 w-full h-full" aria-hidden />
              <svg
                viewBox={`0 0 ${W} ${H}`}
                ref={overlay}
                className="absolute inset-0 w-full h-full"
                style={{ cursor: view.k > 1 ? "grab" : "default", touchAction: view.k > 1 ? "none" : "pan-y" }}
                role="img"
                onPointerDown={(e) => {
                  drag.current = { x: e.clientX, y: e.clientY, moved: false };
                }}
                onPointerMove={onMove}
                onPointerLeave={() => {
                  drag.current = null;
                }}
                onClickCapture={(e) => {
                  // The click a drag ends with is not a click on the place it ends over.
                  if (drag.current?.moved) e.stopPropagation();
                  drag.current = null;
                }}
                onClick={nearest}
                aria-label={
                  c
                    ? `${c.name}: its ${whole(c.places)} towns and villages, each a point where it is, and the ${c.confirmed} places with a verified head.`
                    : `The world: the ${whole(PLACES_WORLD.count)} places of ${whole(PLACES_WORLD.atLeast)} people or more, and the ${whole(HEADS.length)} places with a verified head.`
                }
              >
                {dots.map(({ p, x, y }) => (
                  <circle key={p.id} cx={x} cy={y} r={p.region ? (c ? 3 : 1.6) : c ? 2 : 1} fill={p.region ? REGION : ACCENT} fillOpacity={0.9} onClick={() => pickHead(p)} className="cursor-pointer">
                    <title>{`${p.place}: ${p.head}, ${p.office}`}</title>
                  </circle>
                ))}
                {spot && <circle cx={spot[0]} cy={spot[1]} r={6} fill="none" stroke={t.headText} strokeWidth={2} pointerEvents="none" />}
              </svg>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-sans" style={{ color: t.mutedText }}>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5" style={{ background: TOWN }} aria-hidden />
                {c ? "A town or village" : `A place of ${whole(PLACES_WORLD.atLeast)} people or more`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: ACCENT }} aria-hidden />A place with a verified head
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: REGION }} aria-hidden />A state or province with one
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3" style={{ borderTop: `1.5px solid ${t.isLight ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.5)"}` }} aria-hidden />A border between countries
              </span>
              {innerPath && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-3" style={{ borderTop: `1.5px dashed ${t.isLight ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.35)"}` }} aria-hidden />
                  Between its states and provinces
                </span>
              )}
              <span>{c ? `${c.name}, drawn to its places · click a point for the place` : "Equal Earth projection · pick a country for all of its towns and villages"}</span>
            </p>
          </Block>

          {pickedTown || pickedHead ? (
            <Block>
              <div className="min-w-0">
                <p className="text-[9px] font-mono uppercase tracking-widest" style={{ color: pickedHead?.region ? REGION : pickedHead ? ACCENT : TOWN }}>
                  {pickedHead?.region ? `Subdivision · ${pickedHead.region}` : pickedTown ? PLACE_KINDS[pickedTown[5]] : "Municipality"}
                </p>
                <p className="text-sm font-bold font-sans leading-tight mt-0.5" style={{ color: t.headText }}>
                  {pickedTown ? pickedTown[0] : pickedHead!.place}
                </p>
                <p className="text-[11px] font-sans" style={{ color: t.mutedText }}>
                  {[pickedTown && file.data ? file.data.districts[pickedTown[7]] : "", pickedTown && file.data ? file.data.regions[pickedTown[4]] : "", NATION[pickedHead?.country ?? c?.key ?? ""]?.name ?? c?.name].filter(Boolean).join(", ")}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Kpi
                  t={t}
                  label="People"
                  value={pickedTown ? (pickedTown[3] ? whole(pickedTown[3]) : "not given") : pickedHead!.pop > 0 ? whole(pickedHead!.pop) : "not recorded"}
                  color={t.headText}
                  sub={pickedTown ? "as GeoNames gives it" : "as Wikidata records it"}
                />
                <Kpi t={t} label="Head" value={pickedHead ? pickedHead.head : "none verified"} color={pickedHead ? ACCENT : t.mutedText} sub={pickedHead ? `${pickedHead.office}${pickedHead.since ? ` · since ${pickedHead.since}` : ""}` : "no three records agree on one"} />
              </div>
              {!pickedHead && (
                <p className="text-[10px] font-sans leading-snug" style={{ color: t.mutedText }}>
                  GeoNames says where {pickedTown![0]} is and how many live there, not who leads it. No head is shown because none passed the check - Wikidata either records none for it
                  or its records do not agree - and none is guessed.
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {pickedTown && (
                  <a href={`https://www.geonames.org/${pickedTown[6]}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans hover:opacity-70 transition-opacity" style={{ color: ACCENT }}>
                    Its GeoNames record <ArrowSquareOut size={11} aria-hidden />
                  </a>
                )}
                {pickedHead && (
                  <>
                    <a href={wiki(pickedHead.article)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans hover:opacity-70 transition-opacity" style={{ color: ACCENT }}>
                      The place's Wikipedia article <ArrowSquareOut size={11} aria-hidden />
                    </a>
                    <a href={`https://www.wikidata.org/wiki/${pickedHead.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans hover:opacity-70 transition-opacity" style={{ color: ACCENT }}>
                      Its Wikidata record <ArrowSquareOut size={11} aria-hidden />
                    </a>
                  </>
                )}
              </div>
              {(() => {
                const name = pickedTown ? pickedTown[0] : pickedHead!.place;
                // The country the place is in, as the site's own country data has it: only what that data cites a source for.
                const land = countriesData.find((x) => x.code === (pickedHead?.country ?? c?.code));
                const said = land
                  ? ([
                      ["Languages spoken", land.sources?.spokenLanguages ? land.spokenLanguages : undefined],
                      ["Religions", land.sources?.religions ? land.religions : undefined],
                    ] as const).filter(([, v]) => v?.length)
                  : [];
                return (
                  <>
                    <Label t={t}>About {name} · its history, people and culture</Label>
                    <PlacePanel key={pickedTown ? pickedTown[6] : pickedHead!.id} geonames={pickedTown ? pickedTown[6] : pickedHead!.geo} title={pickedHead?.article} name={name} />
                    {land && said.length > 0 && (
                      <>
                        <Label t={t}>In {land.name}, the country it is in</Label>
                        <div className="flex flex-col">
                          {said.map(([label, values]) => (
                            <div key={label} className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                              <span className="text-[10px] font-mono shrink-0" style={{ color: t.mutedText }}>
                                {label}
                              </span>
                              <span className="text-[11px] font-sans font-semibold text-right min-w-0" style={{ color: t.headText }}>
                                {values!.join(", ")}
                              </span>
                            </div>
                          ))}
                        </div>
                        <SourceLink sources={[land.sources?.spokenLanguages, land.sources?.religions].filter((s): s is { label: string; url: string } => !!s)} />
                      </>
                    )}
                  </>
                );
              })()}
            </Block>
          ) : c ? (
            <>
              {c.lines.length > 0 && (
                <Block>
                  <Label t={t}>{c.name} · the country's own heads</Label>
                  <div className="flex flex-col">
                    {c.lines.map((l, i) => (
                      <div key={i} className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                        <span className="text-[11px] font-sans font-semibold min-w-0" style={{ color: t.headText }}>
                          {l.said}
                        </span>
                        <span className="text-[9px] font-mono shrink-0 text-right" style={{ color: l.executive ? COUNTRY : t.mutedText }}>
                          {ROLE[l.role]}
                          {l.executive ? " · executive" : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </Block>
              )}
              {TERRITORY_HEADS[c.code] && (
                <Block>
                  <Label t={t}>{c.name} · the territory's head</Label>
                  <div className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                    <span className="text-[11px] font-sans font-semibold min-w-0" style={{ color: t.headText }}>
                      {TERRITORY_HEADS[c.code][0]} – {TERRITORY_HEADS[c.code][1]}
                    </span>
                    <span className="text-[9px] font-mono shrink-0 text-right" style={{ color: ACCENT }}>
                      three records agree{TERRITORY_HEADS[c.code][2] ? ` · since ${TERRITORY_HEADS[c.code][2]}` : ""}
                    </span>
                  </div>
                </Block>
              )}
              {(LEGISLATURE_PRESIDENTS[c.key] || REGIONAL_ASSEMBLIES[c.key]) && (
                <Block>
                  <Label t={t}>{c.name} · who presides over the legislature</Label>
                  <div className="flex flex-col">
                    {(LEGISLATURE_PRESIDENTS[c.key] ?? []).map(([assembly, title, name, party], i) => (
                      <div key={i} className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                        <span className="text-[11px] font-sans font-semibold min-w-0" style={{ color: t.headText }}>
                          {title} of the {assembly} – {name}
                        </span>
                        <span className="text-[9px] font-mono shrink-0 text-right" style={{ color: t.mutedText }}>
                          {party}
                        </span>
                      </div>
                    ))}
                    {(REGIONAL_ASSEMBLIES[c.key] ?? []).map(([place, assembly, title, name], i) => (
                      <div key={`r${i}`} className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                        <span className="text-[11px] font-sans min-w-0" style={{ color: t.headText }}>
                          {place}: {title} of the {assembly} – {name}
                        </span>
                        <span className="text-[9px] font-mono shrink-0 text-right" style={{ color: t.mutedText }}>
                          regional assembly
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] font-sans leading-snug" style={{ color: t.mutedText }}>
                    From Wikipedia's list of current presidents of legislatures, each kept only where the assembly's own article names the same person; a chamber not here did not
                    pass that check.
                  </p>
                </Block>
              )}
              <Block>
                <Label t={t}>{c.name} · towns, villages and their heads</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Kpi t={t} label="Towns and villages" value={whole(c.places)} color={t.headText} sub="in GeoNames" />
                  <Kpi t={t} label="Heads verified" value={whole(c.confirmed)} color={ACCENT} sub="three records agree" />
                  <Kpi t={t} label="Heads recorded" value={whole(c.recorded)} color={t.headText} sub="by Wikidata, unchecked" />
                  <Kpi t={t} label="States and provinces" value={file.data ? whole(regionsOf.length) : "…"} color={REGION} sub={`${whole(heads.filter((p) => p.region).length)} with a verified head`} />
                </div>
              </Block>
            </>
          ) : (
            <Block>
              <Label t={t}>The world</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Kpi t={t} label="Countries" value={String(NATIONS.length)} color={COUNTRY} sub={`${STATES.length} states, ${TERRITORIES.length} territories`} />
                <Kpi t={t} label="Towns and villages" value={whole(PLACES_TOTAL)} color={t.headText} sub="in GeoNames" />
                <Kpi t={t} label="Heads verified" value={whole(HEADS.length)} color={ACCENT} sub={`of ${whole(SRC.recorded)} recorded`} />
                <Kpi t={t} label="Drawn here" value={whole(PLACES_WORLD.count)} color={t.headText} sub={`places of ${whole(PLACES_WORLD.atLeast)}+ people`} />
              </div>
              <Label t={t}>What this covers, level by level</Label>
              <div className="flex flex-col">
                {(
                  [
                    ["Continents", `${Object.keys(CONTINENTS).filter((k) => NATIONS.some((n) => n.continent === k)).length}, to narrow the countries by`, "all"],
                    ["Countries", `${STATES.length} states, each with its head of state and of government`, "all"],
                    ["Territories", `${TERRITORIES.length} listed with their towns; a head for ${Object.keys(TERRITORY_HEADS).length}, where three records agree`, "part"],
                    ["Legislatures", `${whole(SRC.chambersConfirmed)} presiding officers of ${whole(SRC.chambersRead)} listed, in ${Object.keys(LEGISLATURE_PRESIDENTS).length} countries and territories`, "part"],
                    ["States and provinces", `${whole(PLACES_LEVELS.regions)} named; a head verified for ${whole(HEADS.filter((h) => h.region).length)}`, "part"],
                    ["Counties and districts", `${whole(PLACES_LEVELS.districts)} named, each town listed under its own; no heads`, "names"],
                    ["Towns and villages", `${whole(PLACES_TOTAL)} of more than 500 people or the seat of a division; a head verified for ${whole(HEADS.filter((h) => !h.region).length)}`, "part"],
                    ["Hamlets under 500 people", "not in GeoNames' cut unless the seat of a division", "none"],
                    ["Members of parliaments and councils", "no open register of them for the world; none shown", "none"],
                  ] as const
                ).map(([level, said, how]) => (
                  <div key={level} className="flex items-baseline justify-between gap-3 py-1.5" style={{ borderBottom: `1px solid ${t.gridLine}` }}>
                    <span className="text-[11px] font-sans font-semibold shrink-0" style={{ color: t.headText }}>
                      {level}
                    </span>
                    <span className="text-[10px] font-sans text-right min-w-0" style={{ color: how === "none" ? t.mutedText : t.bodyText }}>
                      {said}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] font-sans leading-snug" style={{ color: t.mutedText }}>
                Not listed at all: Antarctica, Bouvet Island, Heard Island and the US Minor Outlying Islands, where GeoNames records no settlement. Abkhazia, Northern Cyprus, the
                Sahrawi Republic, Somaliland, South Ossetia and Transnistria have their heads here, and their towns under Georgia, Cyprus, Western Sahara, Somalia and Moldova, where
                GeoNames files them.
              </p>
            </Block>
          )}

          <p className="text-[10px] font-sans leading-snug" style={{ color: t.mutedText }}>
            The towns and villages are GeoNames' own cut of the world: every populated place of more than 500 people and every seat of an administrative division, in every
            country and territory; a smaller hamlet that is the seat of nothing is not in it. GeoNames does not say who leads a place, and no register of the world's
            municipalities does. A head is shown only where three records name the same living person, with no end date - the place's Wikidata record, the records of everyone
            holding the office, and the infobox of the place's English Wikipedia article; {whole(HEADS.length)} places pass, of {whole(SRC.recorded)} Wikidata records a head
            for, and every other place says that none is verified. A country's own heads are as Wikipedia's list of current heads of state and government gives them.
            {SRC.check &&
              ` Where the site holds its own list to check against, the rule named the same person for ${SRC.check.governors.agree} of ${SRC.check.governors.checked} US governors and ${SRC.check.mayors.agree} of ${SRC.check.mayors.checked} mayors of the largest US cities.`}{" "}
            Records can still be out of date together after an election: open the place's article before relying on a name. Read on {SRC.retrieved}.
          </p>
          <SourceLink sources={[PLACES_SOURCE.geonames, SRC.list, SRC.chambers, SRC.wikidata, COMMONS_FLAGS, SRC.wikipedia]} />
          <GoButton color={ACCENT} onClick={() => navigate("/dashboard/world-leaders")}>
            Each national leader's profile is on the World Leaders page
          </GoButton>
        </div>
      </div>

      <div className="px-4 py-2.5 border-t" style={{ borderColor: t.gridLine }}>
        <span className="text-[10px] font-mono" style={{ color: t.mutedText }}>
          {c
            ? `${c.name}: ${whole(c.places)} towns and villages · ${whole(c.confirmed)} heads verified of ${whole(c.recorded)} recorded`
            : q
              ? `${foundNations.length} countries and ${whole(foundHeads.length)} verified heads found`
              : `${NATIONS.length} countries and territories · ${whole(PLACES_TOTAL)} towns and villages · ${whole(HEADS.length)} heads verified`}{" "}
          · GeoNames to {PLACES_SOURCE.updated} · read on {SRC.retrieved}
        </span>
      </div>
    </div>
  );
}

/* Kept from redrawing when the page around it does - it takes nothing from the page, and draws tens of thousands of places:
   redrawn at every step of a pan of the World Maps page's map, it made that map stutter. */
export default memo(RepresentativesExplorer);
