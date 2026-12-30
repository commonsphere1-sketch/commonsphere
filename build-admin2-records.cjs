/**
 * What is on record of each second-order division - its people, its seat, when it was formed, its site, its article - for
 * the districts the maps draw (static/geo/admin2, geoBoundaries), in one file a country: static/admin2-records/<CC>.json.
 *
 * geoBoundaries gives an outline and a name, and no more. The record is the division's own Wikidata item (CC0), read
 * through QLever, found by way of GeoNames: its list of second-order divisions (admin2Codes.txt, CC BY 4.0) gives each an
 * id, and Wikidata's items carry those ids. A record is given to an outline only where all three hold:
 *
 *   name      the item's or GeoNames' name is the outline's, accents, case and words such as "District" aside
 *   place     the item's own point lies inside the outline
 *   size      the item's area is within a third of the outline's own - or, where it states none, no other item fits and
 *             its label or its class says it is a division, not the town it is named for
 *
 * and an item that fits two outlines, or an outline that two items fit equally, is given none.
 *
 * Of a record:
 *   people    the latest count that carries a date from 2000 on and a reference of its own; and not one that the largest
 *             town GeoNames counts inside the outline passes by more than a quarter - GeoNames' counts are of other years -
 *             or that would crowd more than 60,000 to a square kilometre
 *   seat, formed, site, article     as the record states them
 *
 * Nothing is estimated: an outline with no record that passes has no entry, and the page says what it has.
 *
 *   node build-admin2-records.cjs            (reads what is not yet in the cache, and writes the files)
 *
 * QLever gives each reader 30 seconds of query time a minute and 600 an hour; every query here is a lookup by id, far
 * inside that, and a refusal is waited out as it asks.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { feature } = require("topojson-client");
const { geoArea, geoContains, geoBounds } = require("d3-geo");

const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-admin2-records");
const DIR = path.join(__dirname, "static/geo/admin2");
const OUT = path.join(__dirname, "static/admin2-records");
fs.mkdirSync(CACHE, { recursive: true });
const TODAY = new Date().toISOString().slice(0, 10);
const EARTH = 6371.0088 ** 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PREFIX =
  "PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX psn: <http://www.wikidata.org/prop/statement/value-normalized/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX prov: <http://www.w3.org/ns/prov#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX wikibase: <http://wikiba.se/ontology#> ";

/** A query's rows, each a list of plain values; kept under a hash of the query, so that a changed one is asked afresh. */
async function ask(query) {
  const at = path.join(CACHE, crypto.createHash("sha1").update(query).digest("hex") + ".json");
  if (fs.existsSync(at)) return JSON.parse(fs.readFileSync(at, "utf8"));
  for (let tries = 0; ; tries++) {
    const res = await fetch("https://qlever.dev/api/wikidata", {
      method: "POST",
      headers: { "content-type": "application/sparql-query", accept: "application/sparql-results+json", "user-agent": UA },
      body: PREFIX + query,
      signal: AbortSignal.timeout(60000),
    })
      .then(async (r) => ({ ok: r.ok, status: r.status, body: await r.text() }))
      .catch((e) => ({ ok: false, status: 0, body: e.message }));
    const body = res.body;
    // The line dropped: asked again a little later.
    if (res.status === 0 && tries < 6) {
      console.log(`  ${body}; asking again`);
      await sleep(10000 * (tries + 1));
      continue;
    }
    if (res.ok) {
      const j = JSON.parse(body);
      const rows = j.results.bindings.map((b) => j.head.vars.map((v) => b[v]?.value ?? null));
      fs.writeFileSync(at, JSON.stringify(rows));
      await sleep(400);
      return rows;
    }
    if (res.status !== 429 || /timed out/i.test(body) || tries > 12) throw new Error(`QLever ${res.status}: ${body.slice(0, 300)}`);
    const wait = Math.min(900, Number(body.match(/retry in (\d+)/i)?.[1] ?? 60) + 2);
    console.log(`  asked to wait ${wait} s`);
    await sleep(wait * 1000);
  }
}
/* Large batches: a query costs QLever much the same whether it looks up a thousand ids or twenty thousand. */
const BATCH = 15000;
const inBatches = async (ids, n, make) => {
  const out = [];
  for (let i = 0; i < ids.length; i += n) for (const row of await ask(make(ids.slice(i, i + n)))) out.push(row);
  return out;
};
const qid = (u) => u?.match(/Q\d+$/)?.[0];

// ── Names ───────────────────────────────────────────────────────────────────
const KIND =
  "district|county|municipality|province|department|departamento|departement|arrondissement|cercle|commune|comune|comuna|canton|cantón|kabupaten|kota|regency|city|town|region|governorate|prefecture|subprefecture|sub prefecture|circle|zone|woreda|amphoe|khet|huyen|quan|thi xa|thanh pho|tp|raion|rayon|okrug|oblast|landkreis|kreis|stadt|bezirk|municipio|municipality of|partido|ilce|ilcesi|okres|powiat|opstina|obcina|obshtina|local government area|lga|administrative|urban|rural|metropolitan|special|autonomous|the|of|de|du|des|da|do|la|le|el|al|del|and|et|y|e";
const WORDS = new Set(KIND.split("|").flatMap((w) => w.split(" ")));
const fold = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d").replace(/ı/g, "i").replace(/[øØ]/g, "o").replace(/[łŁ]/g, "l").replace(/ß/g, "ss").replace(/[æÆ]/g, "ae")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/,.*$/, " ")
    .replace(/['’`ʻʼ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const core = (s) => {
  const all = fold(s).split(" ").filter(Boolean);
  const kept = all.filter((w) => !WORDS.has(w));
  return (kept.length ? kept : all).join("");
};
/** Whether a label or a class names a division, not a settlement. */
const DIVISION = /district|county|municipal|province|department|arrondissement|cercle|commune|comuna|canton|regency|governorate|prefecture|circle|zone|woreda|raion|okrug|borough|parish|division|administrative|region|local government|partido|state|territor|kreis|second-level|third-level/i;

// ── Outlines ────────────────────────────────────────────────────────────────
function rewound(f) {
  const fix = (rings) => {
    if (geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI) for (const r of rings) r.reverse();
  };
  if (f.geometry?.type === "Polygon") fix(f.geometry.coordinates);
  else if (f.geometry?.type === "MultiPolygon") f.geometry.coordinates.forEach(fix);
  return f;
}
const inBox = (b, [x, y]) => (b[0][0] <= b[1][0] ? x >= b[0][0] && x <= b[1][0] : x >= b[0][0] || x <= b[1][0]) && y >= b[0][1] && y <= b[1][1];

(async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, "manifest.json"), "utf8"));

  // GeoNames' second-order divisions of those countries.
  const listAt = path.join(CACHE, "admin2Codes.txt");
  if (!fs.existsSync(listAt)) {
    const res = await fetch("https://download.geonames.org/export/dump/admin2Codes.txt", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`GeoNames: ${res.status}`);
    fs.writeFileSync(listAt, Buffer.from(await res.arrayBuffer()));
  }
  const gn = new Map();
  for (const l of fs.readFileSync(listAt, "utf8").split("\n")) {
    const [code, name, ascii, id] = l.trim().split("\t");
    const cc = code?.slice(0, 2);
    if (id && manifest[cc]) gn.set(id, { cc, names: [name, ascii] });
  }
  console.log(`GeoNames lists ${gn.size} second-order divisions in the ${Object.keys(manifest).length} countries`);

  // Their Wikidata items: by GeoNames id, with the item's own point.
  const ids = [...gn.keys()];
  const items = new Map();
  for (const [g, i, c] of await inBatches(ids, BATCH, (b) => `SELECT ?g ?i ?c WHERE { VALUES ?g { ${b.map((x) => `"${x}"`).join(" ")} } ?i wdt:P1566 ?g . ?i wdt:P625 ?c }`)) {
    const q = qid(i);
    const at = c?.match(/POINT\s*\(([-\d.eE]+) ([-\d.eE]+)\)/i);
    if (!q || !at) continue;
    const x = items.get(q) ?? { q, cc: gn.get(g).cc, names: new Set(), at: [Number(at[1]), Number(at[2])], classes: new Set() };
    gn.get(g).names.forEach((n) => n && x.names.add(n));
    items.set(q, x);
  }
  const qs = [...items.keys()];
  console.log(`${qs.length} have a Wikidata record with a point`);
  const values = (b) => `VALUES ?i { ${b.map((x) => `wd:${x}`).join(" ")} }`;
  for (const [i, n] of await inBatches(qs, BATCH, (b) => `SELECT ?i ?n WHERE { ${values(b)} ?i rdfs:label ?n . FILTER(LANG(?n) = "en") }`)) {
    const x = items.get(qid(i));
    x.label = n;
    x.names.add(n);
  }
  for (const [i, a] of await inBatches(qs, BATCH, (b) => `SELECT ?i ?a WHERE { ${values(b)} ?i p:P2046 ?s . ?s a wikibase:BestRank ; psn:P2046 ?v . ?v wikibase:quantityAmount ?a }`)) items.get(qid(i)).area ??= Number(a) / 1e6;
  for (const [i, k] of await inBatches(qs, BATCH, (b) => `SELECT ?i ?k WHERE { ${values(b)} ?i wdt:P31 ?c . ?c rdfs:label ?k . FILTER(LANG(?k) = "en") }`)) items.get(qid(i)).classes.add(k);

  // ── The outlines, each with the item that is it ──
  const byCc = new Map();
  for (const x of items.values()) (byCc.get(x.cc) ?? byCc.set(x.cc, []).get(x.cc)).push(x);
  const got = [];
  let shapes = 0;
  for (const cc of Object.keys(manifest).sort()) {
    const topo = JSON.parse(fs.readFileSync(path.join(DIR, `${cc}.json`), "utf8"));
    const list = feature(topo, topo.objects.a).features.map(rewound);
    shapes += list.length;
    const cands = (byCc.get(cc) ?? []).map((x) => ({ ...x, cores: new Set([...x.names].map(core).filter(Boolean)) }));
    const placesAt = path.join(__dirname, `static/places/${cc}.json`);
    const towns = fs.existsSync(placesAt) ? JSON.parse(fs.readFileSync(placesAt, "utf8")).places : [];
    const picked = new Map();
    list.forEach((f, i) => {
      if (!f.geometry) return;
      const key = core(f.properties.n);
      if (!key) return;
      const box = geoBounds(f);
      const km2 = geoArea(f) * EARTH;
      const fits = cands
        .filter((x) => x.cores.has(key) && inBox(box, x.at) && geoContains(f, x.at))
        .map((x) => ({ x, off: x.area ? Math.max(x.area / km2, km2 / x.area) : null }))
        .filter(({ off }) => off === null || off < 4 / 3);
      const sized = fits.filter((c) => c.off !== null).sort((a, b) => a.off - b.off);
      const unsized = fits.filter((c) => c.off === null && (DIVISION.test(c.x.label ?? "") || [...c.x.classes].some((k) => DIVISION.test(k))));
      const hit = sized.length ? (sized.length === 1 || sized[1].off - sized[0].off > 0.02 ? sized[0] : null) : unsized.length === 1 ? unsized[0] : null;
      if (!hit) return;
      const largest = towns.reduce((m, t) => (t[3] > m && inBox(box, [t[2], t[1]]) && geoContains(f, [t[2], t[1]]) ? t[3] : m), 0);
      (picked.get(hit.x.q) ?? picked.set(hit.x.q, []).get(hit.x.q)).push({ cc, i, q: hit.x.q, km2, area: hit.x.area, largest });
    });
    for (const l of picked.values()) if (l.length === 1) got.push(l[0]);
  }
  console.log(`${shapes} outlines; ${got.length} given a record`);

  // ── What those records state ──
  const mine = got.map((g) => g.q);
  const facts = new Map(mine.map((q) => [q, {}]));
  const nowYear = Number(TODAY.slice(0, 4));
  for (const [i, v, d] of await inBatches(mine, BATCH, (b) => `SELECT DISTINCT ?i ?v ?d WHERE { ${values(b)} ?i p:P1082 ?s . ?s ps:P1082 ?v ; pq:P585 ?d ; prov:wasDerivedFrom ?r . ?s wikibase:rank ?k . FILTER(?k != wikibase:DeprecatedRank) }`)) {
    const y = Number(d.slice(0, 4));
    const n = Math.round(Number(v));
    if (!(y >= 2000 && y <= nowYear) || !(n > 0)) continue;
    const f = facts.get(qid(i));
    (f.counts ??= new Map()).set(y, Math.max(n, f.counts.get(y) ?? 0));
  }
  for (const [i, n, e] of await inBatches(mine, BATCH, (b) => `SELECT ?i ?n ?e WHERE { ${values(b)} ?i p:P36 ?s . ?s a wikibase:BestRank ; ps:P36 ?c . ?c rdfs:label ?n . FILTER(LANG(?n) = "en") OPTIONAL { ?s pq:P582 ?e } }`)) if (!e) (facts.get(qid(i)).seats ??= new Set()).add(n);
  for (const [i, d] of await inBatches(mine, BATCH, (b) => `SELECT ?i ?d WHERE { ${values(b)} ?i wdt:P571 ?d }`)) {
    const y = Number(d.match(/^(\d{4})-/)?.[1]);
    if (y >= 1000 && y <= nowYear) (facts.get(qid(i)).formed ??= new Set()).add(y);
  }
  for (const [i, u] of await inBatches(mine, BATCH, (b) => `SELECT ?i ?u WHERE { ${values(b)} ?i wdt:P856 ?u }`)) if (/^https?:\/\/[^\s"<>]+$/.test(u)) facts.get(qid(i)).site ??= u;
  for (const [i, t] of await inBatches(mine, BATCH, (b) => `SELECT ?i ?t WHERE { ${values(b)} ?a schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }`)) facts.get(qid(i)).article ??= t;

  // ── A file a country ──
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const files = new Map();
  const n = { pop: 0, seat: 0, formed: 0, site: 0, article: 0, small: 0, crowded: 0 };
  for (const g of got) {
    const f = facts.get(g.q);
    const last = f.counts ? [...f.counts].sort((a, b) => b[0] - a[0])[0] : null;
    let pop = last;
    if (pop && g.largest > pop[1] * 1.25) (pop = null), n.small++;
    if (pop && pop[1] / g.km2 > 60000) (pop = null), n.crowded++;
    // One seat and one year only: where a record gives two, it is not said which.
    const seat = f.seats?.size === 1 ? [...f.seats][0] : undefined;
    const formed = f.formed?.size === 1 ? [...f.formed][0] : undefined;
    if (pop) n.pop++;
    if (seat) n.seat++;
    if (formed) n.formed++;
    if (f.site) n.site++;
    if (f.article) n.article++;
    const rec = Object.fromEntries(Object.entries({ q: g.q, a: g.area ? Number(g.area.toPrecision(6)) : undefined, p: pop ?? undefined, s: seat, f: formed, u: f.site, w: f.article }).filter(([, v]) => v !== undefined));
    (files.get(g.cc) ?? files.set(g.cc, {}).get(g.cc))[g.i] = rec;
  }
  for (const [cc, r] of files) fs.writeFileSync(path.join(OUT, `${cc}.json`), JSON.stringify({ read: TODAY, records: r }));
  const size = [...files.keys()].reduce((s, cc) => s + fs.statSync(path.join(OUT, `${cc}.json`)).size, 0);
  console.log(`wrote ${files.size} files, ${(size / 1e6).toFixed(1)} MB: people ${n.pop} (left out: ${n.small} well under a town inside, ${n.crowded} too crowded), seat ${n.seat}, formed ${n.formed}, site ${n.site}, article ${n.article}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
