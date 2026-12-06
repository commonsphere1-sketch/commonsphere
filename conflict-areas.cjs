/**
 * The regions the Conflicts layer shades red, as asked: for each place UCDP pinned in the month, the smallest division
 * its own precision vouches for.
 *
 *   - UCDP placed the events within the district or more closely (its where_prec 1 to 3): the county or district,
 *     the country's second-order division (static/geo/admin2; the United States' counties by us-atlas).
 *   - UCDP knew only the province (4): the province or state, the first-order division (static/geo/admin1).
 *   - UCDP knew only a wider area, the country, or the event was at sea (5 to 7): no region. The pin alone says where.
 *
 * A place is looked for only in its own country's divisions, as UCDP names the country. A place none of whose
 * second-order divisions holds it (on a coast the outlines cut short) is shaded at its province, if one holds it. A place
 * no division holds is not shaded, and is counted below.
 *
 * Each region holds the events and deaths at its places (UCDP's best estimates) and which places they are (the rows of
 * static/geo/conflicts.json). It is written to static/geo/conflict-areas.json as TopoJSON, the outlines as their boundary
 * files have them.
 *
 * Run at the end of build-conflict-events.cjs, and on its own:
 *
 *   node conflict-areas.cjs
 */
const fs = require("fs");
const path = require("path");
const { feature } = require("topojson-client");
const { topology } = require("topojson-server");
const { geoContains, geoBounds, geoArea } = require("d3-geo");

const GEO = path.join(__dirname, "static/geo");
const OUT = path.join(GEO, "conflict-areas.json");

/* As the app does it: a ring wound backwards is everything but itself to d3, so anything over a hemisphere is reversed. */
const rewound = (f) => {
  const fix = (rings) => {
    if (geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI) for (const r of rings) r.reverse();
  };
  if (f.geometry?.type === "Polygon") fix(f.geometry.coordinates);
  else if (f.geometry?.type === "MultiPolygon") f.geometry.coordinates.forEach(fix);
  return f;
};
const inBox = (b, [x, y]) => (b[0][0] <= b[1][0] ? x >= b[0][0] && x <= b[1][0] : x >= b[0][0] || x <= b[1][0]) && y >= b[0][1] && y <= b[1][1];
const shapesOf = (topo, key) => feature(topo, topo.objects[key ?? Object.keys(topo.objects)[0]]).features.filter((f) => f.geometry).map(rewound).map((f) => ({ f, box: geoBounds(f) }));
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

let US_COUNTIES = null;
/** A country's second-order divisions: the Census Bureau's counties for the United States, geoBoundaries' for the rest. */
function admin2Of(cc) {
  if (cc === "US") {
    if (!US_COUNTIES) {
      const topo = read(require.resolve("us-atlas/counties-10m.json"));
      const states = new Map(feature(topo, topo.objects.states).features.map((f) => [String(f.id), f.properties.name]));
      US_COUNTIES = shapesOf(topo, "counties").map((s) => ({ ...s, n: s.f.properties.name, p: states.get(String(s.f.id).slice(0, 2)) }));
    }
    return US_COUNTIES;
  }
  const file = path.join(GEO, "admin2", `${cc}.json`);
  return fs.existsSync(file) ? shapesOf(read(file), "a").map((s) => ({ ...s, n: s.f.properties.n, p: s.f.properties.p })) : [];
}
function admin1Of(cc) {
  const file = path.join(GEO, "admin1", `${cc}.json`);
  return fs.existsSync(file) ? shapesOf(read(file)).map((s) => ({ ...s, n: s.f.properties.n })) : [];
}
const holder = (list, pt) => list.findIndex((s) => s.n && inBox(s.box, pt) && geoContains(s.f, pt));

function buildConflictAreas() {
  const layer = read(path.join(GEO, "conflicts.json"));
  const rows = layer.rows;
  const byCountry = new Map();
  rows.forEach((r, i) => (byCountry.get(r[11]) ?? byCountry.set(r[11], []).get(r[11])).push(i));

  const regions = new Map();
  const left = { rough: 0, held: 0 };
  for (const [cc, idx] of [...byCountry].sort()) {
    const second = admin2Of(cc);
    const first = admin1Of(cc);
    for (const i of idx) {
      const r = rows[i];
      const prec = r[10];
      if (prec >= 5) {
        left.rough++;
        continue;
      }
      const pt = [r[0], r[1]];
      let level = 0;
      let at = -1;
      if (prec <= 3) {
        at = holder(second, pt);
        if (at >= 0) level = 2;
      }
      if (level === 0) {
        at = holder(first, pt);
        if (at >= 0) level = 1;
      }
      if (!level) {
        left.held++;
        continue;
      }
      const key = `${cc}:${level}:${at}`;
      let g = regions.get(key);
      if (!g) {
        const s = (level === 2 ? second : first)[at];
        g = { s, cc, level, events: 0, deaths: 0, rows: [] };
        regions.set(key, g);
      }
      g.events += r[3];
      g.deaths += r[4];
      g.rows.push(i);
    }
  }

  // Provinces first, so that a county over one is drawn after it.
  const list = [...regions.values()].sort((a, b) => a.level - b.level || a.cc.localeCompare(b.cc) || b.deaths - a.deaths);
  const features = list.map((g) => ({
    type: "Feature",
    geometry: g.s.f.geometry,
    properties: { c: g.cc, l: g.level, n: g.s.n, ...(g.level === 2 && g.s.p ? { p: g.s.p } : {}), e: g.events, d: g.deaths, r: g.rows },
  }));
  const topo = topology({ a: { type: "FeatureCollection", features } }, 1e6);
  fs.writeFileSync(OUT, JSON.stringify({ version: layer.version, month: layer.month, ...topo }));

  const counties = list.filter((g) => g.level === 2);
  const provinces = list.filter((g) => g.level === 1);
  const placed = rows.length - left.rough - left.held;
  console.log(
    `wrote ${path.relative(__dirname, OUT)} (${Math.round(fs.statSync(OUT).size / 1024)} KB): ${counties.length} counties or districts and ${provinces.length} provinces shaded for ${placed} of ${rows.length} places; ` +
      `${left.rough} placed by UCDP only roughly, at the country or at sea, shade none; ${left.held} no division of their country holds`,
  );
}

module.exports = { buildConflictAreas };
if (require.main === module) buildConflictAreas();
