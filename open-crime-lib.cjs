/**
 * Crime, courts and prisons from sources a commercial site may use, in place of
 * the UNODC's own portal and the World Prison Brief (see open-figures-lib.cjs
 * for why those two are out):
 *
 *   Eurostat               crime and criminal justice, yearly, for some forty
 *                          European countries; reuse for any purpose with its
 *                          name given
 *   UNdata                 the UN Statistical Yearbook's table of homicide and
 *                          other recorded crime, most countries; "may be copied
 *                          freely, duplicated and further distributed provided
 *                          that UNdata is cited"
 *   World Bank             homicide, yearly, most countries; CC BY 4.0
 *   US Bureau of Justice   people in US prisons and jails; public domain
 *     Statistics
 *   US Bureau of Labor     police and judges employed in the US; public domain
 *     Statistics
 *
 * Nothing is estimated here. Used by build-crime.cjs, build-prison-rates.cjs
 * and build-justice.cjs; each answer is kept for the day, so the three read a
 * table once between them.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const L = require("./open-figures-lib.cjs");

/** Figures older than ten years are left out: beside newer ones they would read as current. */
const OLDEST = new Date().getFullYear() - 10;

const EU_PAGE = (code) => `https://ec.europa.eu/eurostat/databrowser/view/${code}/default/table`;
const SYB = "SYB68_328_202511_Intentional%20homicides%20and%20other%20crimes";
const SOURCES = {
  wb: { label: "World Bank — World Development Indicators, intentional homicides (CC BY 4.0)", url: "https://data.worldbank.org/indicator/VC.IHR.PSRC.P5" },
  eu: { label: "Eurostat — police-recorded offences (crim_off_cat)", url: EU_PAGE("crim_off_cat") },
  un: { label: "UNdata — UN Statistical Yearbook 2025, intentional homicides and other crimes", url: `https://data.un.org/_Docs/SYB/PDFs/${SYB}.pdf` },
  prisons: { label: "Eurostat — persons held in prison (crim_pris_cap)", url: EU_PAGE("crim_pris_cap") },
  unsentenced: { label: "Eurostat — prisoners by legal status (crim_pris_tri)", url: EU_PAGE("crim_pris_tri") },
  bjs: { label: "US BJS — Correctional Populations in the United States, 2023", url: "https://bjs.ojp.gov/library/publications/correctional-populations-united-states-2023-statistical-tables" },
  staff: { label: "Eurostat — personnel in the criminal justice system (crim_just_job)", url: EU_PAGE("crim_just_job") },
  bls: { label: "US BLS — Occupational Employment and Wage Statistics", url: "https://www.bls.gov/oes/" },
  convicted: { label: "Eurostat — persons convicted of homicide and sexual offences (crim_hom_soff)", url: EU_PAGE("crim_hom_soff") },
  held: { label: "Eurostat — prisoners by offence (crim_pris_off)", url: EU_PAGE("crim_pris_off") },
};

/** Eurostat's codes for places, as the site's: it writes Greece EL, and keeps the United Kingdom only in parts. */
const EU_GEO = { EL: "GR" };
const PARTS = { "UKC-L": ["GB", "England and Wales"] };

/** A Eurostat table as rows: { <dimension>: code, …, place, of?, year, v }. */
async function eurostat(code) {
  const j = JSON.parse(await L.get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${code}?sinceTimePeriod=2008`, `es-${code}-2008.json`));
  if (j.error || !j.value) throw new Error(`Eurostat ${code}: ${JSON.stringify(j.error ?? "no values").slice(0, 200)}`);
  const cats = j.id.map((d) => Object.entries(j.dimension[d].category.index).sort((a, b) => a[1] - b[1]).map(([k]) => k));
  const rows = [];
  for (const [k, v] of Object.entries(j.value)) {
    if (!Number.isFinite(v)) continue;
    let i = Number(k);
    const r = { v };
    for (let d = j.id.length - 1; d >= 0; d--) {
      r[j.id[d]] = cats[d][i % j.size[d]];
      i = Math.floor(i / j.size[d]);
    }
    const geo = r.geo;
    r.year = Number(r.time);
    if (PARTS[geo]) [r.place, r.of] = PARTS[geo];
    else if (/^[A-Z]{2}$/.test(EU_GEO[geo] ?? geo) && geo !== "EU") r.place = EU_GEO[geo] ?? geo;
    else continue;
    rows.push(r);
  }
  return rows;
}

/** One line of a CSV file, its quoted commas kept. */
function cells(line) {
  const out = [];
  let s = "", q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(s); s = ""; }
    else s += ch;
  }
  out.push(s);
  return out;
}

const UN_SERIES = {
  homicide: /^Intentional homicide rates per 100,000$/,
  assault: /^Assault rate per 100,000 population$/,
  kidnapping: /^Kidnapping at the national level/,
  robbery: /^Robbery at the national level/,
  theft: /^Theft at the national level/,
  sexualViolence: /^Total Sexual Violence at the national level/,
};
/** The UN Statistical Yearbook's crime table: rows of { key, place, year, v, of?, est? }. Its places carry the UN's number codes. */
async function undata() {
  const at = path.join(L.CACHE, `${SYB.slice(0, 20)}.csv`);
  if (!fs.existsSync(at)) {
    const res = await fetch(`https://data.un.org/_Docs/SYB/CSV/${SYB}.csv`, { headers: { "User-Agent": L.UA }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`UNdata: HTTP ${res.status}`);
    fs.writeFileSync(at, Buffer.from(await res.arrayBuffer()));
  }
  const rows = [];
  const notes = new Set();
  for (const line of fs.readFileSync(at, "latin1").split(/\r?\n/).slice(2)) {
    const [num, , year, series, value, note] = cells(line);
    if (!/^\d+$/.test(num ?? "")) continue;
    const key = Object.keys(UN_SERIES).find((k) => UN_SERIES[k].test(series));
    if (!key) continue;
    const place = num === "412" ? "XK" : new Intl.Locale(`und-${num.padStart(3, "0")}`).region;
    const v = Number(value.replace(/,/g, ""));
    if (!/^[A-Z]{2}$/.test(place) || !Number.isFinite(v) || value === "") continue;
    if (note) notes.add(note);
    const of = /^(.+) only\.$/.exec(note)?.[1];
    rows.push({ key, place, year: Number(year), v, ...(of ? { of } : {}), ...(/^Estimate/.test(note) ? { est: true } : {}) });
  }
  // A note the site does not know how to show would be a figure given without its warning.
  for (const n of notes) if (!/^(Estimate\.|.+ only\.)$/.test(n)) throw new Error(`UNdata: a footnote not provided for: ${n}`);
  for (const k of Object.keys(UN_SERIES)) if (!rows.some((r) => r.key === k)) throw new Error(`UNdata: no rows for ${k}`);
  return rows;
}

/** People held in US prisons and jails for every 100,000 residents of all ages: year → rate (BJS rounds to the nearest 10). */
async function usPrisonRate() {
  const dir = path.join(L.CACHE, "bjs-cpus23");
  const csv = path.join(dir, "cpus23stt03.csv");
  if (!fs.existsSync(csv)) {
    fs.mkdirSync(dir, { recursive: true });
    const res = await fetch("https://bjs.ojp.gov/document/cpus23st.zip", { headers: { "User-Agent": L.UA }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`BJS: HTTP ${res.status}`);
    const zip = path.join(dir, "cpus23st.zip");
    fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
    // Windows' own tar reads a zip.
    execFileSync(process.platform === "win32" ? path.join(process.env.SystemRoot, "System32", "tar.exe") : "bsdtar", ["-xf", zip, "-C", dir, "cpus23stt03.csv"]);
  }
  const out = {};
  const lines = fs.readFileSync(csv, "latin1").split(/\r?\n/).map(cells);
  const head = lines.findIndex((c) => c[0] === "Year");
  const col = lines[head].findLastIndex((c) => /in prison or local jail per 100,000 U\.S\..residents of all ages/i.test(c));
  if (col < 0) throw new Error(`BJS table 3: no column for residents of all ages (${lines[head].join(" | ")})`);
  for (const c of lines.slice(head + 1)) {
    const y = /^(\d{4})\b/.exec(c[0])?.[1];
    const v = Number((c[col] ?? "").replace(/,/g, ""));
    if (y && v) out[y] = v;
  }
  if (!out[2023]) throw new Error("BJS table 3: no 2023");
  return out;
}

/** People employed in an occupation across the US: { year, v }. */
async function usStaff(soc) {
  const j = JSON.parse(await L.get(`https://api.bls.gov/publicAPI/v1/timeseries/data/OEUN0000000000000${soc}01`, `bls-oes-${soc}.json`));
  const d = j.Results?.series?.[0]?.data?.[0];
  const v = Number(d?.value);
  if (j.status !== "REQUEST_SUCCEEDED" || !v) throw new Error(`BLS ${soc}: ${JSON.stringify(j.message)}`);
  return { year: Number(d.year), v };
}

/** The newest of the rows, for each place; the first of two for one year is kept. */
function newest(rows) {
  const out = {};
  for (const r of rows) if (r.year >= OLDEST && (!out[r.place] || r.year > out[r.place].year)) out[r.place] = r;
  return out;
}

module.exports = { OLDEST, SOURCES, eurostat, undata, usPrisonRate, usStaff, newest };
