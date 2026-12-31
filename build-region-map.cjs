/**
 * The world's continents as pieces that fit together: static/geo/regions.json, for the World Maps page's map of the regions
 * (src/components/RegionsMap.tsx), which puts the world together, takes it apart and sets one continent beside its neighbours.
 *
 * And src/data/countryPoints.ts: the middle of each country's largest piece, for the Dashboard's globe with a ray for each
 * (src/components/CountryBurst.tsx).
 *
 * Run: node build-region-map.cjs    - no network; after a change to a country's continent, to world-atlas or to the UN's cities.
 *
 * Every outline is Natural Earth's 1:50m (world-atlas), the tracing the site's other maps use, drawn once on one projection
 * (Equal Earth) and set to one grid, so that two neighbours hold the very same line and the pieces meet when they are together.
 * North America is drawn about a meridian of its own (OWN_MIDDLE): at the far edge of the world's, Alaska was a thin slant.
 *
 *   which continent   the one the site files the country under (countriesData), so that Russia is whole and in Europe;
 *   overseas parts    France's, the Netherlands' and Norway's are drawn as the places the site has them as - French Guiana,
 *                     Martinique, Svalbard - on the continent each is in: the file has them in one shape with the country, and
 *                     Europe pulled away would leave a hole in South America;
 *   Antarctica        drawn twice, as asked: along the foot of the world, where one projection has every continent, and from
 *                     above the Pole (`pole`), which is how it looks when it is drawn out on its own or stands beside another;
 *   one piece         a continent the 180th meridian cuts - Oceania, and North America at the Aleutians - is carried on past
 *                     it, so that it is not in two halves at the two edges of the map;
 *   cities            the largest of each continent by the United Nations' count for 2025 (unCities);
 *   countries         each continent's that can be drawn out on its own (`own`): where it is, and which it has a border with
 *                     (`near`), on its own continent or another, as the outlines have it - so that one drawn out has its real
 *                     neighbours at its sides. Those with an outline of their own (static/geo/admin1) are in it, on the map
 *                     above or too small for it.
 */
const fs = require("fs");
const path = require("path");
const { feature, neighbors } = require("topojson-client");

const at = (p) => path.join(__dirname, p);
const read = (p) => fs.readFileSync(at(p), "utf8");
/** The continents in the order they lie round the world: each beside the one before it and the one after, the last beside the first. Antarctica is by the one nearest to it. */
const RING = ["Africa", "Europe", "Asia", "Oceania", "North America", "South America", "Antarctica"];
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
  Antarctica: { from: -169, frame: [-169, -90, 191, -60] },
};
/** Where a continent's name is set on it: on its broadest land. */
const NAME_AT = { Africa: [19, 6], Europe: [55, 60], Asia: [92, 33], Oceania: [134, -25], "North America": [-101, 46], "South America": [-58, -11], Antarctica: [70, -79] };
/** The meridian the world map is centred on: so that its edge falls in the Bering Strait, and Russia is whole. */
const MIDDLE = 11;
/**
 * A continent drawn about its own meridian, as an interrupted map draws it: the same projection, so that areas stay true to
 * the rest, but upright, where the edge of the world map leans everything over. It is set so that nothing moves at the one
 * latitude where it has a border with another - at Panama, where the two still meet.
 */
const OWN_MIDDLE = { "North America": { lon: -100, meets: 8.4 } };
const UNITS = 10000 / (2 * Math.PI);
let raw;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
/** The meridian a continent is drawn about, and how far along that is from the middle of the map. */
const about = (where) => {
  const own = OWN_MIDDLE[where];
  return own ? [own.lon, raw(rad(own.lon - MIDDLE), rad(own.meets))[0]] : [MIDDLE, 0];
};
const px = (lon, lat, where) => {
  const [middle, along] = about(where);
  const [x, y] = raw(rad(lon - middle), rad(lat));
  return [Math.round(((x + along) * UNITS) / 2) * 2, Math.round((-y * UNITS) / 2) * 2];
};
/** The longitude and latitude of a place on the map. */
const whereIs = ([x, y], where) => {
  const [middle, along] = about(where);
  const [l, f] = raw.invert(x / UNITS - along, -y / UNITS);
  return [((((deg(l) + middle + 180) % 360) + 360) % 360) - 180, deg(f)];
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

/** A shape's rings on a projection of its own, on the same grid as the rest. */
const ringsOn = (geoPath, projection, shape) => {
  const rings = [];
  geoPath(projection, { beginPath() {}, closePath() {}, arc() {}, moveTo: (x, y) => rings.push([[x, y]]), lineTo: (x, y) => rings[rings.length - 1].push([x, y]) })(shape);
  return rings.map((r) => {
    const on = r.map(([x, y]) => [Math.round(x / 2) * 2, Math.round(y / 2) * 2]).filter((q, i, all) => !i || q[0] !== all[i - 1][0] || q[1] !== all[i - 1][1]);
    const [a, z] = [on[0], on[on.length - 1]];
    return a[0] === z[0] && a[1] === z[1] ? on : [...on, a];
  });
};

(async () => {
  const { geoEqualEarthRaw, geoEqualEarth, geoAzimuthalEqualArea, geoPath } = await import("d3-geo");
  raw = geoEqualEarthRaw;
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
    // It lies round the Pole and across the map's edge, so it is not taken ring by ring with the rest, but cut there (below).
    if (name === "Antarctica") {
      const r = regions.Antarctica;
      const whole = ringsOn(geoPath, geoEqualEarth().rotate([-MIDDLE, 0]).scale(UNITS).translate([0, 0]).precision(0.5), f).filter((x) => x.length > 3);
      const b = [1e9, 1e9, -1e9, -1e9];
      for (const x of whole) grow(b, x);
      grow(r.box, whole.flat());
      grow(r.frame, whole.flat());
      r.lands.set("AQ", { code: "AQ", name: SITE.get("AQ").name, id: SITE.get("AQ").id, d: whole.map(dOf).join(""), best: 1e12, a: [...px(...NAME_AT.Antarctica), b[2] - b[0], b[3] - b[1]] });
      continue;
    }
    if (!f.geometry) continue;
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
      const drawn = rings.map((r) => r.map(([x, y]) => px(x, y, where)).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]));
      const key = own ?? name;
      if (!region.lands.has(key)) region.lands.set(key, { code: own, name: own ? SITE.get(own).name : name, id: own ? SITE.get(own).id : null, d: "", best: 0, a: null });
      const land = region.lands.get(key);
      // An island smaller than the grid is still there: a point, which the map marks.
      const outer = drawn[0].length > 3 ? drawn[0] : null;
      if (outer) land.d += drawn.filter((r) => r.length > 3).map(dOf).join("");
      const pts = outer ?? [px(...middleOf(rings[0]), where)];
      const b = [1e9, 1e9, -1e9, -1e9];
      grow(b, pts);
      grow(region.box, pts);
      const [mx, my] = [lon + by, lat];
      if (mx >= frame[0] && mx <= frame[2] && my >= frame[1] && my <= frame[3]) {
        // Of a piece that runs past the frame only what is inside it counts.
        grow(region.frame, rings[0].filter(([x, y]) => x >= frame[0] && x <= frame[2] && y >= frame[1] && y <= frame[3]).map(([x, y]) => px(x, y, where)));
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

  // ── Antarctica from above the Pole ──────────────────────────────────────────
  /* Greenwich at the top, as polar maps have it, and as large to the unit as the rest: the projection keeps areas. The continent
     alone: the islands filed with it lie so far off that they would be drawn among what stands beside it. */
  const polar = geoAzimuthalEqualArea().rotate([0, 90]).scale(UNITS).translate([0, 0]).precision(0.5);
  const pole = { box: [1e9, 1e9, -1e9, -1e9], frame: [1e9, 1e9, -1e9, -1e9], at: [0, 0], lands: [] };
  for (const land of [regions.Antarctica.lands.get("AQ")]) {
    const f = feature(topo, topo.objects.countries).features.find((x) => byName.get(norm(aliases[x.properties.name] ?? x.properties.name)) === land.code);
    const rings = ringsOn(geoPath, polar, f);
    const area = (x) => Math.abs(areaOf(x));
    const main = rings.reduce((a, x) => (area(x) > area(a) ? x : a));
    const b = [1e9, 1e9, -1e9, -1e9];
    grow(b, main);
    grow(pole.box, rings.flat());
    grow(pole.frame, rings.flat());
    pole.lands.push({ n: land.name, c: land.code, id: land.id, d: rings.filter((x) => x.length > 3).map(dOf).join(""), a: [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2), b[2] - b[0], b[3] - b[1]] });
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
      return { n: c[2], c: c[0], u: c[1], p: c[8], at: px(lon, c[3], name) };
    });
    // The countries drawn on their own.
    const own = [...SITE].filter(([, v]) => v.continent === name).flatMap(([code]) => {
      // Antarctica on its own is the continent, which is drawn already.
      if (code === "AQ") return [];
      const file = at(`static/geo/admin1/${code}.json`);
      if (!fs.existsSync(file)) { alone.push(SITE.get(code).name); return []; }
      const on = r.lands.get(code);
      if (on) return [{ code, at: [on.a[0], on.a[1]] }];
      const [w, s, e, n] = JSON.parse(fs.readFileSync(file, "utf8")).bbox;
      let lon = (w + e) / 2;
      while (lon < REACH[name].from) lon += 360;
      return [{ code, at: px(lon, (s + n) / 2, name) }];
    });
    return { name, box: r.box, frame: r.frame, at: px(...NAME_AT[name], name), lands, cities: top, own: own.map((x) => ({ c: x.code, at: x.at, near: [] })), ...(name === "Antarctica" ? { pole } : {}) };
  });
  const drawnOut = out.flatMap((r) => r.own);
  for (const x of drawnOut) x.near = drawnOut.filter((y) => y !== x && touching.has(`${x.c}|${y.c}`)).map((y) => y.c);
  const points = drawnOut.map((x) => {
    const [lon, lat] = whereIs(x.at, SITE.get(x.c).continent);
    return `  ${x.c}: [${lon.toFixed(1)}, ${lat.toFixed(1)}],`;
  });
  points.push("  AQ: [0, -90],"); // drawn from above the Pole on the regions' map; here it is the Pole itself
  points.sort();
  fs.writeFileSync(at("src/data/countryPoints.ts"), `// Generated by build-region-map.cjs - do not edit by hand. Outlines: Natural Earth (public domain).
/** Where each country and territory is: the longitude and latitude of the middle of its largest piece. */
export const COUNTRY_POINTS: Record<string, [lon: number, lat: number]> = {
${points.join("\n")}
};
`);
  const file = at("static/geo/regions.json");
  fs.writeFileSync(file, JSON.stringify({ regions: out }));
  for (const r of out) console.log(r.name.padEnd(14), String(r.lands.length).padStart(3), "lands,", r.lands.filter((l) => !l.d).length, "as points only · box", r.box.join(" "), "· frame", r.frame.join(" "), "· largest city", r.cities[0]?.n ?? "none", r.cities[0]?.p ?? "");
  for (const r of out) console.log(`${r.name}: ${r.own.length} to draw out, ${r.own.filter((x) => !x.near.length).length} with no land border. ${r.own.filter((x) => x.near.length).map((x) => `${x.c}(${x.near.join(" ")})`).join(" ")}`);
  console.log("With no outline of their own, so not drawn out alone:", alone.join(", ") || "none");
  if (left.length) console.log("Left out:", left.join(", "));
  const drawnCodes = new Set(out.flatMap((r) => r.lands.map((l) => l.c)));
  console.log("Countries of the site not on this map:", [...SITE].filter(([c]) => !drawnCodes.has(c)).map(([, v]) => v.name).join(", ") || "none");
  console.log(`static/geo/regions.json: ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${(require("zlib").gzipSync(fs.readFileSync(file)).length / 1024).toFixed(0)} KB on the wire`);
})();
