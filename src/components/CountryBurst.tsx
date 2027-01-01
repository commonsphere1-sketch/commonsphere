/**
 * The world as a burst, on the Dashboard as asked: a globe that turns, with a ray standing out of every country and territory
 * the site covers, as long as its figure - so that a condition is seen everywhere at once, and the places it is unlike the
 * rest in stand out from it.
 *
 * A ray's length is its figure from zero, on one scale for all of them: the longest is the highest there is. The rings are
 * that scale, true at the globe's edge; a ray that points at the reader looks shorter than it is, which is why every figure
 * is in the list beside it too. A place nobody publishes the figure for has a dot and no ray. The colours are the
 * continents', as on the site's maps.
 *
 * The figures, their years and their publishers are the Compare page's (lib/compareMeasures); where each place is,
 * data/countryPoints. Only measures that cannot be below zero are here: a ray cannot be shorter than nothing.
 *
 * The Worldview page's map turns into it at a press, as asked (WorldviewMap): there it stands inside the map's own card
 * (`inMap`), the place pressed is the place the page is about, and what the page says of it stands where the list was.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementType, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Baby, BookOpen, Coins, CurrencyDollar, Drop, GlobeHemisphereWest, HandCoins, HandGrabbing, Heart, Hourglass, Leaf, MagnifyingGlass, Megaphone, Pause, Play, ShieldCheck, Users, UsersThree, WifiHigh, Wind, X } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { COUNTRY_POINTS } from "../data/countryPoints";
import { useTokens } from "../lib/cardTokens";
import { MEASURES, type Fig, type Measure } from "../lib/compareMeasures";
import { headlineMark } from "../lib/headlineMarks";
import { buildCountryRows } from "../lib/rankRows";
import { still } from "../lib/useSideways";
import { ChipLine } from "./ChipLine";
import { FloatingTip } from "./FloatingTip";
import { CategoryMark } from "./NewsCustomize";
import { SourceLink } from "./SourceLink";

/** What the rays can stand for, each with its icon in the colour the Compare page gives its category. */
const SHOWN: { id: string; icon: ElementType; color: string }[] = [
  { id: "lifeExpectancy", icon: Heart, color: "#ec4899" },
  { id: "gdpPerCapita", icon: CurrencyDollar, color: "#a855f7" },
  { id: "extremePoverty", icon: HandCoins, color: "#f43f5e" },
  { id: "childDeaths", icon: Baby, color: "#ec4899" },
  { id: "schoolingYears", icon: BookOpen, color: "#eab308" },
  { id: "homicide", icon: ShieldCheck, color: "#a9713f" },
  { id: "civil", icon: Megaphone, color: "#f97316" },
  { id: "parliamentFemale", icon: UsersThree, color: "#f43f5e" },
  { id: "pm25", icon: Wind, color: "#10b981" },
  { id: "renewables", icon: Leaf, color: "#10b981" },
  { id: "safeWater", icon: Drop, color: "#14b8a6" },
  { id: "internetPct", icon: WifiHigh, color: "#14b8a6" },
  { id: "medianAge", icon: Hourglass, color: "#84cc16" },
  { id: "population", icon: Users, color: "#84cc16" },
  { id: "gdpTotal", icon: Coins, color: "#a855f7" },
];
const MEASURE = new Map(MEASURES.map((m) => [m.id, m]));
const CHIPS = SHOWN.filter((s) => MEASURE.has(s.id)).map(({ id, icon: Icon, color }) => ({
  k: id,
  label: MEASURE.get(id)!.label,
  icon: <Icon size={12} weight="fill" style={{ color }} aria-hidden />,
}));
/** What a measure is, without what is said of the US states, which are not here. */
const aboutOf = (m: Measure) => m.about.split(/(?<=\.)\s+/).filter((s) => !/US state/.test(s)).join(" ");

/** The longest ray, in the globe's own radius. */
const REACH = 0.62;
const DEG = Math.PI / 180;

type Spot = { c: string; id: string; name: string; continent: string; lon: number; lat: number; empty: boolean };
const SPOTS: Spot[] = countriesData.flatMap((c) => {
  const at = COUNTRY_POINTS[c.code];
  return at ? [{ c: c.code, id: c.id, name: c.name, continent: c.continent as string, lon: at[0], lat: at[1], empty: !!c.uninhabited }] : [];
});
const INDEX = new Map(SPOTS.map((s, i) => [s.c, i]));
const ROWS = new Map(buildCountryRows().map((r) => [r.id, r]));
/** The continents with somewhere anybody lives, in the order the site's maps go round them. */
const SCOPES = ["Africa", "Europe", "Asia", "Oceania", "North America", "South America"].filter((c) => SPOTS.some((s) => s.continent === c));

/* ── The land ── */

type Ring = [number, number][];
type Piece = { rings: Ring[]; spot: number };
/** The outlines as points on a ball of one across, x, y and z in turn: turning them is then a few sums each, sixty times a second. */
type LandDrawn = { byContinent: { continent: string; rings: Float32Array[] }[]; pieces: Piece[] };
const onBall = (ring: Ring) => {
  const at = new Float32Array(ring.length * 3);
  ring.forEach(([lon, lat], i) => at.set([Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG)], i * 3));
  return at;
};
/** Whether a place is in a ring, both as longitude and latitude on the flat: the rings do not cross the map's edge. */
const within = ([x, y]: [number, number], ring: Ring) => {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) is = !is;
  }
  return is;
};
let LAND: Promise<LandDrawn> | null = null;
/** Natural Earth's countries, each piece of land given to the place that stands on it: French Guiana is not Europe. */
const loadLand = () =>
  (LAND ??= import("world-atlas/countries-110m.json").then((m) => {
    const topo = (m.default ?? m) as unknown as Topology;
    const list = (feature(topo, topo.objects.countries as never) as unknown as { features: { geometry: { type: string; coordinates: unknown } }[] }).features;
    const pieces: Piece[] = [];
    for (const f of list) {
      const polygons = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
      const own = polygons.map((rings) => SPOTS.findIndex((s) => within([s.lon, s.lat], rings[0])));
      const first = own.find((i) => i >= 0) ?? -1;
      polygons.forEach((rings, i) => pieces.push({ rings, spot: own[i] >= 0 ? own[i] : first }));
    }
    const names = [...new Set(pieces.map((p) => SPOTS[p.spot]?.continent ?? ""))];
    return {
      pieces,
      byContinent: names.map((continent) => ({
        continent,
        rings: pieces.filter((p) => (SPOTS[p.spot]?.continent ?? "") === continent).flatMap((p) => p.rings.map(onBall)),
      })),
    };
  }).catch((e) => {
    LAND = null; // asked for again the next time the globe is drawn
    throw e;
  }));

/* ── Small helps ── */

/** "#rrggbb" or "rgb(r, g, b)" as "r, g, b". */
const partsOf = (c: string) => (c.startsWith("#") ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(", ") : c.replace(/^rgba?\(|\)$/g, ""));
const out = (x: number) => 1 - (1 - x) ** 4;
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const turned = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
/** Two round steps up to the highest figure, or near it: the largest round number that goes into it twice, and its double. */
const stepsTo = (max: number) => {
  const half = max / 2;
  const ten = 10 ** Math.floor(Math.log10(half));
  const step = [8, 6, 5, 4, 3, 2, 1].map((k) => k * ten).find((s) => s <= half) ?? half;
  return [step, step * 2];
};
const nth = (n: number) => `${n.toLocaleString("en-US")}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const flagOf = (c: string) => `https://flagcdn.com/w40/${c.toLowerCase()}.png`;

const ROUND = "w-7 h-7 rounded-full border border-border bg-background/70 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors";
const GROW = 1100;
const SPREAD = 600;
const SWING = 900;
/** One press of an arrow turns it this far, in degrees, and takes this long. */
const NUDGE = 30;
const NUDGED = 450;
/** How far the reader can tip it: to look straight down on either Pole. */
const TIP = 89;
/** A key held down turns it this many degrees a second. */
const HELD = 80;
/** The arrow keys, and the number pad laid out as they are, its corners going both ways at once: how far east and how far north. */
const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  Numpad4: [-1, 0], Numpad6: [1, 0], Numpad8: [0, 1], Numpad2: [0, -1],
  Numpad7: [-1, 1], Numpad9: [1, 1], Numpad1: [-1, -1], Numpad3: [1, -1],
};
const TURNS = [
  { by: [-1, 0], says: "Turn it to see further west", icon: ArrowLeft },
  { by: [0, 1], says: "Turn it to see further north", icon: ArrowUp },
  { by: [0, -1], says: "Turn it to see further south", icon: ArrowDown },
  { by: [1, 0], says: "Turn it to see further east", icon: ArrowRight },
] as const;
/** Degrees the globe turns in a second. */
const PACE = 5;

export default function CountryBurst({ inMap }: { inMap?: { picked: string; onPick: (code: string) => void; /** What is told of the place picked, beside the globe. */ told: ReactNode } }) {
  const t = useTokens();
  const navigate = useNavigate();
  const [id, setId] = useState("lifeExpectancy");
  const [scope, setScope] = useState("all");
  const [kept, setKept] = useState<string | null>(null);
  const picked = inMap ? (INDEX.has(inMap.picked) ? inMap.picked : null) : kept;
  const setPicked = (c: string | null) => (inMap ? inMap.onPick(c ?? "") : setKept(c));
  const [over, setOver] = useState<{ c: string; left?: number; top?: number } | null>(null);
  const [turning, setTurning] = useState(() => !still());
  const [holding, setHolding] = useState(false);
  const [find, setFind] = useState("");
  const [land, setLand] = useState<LandDrawn | null>(null);
  const [size, setSize] = useState({ w: 0, wide: false });
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLDivElement>(null);

  /* ── The figures ── */

  const m = MEASURE.get(id)!;
  const { figs, order, rank, max, sources } = useMemo(() => {
    const figs: (Fig | null)[] = SPOTS.map((s) => {
      const row = ROWS.get(`country-${s.id}`);
      const f = row ? m.read(row) : null;
      return f && f.v >= 0 ? f : null;
    });
    const order = SPOTS.map((_, i) => i)
      .filter((i) => figs[i])
      .sort((a, b) => figs[b]!.v - figs[a]!.v || SPOTS[a].name.localeCompare(SPOTS[b].name));
    const rank = new Map<number, number>();
    order.forEach((i, n) => rank.set(i, n && figs[order[n - 1]]!.v === figs[i]!.v ? rank.get(order[n - 1])! : n + 1));
    const by = new Map(order.flatMap((i) => (figs[i]!.s ? [[figs[i]!.s!.url, figs[i]!.s!] as const] : [])));
    return { figs, order, rank, max: order.length ? figs[order[0]]!.v : 1, sources: [...by.values()] };
  }, [m]);
  const inScope = useCallback((i: number) => scope === "all" || SPOTS[i].continent === scope, [scope]);

  /* ── The room it has ── */

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const all = el.clientWidth;
      const wide = all >= 700;
      const w = wide ? all - Math.round(Math.min(320, all * 0.34)) - 20 : all;
      setSize((was) => (was.w === w && was.wide === wide ? was : { w, wide }));
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    return () => eye.disconnect();
  }, []);
  const W = size.w;
  const H = Math.round(size.wide ? Math.min(620, Math.max(420, W)) : Math.min(520, Math.max(300, W)));

  useEffect(() => {
    let off = false;
    loadLand().then((l) => !off && setLand(l), () => {}); // without the land the rays still stand where they should
    return () => {
      off = true;
    };
  }, []);

  /* ── Drawing it ── */

  /** Where the globe is turned to, and what is moving. Kept out of React: it changes sixty times a second. */
  const s = useRef({
    lon: -20,
    lat: 18,
    from: new Float32Array(SPOTS.length),
    to: new Float32Array(SPOTS.length),
    wait: new Float32Array(SPOTS.length),
    grew: -1,
    swing: null as null | { lon: number; lat: number; toLon: number; toLat: number; at: number; long: number },
    /** Let go while it was moving: it glides on, slower and slower. Degrees a millisecond. */
    glide: null as null | { lon: number; lat: number },
    /** A key is held: which way it goes. */
    push: null as null | readonly [number, number],
    /** When a sideways swipe on a touchpad last moved it. */
    swiped: 0,
    seen: false,
    inside: false,
    raf: 0,
    last: 0,
    drawn: [] as { i: number; bx: number; by: number; tx: number; ty: number; z: number }[],
  }).current;
  const colors = useMemo(() => new Map([...SCOPES, "Antarctica"].map((c) => [c, partsOf(t.ink(headlineMark(c).color))])), [t.isLight]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useRef({ W, H, m, figs, order, max, scope, picked, over: over?.c ?? null, land, light: t.isLight, colors, turning, holding });
  now.current = { W, H, m, figs, order, max, scope, picked, over: over?.c ?? null, land, light: t.isLight, colors, turning, holding };
  /** The site's typeface, as the canvas has it. */
  const face = useRef("");

  const lengthNow = useCallback(
    (i: number, time: number) => {
      if (s.grew < 0) return s.to[i];
      const x = Math.min(1, Math.max(0, (time - s.grew - s.wait[i]) / GROW));
      return s.from[i] + (s.to[i] - s.from[i]) * out(x);
    },
    [s],
  );

  const draw = useCallback(
    (time = performance.now()) => {
      const el = canvas.current;
      const { W, H, m, figs, order, max, scope, picked, over, land, light, colors } = now.current;
      const g = el?.getContext("2d");
      if (!el || !g || !W) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) {
        el.width = Math.round(W * dpr);
        el.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;
      const R = (Math.min(W, H) / 2 - 16) / (1 + REACH);
      const ink = light ? "15, 23, 42" : "241, 240, 255";
      const font = (face.current ||= getComputedStyle(el).fontFamily);

      // The scale: a ring for each round step, true for a ray at the globe's edge.
      g.lineWidth = 1;
      g.setLineDash([2, 5]);
      g.strokeStyle = `rgba(${ink}, ${light ? 0.22 : 0.2})`;
      const steps = stepsTo(max).map((v) => ({ v, r: R * (1 + (REACH * v) / max) }));
      for (const { r } of steps) {
        g.beginPath();
        g.arc(cx, cy, r, 0, 2 * Math.PI);
        g.stroke();
      }
      g.setLineDash([]);

      // Where every ray starts and ends.
      const sin0 = Math.sin(s.lat * DEG);
      const cos0 = Math.cos(s.lat * DEG);
      const rays = SPOTS.map((p, i) => {
        const d = (p.lon - s.lon) * DEG;
        const cosf = Math.cos(p.lat * DEG);
        const sinf = Math.sin(p.lat * DEG);
        const x = cosf * Math.sin(d);
        const y = cos0 * sinf - sin0 * cosf * Math.cos(d);
        const z = sin0 * sinf + cos0 * cosf * Math.cos(d);
        const far = 1 + REACH * lengthNow(i, time);
        return { i, bx: cx + R * x, by: cy - R * y, tx: cx + R * x * far, ty: cy - R * y * far, z };
      });
      s.drawn = rays;
      const one = over ?? picked;
      const strength = (continent: string) => (scope !== "all" && continent !== scope ? 0.08 : one ? 0.42 : 1);
      const dot = (x: number, y: number, r: number) => {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, 2 * Math.PI);
      };
      /* A continent's rays together, in five strokes: a soft edge of their colour, the rays in three lengths of it, brighter
         toward the end, and their tips. One by one they were a thousand, for every frame. */
      const byContinent = new Map<string, typeof rays>();
      for (const r of rays) {
        const p = SPOTS[r.i];
        if (p.c === one || !figs[r.i]) continue;
        const list = byContinent.get(p.continent);
        if (list) list.push(r);
        else byContinent.set(p.continent, [r]);
      }
      const PARTS = [
        [0, 0.36, 0.34],
        [0.36, 0.7, 0.62],
        [0.7, 1, 1],
      ];
      const burst = (list: typeof rays, c: string, a: number, wide: number, line: number, tip: number) => {
        g.lineCap = "round";
        g.beginPath();
        for (const r of list) {
          g.moveTo(r.bx, r.by);
          g.lineTo(r.tx, r.ty);
        }
        g.strokeStyle = `rgba(${c}, ${0.13 * a})`;
        g.lineWidth = wide;
        g.stroke();
        g.lineCap = "butt";
        g.lineWidth = line;
        for (const [from, to, bright] of PARTS) {
          g.beginPath();
          for (const r of list) {
            const [dx, dy] = [r.tx - r.bx, r.ty - r.by];
            g.moveTo(r.bx + dx * from, r.by + dy * from);
            g.lineTo(r.bx + dx * to, r.by + dy * to);
          }
          g.strokeStyle = `rgba(${c}, ${bright * a})`;
          g.stroke();
        }
        g.beginPath();
        for (const r of list) dot(r.tx, r.ty, tip);
        g.fillStyle = `rgba(${c}, ${a})`;
        g.fill();
      };
      const side = (back: boolean) => {
        for (const [continent, list] of byContinent) {
          const here = list.filter((r) => r.z < 0 === back);
          if (here.length) burst(here, colors.get(continent) ?? ink, strength(continent) * (back ? 0.4 : 1), 4.5, 1.35, 1.9);
        }
      };

      // Those behind the globe show only past its edge: it is drawn over them.
      side(true);
      const mine = one ? rays.find((r) => SPOTS[r.i].c === one) : undefined;
      const lit = () => {
        const c = colors.get(SPOTS[mine!.i].continent) ?? ink;
        if (figs[mine!.i]) burst([mine!], c, mine!.z < 0 ? 0.6 : 1, 9, 2.6, 4.5);
        g.beginPath();
        dot(mine!.tx, mine!.ty, 4.5);
        g.strokeStyle = `rgba(${ink}, 0.95)`;
        g.lineWidth = 1.5;
        g.stroke();
      };
      if (mine && mine.z < 0 && figs[mine.i]) lit();
      const ball = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      ball.addColorStop(0, light ? "#ffffff" : "#26262a");
      ball.addColorStop(1, light ? "#ebe8e2" : "#0c0c0e");
      g.fillStyle = ball;
      g.beginPath();
      g.arc(cx, cy, R, 0, 2 * Math.PI);
      g.fill();
      if (land) {
        const sinl = Math.sin(s.lon * DEG);
        const cosl = Math.cos(s.lon * DEG);
        const edges = new Path2D();
        for (const l of land.byContinent) {
          g.beginPath();
          for (const ring of l.rings) {
            // All of it round the back: not drawn. A part of it: the points behind are brought to the globe's edge.
            let front = false;
            const at: number[] = [];
            const seen: boolean[] = [];
            for (let k = 0; k < ring.length; k += 3) {
              const out = ring[k] * cosl + ring[k + 1] * sinl;
              let x = ring[k + 1] * cosl - ring[k] * sinl;
              let y = cos0 * ring[k + 2] - sin0 * out;
              const near = sin0 * ring[k + 2] + cos0 * out >= 0;
              if (near) front = true;
              else {
                const far = Math.hypot(x, y) || 1;
                x /= far;
                y /= far;
              }
              at.push(cx + R * x, cy - R * y);
              seen.push(near);
            }
            if (!front) continue;
            g.moveTo(at[0], at[1]);
            edges.moveTo(at[0], at[1]);
            for (let k = 1; k < seen.length; k++) {
              g.lineTo(at[k * 2], at[k * 2 + 1]);
              if (seen[k] && seen[k - 1]) edges.lineTo(at[k * 2], at[k * 2 + 1]);
              else edges.moveTo(at[k * 2], at[k * 2 + 1]);
            }
          }
          g.fillStyle = `rgba(${colors.get(l.continent) ?? ink}, ${(light ? 0.16 : 0.2) * (scope === "all" || scope === l.continent ? 1 : 0.35)})`;
          g.fill("evenodd");
        }
        g.strokeStyle = `rgba(${ink}, ${light ? 0.24 : 0.22})`;
        g.lineWidth = 0.6;
        g.stroke(edges);
      }
      g.strokeStyle = `rgba(${ink}, ${light ? 0.3 : 0.34})`;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(cx, cy, R, 0, 2 * Math.PI);
      g.stroke();
      // Those without a figure, a dot each; then the rays on this side.
      g.beginPath();
      for (const r of rays) if (!figs[r.i] && r.z >= 0 && (scope === "all" || SPOTS[r.i].continent === scope)) dot(r.bx, r.by, 1.4);
      g.fillStyle = `rgba(${ink}, ${one ? 0.25 : 0.42})`;
      g.fill();
      side(false);
      if (mine && mine.z >= 0) lit();

      // What the rings stand for, and the names of the longest rays in sight, each where it covers no other.
      const taken: [number, number, number, number][] = [];
      const halo = light ? "rgba(255, 255, 255, 0.94)" : "rgba(12, 12, 14, 0.94)";
      const write = (text: string, x: number, y: number, align: CanvasTextAlign, size: number, weight: number, a: number, must = false) => {
        g.font = `${weight} ${size}px ${font}`;
        const w = g.measureText(text).width;
        let left = align === "left" ? x : align === "right" ? x - w : x - w / 2;
        left = Math.max(4, Math.min(W - w - 4, left));
        const b: [number, number, number, number] = [left - 3, y - size * 0.7, left + w + 3, y + size * 0.7];
        if (b[1] < 0 || b[3] > H) return;
        if (!must && taken.some((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) return;
        taken.push(b);
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.lineJoin = "round";
        g.lineWidth = 4;
        g.strokeStyle = halo;
        g.strokeText(text, left, y);
        g.fillStyle = `rgba(${ink}, ${a})`;
        g.fillText(text, left, y);
      };
      const at = new Map(rays.map((r) => [r.i, r]));
      const name = (i: number, must: boolean) => {
        const r = at.get(i)!;
        const past = Math.hypot(r.tx - cx, r.ty - cy) > R + 3;
        if (!must && (r.z < -0.15 || !past)) return;
        if (r.z < 0 && !past) return;
        const right = r.tx >= cx;
        const f = figs[i];
        write(f ? `${SPOTS[i].name} ${m.show(f.v)}` : SPOTS[i].name, r.tx + (right ? 8 : -8), r.ty, right ? "left" : "right", must ? 12 : 10.5, must ? 700 : 600, must ? 1 : 0.86, must);
      };
      if (one && INDEX.has(one)) name(INDEX.get(one)!, true);
      steps.forEach(({ v, r }) => write(m.show(v), cx, cy - r, "center", 9.5, 500, 0.66));
      const longest = order.filter((i) => scope === "all" || SPOTS[i].continent === scope);
      for (const i of longest.slice(0, 7)) if (SPOTS[i].c !== one) name(i, false);
    },
    [lengthNow, s],
  );

  /** Goes on drawing for as long as something moves. */
  const run = useCallback(() => {
    if (s.raf) return;
    const step = (time: number) => {
      s.raf = 0;
      // Only turning by itself, it is drawn every other time: at its pace the steps are too small to see.
      if (s.last && time - s.last < 30 && !s.swing && !s.glide && !s.push && s.grew < 0) {
        s.raf = requestAnimationFrame(step);
        return;
      }
      const { turning, holding, picked } = now.current;
      const gone = Math.min(60, s.last ? time - s.last : 16);
      s.last = time;
      if (s.grew >= 0 && time - s.grew > GROW + SPREAD) s.grew = -1;
      if (s.swing) {
        const x = Math.min(1, (time - s.swing.at) / s.swing.long);
        s.lon = s.swing.lon + (s.swing.toLon - s.swing.lon) * inOut(x);
        s.lat = s.swing.lat + (s.swing.toLat - s.swing.lat) * inOut(x);
        if (x === 1) s.swing = null;
      }
      if (s.push) {
        s.lon = turned(s.lon + (s.push[0] * HELD * gone) / 1000);
        s.lat = Math.max(-TIP, Math.min(TIP, s.lat + (s.push[1] * HELD * gone) / 1000));
      }
      if (s.glide) {
        s.lon = turned(s.lon + s.glide.lon * gone);
        s.lat = Math.max(-TIP, Math.min(TIP, s.lat + s.glide.lat * gone));
        const less = Math.exp(-gone / 380);
        s.glide = Math.hypot(s.glide.lon, s.glide.lat) * less < 0.003 ? null : { lon: s.glide.lon * less, lat: s.glide.lat * less };
      }
      const goes = turning && !holding && !picked && !s.inside && !s.swing && !s.glide && !s.push;
      if (goes) s.lon = turned(s.lon + (PACE * gone) / 1000);
      draw(time);
      if (s.seen && (goes || s.swing || s.glide || s.push || s.grew >= 0)) s.raf = requestAnimationFrame(step);
      else s.last = 0;
    };
    s.raf = requestAnimationFrame(step);
  }, [draw, s]);

  // New figures: every ray goes from the length it has to the one it is to have, those in the middle first, so that they burst outwards.
  useEffect(() => {
    const time = performance.now();
    const held = s.from.map((_, i) => (s.seen ? lengthNow(i, time) : 0));
    const sin0 = Math.sin(s.lat * DEG);
    const cos0 = Math.cos(s.lat * DEG);
    SPOTS.forEach((p, i) => {
      s.from[i] = held[i];
      s.to[i] = figs[i] ? figs[i]!.v / (max || 1) : 0;
      const near = sin0 * Math.sin(p.lat * DEG) + cos0 * Math.cos(p.lat * DEG) * Math.cos((p.lon - s.lon) * DEG);
      s.wait[i] = (Math.acos(Math.max(-1, Math.min(1, near))) / Math.PI) * SPREAD;
    });
    if (!s.seen) return; // the first burst waits until the globe is on the screen
    s.grew = still() || document.hidden ? -1 : time;
    draw();
    run();
  }, [figs, max, draw, run, lengthNow, s]);

  // On the screen, and off it: nothing is drawn that nobody sees.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const eye = new IntersectionObserver(
      ([e]) => {
        const first = e.isIntersecting && !s.seen && s.from.every((v) => v === 0);
        s.seen = e.isIntersecting;
        if (!s.seen) return;
        if (first) s.grew = still() || document.hidden ? -1 : performance.now();
        draw();
        run();
      },
      { threshold: 0.15 },
    );
    eye.observe(el);
    return () => {
      eye.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [draw, run, s]);

  useEffect(() => {
    draw();
    run();
  }, [W, H, scope, picked, over, land, t.isLight, turning, holding, draw, run]);

  /* ── Turning it ── */

  const swingTo = useCallback(
    (lon: number, lat: number, long = SWING) => {
      s.glide = null;
      const to = { toLon: s.lon + turned(lon - s.lon), toLat: Math.max(-TIP, Math.min(TIP, lat)) };
      if (still() || document.hidden) {
        s.lon = turned(to.toLon);
        s.lat = to.toLat;
        s.swing = null;
      } else s.swing = { lon: s.lon, lat: s.lat, ...to, at: performance.now(), long };
      draw();
      run();
    },
    [draw, run, s],
  );
  /** Turned a step by an arrow, on the screen or on the keyboard: one press after another adds up. Turned by the reader, it stays where they leave it. */
  const nudge = (lon: number, lat: number) => {
    setTurning(false);
    swingTo((s.swing?.toLon ?? s.lon) + lon * NUDGE, (s.swing?.toLat ?? s.lat) + lat * NUDGE, NUDGED);
  };
  const turnedTo = useRef<string | null>(null);
  const pick = useCallback(
    (c: string | null, listed = false) => {
      turnedTo.current = c;
      setPicked(c);
      setOver(null);
      if (!c) return;
      const p = SPOTS[INDEX.get(c)!];
      // Toward the side it is nearer to, not to the middle: a ray that points at the reader cannot be seen for its length.
      const side = turned(p.lon - s.lon) < 0 ? -1 : 1;
      swingTo(p.lon - side * 54, p.lat * 0.4);
      const row = list.current?.querySelector<HTMLElement>(`[data-c="${c}"]`);
      if (row && list.current && !listed) list.current.scrollTop = row.offsetTop - list.current.clientHeight / 2;
    },
    [s, swingTo, inMap], // eslint-disable-line react-hooks/exhaustive-deps
  );
  /**
   * A place pressed: it is picked, or let go of if it was; pressed twice, its window opens, as asked. The second press is
   * known by where it is on the screen, not by what is under it: after the first the globe turns and the list moves. Two
   * that come slower than that are two presses, unless the reader's own computer counts them as one double press.
   */
  type Kept = { c: string; x: number; y: number; at: number };
  const pressed = useRef<Kept | null>(null);
  const slow = useRef<Kept | null>(null);
  type Pressed = { clientX: number; clientY: number; timeStamp: number };
  const by = (e: Pressed, was: Kept | null) => !!was && Math.hypot(e.clientX - was.x, e.clientY - was.y) <= 24;
  const openPlace = (c: string) => navigate(`/dashboard/countries?open=${encodeURIComponent(SPOTS[INDEX.get(c)!].id)}`);
  const again = (e: Pressed) => {
    const was = pressed.current;
    pressed.current = null;
    slow.current = null;
    if (!was || !by(e, was)) return false;
    if (e.timeStamp - was.at > 500) {
      slow.current = was;
      return false;
    }
    openPlace(was.c);
    return true;
  };
  const doubled = (e: Pressed) => {
    const was = slow.current;
    slow.current = null;
    if (was && by(e, was)) openPlace(was.c);
  };
  const pressOn = (c: string | null, e: Pressed, how: { listed?: boolean; key?: boolean } = {}) => {
    if (!how.key && again(e)) return;
    if (c && !how.key) pressed.current = { c, x: e.clientX, y: e.clientY, at: e.timeStamp };
    pick(c === picked ? null : c, how.listed);
  };
  const pickScope = (c: string) => {
    setScope(c);
    setFind("");
    if (picked && c !== "all" && SPOTS[INDEX.get(picked)!].continent !== c) setPicked(null);
    if (list.current) list.current.scrollTop = 0;
    if (c === "all") return;
    // To the middle of the continent's places, on the ball.
    let [x, y, z] = [0, 0, 0];
    for (const p of SPOTS) {
      if (p.continent !== c) continue;
      x += Math.cos(p.lat * DEG) * Math.cos(p.lon * DEG);
      y += Math.cos(p.lat * DEG) * Math.sin(p.lon * DEG);
      z += Math.sin(p.lat * DEG);
    }
    swingTo(Math.atan2(y, x) / DEG, Math.atan2(z, Math.hypot(x, y)) / DEG);
  };

  // Opened over a place already picked on the map, it stands turned to it; one found by the page's search, it turns to.
  const opened = useRef(false);
  useEffect(() => {
    const first = !opened.current;
    opened.current = true;
    if (!picked || picked === turnedTo.current) {
      turnedTo.current = picked;
      return;
    }
    turnedTo.current = picked;
    const p = SPOTS[INDEX.get(picked)!];
    if (!first) return swingTo(p.lon - 54, p.lat * 0.4);
    s.lon = turned(p.lon - 54);
    s.lat = p.lat * 0.4;
    draw();
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps

  // The keyboard turns it while the pointer is over it, or once it has been pressed or tabbed to; anywhere else the keys do what they always do.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const el = canvas.current;
    const to = e.target as HTMLElement | null;
    if (!el || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (!s.inside && document.activeElement !== el)) return;
    if (to?.closest?.("input, textarea, select, [contenteditable], [role=listbox], [role=dialog]")) return;
    const by = KEYS[e.code] ?? KEYS[e.key];
    if (by) {
      if (e.repeat) {
        s.swing = null;
        s.push = by;
        run();
      } else nudge(by[0], by[1]);
    } else if (e.key === "Escape" && picked) pick(null);
    else return;
    e.preventDefault();
  };
  // Two fingers moved sideways on a touchpad turn it, and tip it too once they have begun; up and down, they scroll the page as ever.
  const onWheel = useRef<(e: WheelEvent) => void>(() => {});
  onWheel.current = (e) => {
    const going = e.timeStamp - s.swiped < 220;
    if (e.ctrlKey || (!going && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
    e.preventDefault();
    s.swiped = e.timeStamp;
    s.swing = null;
    s.glide = null;
    setTurning(false);
    const unit = (e.deltaMode ? 16 : 1) / ((Math.min(W, H) / 2 - 16) / (1 + REACH)) / DEG;
    s.lon = turned(s.lon + e.deltaX * unit);
    s.lat = Math.max(-TIP, Math.min(TIP, s.lat - e.deltaY * unit));
    if (over) setOver(null);
    draw();
  };
  useEffect(() => {
    const el = canvas.current;
    const down = (e: KeyboardEvent) => onKey.current(e);
    const up = () => {
      s.push = null;
    };
    const wheel = (e: WheelEvent) => onWheel.current(e);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    el?.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
      el?.removeEventListener("wheel", wheel);
    };
  }, [s]);

  /** What is under the pointer: the nearest ray, or the country it is over. */
  const under = (e: { clientX: number; clientY: number }): { c: string; left: number; top: number } | null => {
    const r = canvas.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width;
    const y = ((e.clientY - r.top) * H) / r.height;
    const R = (Math.min(W, H) / 2 - 16) / (1 + REACH);
    const deep = Math.hypot(x - W / 2, y - H / 2) < R;
    let best: { i: number; d: number; left: number; top: number } | null = null;
    for (const q of s.drawn) {
      if (!inScope(q.i) || (q.z < 0 && (deep || !figs[q.i]))) continue;
      const [dx, dy] = [q.tx - q.bx, q.ty - q.by];
      const along = Math.max(0, Math.min(1, ((x - q.bx) * dx + (y - q.by) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.min(Math.hypot(x - q.bx - along * dx, y - q.by - along * dy), Math.hypot(x - q.tx, y - q.ty) - 3) + (q.z < 0 ? 2 : 0);
      if (d < 7 && (!best || d < best.d)) best = { i: q.i, d, left: q.tx, top: q.ty };
    }
    if (best) return { c: SPOTS[best.i].c, left: best.left, top: best.top };
    if (!deep || !now.current.land) return null;
    // The pointer's own longitude and latitude, the globe turned back.
    const [px, py] = [(x - W / 2) / R, (H / 2 - y) / R];
    const pz = Math.sqrt(Math.max(0, 1 - px * px - py * py));
    const [sin0, cos0] = [Math.sin(s.lat * DEG), Math.cos(s.lat * DEG)];
    const at: [number, number] = [turned(s.lon + Math.atan2(px, pz * cos0 - py * sin0) / DEG), Math.asin(Math.max(-1, Math.min(1, py * cos0 + pz * sin0))) / DEG];
    const p = now.current.land.pieces.find((q) => q.spot >= 0 && inScope(q.spot) && within(at, q.rings[0]));
    return p ? { c: SPOTS[p.spot].c, left: x, top: y } : null;
  };
  const press = useRef<{ x: number; y: number; lon: number; lat: number; moved: boolean; /** Where it was a moment ago, for how fast it is going when it is let go of. */ trail: { t: number; lon: number; lat: number }[] } | null>(null);

  /* ── What is said beside it ── */

  const said = over && over.left !== undefined ? INDEX.get(over.c)! : null;
  const lined = order.filter(inScope);
  const words = find.trim().toLowerCase();
  const rows = words ? SPOTS.map((_, i) => i).filter((i) => SPOTS[i].name.toLowerCase().includes(words) || SPOTS[i].c.toLowerCase() === words) : lined;
  const own = picked ? INDEX.get(picked)! : null;
  const missing = SPOTS.filter((p, i) => inScope(i) && !figs[i] && !p.empty).length;
  const colorOf = (i: number) => `rgb(${colors.get(SPOTS[i].continent) ?? "115, 115, 115"})`;
  const figureOf = (i: number) => (figs[i] ? m.show(figs[i]!.v) : SPOTS[i].empty ? "No residents" : "Not published");
  const marks = lined.length
    ? [
        ["Highest", lined[0]],
        ["Middle", lined[lined.length >> 1]],
        ["Lowest", lined[lined.length - 1]],
      ] as const
    : [];
  const place = scope === "all" ? "the world" : scope;

  return (
    <section
      {...(inMap ? { "aria-label": "The world as a starburst" } : { "aria-labelledby": "country-burst" })}
      onDoubleClick={doubled}
      className={inMap ? "p-4 min-w-0" : "rounded-2xl p-4 sm:p-5 min-w-0"}
      style={inMap ? undefined : { background: t.cardBg, border: t.cardBorder, boxShadow: t.cardShadow }}
    >
      {!inMap && <div className="flex items-end gap-3 flex-wrap mb-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="country-burst" className="text-base font-bold font-sans text-foreground">The world in one burst</h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">
            A ray for every country and territory, as long as its figure. Turn the globe with the mouse, a finger or the arrow keys, and press a ray for its place, or press it twice to open its window.
          </p>
        </div>
        <Link to="/dashboard/rankings" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          Compare them <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
      </div>}
      <div className="space-y-2">
        <ChipLine items={CHIPS} value={id} onPick={setId} label="What the rays stand for" noun="measures" />
        <ChipLine
          items={[{ k: "all", label: "Everywhere", icon: <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white bg-neutral-600" aria-hidden><GlobeHemisphereWest size={11} weight="fill" /></span> }, ...SCOPES.map((c) => ({ k: c, label: c, icon: <CategoryMark label={c} /> }))]}
          value={scope}
          onPick={pickScope}
          label="The rays' colours: the continent each country is in"
          noun="continents"
        />
      </div>

      <div ref={box} className={`mt-3 min-w-0 ${size.wide ? "flex gap-5" : ""}`}>
        <div data-tour={inMap ? undefined : "globe"} className="relative shrink-0 scroll-my-4" style={{ width: W || "100%", height: size.wide ? H : undefined }}>
          {/* A finger turns it any way at all where the page is beside it to scroll by; on a phone, where it fills the width, a finger moved up or down still scrolls the page, and one moved sideways turns it. */}
          <canvas
            ref={canvas}
            role="img"
            tabIndex={0}
            aria-label={`A globe with a ray for each of ${order.length} countries and territories: ${m.label}. Every figure is in the list beside it. The arrow keys and the number pad turn it.`}
            className="block w-full font-sans select-none rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
            style={{ height: H, touchAction: size.wide ? "pinch-zoom" : "pan-y", cursor: holding ? "grabbing" : over ? "pointer" : "grab" }}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") s.inside = true;
            }}
            onPointerLeave={() => {
              s.inside = false;
              if (!press.current) setOver(null);
              run();
            }}
            onPointerDown={(e) => {
              if (e.button) return;
              press.current = { x: e.clientX, y: e.clientY, lon: s.lon, lat: s.lat, moved: false, trail: [] };
              s.swing = null;
              s.glide = null;
            }}
            onPointerMove={(e) => {
              const p = press.current;
              if (!p) {
                if (e.pointerType !== "mouse") return;
                const u = under(e);
                if (u?.c !== over?.c) setOver(u);
                return;
              }
              const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
              if (!p.moved && Math.hypot(dx, dy) < 5) return;
              if (!p.moved) {
                p.moved = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setHolding(true);
                setTurning(false);
                setOver(null);
              }
              const R = (Math.min(W, H) / 2 - 16) / (1 + REACH);
              s.lon = turned(p.lon - dx / R / DEG);
              s.lat = Math.max(-TIP, Math.min(TIP, p.lat + dy / R / DEG));
              p.trail = [...p.trail.filter((q) => e.timeStamp - q.t < 90), { t: e.timeStamp, lon: s.lon, lat: s.lat }];
              draw();
            }}
            onPointerUp={(e) => {
              const p = press.current;
              press.current = null;
              setHolding(false);
              if (!p) return;
              if (p.moved) {
                const from = p.trail.find((q) => e.timeStamp - q.t < 90);
                const took = from ? e.timeStamp - from.t : 0;
                if (from && took > 12 && !still()) {
                  // However hard it is thrown, it goes round no more than about a third of the way.
                  const [lon, lat] = [turned(s.lon - from.lon) / took, (s.lat - from.lat) / took];
                  const k = Math.min(1, 0.3 / (Math.hypot(lon, lat) || 1));
                  s.glide = { lon: lon * k, lat: lat * k };
                }
                run();
                return;
              }
              pressOn(under(e)?.c ?? null, e);
            }}
            onPointerCancel={() => {
              press.current = null;
              setHolding(false);
            }}
          />
          {said !== null && !holding && (
            <FloatingTip left={over!.left} top={over!.top} shift="translate(-50%, calc(-100% - 14px))" className="modal-glass border rounded-lg px-2.5 py-1.5 shadow-lg">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold font-sans text-foreground whitespace-nowrap">
                <img src={flagOf(SPOTS[said].c)} alt="" width={16} height={11} className="rounded-[2px] shrink-0" />
                {SPOTS[said].name}
              </p>
              <p className="text-[11px] font-mono font-bold text-foreground whitespace-nowrap">{figureOf(said)}</p>
              {figs[said] && (
                <p className="text-[10px] font-sans text-muted-foreground whitespace-nowrap">
                  {nth(rank.get(said)!)} highest of {order.length}
                  {figs[said]!.y ? `, ${figs[said]!.y}` : ""}
                </p>
              )}
            </FloatingTip>
          )}
          <div className={size.wide ? "contents" : "flex items-center justify-between gap-2 mt-1"}>
            <p className={`flex items-center gap-1.5 text-[10px] font-sans text-muted-foreground pointer-events-none ${size.wide ? "absolute left-0 bottom-0 h-7" : ""}`}>
              <HandGrabbing size={13} aria-hidden /> Drag, swipe or use the arrows
            </p>
            <div className={`flex gap-1.5 ${size.wide ? "absolute right-0 bottom-0" : ""}`} role="group" aria-label="Turn the globe">
              {TURNS.map(({ by, says, icon: Icon }) => (
                <button key={says} type="button" onClick={() => nudge(by[0], by[1])} aria-label={says} title={says} className={ROUND}>
                  <Icon size={12} weight="bold" aria-hidden />
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  if (!turning && picked) pick(null); // it does not turn away from a place that is picked
                  setTurning(!turning);
                }} aria-label={turning ? "Stop the globe turning by itself" : "Let the globe turn by itself"} title={turning ? "Stop it turning by itself" : "Let it turn by itself"} className={ROUND}>
                {turning ? <Pause size={12} weight="fill" aria-hidden /> : <Play size={12} weight="fill" aria-hidden />}
              </button>
            </div>
          </div>
        </div>

        <div className={`min-w-0 flex-1 flex flex-col ${size.wide ? "" : "mt-3"}`} style={size.wide ? { height: H } : undefined}>
          <div
            className="mb-2.5"
            aria-live="polite"
            // The first press puts the place's card where its figure was: the second lands on whatever of the card is there.
            onClickCapture={(e) => again(e) && (e.preventDefault(), e.stopPropagation())}
          >
            {own === null ? (
              <>
                <h3 className="text-sm font-bold font-sans text-foreground leading-snug">{m.label}</h3>
                <p className="text-[11px] font-sans leading-snug text-muted-foreground">
                  {aboutOf(m)}
                  {m.good < 0 ? " The shorter ray is the better." : ""}
                </p>
                <div className="cs-figlines grid grid-cols-3 mt-2.5">
                  {marks.map(([k, i]) => (
                    <button key={k} type="button" onClick={(e) => pressOn(SPOTS[i].c, e, { key: !e.detail })} className="text-left min-w-0 cursor-pointer group" title={SPOTS[i].name}>
                      <span className="block text-[9px] font-mono uppercase tracking-wider text-muted-foreground">{k}</span>
                      <span className="block text-[12px] font-mono font-bold text-foreground leading-tight">{figureOf(i)}</span>
                      <span className="block text-[10px] font-sans text-muted-foreground truncate group-hover:underline underline-offset-2">{SPOTS[i].name}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2">
                  <img src={flagOf(SPOTS[own].c)} alt="" width={28} height={19} className="rounded-[3px] shrink-0 mt-0.5" style={{ border: t.cardBorder }} />
                  <h3 className="flex-1 min-w-0 text-sm font-bold font-sans text-foreground leading-snug">
                    <span style={{ borderBottom: `2px solid ${colorOf(own)}` }}>{SPOTS[own].name}</span>
                  </h3>
                  <button type="button" onClick={() => pick(null)} aria-label={`Let go of ${SPOTS[own].name}`} title="Back to all of them" className={ROUND}>
                    <X size={11} weight="bold" aria-hidden />
                  </button>
                </div>
                <p className="text-lg font-mono font-bold text-foreground leading-tight mt-2">{figureOf(own)}</p>
                <p className="text-[11px] font-sans leading-snug text-muted-foreground">
                  {m.label}
                  {figs[own] ? `, ${nth(rank.get(own)!)} highest of ${order.length}${figs[own]!.y ? `, ${figs[own]!.y}` : ""}` : ""}
                </p>
                <Link to={`/dashboard/countries?open=${encodeURIComponent(SPOTS[own].id)}`} className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
                  Open {SPOTS[own].name} <ArrowRight size={11} weight="bold" aria-hidden />
                </Link>
              </>
            )}
          </div>

          {inMap && own !== null ? (
            <div className={`-mx-3 border-t border-border overflow-y-auto overscroll-contain min-h-0 ${size.wide ? "flex-1" : "max-h-96"}`} role="region" tabIndex={0} aria-label={`${SPOTS[own].name}, as the map tells it`}
              // It takes the list's place at the first press on a row: the second still opens that row's window, and nothing that now lies under it.
              onClickCapture={(e) => {
                if (!again(e)) return;
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              {inMap.told}
            </div>
          ) : (
          <>
          <label className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-border w-full shrink-0">
            <MagnifyingGlass size={12} className="shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="text"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              aria-label="Find a country"
              placeholder="Find a country…"
              className="flex-1 min-w-0 bg-transparent text-[11px] font-sans outline-none border-none text-foreground placeholder:text-muted-foreground"
            />
            {find && (
              <button type="button" onClick={() => setFind("")} aria-label="Clear the search" className="cursor-pointer text-muted-foreground hover:text-foreground">
                <X size={11} weight="bold" />
              </button>
            )}
          </label>
          <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground mt-2.5 mb-1 shrink-0">
            {words ? `${rows.length} found` : `${rows.length} in ${place}, highest first`}
          </p>
          <div ref={list} className={`relative overflow-y-auto overscroll-contain min-h-0 ${size.wide ? "flex-1" : "max-h-64"}`}>
            {rows.map((i) => (
              <button
                key={SPOTS[i].c}
                type="button"
                data-c={SPOTS[i].c}
                aria-pressed={picked === SPOTS[i].c}
                onClick={(e) => pressOn(SPOTS[i].c, e, { listed: true, key: !e.detail })} // a press of the Enter key has no count of clicks
                onPointerEnter={(e) => e.pointerType === "mouse" && setOver({ c: SPOTS[i].c })}
                onPointerLeave={() => setOver(null)}
                className="w-full flex items-center gap-2 px-1.5 py-1 text-left cursor-pointer rounded-md hover:bg-foreground/5"
                style={{ background: picked === SPOTS[i].c ? `rgba(${partsOf(t.headText)}, 0.1)` : undefined }}
              >
                <span className="w-6 shrink-0 text-right text-[10px] font-mono text-muted-foreground">{rank.get(i) ?? ""}</span>
                <img src={flagOf(SPOTS[i].c)} alt="" width={18} height={12} loading="lazy" className="rounded-[2px] shrink-0" />
                <span className="flex-1 min-w-0 truncate pb-1 -mb-1 text-[11px] font-sans text-foreground">
                  <span style={{ borderBottom: `2px solid ${colorOf(i)}` }}>{SPOTS[i].name}</span>
                </span>
                <span className={`shrink-0 text-[11px] font-mono ${figs[i] ? "font-bold text-foreground" : "text-muted-foreground"}`}>{figureOf(i)}</span>
              </button>
            ))}
            {!rows.length && <p className="text-[11px] font-sans text-muted-foreground px-1.5 py-1">No country here is called “{find.trim()}”.</p>}
          </div>
          </>
          )}
        </div>
      </div>

      <p className="text-[10px] font-sans leading-snug text-muted-foreground mt-3">
        Every ray starts from zero, and all are on one scale: the longest is the highest figure there is. The rings are that scale at the globe's edge; a ray pointing towards you looks shorter than it is. Each figure is the latest its publisher gives, from 2016 on.
        {missing > 0 ? ` ${missing} in ${place} have none published and are a dot.` : ""} The ranks are this site's own count.
      </p>
      <SourceLink sources={[...sources, { label: "Natural Earth - country outlines, 1:110m, via world-atlas", url: "https://www.naturalearthdata.com/" }]} className="mt-1" />
    </section>
  );
}
