/**
 * Whether each first-order division holds its own Wikidata record, and not that of another place of the same name.
 *
 * src/data/subnations.ts takes a division's people, area, capital, website and article from the record Natural Earth names
 * for it, and some of those are a different place's: Khulna Division had the record of Khulna District, inside it, and the
 * prefecture of Boké that of the region around it. build-subnations.cjs finds only those of another country.
 *
 * WHICH RECORDS ARE TRIED. For a division whose record does not carry its ISO 3166-2 code, each record that does. For one
 * whose record is not of its size, also each record in its country of its name. A differing code changes nothing by
 * itself: codes are renumbered, Natural Earth has some of them crossed (Paktika and Paktya), and a city and the council
 * area that is that city are often two records of one place.
 *
 * WHEN ONE IS TAKEN. It must agree with the division in all four of these:
 *
 *   name     one of its names, in any language, is the division's or has it in it
 *   kind     it is what the divisions of that country and kind are, or what most of the country's are, or its class says
 *            the kind Natural Earth states, or is one that carries the country's codes. Where there is none of these to
 *            tell it by, and the record held is of another name and lies elsewhere, the other three decide
 *   area     its area - the record's, or its article's infobox's - is within a third of the outline's (static/geo/admin1)
 *   point    its point lies inside that outline
 *
 * and the record held must be shown not to be the division's, by one of these:
 *
 *   area     neither the record's area nor its article's infobox's is within a third of the outline's, and the two records
 *            do not count the same people - which would make them one place, a city and the council area that is that city
 *   people   it is not of the kind, and its people are more than a third apart from the other record's: a village whose
 *            record states its municipality's area, but its own people
 *
 * One record must pass, and no other division may hold it. Where two pass, one that still exists is taken over one that has
 * been abolished; where that leaves two, neither is. The division's row is then written again from the record taken, by
 * build-subnations.cjs's own code. A record so freed goes to the division whose code it carries, where that one has none.
 *
 * THE DIVISIONS UNDER ANOTHER'S CODE (`apart`, in build-subnations.cjs: Alborz under Tehran's) are all judged, for Natural
 * Earth's record is often none, or the whole region's: the city of Davao has Davao Region's. The record it gives stands
 * where its name and point agree and its kind does not differ. Otherwise those tried are the ones in its country of its
 * name, and the one that carries the GeoNames id Natural Earth states for it. One must pass in name, kind and point. Where
 * its area is the outline's too, that settles it; where it is not, it is taken only if no other of that name and kind lies
 * there, and is listed: its outline is then of another extent. A point no more than 1.5 km outside the outline is counted
 * as inside: that is how closely a 1:10m outline is drawn. A record with that GeoNames id, whose kind and area both agree,
 * may fail in one of the other two: "West Bosnia" is Canton 10. None that another division holds is given.
 *
 * What fails is listed and left as it was. So are the divisions with two records that both agree with them but do not count
 * the same people - an English county with the cities inside it, and without them. Nothing is estimated.
 *
 *   node build-subnation-records.cjs          (after build-subnations.cjs, and before build-subnation-areas.cjs)
 *   node build-subnation-records.cjs --dry    (says what it would do, and writes nothing)
 *   node build-subnation-records.cjs --only=IR~alborz,PH~davao
 *                                             (judges those divisions alone; of any other, only its borders with them are written)
 *
 * Where it changes a row, run build-subnation-details.cjs and build-subnation-flag-files.cjs with --only=<the ids it
 * prints>: what they save is read from the same record.
 */
const fs = require("fs");
const path = require("path");
const { feature } = require("topojson-client");
const { geoArea, geoContains } = require("d3-geo");
const { UA, KM2, api, batches, cached, describe, divisions, hash, infobox, recordsFor } = require("./build-subnations.cjs");

const FILE = path.join(__dirname, "src/data/subnations.ts");
const DIR = path.join(__dirname, "static/geo/admin1");
const EARTH = 6371.0088 ** 2;
const agree = (a, b) => a / b < 4 / 3 && b / a < 4 / 3;
const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
/** What a place is, and not what division: a class a city shares with every other city says nothing of its being a province. */
const PLACE = /^(.*\bcity|city or town|town|town of .*|city of .*|village|human settlement|metropolis|municipal seat|administrative centre|national capital|.*\bcapital|.*\bisland|island group|archipelago|mountain|historical region|unparished area|electoral unit|tourist destination|organization|disputed territory|occupied territory|former administrative territorial entity)$/i;

// ── Wikidata, through QLever: few and large lookups, by id ──────────────────────────────────────────────────────────

const PREFIXES = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX psv: <http://www.wikidata.org/prop/statement/value/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX schema: <http://schema.org/>
`;
const ask = (query) =>
  cached(`qlever-${hash(query)}.json`, async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch("https://qlever.dev/api/wikidata", {
        method: "POST",
        headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" },
        body: new URLSearchParams({ query: PREFIXES + query }),
        signal: AbortSignal.timeout(120000),
      });
      const text = await res.text();
      if (res.ok) return JSON.parse(text).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace("http://www.wikidata.org/entity/", "")])));
      // A 429 is its limit on query time, and says how long to wait; or a query that ran out of time, which waiting does not mend.
      if (res.status !== 429 || /timed out/i.test(text)) throw new Error(`QLever: ${res.status} ${text.slice(0, 200)}`);
      const wait = Number(res.headers.get("retry-after") || (text.match(/retry in (\d+)/i) || [])[1] || 30);
      await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
    }
    throw new Error("QLever: still over its limit");
  });

/** What the four tests need of each record: names, classes, areas, points, and whether it has been abolished. */
async function factsOf(qids) {
  const facts = new Map(qids.map((q) => [q, { names: [], kinds: [], areas: [], points: [] }]));
  if (!qids.length) return facts;
  const V = `VALUES ?x { ${qids.map((q) => `wd:${q}`).join(" ")} }`;
  for (const r of await ask(`SELECT DISTINCT ?x ?n WHERE { ${V} { ?x rdfs:label ?l } UNION { ?x skos:altLabel ?l } BIND(STR(?l) AS ?n) }`)) facts.get(r.x).names.push(fold(r.n));
  for (const r of await ask(`SELECT ?x ?l WHERE { ${V} ?x rdfs:label ?l . FILTER(LANG(?l) = "en") }`)) facts.get(r.x).label = r.l;
  for (const r of await ask(`SELECT ?x ?c ?l WHERE { ${V} ?x p:P31 ?s . ?s ps:P31 ?c ; wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) FILTER NOT EXISTS { ?s pq:P582 ?end } OPTIONAL { ?c rdfs:label ?l . FILTER(LANG(?l) = "en") } }`)) facts.get(r.x).kinds.push([r.c, r.l ?? r.c]);
  for (const r of await ask(`SELECT ?x ?v ?u WHERE { ${V} ?x p:P2046 ?s . ?s a wikibase:BestRank ; psv:P2046 ?n . ?n wikibase:quantityAmount ?v ; wikibase:quantityUnit ?u }`)) if (KM2[r.u] && Number(r.v) > 0) facts.get(r.x).areas.push(Number(r.v) * KM2[r.u]);
  for (const r of await ask(`SELECT ?x ?p WHERE { ${V} ?x wdt:P625 ?p }`)) facts.get(r.x).points.push(r.p.match(/-?\d[\d.]*(?:e-?\d+)?/gi).map(Number));
  for (const r of await ask(`SELECT ?x ?t WHERE { ${V} ?x wdt:P576 ?t }`)) facts.get(r.x).gone = r.t.slice(0, 4);
  for (const r of await ask(`SELECT ?x ?t WHERE { ${V} ?a schema:about ?x ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }`)) facts.get(r.x).article = r.t;
  return facts;
}

/** The area the infobox of each record's article states: a second record of it. */
async function boxAreas(facts, qids) {
  const list = qids.filter((q) => facts.get(q)?.article && facts.get(q).box === undefined);
  for (const batch of batches(list, 40)) {
    const pages = await cached(`lead3-${hash(batch.join(" "))}.json`, async () => {
      const res = await api("https://en.wikipedia.org/w/api.php", { action: "query", prop: "revisions", rvprop: "content", rvslots: "main", rvsection: "0", redirects: "1", titles: batch.map((q) => facts.get(q).article).join("|") });
      const from = new Map([...(res.query.normalized ?? []), ...(res.query.redirects ?? [])].map((n) => [n.to, n.from]));
      return Object.values(res.query.pages ?? {}).map((p) => [from.get(p.title) ?? p.title, p.revisions?.[0]?.slots?.main?.["*"] ?? ""]);
    });
    const text = new Map(pages);
    for (const q of batch) facts.get(q).box = infobox(text.get(facts.get(q).article) ?? "", "").area ?? null;
  }
}

// ── The outlines ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every outline by its country and name. As the app does it: a ring wound backwards is everything but itself to d3. */
function outlines() {
  const fix = (rings) => {
    if (geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI) for (const r of rings) r.reverse();
  };
  const out = new Map();
  for (const f of fs.readdirSync(DIR).filter((x) => /^[A-Z]{2}\.json$/.test(x))) {
    const topo = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
    for (const x of feature(topo, Object.values(topo.objects)[0]).features) {
      if (x.geometry?.type === "Polygon") fix(x.geometry.coordinates);
      else if (x.geometry?.type === "MultiPolygon") x.geometry.coordinates.forEach(fix);
      else continue;
      const k = `${f.slice(0, 2)}|${x.properties.n}`;
      const o = out.get(k) ?? out.set(k, { cc: f.slice(0, 2), shapes: [], km2: 0 }).get(k);
      o.shapes.push(x);
      o.km2 += areaKm2(x);
    }
  }
  return out;
}
const areaKm2 = (shape) => geoArea(shape) * EARTH;

/** Letters to change, add or take away to make one word the other, up to three. */
function apart(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const has = (name, part) => ` ${name} `.includes(` ${part} `);
/** Its words of more than three letters, where it has two or more: Šmartno in Litiji and Šmartno pri Litiji are one. */
const longWords = (name) => {
  const w = name.split(" ").filter((x) => x.length > 3);
  return w.length >= 2 ? w.join(" ") : null;
};
/** A name is the other's: the same, or with it in it as whole words; the same but for its small words; or, for a long one, a spelling within two letters of it. */
const sameName = (name, want) => has(name, want) || (longWords(want) !== null && longWords(name) === longWords(want)) || (want.length >= 12 && apart(name, want) <= 2);

/**
 * Two records' populations, at the two years nearest each other, ten apart at most. The same people: within one in twenty,
 * and one in a hundred more for each year between. Other people: more than a third apart. Between those, neither is said.
 */
function people(a, b) {
  const all = (r) => [...(r.series ?? []), ...(r.pop ? [r.pop] : [])];
  const pairs = all(a).flatMap((x) => all(b).map((y) => ({ a: x, b: y, gap: Math.abs(x[0] - y[0]) })));
  const best = pairs.sort((x, y) => x.gap - y.gap || y.a[0] - x.a[0])[0];
  if (!best || best.gap > 10) return null;
  const off = Math.max(best.a[1] / best.b[1], best.b[1] / best.a[1]) - 1;
  return { ...best, same: off <= 0.05 + best.gap / 100, other: off > 1 / 3 };
}

/** How far a point is outside a shape, in km: from the nearest of its edges. */
function kmOutside(shape, [lon, lat]) {
  if (geoContains(shape, [lon, lat])) return 0;
  const k = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (const ring of (shape.geometry.type === "Polygon" ? [shape.geometry.coordinates] : shape.geometry.coordinates).flat())
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = [(ring[i - 1][0] - lon) * k, ring[i - 1][1] - lat];
      const [bx, by] = [(ring[i][0] - lon) * k - ax, ring[i][1] - lat - ay];
      const t = Math.min(1, Math.max(0, -(ax * bx + ay * by) / (bx * bx + by * by || 1)));
      best = Math.min(best, Math.hypot(ax + t * bx, ay + t * by));
    }
  return best * 111.195;
}
/** How closely an outline at 1:10m is drawn. */
const DRAWN_TO = 1.5;

(async () => {
  const only = new Set((process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean));
  const asked = (r) => !only.size || only.has(r.id);
  const base = new Map((await divisions()).map((b) => [b.id, b]));
  const lines = fs.readFileSync(FILE, "utf8").split("\n");
  const at = new Map();
  const rows = lines.flatMap((l, i) => {
    const m = l.match(/^(\s+)("\{\\"id\\".*\}")(,?)(\r?)$/);
    if (!m) return [];
    const r = JSON.parse(JSON.parse(m[2]));
    at.set(r.id, { i, m });
    return [r];
  });
  for (const id of only) if (!at.has(id)) throw new Error(`no division ${id}`);
  const apart = rows.filter((r) => base.get(r.id)?.apart && asked(r));
  const shape = outlines();
  const named = new Map();
  for (const r of rows) named.set(`${r.cc}|${r.name}`, (named.get(`${r.cc}|${r.name}`) ?? 0) + 1);
  const outlineFor = new Map();
  /**
   * The outline of a division: the one of its name - of two divisions of one name, Tashkent and the region around it, the
   * shape that holds its label point - or the one no other division is named for that holds that point.
   */
  const outlineOf = (r) => {
    if (outlineFor.has(r.id)) return outlineFor.get(r.id);
    const holds = (s) => geoContains(s, [r.lon, r.lat]);
    let o = shape.get(`${r.cc}|${r.name}`) ?? [...shape].find(([k, x]) => x.cc === r.cc && !named.has(k) && x.shapes.some(holds))?.[1];
    if (o && named.get(`${r.cc}|${r.name}`) > 1) {
      const its = o.shapes.filter(holds);
      if (its.length) o = { cc: o.cc, shapes: its, km2: its.reduce((n, s) => n + areaKm2(s), 0) };
    }
    outlineFor.set(r.id, o);
    return o;
  };

  // ── Who carries which code ──
  const carriers = new Map();
  const carries = new Map();
  for (const c of await ask(`SELECT ?item ?code ?rank ?end WHERE { ?item p:P300 ?s . ?s ps:P300 ?code ; wikibase:rank ?rank . OPTIONAL { ?s pq:P582 ?end } }`)) {
    (carriers.get(c.code) ?? carriers.set(c.code, []).get(c.code)).push(c.item);
    if (!/Deprecated/.test(c.rank)) (carries.get(c.item) ?? carries.set(c.item, []).get(c.item)).push(c.code);
  }
  if (carriers.size < 4000) throw new Error("Wikidata holds about five thousand ISO 3166-2 codes");
  const byCode = (r) => (r.code && !carries.get(r.qid)?.includes(r.code) ? [...new Set(carriers.get(r.code) ?? [])].filter((q) => q !== r.qid) : []);

  const facts = await factsOf([...new Set([...rows.map((r) => r.qid).filter(Boolean), ...carriers.values()].flat())].sort());

  // ── The four tests ──
  const nameOf = (r, f, held) => {
    const want = fold(r.name);
    if (f.names.some((n) => sameName(n, want))) return true;
    // Named for the place whose record is held, where that is the division's name spelt otherwise: Tashauz is Daşoguz, and this Daşoguz Region.
    return Boolean(held?.label && held.names.includes(want) && f.names.some((n) => has(n, fold(held.label))));
  };
  const areaOf = (r, f) => {
    const o = outlineOf(r);
    const said = [...f.areas, f.box].filter(Boolean);
    return !o || !said.length ? null : said.some((a) => agree(a, o.km2));
  };
  /** Two records state one area, to within one in fifty. */
  const oneArea = (f, g) => [...f.areas, f.box].filter(Boolean).some((a) => [...g.areas, g.box].filter(Boolean).some((b) => Math.abs(a / b - 1) < 0.02));
  const pointOf = (r, f) => {
    const o = outlineOf(r);
    return !o || !f.points.length ? null : f.points.some((p) => o.shapes.some((s) => geoContains(s, p)));
  };
  // What the divisions of each country and kind are: the classes of the records there that agree in name, area and point.
  const classes = new Map();
  for (const r of rows) {
    const f = r.qid && facts.get(r.qid);
    if (!f || !nameOf(r, f) || !areaOf(r, f) || !pointOf(r, f)) continue;
    const key = `${r.cc}|${r.kind ?? ""}`;
    const list = classes.get(key) ?? classes.set(key, new Map()).get(key);
    for (const [c, l] of f.kinds) if (!PLACE.test(l)) list.set(c, (list.get(c) ?? new Set()).add(r.qid));
  }
  /** And what most of a country's divisions are, whatever Natural Earth calls each: it has six of Madagascar's regions as the provinces they replaced. */
  const most = new Map();
  for (const [key, list] of classes) {
    const cc = key.slice(0, 2);
    const m = most.get(cc) ?? most.set(cc, { all: new Set(), by: new Map() }).get(cc);
    for (const [c, set] of list) for (const q of set) m.all.add(q), (m.by.get(c) ?? m.by.set(c, new Set()).get(c)).add(q);
  }
  const usual = (r, q) => {
    const m = most.get(r.cc);
    return Boolean(m) && facts.get(q).kinds.some(([c]) => others(m.by.get(c), q) >= Math.max(2, m.all.size / 2));
  };
  /** The classes of the records that carry a country's codes: what ISO 3166-2 counts as its divisions. */
  const coded = new Map();
  for (const [q, codes] of carries) for (const [c, l] of facts.get(q)?.kinds ?? []) if (!PLACE.test(l)) for (const cc of new Set(codes.map((x) => x.slice(0, 2)))) (coded.get(`${cc}|${c}`) ?? coded.set(`${cc}|${c}`, new Set()).get(`${cc}|${c}`)).add(q);
  const others = (set, q) => (set ? set.size - (set.has(q) ? 1 : 0) : 0);
  /** By its sisters, two or more of them; or by the word Natural Earth has for it. Null, and not false, where it is neither and has no sisters to be unlike. */
  const kindOf = (r, q) => {
    const list = classes.get(`${r.cc}|${r.kind ?? ""}`);
    const words = (r.kind ?? "").split(/[|(]/).map(fold).filter(Boolean);
    if (facts.get(q).kinds.some(([c, l]) => others(list?.get(c), q) >= 2 || words.some((w) => has(fold(l), w)))) return true;
    return [...(list?.values() ?? [])].some((set) => others(set, q) >= 2) ? false : null;
  };
  /** Of a record tried: also where it is what most of the country's divisions are, or of a class that carries its codes, or where Natural Earth states no kind to differ from. */
  const kindFits = (r, q) => !r.kind || kindOf(r, q) === true || usual(r, q) || ((carriers.get(r.code) ?? []).includes(q) && facts.get(q).kinds.some(([c]) => others(coded.get(`${r.cc}|${c}`), q) >= 2));

  // ── Which rows are in question ──
  /** Not of the outline's size, and failing a second test too: a record of its name, its kind and its place is its own, and it is the outline that is of another extent. */
  const unlike = (r) => {
    const f = facts.get(r.qid);
    return areaOf(r, f) === false && outlineOf(r).km2 >= 30 && (!nameOf(r, f) || !pointOf(r, f) || kindOf(r, r.qid) === false);
  };
  // A record with no name at all is one that has been merged into another: Wikidata leads from it to that one, and it is the same place.
  const inQuestion = rows.filter((r) => asked(r) && !base.get(r.id)?.apart && r.qid && facts.get(r.qid).names.length && (byCode(r).length || unlike(r)));
  await boxAreas(facts, [...new Set(inQuestion.flatMap((r) => [r.qid, ...byCode(r)]))].sort());

  // By name, for one still so with its infobox read, and whose code finds nothing of its name, size and place.
  const search = inQuestion.filter((r) => unlike(r) && !byCode(r).some((q) => nameOf(r, facts.get(q), facts.get(r.qid)) && areaOf(r, facts.get(q)) && pointOf(r, facts.get(q))));
  const byName = new Map();
  for (const batch of batches(search, 4))
    await Promise.all(
      batch.map(async (r) => {
        const hits = new Set();
        for (const n of new Set([r.name, facts.get(r.qid).label].filter(Boolean)))
          for (const x of await cached(`search-${hash(n)}.json`, async () => (await api("https://www.wikidata.org/w/api.php", { action: "wbsearchentities", search: n, language: "en", type: "item", limit: "50" })).search.map((h) => h.id))) hits.add(x);
        hits.delete(r.qid);
        byName.set(r.id, [...hits]);
      }),
    );
  const more = [...new Set([...byName.values()].flat())].filter((q) => !facts.has(q)).sort();
  for (const [q, f] of await factsOf(more)) facts.set(q, f);
  // Only what lies in the outline is a place of this name here; and only that is worth an article's reading.
  for (const r of search) byName.set(r.id, byName.get(r.id).filter((q) => pointOf(r, facts.get(q))));
  await boxAreas(facts, [...new Set([...byName.values()].flat())].sort());

  // ── The judgement ──
  const holder = new Map(rows.filter((r) => r.qid).map((r) => [r.qid, r]));
  const verdicts = inQuestion.map((r) => {
    const held = facts.get(r.qid);
    const tried = [...new Set([...byCode(r), ...(byName.get(r.id) ?? [])])].map((q) => {
      const f = facts.get(q);
      // Where there is nothing to tell its kind by, and the record held is of another name and lies outside the outline, the other three decide.
      const kind = kindFits(r, q) || (kindOf(r, q) === null && !nameOf(r, held) && pointOf(r, held) === false);
      return { q, f, name: nameOf(r, f, held), kind, area: areaOf(r, f), point: pointOf(r, f) };
    });
    let pass = tried.filter((t) => t.name && t.kind && t.area && t.point && !(holder.has(t.q) && holder.get(t.q) !== r));
    if (pass.length > 1 && pass.some((t) => !t.f.gone)) pass = pass.filter((t) => !t.f.gone);
    if (pass.length > 1 && pass.some((t) => byCode(r).includes(t.q))) pass = pass.filter((t) => byCode(r).includes(t.q));
    return { r, held, tried, pass, size: areaOf(r, held), kind: kindOf(r, r.qid) };
  });

  // ── The rows as the records that pass would have them ──
  const maybe = verdicts.filter((v) => v.pass.length === 1);
  for (const v of maybe) v.to = v.pass[0].q;
  const own = new Map(rows.filter((r) => r.qid).map((r) => [r.qid, r.name]));
  const rebuild = async (list) => {
    const b = list.map(([r, q]) => ({ ...base.get(r.id), qid: q }));
    const got = await describe(b, await recordsFor(b.map((x) => x.qid).filter(Boolean)), own);
    // Where the record's own area is not the outline's and its article's infobox's is - which is how it passed - the infobox's is the one to give.
    return new Map(
      got.map((x) => {
        const { box } = facts.get(x.qid) ?? {};
        const o = outlineOf(x);
        return [x.id, o && box && x.areaKm2 && !agree(x.areaKm2, o.km2) && agree(box, o.km2) ? { ...x, areaKm2: box, areaBy: "wp" } : x];
      }),
    );
  };
  const first = await rebuild(maybe.map((v) => [v.r, v.to]));
  for (const v of maybe) {
    v.people = people(v.r, first.get(v.r.id));
    // Of its people, a record is the division's whatever its area says: a city, and the council area that is that city.
    v.why = v.size === false ? (v.people?.same ? null : "area") : v.kind === false && v.people?.other ? "people" : null;
    // Both of the name, kind, size and place, and not of the same people: a county with the cities inside it, and without. Said, and left.
    v.extent = !v.why && v.people && !v.people.same && !oneArea(facts.get(v.to), v.held);
  }
  const change = maybe.filter((v) => v.why);
  for (const v of change) own.delete(v.r.qid), own.set(v.to, v.r.name);
  // A record freed, for the division without one whose code it carries.
  const freed = new Set(change.map((v) => v.r.qid).filter((q) => !change.some((v) => v.to === q)));
  const given = rows.filter((r) => asked(r) && !r.qid && r.code).flatMap((r) => {
    const q = [...freed].find((x) => carries.get(x)?.includes(r.code));
    if (!q) return [];
    const f = facts.get(q);
    return nameOf(r, f) && kindFits(r, q) && areaOf(r, f) && pointOf(r, f) ? [{ r, held: null, to: q, why: "freed" }] : [];
  });
  for (const v of given) own.set(v.to, v.r.name);

  // ── The divisions under another's code ──
  const now = new Map(rows.filter((r) => r.qid).map((r) => [r.qid, r.id]));
  for (const v of [...change, ...given]) now.delete(v.r.qid), now.set(v.to, v.r.id);
  const gnOf = (r) => base.get(r.id).gnNe;
  const byGn = new Map();
  const gns = [...new Set(apart.map(gnOf).filter(Boolean))].sort((a, b) => a - b);
  if (gns.length) for (const x of await ask(`SELECT DISTINCT ?x ?g WHERE { VALUES ?g { ${gns.map((g) => `"${g}"`).join(" ")} } ?x wdt:P1566 ?g }`)) (byGn.get(Number(x.g)) ?? byGn.set(Number(x.g), []).get(Number(x.g))).push(x.x);
  const near = (r, f) => {
    const o = outlineOf(r);
    return !o || !f.points.length ? null : Math.min(...f.points.flatMap((p) => o.shapes.map((s) => kmOutside(s, p))));
  };
  /** Its name, and the same without what only says its kind, and with East for Eastern. */
  const calls = (r) => [...new Set([r.name, r.kind === "City" ? r.name.replace(/ City$/, "") : r.name, r.name.replace(/^(North|South|East|West)ern /, "$1 ")])];
  const tested = (r, q) => {
    const f = facts.get(q);
    const off = near(r, f);
    // The code its row has is the one of the record it was given, and says nothing for it.
    const it = { ...r, code: undefined };
    return { q, f, off, name: calls(r).some((name) => nameOf({ ...r, name }, f)), kind: kindFits(it, q) || kindOf(it, q), area: areaOf(r, f), point: off === null ? null : off <= DRAWN_TO, gn: (byGn.get(gnOf(r)) ?? []).includes(q) };
  };
  await boxAreas(facts, apart.map((r) => r.qid).filter(Boolean).sort());
  const settled = apart.map((r) => {
    const held = r.qid ? tested(r, r.qid) : null;
    return { r, held, stands: Boolean(held && held.name && held.point && held.kind !== false && (held.area !== false || held.kind === true)) };
  });
  const seek = settled.filter((v) => !v.stands);
  for (const batch of batches(seek, 4))
    await Promise.all(
      batch.map(async (v) => {
        const found = await cached(`search-${hash(v.r.name)}.json`, async () => (await api("https://www.wikidata.org/w/api.php", { action: "wbsearchentities", search: v.r.name, language: "en", type: "item", limit: "50" })).search.map((h) => h.id));
        v.hits = [...new Set([...found, ...(byGn.get(gnOf(v.r)) ?? [])])].filter((q) => q !== v.r.qid);
      }),
    );
  for (const [q, f] of await factsOf([...new Set(seek.flatMap((v) => v.hits))].filter((q) => !facts.has(q)).sort())) facts.set(q, f);
  for (const v of seek) v.hits = v.hits.filter((q) => (near(v.r, facts.get(q)) ?? Infinity) <= DRAWN_TO || (byGn.get(gnOf(v.r)) ?? []).includes(q));
  await boxAreas(facts, [...new Set(seek.flatMap((v) => v.hits))].sort());
  for (const v of seek) {
    v.tried = v.hits.map((q) => ({ ...tested(v.r, q), by: now.get(q) }));
    let pass = v.tried.filter((t) => t.kind === true && !t.f.gone && !t.by && ((t.name && t.point) || (t.gn && t.area && (t.name || t.point))));
    if (pass.length > 1 && pass.some((t) => t.area)) pass = pass.filter((t) => t.area);
    v.pass = pass;
    if (pass.length === 1) v.took = pass[0];
  }
  // One record passing for two of them is neither's.
  for (const v of seek) if (v.took && seek.some((x) => x !== v && x.took?.q === v.took.q)) throw new Error(`${v.took.q} passes for ${v.r.id} and another`);
  const placed = seek.filter((v) => v.took || v.r.qid).map((v) => ({ r: v.r, held: v.held?.f ?? null, to: v.took?.q ?? "", why: "apart" }));
  for (const v of placed) own.delete(v.r.qid), v.to && own.set(v.to, v.r.name);

  const all = [...change, ...given, ...placed].sort((a, b) => (a.r.id < b.r.id ? -1 : 1));
  const built = await rebuild(all.map((v) => [v.r, v.to]));

  // ── What was done, and what was not ──
  const km = (v) => Math.round(outlineOf(v.r)?.km2 ?? 0);
  const kinds = (q) => facts.get(q).kinds.map((k) => k[1]).slice(0, 3).join(", ") || "no class";
  const show = (x) => (x === undefined ? "none" : Array.isArray(x) ? (Array.isArray(x[0]) ? `${x.length} years` : typeof x[0] === "number" ? `${x[1]} (${x[0]})` : `${x.length} named`) : String(x));
  console.log(`\n${rows.length} divisions, ${rows.filter((r) => r.qid).length} with a record; ${inQuestion.length} in question: ${rows.filter((r) => r.qid && byCode(r).length).length} whose code another record carries, the rest by their size\n`);
  console.log(`CHANGED (${all.length})`);
  for (const v of all) {
    const next = built.get(v.r.id);
    console.log(`\n${v.r.id} ${v.r.name}${v.r.kind ? `, ${v.r.kind}` : ""} · outline ${km(v)} km2 · ${{ area: "the record held is not of its size", people: "the record held is of another kind, and its people are not the division's", freed: "had no record, and this one carries its code", apart: "its code is another's, and Natural Earth's record is none or not its own" }[v.why]}`);
    if (v.people) console.log(`  people ${show(v.people.a)} by the one held, ${show(v.people.b)} by the other`);
    console.log(`  was ${v.r.qid ? `${v.r.qid} ${facts.get(v.r.qid).label} (${kinds(v.r.qid)})` : "without a record"}\n  now ${v.to ? `${v.to} ${facts.get(v.to).label ?? facts.get(v.to).article} (${kinds(v.to)})${facts.get(v.to).gone ? `, abolished ${facts.get(v.to).gone}` : ""}` : "without a record"}`);
    for (const k of [...new Set([...Object.keys(v.r), ...Object.keys(next)])]) if (k !== "qid" && JSON.stringify(v.r[k]) !== JSON.stringify(next[k])) console.log(`    ${k}: ${show(v.r[k])} -> ${show(next[k])}`);
  }
  const say = (t) => `${t.q} ${t.f.label} (${kinds(t.q)}): ${["name", "kind", "area", "point"].map((k) => `${k} ${t[k] === null ? "not stated" : t[k] ? "yes" : "NO"}`).join(", ")}`;
  const word = { true: "yes", false: "NO", null: "not stated" };
  const line = (r, t) => `${t.q} ${t.f.label ?? t.f.article} (${kinds(t.q)}): name ${word[t.name]}, kind ${word[t.kind]}, area ${t.area === null ? "not stated" : `${[...t.f.areas.map((a) => Number(a.toFixed(1))), t.f.box && `${t.f.box} in its infobox`].filter(Boolean).join(", ")} for ${outlineOf(r).km2.toFixed(1)} km2 - ${word[t.area]}`}, point ${t.off === null ? "not stated" : t.off === 0 ? "yes" : `${t.off.toFixed(1)} km outside, ${t.point ? "yes" : "NO"}`}${t.gn ? ", its GeoNames id" : ""}${t.by ? `, held by ${t.by}` : ""}${t.f.gone ? `, abolished ${t.f.gone}` : ""}`;
  console.log(`\nUNDER ANOTHER'S CODE (${settled.length}): ${settled.filter((v) => v.stands).length} with Natural Earth's own record, ${settled.filter((v) => v.took).length} with another found, ${settled.filter((v) => !v.stands && !v.took).length} without one`);
  for (const v of settled) {
    const t = v.stands ? v.held : v.took;
    console.log(`  ${v.r.id} ${v.r.name}${v.r.kind ? `, ${v.r.kind}` : ""}: ${t ? line(v.r, t) : "NO RECORD"}`);
    if (!t) for (const x of [...(v.held ? [v.held] : []), ...v.tried.filter((x) => (x.name && x.kind) || x.gn)]) console.log(`      not ${line(v.r, x)}`);
  }
  const two = verdicts.filter((v) => v.extent);
  const same = verdicts.filter((v) => !v.extent).filter((v) => !all.some((x) => x.r === v.r) && (v.size !== false || v.people?.same));
  const left = verdicts.filter((v) => !all.some((x) => x.r === v.r) && v.size === false && !v.people?.same);
  console.log(`\nLEFT: the record held is not of the outline's size, and no other passes (${left.length})`);
  for (const v of left) console.log(`  ${v.r.id} ${v.r.name}: holds ${v.r.qid} ${v.held.label} (${kinds(v.r.qid)}), ${[...v.held.areas.map(Math.round), v.held.box && `${v.held.box} in its infobox`].filter(Boolean).join(", ")} for ${km(v)} km2; name ${nameOf(v.r, v.held) ? "yes" : "NO"}, point ${pointOf(v.r, v.held) ? "yes" : "NO"}${v.tried.filter((t) => t.point || byCode(v.r).includes(t.q)).slice(0, 4).map((t) => `\n      ${say(t)}`).join("")}`);
  console.log(`\nTWO EXTENTS: both records agree with the division, and they do not count the same people; left (${two.length})`);
  for (const v of two) console.log(`  ${v.r.id} ${v.r.name}: ${v.r.qid} (${kinds(v.r.qid)}) ${show(v.people.a)}, ${Math.round(v.held.areas[0] ?? v.held.box)} km2; ${v.to} (${kinds(v.to)}) ${show(v.people.b)}, ${Math.round(facts.get(v.to).areas[0] ?? facts.get(v.to).box)} km2; outline ${km(v)} km2${facts.get(v.to).article ? "" : "; the second has no article"}`);
  console.log(`\nKEPT: another record carries the code, and nothing shows the one held to be another place's (${same.length})`);
  for (const v of same) console.log(`  ${v.r.id} ${v.r.name}: ${v.r.qid} ${v.held.label}${v.people ? ` · ${v.people.same ? "the same people" : "not the same people"}: ${show(v.people.a)}, and ${show(v.people.b)} by ${v.to}` : ""}`);
  console.log(`\n--only=${all.map((v) => v.r.id).join(",")}`);
  if (process.argv.includes("--dry") || !(all.length || apart.length)) return;

  // ── The borders of the divisions around them: those whose record names one taken, or one no longer held, or one apart ──
  const touched = [...new Set([...all.flatMap((v) => [v.to, v.r.qid]), ...settled.filter((v) => v.stands).map((v) => v.r.qid)].filter(Boolean))].sort();
  const beside = await ask(`SELECT ?x ?y WHERE { VALUES ?y { ${touched.map((q) => `wd:${q}`).join(" ")} } ?x p:P47 ?s . ?s ps:P47 ?y ; a wikibase:BestRank . FILTER NOT EXISTS { ?s pq:P582 ?end } }`);
  const put = new Map(all.map((v) => [v.r.id, built.get(v.r.id)]));
  const around = new Map();
  for (const b of beside) {
    const r = holder.get(b.x);
    if (!r || put.has(r.id)) continue;
    const a = around.get(r.id) ?? around.set(r.id, { r, add: new Set(), drop: new Set() }).get(r.id);
    if (own.has(b.y)) a.add.add(own.get(b.y));
    else a.drop.add(all.find((v) => v.r.qid === b.y).r.name);
  }
  let edged = 0;
  for (const { r, add, drop } of around.values()) {
    const next = [...new Set([...(r.borders ?? []).filter((n) => !drop.has(n)), ...add])].sort((x, y) => x.localeCompare(y));
    if (JSON.stringify(next) === JSON.stringify(r.borders ?? [])) continue;
    console.log(`  borders of ${r.id} ${r.name}: ${[...add].filter((n) => !r.borders?.includes(n)).map((n) => `+${n}`).join(" ")} ${[...drop].filter((n) => r.borders?.includes(n) && !next.includes(n)).map((n) => `-${n}`).join(" ")}`);
    const { borders: _b, ...rest } = r;
    put.set(r.id, next.length ? { ...rest, borders: next } : rest);
    edged++;
  }

  for (const [id, r] of put) {
    const { i, m } = at.get(id);
    lines[i] = `${m[1]}${JSON.stringify(JSON.stringify(r))}${m[3]}${m[4]}`;
  }
  fs.writeFileSync(FILE, lines.join("\n"));
  console.log(`\nwrote ${all.length} divisions from another record, and the borders of ${edged} beside them, in src/data/subnations.ts - now run build-subnation-areas.cjs`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
