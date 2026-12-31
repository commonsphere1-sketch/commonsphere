/**
 * The world's continents as pieces that fit together: static/geo/regions.json, for the Dashboard's map of the regions
 * (src/components/RegionsMap.tsx), which puts the world together, takes it apart and sets one continent beside its neighbours.
 *
 * Run: node build-region-map.cjs    - no network; after a change to a country's continent, to world-atlas or to the UN's cities.
 *
 * Every outline is Natural Earth's 1:50m (world-atlas), the tracing the site's other maps use, drawn once on one projection
 * (Equal Earth) and set to one grid, so that two neighbours hold the very same line and the pieces meet when they are together.
 *
 *   which continent   the one the site files the country under (countriesData), so that Russia is whole and in Europe;
 *   overseas parts    France's, the Netherlands' and Norway's are drawn as the places the site has them as - French Guiana,
 *                     Martinique, Svalbard - on the continent each is in: the file has them in one shape with the country, and
 *                     Europe pulled away would leave a hole in South America;
 *   one piece         a continent the 180th meridian cuts - Oceania, and North America at the Aleutians - is carried on past
 *                     it, so that it is not in two halves at the two edges of the map;
 *   cities            the largest of each continent by the United Nations' count for 2025 (unCities);
 *   countries         each continent's in a round, so that one drawn out on its own has the one before it and the one after it
 *                     at its sides: the shortest way through them all that keeps to shared borders where it can, worked out
 *                     here (`ring`), with whether each has a border with the next (`by`), as the outlines have it. Those with
 *                     an outline of their own (static/geo/admin1) are in it, on the map above or too small for it.
 */
const fs = require("fs");
const path = require("path");
const { feature, neighbors } = require("topojson-client");

const at = (p) => path.join(__dirname, p);
const read = (p) => fs.readFileSync(at(p), "utf8");
/** The continents in the order they lie round the world: each beside the one before it and the one after, the last beside the first. */
const RING = ["Africa", "Europe", "Asia", "Oceania", "North America", "South America"];
const CITIES = 40;

// ── The site's countries, and the names the map has them under ───────────────
/* As the site itself puts them together: the written ones and the territories added after them. */
const bundled = require("esbuild").buildSync({ entryPoints: [at("src/data/countriesData.ts")], bundle: true, format: "cjs", platform: "node", write: false, logLevel: "silent" });
const mod = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(mod, mod.exports, require);
const SITE = new Map(mod.exports.countriesData.map((c) => [c.code, { id: c.id, name: c.name, continent: c.continent }]));
if (SITE.size < 240) throw new Error(`countriesData.ts: only ${SITE.size} countries read`);
const aliases = Object.fromEntries([...read("src/data/mapJoin.ts").matchAll(/^\s*(?:"([^"]+)"|([A-Za-z]+)):\s*"([^"]+)",$/gm)].map((m) => [m[1] ?? m[2], m[3]]));
const norm = (s) => s.toLowerCase().replace(/[‘’']/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
const byName = new Map([...SITE].map(([code, v]) => [norm(v.name), code]));
/** Ground the map sets apart that is no country of the site's: drawn with the continent it lies on, under the map's name for it. */
const SET_APART = { "N. Cyprus": SITE.get("CY").continent, Somaliland: "Africa", "Siachen Glacier": "Asia", "Indian Ocean Ter.": "Oceania", "Ashmore and Cartier Is.": "Oceania" };
/** The parts of three countries of Europe that the site has as places of their own, by where they are. */
const OVERSEAS = {
  FR: (lon, lat) => (lon < -58 ? (lat > 15.5 ? "GP" : "MQ") : lon < -45 ? "GF" : lat < -18 ? "RE" : lat < 0 ? "YT" : null),
  NL: (lon) => (lon < -45 ? "BQ" : null),
  NO: (lon, lat) => (lat > 74 || lon < 0 ? "SJ" : null),
};

// ── Drawing ──────────────────────────────────────────────────────────────────
/** The window of longitude each continent is carried over in one piece, and the box it is framed on: its far small islands are drawn but do not set its size. */
const REACH = {
  Africa: { from: -60, frame: [-20, -36, 58, 38] },
  Europe: { from: -60, frame: [-26, 34, 191, 82] },
  Asia: { from: -30, frame: [25, -12, 150, 56] },
  Oceania: { from: 60, frame: [110, -48, 212, 16] },
  "North America": { from: -195, frame: [-170, 7, -10, 84] },
  "South America": { from: -140, frame: [-93, -57, -33, 13] },
};
/** Where a continent's name is set on it: on its broadest land. */
const NAME_AT = { Africa: [19, 6], Europe: [55, 60], Asia: [92, 33], Oceania: [134, -25], "North America": [-101, 46], "South America": [-58, -11] };
/** The meridian the world map is centred on: so that its edge falls in the Bering Strait, and Russia is whole. */
const MIDDLE = 11;
const UNITS = 10000 / (2 * Math.PI);
let raw;
const px = (lon, lat) => {
  const [x, y] = raw(((lon - MIDDLE) * Math.PI) / 180, (lat * Math.PI) / 180);
  return [Math.round((x * UNITS) / 2) * 2, Math.round((-y * UNITS) / 2) * 2];
};
/** A ring whose longitudes run on past 180 rather than jump. */
const unrolled = (ring) => {
  let add = 0;
  return ring.map(([lon, lat], i) => {
    if (i) { const d = lon - ring[i - 1][0]; if (d > 180) add -= 360; else if (d < -180) add += 360; }
    return [lon + add, lat];
  });
};
const middleOf = (ring) => { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
const areaOf = (pts) => { let a = 0; for (let i = 1; i < pts.length; i++) a += pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]; return a / 2; };
/** As few characters as say it: the first point, then each step from the last. */
const dOf = (pts) => {
  let s = `M${pts[0][0]} ${pts[0][1]}`, first = true;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]];
    s += `${first ? "l" : x < 0 ? "" : " "}${x}${y < 0 ? "" : " "}${y}`;
    first = false;
  }
  return `${s}z`;
};

/** The way round a set of points that is about as short as can be, a step between two that touch counting for less: from the nearest-next way, then with every crossing taken out and every one moved to where it fits best. */
const roundOf = (pts, touch) => {
  const n = pts.length;
  if (n < 4) return pts.map((_, i) => i);
  const cost = pts.map((a, i) => pts.map((b, j) => Math.hypot(a[0] - b[0], a[1] - b[1]) * (touch(i, j) ? 0.35 : 1)));
  const long = (t) => t.reduce((sum, x, i) => sum + cost[x][t[(i + 1) % n]], 0);
  let best = null;
  for (let start = 0; start < n; start++) {
    let t = [start];
    const left = new Set(pts.map((_, i) => i).filter((i) => i !== start));
    while (left.size) { const from = t[t.length - 1]; const to = [...left].sort((a, b) => cost[from][a] - cost[from][b] || a - b)[0]; t.push(to); left.delete(to); }
    for (let better = true; better; ) {
      better = false;
      for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
        const [a, b, c, d] = [t[(i + n - 1) % n], t[i], t[j], t[(j + 1) % n]];
        if (a === c || b === d) continue;
        if (cost[a][c] + cost[b][d] < cost[a][b] + cost[c][d] - 1e-9) { t = [...t.slice(0, i), ...t.slice(i, j + 1).reverse(), ...t.slice(j + 1)]; better = true; }
      }
      for (let i = 0; i < n; i++) {
        const x = t[i], rest = t.filter((y) => y !== x), was = long(t);
        let to = null;
        for (let j = 0; j < n - 1; j++) { const u = [...rest.slice(0, j + 1), x, ...rest.slice(j + 1)]; const l = long(u); if (l < was - 1e-9 && (!to || l < to.l)) to = { u, l }; }
        if (to) { t = to.u; better = true; }
      }
    }
    if (!best || long(t) < best.l - 1e-9) best = { t, l: long(t) };
  }
  return best.t;
};

(async () => {
  ({ geoEqualEarthRaw: raw } = await import("d3-geo"));
  const topo = require("world-atlas/countries-50m.json");
  const regions = Object.fromEntries(RING.map((r) => [r, { lands: new Map(), box: [1e9, 1e9, -1e9, -1e9], frame: [1e9, 1e9, -1e9, -1e9] }]));
  const grow = (b, pts) => { for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } };
  const left = [];
  /* Who has a border with whom: by the lines two outlines share. */
  const touching = new Set();
  const codeAt = topo.objects.countries.geometries.map((g) => byName.get(norm(aliases[g.properties.name] ?? g.properties.name)) ?? null);
  neighbors(topo.objects.countries.geometries).forEach((list, i) => {
    for (const j of list) {
      let [a, b] = [codeAt[i], codeAt[j]];
      if (!a || !b) continue;
      // France's borders in South America are French Guiana's.
      if (a === "FR" && SITE.get(b).continent === "South America") a = "GF";
      if (b === "FR" && SITE.get(a).continent === "South America") b = "GF";
      touching.add(`${a}|${b}`);
    }
  });
  for (const f of feature(topo, topo.objects.countries).features) {
    const name = f.properties.name;
    if (name === "Antarctica" || !f.geometry) continue;
    const code = byName.get(norm(aliases[name] ?? name)) ?? null;
    const home = code ? SITE.get(code).continent : SET_APART[name];
    if (!home || !regions[home]) { left.push(`${name} (${home ?? "no continent"})`); continue; }
    for (const poly of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) {
      let rings = poly.map(unrolled);
      const [lon, lat] = middleOf(rings[0]);
      const own = OVERSEAS[code]?.(lon, lat) ?? code;
      const where = own === code ? home : SITE.get(own).continent;
      const { from, frame } = REACH[where];
      let by = 0;
      while (lon + by < from) by += 360;
      while (lon + by >= from + 360) by -= 360;
      rings = rings.map((r) => { const d = by + 360 * Math.round((lon - middleOf(r)[0]) / 360); return r.map(([x, y]) => [x + d, y]); });
      const region = regions[where];
      const drawn = rings.map((r) => r.map(([x, y]) => px(x, y)).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]));
      const key = own ?? name;
      if (!region.lands.has(key)) region.lands.set(key, { code: own, name: own ? SITE.get(own).name : name, id: own ? SITE.get(own).id : null, d: "", best: 0, a: null });
      const land = region.lands.get(key);
      // An island smaller than the grid is still there: a point, which the map marks.
      const outer = drawn[0].length > 3 ? drawn[0] : null;
      if (outer) land.d += drawn.filter((r) => r.length > 3).map(dOf).join("");
      const pts = outer ?? [px(...middleOf(rings[0]))];
      const b = [1e9, 1e9, -1e9, -1e9];
      grow(b, pts);
      grow(region.box, pts);
      const [mx, my] = [lon + by, lat];
      if (mx >= frame[0] && mx <= frame[2] && my >= frame[1] && my <= frame[3]) {
        // Of a piece that runs past the frame only what is inside it counts.
        grow(region.frame, rings[0].filter(([x, y]) => x >= frame[0] && x <= frame[2] && y >= frame[1] && y <= frame[3]).map(([x, y]) => px(x, y)));
      }
      // Its name goes on the middle of its largest piece.
      const size = outer ? Math.abs(areaOf(outer)) : 0;
      if (!land.a || size > land.best) {
        let c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
        if (size > 0) { let cx = 0, cy = 0, s = 0; for (let i = 1; i < outer.length; i++) { const k = outer[i - 1][0] * outer[i][1] - outer[i][0] * outer[i - 1][1]; s += k; cx += (outer[i - 1][0] + outer[i][0]) * k; cy += (outer[i - 1][1] + outer[i][1]) * k; } if (s) c = [cx / (3 * s), cy / (3 * s)]; }
        land.best = size;
        land.a = [Math.round(c[0]), Math.round(c[1]), b[2] - b[0], b[3] - b[1]];
      }
    }
  }

  // ── Cities ─────────────────────────────────────────────────────────────────
  const cities = [...read("src/data/unCities.ts").matchAll(/^\s*(\["[A-Z]{2}",.*\]),?$/gm)].map((m) => JSON.parse(m[1]));
  if (cities.length < 5000) throw new Error(`unCities.ts: only ${cities.length} cities read`);
  const alone = [];
  const out = RING.map((name) => {
    const r = regions[name];
    const lands = [...r.lands.values()].sort((a, b) => b.best - a.best).map(({ code, name: n, id, d, a }) => ({ n, ...(code ? { c: code, id } : {}), d, a }));
    const top = cities.filter((c) => c[3] !== null && c[4] !== null && SITE.get(c[0])?.continent === name).slice(0, CITIES).map((c) => {
      let lon = c[4];
      while (lon < REACH[name].from) lon += 360;
      while (lon >= REACH[name].from + 360) lon -= 360;
      return { n: c[2], c: c[0], u: c[1], p: c[8], at: px(lon, c[3]) };
    });
    // The countries drawn on their own, and the way round them.
    const own = [...SITE].filter(([, v]) => v.continent === name).flatMap(([code]) => {
      const file = at(`static/geo/admin1/${code}.json`);
      if (!fs.existsSync(file)) { alone.push(SITE.get(code).name); return []; }
      const on = r.lands.get(code);
      if (on) return [{ code, at: [on.a[0], on.a[1]] }];
      const [w, s, e, n] = JSON.parse(fs.readFileSync(file, "utf8")).bbox;
      let lon = (w + e) / 2;
      while (lon < REACH[name].from) lon += 360;
      return [{ code, at: px(lon, (s + n) / 2) }];
    });
    const touch = (i, j) => touching.has(`${own[i].code}|${own[j].code}`);
    const round = roundOf(own.map((x) => x.at), touch);
    const by = round.map((x, i) => (touch(x, round[(i + 1) % round.length]) ? 1 : 0)).join("");
    return { name, box: r.box, frame: r.frame, at: px(...NAME_AT[name]), lands, cities: top, ring: round.map((i) => own[i].code), by };
  });
  const file = at("static/geo/regions.json");
  fs.writeFileSync(file, JSON.stringify({ regions: out }));
  for (const r of out) console.log(r.name.padEnd(14), String(r.lands.length).padStart(3), "lands,", r.lands.filter((l) => !l.d).length, "as points only · box", r.box.join(" "), "· frame", r.frame.join(" "), "· largest city", r.cities[0].n, r.cities[0].p);
  for (const r of out) console.log(`${r.name}, round: ${r.ring.map((c, i) => c + (r.by[i] === "1" ? "–" : " ")).join("")}`);
  console.log("With no outline of their own, so not drawn out alone:", alone.join(", ") || "none");
  if (left.length) console.log("Left out:", left.join(", "));
  const drawnCodes = new Set(out.flatMap((r) => r.lands.map((l) => l.c)));
  console.log("Countries of the site not on this map:", [...SITE].filter(([c]) => !drawnCodes.has(c)).map(([, v]) => v.name).join(", ") || "none");
  console.log(`static/geo/regions.json: ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${(require("zlib").gzipSync(fs.readFileSync(file)).length / 1024).toFixed(0)} KB on the wire`);
})();
