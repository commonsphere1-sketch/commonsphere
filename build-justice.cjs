/**
 * Builds src/data/justice.ts — each country's legal system, the police and
 * judges who staff its courts, and the people convicted of an offence and held
 * in prison for it.
 *
 * Sources:
 *
 *   CIA World Factbook,        "Legal system" in each country's Government
 *     final edition (January   section, as written, and which of the four
 *     2026), public domain     traditions that line names (see TRADITIONS)
 *   Eurostat                   police officers and professional judges, with
 *                              its rate per 100,000 inhabitants; people
 *                              convicted of homicide, rape, sexual assault and
 *                              bribery; people in prison for each: Europe
 *   US Bureau of Labor         police and sheriff's patrol officers, and
 *     Statistics               judges, employed across the United States
 *   World Bank, population     to set those two counts beside the people they
 *     (SP.POP.TOTL)            serve: the one figure worked out here
 *
 * The staff and the convictions were the UNODC's until 1 January 2027; its
 * terms are for non-commercial use. No open source gives them outside Europe
 * and the United States. The stages of a case, prosecutors and prison staff,
 * and the articles the old Crime page quoted, went with that page.
 *
 * A tradition is read off the Factbook's own words, before the first
 * semicolon of its line (what follows is about judicial review): "civil",
 * "Roman-Dutch" or "Napoleonic" is civil law; "common law" is common law;
 * "Islamic", "sharia", "religious", "canon", "Jewish", "Hindu", "Muslim" or
 * "Buddhist" is religious law; "customary", "traditional" or "tribal" is
 * customary law. A line naming several is a mixed system and is counted under
 * each. A line naming none - "the laws of France apply" - is kept as written
 * and counted under none.
 *
 *   node build-justice.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const L = require("./open-figures-lib.cjs");
const C = require("./open-crime-lib.cjs");

const OUT = path.join(__dirname, "src/data/justice.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const FACTBOOK = path.join(os.tmpdir(), "commonsphere-geography");
const CACHE = path.join(os.tmpdir(), "commonsphere-justice");
for (const d of [FACTBOOK, CACHE]) fs.mkdirSync(d, { recursive: true });

const REPO = "https://raw.githubusercontent.com/factbook/factbook.json/master";

/** Factbook entries with no internet country code of their own (as in build-country-politics.cjs). */
const BY_PATH = { GB: "europe/uk", UM: "australia-oceania/um", GS: "south-america/sx", SJ: "europe/sv", XK: "europe/kv", EH: "africa/wi" };

/** The four traditions, and the words in the Factbook's line that name each. */
const TRADITIONS = [
  { id: "civil", name: "Civil law", re: /\bcivil\b|roman-dutch|napoleonic/i },
  { id: "common", name: "Common law", re: /common[- ]law/i },
  { id: "religious", name: "Religious law", re: /islamic|sharia|shari['’]a|religious|canon|jewish|hindu|muslim|buddhist/i },
  { id: "customary", name: "Customary law", re: /customary|traditional|tribal/i },
];

/** The staff, by Eurostat's code for each and the US occupation that answers to it. */
const STAFF = [
  { id: "police", eu: "OC5412", us: "333051" },
  { id: "judges", eu: "OC2612A", us: "231023" },
];
/** The kinds of offence both of Eurostat's tables hold, by its class for each. */
const KINDS = [
  { id: "homicide", iccs: "ICCS0101" },
  { id: "rape", iccs: "ICCS03011" },
  { id: "sexualAssault", iccs: "ICCS03012" },
  { id: "bribery", iccs: "ICCS07031" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchTo(url, at, binary) {
  if (fs.existsSync(at)) return;
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(at, binary ? Buffer.from(await res.arrayBuffer()) : await res.text());
      return;
    } catch (e) {
      if (i === 4) throw new Error(`${url}: ${e.message}`);
      await sleep(2000 * (i + 1));
    }
  }
}
const readJson = async (url, at) => (await fetchTo(url, at), JSON.parse(fs.readFileSync(at, "utf8")));

const entities = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&ndash;|&mdash;/g, "-");
const plain = (v) => entities(String((v && typeof v === "object" ? v.text : v) ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function loadCountries() {
  const bundle = path.join(CACHE, "countriesData.cjs");
  execSync(`npx esbuild src/data/countriesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  delete require.cache[bundle];
  return require(bundle).countriesData;
}

(async () => {
  const countries = loadCountries();

  // ── Legal systems: the Factbook's line for each country ─────────────────
  const tree = await readJson("https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1", path.join(FACTBOOK, "tree.json"));
  const files = tree.tree.filter((x) => x.type === "blob" && /^[a-z-]+\/[a-z]{2}\.json$/.test(x.path)).map((x) => x.path.replace(/\.json$/, ""));
  const entry = async (f) => readJson(`${REPO}/${f}.json`, path.join(FACTBOOK, f.replace("/", "__") + ".json"));
  await L.pool(files, 12, entry); // several at a time; the loops below then read the copies kept
  const byTld = new Map();
  for (const f of files) {
    const m = /\.([a-z]{2})\b/.exec(plain((await entry(f)).Communications?.["Internet country code"]));
    if (!m) continue;
    const code = m[1].toUpperCase() === "UK" ? "GB" : m[1].toUpperCase();
    (byTld.get(code) || byTld.set(code, []).get(code)).push(f);
  }
  const legal = {};
  for (const c of countries) {
    const p = BY_PATH[c.code] ?? (byTld.get(c.code)?.length === 1 ? byTld.get(c.code)[0] : null);
    if (!p) continue;
    const line = plain((await entry(p)).Government?.["Legal system"]);
    if (!line) continue;
    const first = line.split(";")[0];
    legal[c.id] = { traditions: TRADITIONS.filter((t) => t.re.test(first)).map((t) => t.id), text: line.length > 260 ? line.slice(0, line.lastIndexOf(" ", 257)) + "…" : line };
  }
  const nLegal = Object.keys(legal).length;
  const classed = Object.values(legal).filter((l) => l.traditions.length).length;
  if (nLegal < 200 || classed < 180) throw new Error(`legal systems: ${nLegal} countries read, ${classed} placed in a tradition`);

  // ── The staff, the convicted and the prisoners: Eurostat, and two US counts ──
  const [jobs, sentenced, bribes, prisoners, people, usPolice, usJudges] = await Promise.all([
    C.eurostat("crim_just_job"), C.eurostat("crim_hom_soff"), C.eurostat("crim_just_bri"), C.eurostat("crim_pris_off"),
    L.worldBank("SP.POP.TOTL", C.OLDEST), C.usStaff(STAFF[0].us), C.usStaff(STAFF[1].us),
  ]);
  const idOf = Object.fromEntries(countries.map((c) => [c.code, c.id]));
  const whole = (rows) => rows.filter((r) => !r.of && r.sex === "T");
  const staff = {};
  for (const s of STAFF) {
    const mine = whole(jobs).filter((r) => r.isco08 === s.eu);
    const count = C.newest(mine.filter((r) => r.unit === "NR" && r.v > 0));
    for (const [p, n] of Object.entries(count)) {
      const rate = mine.find((r) => r.place === p && r.year === n.year && r.unit === "P_HTHAB");
      if (rate && idOf[p]) (staff[idOf[p]] ??= {})[s.id] = [Math.round(n.v), n.year, Math.round(rate.v * 10) / 10, "eurostat"];
    }
  }
  for (const [s, n] of [[STAFF[0], usPolice], [STAFF[1], usJudges]]) {
    // The newest population the Bank has, no later than the count's own year and no more than two before it.
    const y = [n.year, n.year - 1, n.year - 2].find((y) => people.USA?.[y]);
    if (!y) throw new Error(`no US population near ${n.year}`);
    (staff.us ??= {})[s.id] = [n.v, n.year, Math.round((n.v / people.USA[y]) * 1e6) / 10, "bls"];
  }
  const outcomes = {};
  const put = (rows, kind, what) => {
    for (const [p, r] of Object.entries(C.newest(rows))) if (idOf[p]) ((outcomes[idOf[p]] ??= {})[kind] ??= {})[what] = [Math.round(r.v), r.year];
  };
  for (const k of KINDS) {
    const convicted = (k.id === "bribery" ? whole(bribes) : whole(sentenced).filter((r) => r.iccs === k.iccs)).filter((r) => r.leg_stat === "PER_CNV" && r.unit === "NR");
    put(convicted, k.id, "convicted");
    put(whole(prisoners).filter((r) => r.iccs === k.iccs && r.unit === "NR"), k.id, "held");
  }
  const nStaff = Object.keys(staff).length, nOutcomes = Object.keys(outcomes).length;
  if (nStaff < 30 || nOutcomes < 30) throw new Error(`${nStaff} countries with staff, ${nOutcomes} with convictions or prisoners`);

  // ── Write ───────────────────────────────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);
  const q = (v) => JSON.stringify(v);
  const obj = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${q(v)}`).join(", ")} }`;
  fs.writeFileSync(
    OUT,
    `/**
 * Justice: each country's legal system, the police and judges who staff its
 * courts, and the people convicted of an offence and held in prison for it.
 *
 * GENERATED by build-justice.cjs on ${today} — do not edit by hand; change
 * the script and re-run it. The script says how each part is read.
 */
export const JUSTICE_SOURCES = {
  legal: { label: "CIA World Factbook, final edition (January 2026) — Government: legal system (public domain)", url: "https://github.com/factbook/factbook.json" },
  eurostat: ${q(C.SOURCES.staff)},
  bls: ${q(C.SOURCES.bls)},
  convicted: ${q(C.SOURCES.convicted)},
  held: ${q(C.SOURCES.held)},
};

export type Tradition = ${TRADITIONS.map((t) => q(t.id)).join(" | ")};
/** The four legal traditions, as the section names them. */
export const TRADITIONS: { id: Tradition; name: string }[] = [
${TRADITIONS.map((t) => `  { id: ${q(t.id)}, name: ${q(t.name)} },`).join("\n")}
];

/** Each country's legal system: the traditions the Factbook's line names (none, one or several), and the line. Keyed by the site's country id. */
export const LEGAL_SYSTEMS: Record<string, { traditions: Tradition[]; text: string }> = {
${Object.entries(legal).map(([id, l]) => `  ${q(id)}: { traditions: ${q(l.traditions)}, text: ${q(l.text)} },`).join("\n")}
};

/** The kinds of offence Eurostat counts the convicted and the prisoners of. */
export type OffenceKind = ${KINDS.map((k) => q(k.id)).join(" | ")};
/** [people, year] */
export type Counted = [people: number, year: number];
/** The people convicted of each kind of offence in a year, and the people held in prison for it: Europe, from Eurostat. No sentence is published, so none is here. */
export const JUSTICE_OUTCOMES: Record<string, Partial<Record<OffenceKind, { convicted?: Counted; held?: Counted }>>> = {
${Object.entries(outcomes).sort().map(([id, o]) => `  ${q(id)}: ${q(o)},`).join("\n")}
};

export type StaffKind = ${STAFF.map((s) => q(s.id)).join(" | ")};
/** [count, year, per 100,000 people, its source]. Eurostat gives the rate with the count; for the United States it is the count over the World Bank's population, worked out by the script. */
export type StaffFigure = [count: number, year: number, per100k: number, source: "eurostat" | "bls"];
/** Police officers and professional judges, each for the latest year reported: Europe and the United States. */
export const JUSTICE_STAFF: Record<string, Partial<Record<StaffKind, StaffFigure>>> = {
${Object.entries(staff).sort().map(([id, s]) => `  ${q(id)}: { ${Object.entries(s).map(([k, v]) => `${k}: ${q(v)}`).join(", ")} },`).join("\n")}
};
`,
  );

  console.log(`wrote ${path.relative(__dirname, OUT)}`);
  const tally = {};
  for (const l of Object.values(legal)) tally[l.traditions.join("+") || "none"] = (tally[l.traditions.join("+") || "none"] || 0) + 1;
  console.log(`  legal systems: ${nLegal} countries, ${classed} placed in a tradition`);
  console.log("   ", Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", "));
  for (const t of TRADITIONS) console.log(`    ${t.name}: ${Object.values(legal).filter((l) => l.traditions.includes(t.id)).length} (alone ${Object.values(legal).filter((l) => l.traditions.length === 1 && l.traditions[0] === t.id).length})`);
  console.log("    none:", Object.entries(legal).filter(([, l]) => !l.traditions.length).map(([id, l]) => `${id} "${l.text.slice(0, 50)}"`).join("; "));
  console.log(`  staff: ${nStaff} countries; convictions or prisoners: ${nOutcomes}`);
  for (const id of ["us", "de", "fr", "tr"]) console.log(`    ${id}:`, q(staff[id]), q(outcomes[id]));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
