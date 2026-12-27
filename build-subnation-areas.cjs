/**
 * The areas of the first-order divisions, checked against their own outlines.
 *
 * src/data/subnations.ts takes a division's area from its Wikidata record, and some records are plainly wrong: a figure in
 * thousands of square kilometres kept as square kilometres (Timbuktu 56.4, for some half a million), or the area of the
 * city the division is named for. An outline cannot say what the area is to the square kilometre, but it can say that.
 *
 * Each recorded area is set beside the area of the division's outline (static/geo/admin1, Natural Earth's 1:10m, which the
 * maps draw). Within half to twice of it, it stays. Outside that, the infobox of the division's English Wikipedia article
 * is read as a second record:
 *
 *   it agrees with the outline           the infobox's figure is taken instead, and marked as the infobox's ("wp")
 *   it agrees with the record            the record stays: it is the outline that is of another extent - provinces merged
 *                                        since it was drawn, or a city drawn without its outskirts - unless the two are
 *                                        ten times apart or more, which no redrawing explains, or the record is less
 *                                        than half the outline and does not carry the division's own ISO 3166-2 code:
 *                                        it may then be the record of a city or district of the same name
 *   neither, or it states no area        the area is left out, and a page says nothing of it
 *
 * "Agrees" is within a third. An outline under 30 km2 is too coarse to judge by, unless they are ten times apart.
 *
 *   node build-subnation-areas.cjs          (after build-subnations.cjs; rewrites the areas in src/data/subnations.ts)
 *   node build-subnation-areas.cjs --dry    (says what it would do, and writes nothing)
 */
const fs = require("fs");
const path = require("path");
const { feature } = require("topojson-client");
const { geoArea } = require("d3-geo");

const FILE = path.join(__dirname, "src/data/subnations.ts");
const DIR = path.join(__dirname, "static/geo/admin1");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const EARTH = 6371.0088 ** 2;
const agree = (a, b) => a / b < 4 / 3 && b / a < 4 / 3;

/** As the app does it: a ring wound backwards is everything but itself to d3. */
function km2(f) {
  if (!f.geometry) return 0;
  const fix = (rings) => {
    if (geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI) for (const r of rings) r.reverse();
  };
  if (f.geometry.type === "Polygon") fix(f.geometry.coordinates);
  else if (f.geometry.type === "MultiPolygon") f.geometry.coordinates.forEach(fix);
  return geoArea(f) * EARTH;
}

/** An infobox's total area in square kilometres, where it states one plainly: a number, or a conversion from one. */
function boxArea(text) {
  const m = text.match(/\|\s*area_total_km2\s*=([^\n]*)/i) || text.match(/\|\s*area_km2\s*=([^\n]*)/i);
  if (!m) return null;
  const v = m[1]
    .replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\{\{(?:formatnum|nts|val)\s*[:|]\s*([\d,.]+)\s*\}\}/gi, "$1")
    .replace(/&nbsp;/g, " ")
    .trim();
  return /^\d[\d,]*(\.\d+)?$/.test(v) && Number(v.replace(/,/g, "")) > 0 ? Number(Number(v.replace(/,/g, "")).toPrecision(6)) : null;
}

async function leads(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const res = await fetch("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ format: "json", action: "query", prop: "revisions", rvprop: "content", rvslots: "main", rvsection: "0", redirects: "1", titles: batch.join("|") }), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40000) });
    if (!res.ok) throw new Error(`Wikipedia: ${res.status}`);
    const q = (await res.json()).query;
    const text = new Map(Object.values(q.pages ?? {}).map((p) => [p.title, p.revisions?.[0]?.slots?.main?.["*"] ?? ""]));
    const to = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((n) => [n.from, n.to]));
    for (const t of batch) {
      let at = t;
      for (let hop = 0; hop < 3 && to.has(at); hop++) at = to.get(at);
      out.set(t, text.get(at) ?? "");
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return out;
}

/** The ISO 3166-2 codes each Wikidata record carries. */
async function codesOf(qids) {
  const out = new Map();
  for (let i = 0; i < qids.length; i += 50) {
    const res = await fetch("https://www.wikidata.org/w/api.php?" + new URLSearchParams({ format: "json", action: "wbgetentities", props: "claims", ids: qids.slice(i, i + 50).join("|") }), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40000) });
    if (!res.ok) throw new Error(`Wikidata: ${res.status}`);
    for (const [q, e] of Object.entries((await res.json()).entities ?? {})) out.set(q, (e.claims?.P300 ?? []).filter((s) => s.rank !== "deprecated").map((s) => s.mainsnak.datavalue?.value));
    await new Promise((r) => setTimeout(r, 200));
  }
  return out;
}

(async () => {
  const outline = new Map();
  for (const f of fs.readdirSync(DIR).filter((x) => /^[A-Z]{2}\.json$/.test(x))) {
    const topo = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
    for (const x of feature(topo, Object.values(topo.objects)[0]).features) {
      const k = `${f.slice(0, 2)}|${x.properties.n}`;
      outline.set(k, (outline.get(k) ?? 0) + km2(x));
    }
  }
  const lines = fs.readFileSync(FILE, "utf8").split("\n");
  const rows = lines.flatMap((l, i) => {
    const m = l.match(/^(\s+)("\{\\"id\\".*\}")(,?)(\r?)$/);
    return m ? [{ i, m, r: JSON.parse(JSON.parse(m[2])) }] : [];
  });
  const off = rows.filter(({ r }) => {
    const o = outline.get(`${r.cc}|${r.name}`);
    if (!r.areaKm2 || !o) return false;
    const k = r.areaKm2 / o;
    return o < 30 ? k < 0.1 || k > 10 : k < 0.5 || k > 2;
  });
  const lead = await leads([...new Set(off.map(({ r }) => r.article).filter(Boolean))]);
  const codes = await codesOf([...new Set(off.map(({ r }) => r.qid).filter(Boolean))]);
  const did = { taken: [], kept: [], left: [] };
  for (const x of off) {
    const { r } = x;
    const o = outline.get(`${r.cc}|${r.name}`);
    const box = r.article ? boxArea(lead.get(r.article) ?? "") : null;
    const wide = r.areaKm2 / o < 0.1 || r.areaKm2 / o > 10 || (r.areaKm2 < o && !(r.code && codes.get(r.qid)?.includes(r.code)));
    const said = `${r.id} ${r.name}: ${r.areaKm2} on record, ${Math.round(o)} by its outline, ${box ?? "none"} in its infobox`;
    if (box && agree(box, o)) {
      did.taken.push(said);
      x.to = { ...r, areaKm2: box, areaBy: "wp" };
    } else if (box && r.areaBy !== "wp" && agree(box, r.areaKm2) && !wide) did.kept.push(said);
    else {
      did.left.push(said);
      const { areaKm2: _a, areaBy: _b, ...rest } = r;
      x.to = rest;
    }
  }
  for (const [k, l] of Object.entries(did)) console.log(`\n${{ taken: "the infobox's taken", kept: "kept, two records agreeing", left: "left out" }[k]} (${l.length})\n  ${l.join("\n  ")}`);
  if (process.argv.includes("--dry")) return;
  for (const { i, m, to } of off) if (to) lines[i] = `${m[1]}${JSON.stringify(JSON.stringify(to))}${m[3]}${m[4]}`;
  fs.writeFileSync(FILE, lines.join("\n"));
  console.log(`\nwrote ${did.taken.length + did.left.length} areas in src/data/subnations.ts`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
