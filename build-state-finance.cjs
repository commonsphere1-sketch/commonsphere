/**
 * Builds src/data/stateFinance.ts — what each US state government spends, by
 * function, and what it raises in taxes, from the Census Bureau's Annual
 * Survey of State Government Finances.
 *
 * What this is for. The Policy page showed, on every state's cards, an
 * "allocated" amount, a share and a score that a random-number function
 * produced. These are the published figures that take their place: a state
 * government's general expenditure on education, public welfare, hospitals,
 * health, highways, police, correction, natural resources, parks and
 * administration, in thousands of dollars as the Bureau publishes them.
 *
 * Source: the Bureau's State Government Finances time series, table
 * GS00STATEFIN01 (one file, every year from 2012, a row per state, year and
 * item). It replaced the one-year "State Totals" workbook, which the Bureau
 * stopped publishing after fiscal 2023: the 2024 survey is out only as this
 * series and its data.census.gov tables. The latest year in the file is used.
 *
 * How the twelve functions are made. The workbook gave each function as one
 * row; the series gives the parts - each function's direct spending, its
 * grants to local governments (school districts included) and to the federal
 * government, and the scholarships and other subsidies filed under education -
 * and they are added here, as the workbook added them. Checked against the
 * 2023 workbook: the twelve state governments whose 2023 totals the Bureau has
 * not revised since match it to the thousand dollars in every function; the
 * rest differ only where the Bureau has since moved spending between functions.
 * "Other and unallocable" is everything else in general expenditure, and the
 * script checks that every part it read adds up to general expenditure.
 *
 * A zero is left out. The workbook marked a tax the state does not levy (Alaska's
 * sales tax, Florida's income tax) "X", not applicable; the series writes 0.
 *
 * State government only: spending by counties, cities and school districts
 * is not in it, which matters most for education and police, where local
 * government spends much of the money. The page says so.
 *
 *   node build-state-finance.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const { unzip } = require("./xlsx-lite.cjs");

const URL = "https://www2.census.gov/programs-surveys/state/data/GS00STATEFIN01.zip";
const OUT = path.join(__dirname, "src/data/stateFinance.ts");
const UA = "commonsphere-data-build/1.0 (+https://github.com/commonsphere1-sketch/commonsphere)";
const CACHE = path.join(os.tmpdir(), "commonsphere-statefin");
fs.mkdirSync(CACHE, { recursive: true });

/** Rows read as they are, by the label the series gives them. Thousands of dollars. */
const ROWS = [
  ["totalExpenditure", "Expenditure - Total Expenditure"],
  ["generalExpenditure", "Expenditure - Total General Expenditure"],
  ["interest", "Expenditure - Direct Expenditure - General Expenditure - Interest on General Debt"],
  ["totalTaxes", "Revenue - General Revenue - From Own Sources - Total Taxes"],
  ["salesTaxes", "Revenue - General Revenue - From Own Sources - Taxes - Sales and Gross Receipts - General"],
  ["individualIncomeTaxes", "Revenue - General Revenue - From Own Sources - Taxes - Income - Individual"],
  ["corporateIncomeTaxes", "Revenue - General Revenue - From Own Sources - Taxes - Income - Corporate"],
  ["federalAndLocalGrants", "Revenue - General Revenue - Total Intergovernmental"],
  ["debt", "Debt - Total Debt Outstanding"],
];

/** The workbook's functions, by the names of the series' parts that make them; what no function takes is "other". */
const FUNCTIONS = {
  education: ["Elementary and Secondary Education", "Higher Education Auxiliary Enterprises", "Other Higher Education Other", "Other Higher Education", "Federal and State Other Education", /^Education - /],
  publicWelfare: [/^Public Welfare/],
  hospitals: ["Hospitals"],
  health: ["Health"],
  highways: ["Regular Highways", "Toll Highways"],
  police: ["Police Protection"],
  correction: ["Correctional Institutions", "Other Corrections"],
  naturalResources: ["Other Agriculture", "State Fish and Game", "Federal and State Forestry", "Natural Resources, Other"],
  parks: ["Parks and Recreation"],
  administration: ["Financial Administration", "Judicial and Legal", "Federal and State Legislative", "Central Staff Services", "General Public Buildings"],
};
/** The keys in the order the file has always listed them. */
const KEYS = ["totalExpenditure", "generalExpenditure", ...Object.keys(FUNCTIONS), "interest", "other", "totalTaxes", "salesTaxes", "individualIncomeTaxes", "corporateIncomeTaxes", "federalAndLocalGrants", "debt"];

const matches = (name, list) => list.some((m) => (m instanceof RegExp ? m.test(name) : m === name));

/**
 * The function a line of general expenditure belongs to, or null if the line is not one of its parts: a direct
 * function total, a direct line kept outside those totals (scholarships and subsidies, public welfare's cash and
 * vendor payments), or a grant to another government. Breakdowns of a total (current operations, capital outlay)
 * are not parts, or they would be counted twice.
 */
function partOf(label) {
  let m = /^Expenditure - Direct Expenditure - General Expenditure - (?:Natural Resources - )?Total (.+)$/.exec(label);
  if (m) return m[1];
  m = /^Expenditure - Direct Expenditure - General Expenditure - (Education|Public Welfare) - (?!.*Current Operations|.*Capital Outlay|Institutions|Other -)(.+)$/.exec(label);
  if (m) return `${m[1]} - ${m[2]}`;
  m = /^Expenditure - Intergovernmental Expenditure - To (?:Local|Federal|State) Government - (?:To [^-]+ - )?(.+)$/.exec(label);
  if (m && !/^Total/.test(m[1])) return m[1];
  return null;
}

function loadStates() {
  const bundle = path.join(CACHE, "statesData.cjs");
  execSync(`npx esbuild src/data/statesData.ts --bundle --format=cjs --platform=node --log-level=error --outfile="${bundle}"`, { cwd: __dirname, stdio: "inherit" });
  delete require.cache[bundle];
  return require(bundle).usStatesData;
}

(async () => {
  const at = path.join(CACHE, "GS00STATEFIN01.zip");
  const stamp = path.join(CACHE, "GS00STATEFIN01.modified");
  if (!fs.existsSync(at)) {
    const res = await fetch(URL, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`${URL}: HTTP ${res.status}`);
    fs.writeFileSync(at, Buffer.from(await res.arrayBuffer()));
    fs.writeFileSync(stamp, res.headers.get("last-modified") ?? "");
  }
  const modified = fs.existsSync(stamp) ? new Date(fs.readFileSync(stamp, "utf8")) : null;
  const fileDate = modified && !isNaN(modified) ? modified.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

  const zip = unzip(at);
  const datName = [...zip.keys()].find((k) => /GS00STATEFIN01\.dat$/i.test(k));
  if (!datName) throw new Error(`no data file in the zip: ${[...zip.keys()].join(", ")}`);
  const lines = zip.get(datName).toString("utf8").split(/\r?\n/);
  const head = lines[0].replace(/^#/, "").split("|");
  const ix = Object.fromEntries(head.map((h, i) => [h, i]));
  for (const h of ["YEAR", "GEO_ID", "GEO_LABEL", "AGG_DESC_LABEL", "GOVTYPE_LABEL", "AMOUNT"]) if (ix[h] === undefined) throw new Error(`no column ${h}: ${head.join("|")}`);

  const rows = lines.slice(1).filter(Boolean).map((l) => l.split("|"));
  const YEAR = String(rows.reduce((y, f) => Math.max(y, Number(f[ix.YEAR])), 0));

  const states = loadStates();
  const byName = new Map(states.map((s) => [s.name, s.id]));
  /** id -> label -> amount, for the year. */
  const by = {};
  for (const f of rows) {
    if (f[ix.YEAR] !== YEAR) continue;
    if (f[ix.GOVTYPE_LABEL] !== "State") throw new Error(`a row not for state government: ${f.join("|")}`);
    const name = f[ix.GEO_LABEL].trim();
    const id = f[ix.GEO_ID] === "0100000US" ? "us" : byName.get(name);
    if (!id) throw new Error(`no state called "${name}"`);
    const label = f[ix.AGG_DESC_LABEL].replace(/\s+/g, " ").trim();
    if (/^Exhibit/.test(label)) continue; // a breakdown shown for interest, already inside the totals
    const v = Number(f[ix.AMOUNT]);
    if (f[ix.AMOUNT] === "" || !Number.isFinite(v)) throw new Error(`${name} ${label}: "${f[ix.AMOUNT]}"`);
    const st = (by[id] ??= {});
    if (label in st) throw new Error(`${name}: "${label}" twice`);
    st[label] = v;
  }
  if (Object.keys(by).length !== 51) throw new Error(`${Object.keys(by).length} places for ${YEAR}, expected the United States and 50 states`);

  const out = {};
  for (const [id, st] of Object.entries(by)) {
    const e = {};
    for (const [key, label] of ROWS) {
      if (!(label in st)) throw new Error(`${id}: no row "${label}"`);
      e[key] = st[label];
    }
    for (const k of Object.keys(FUNCTIONS)) e[k] = 0;
    let parts = 0;
    for (const [label, v] of Object.entries(st)) {
      const part = partOf(label);
      if (!part) continue;
      parts += v;
      const k = Object.keys(FUNCTIONS).find((f) => matches(part, FUNCTIONS[f]));
      if (k) e[k] += v;
    }
    // Every part read, interest with them, must make general expenditure: the series is read right only if it does.
    if (parts + e.interest !== e.generalExpenditure) throw new Error(`${id}: the parts add to ${parts + e.interest}, general expenditure is ${e.generalExpenditure}`);
    e.other = e.generalExpenditure - Object.keys(FUNCTIONS).reduce((t, k) => t + e[k], 0) - e.interest;
    if (e.other < 0) throw new Error(`${id}: other is ${e.other}`);
    const kept = {};
    for (const k of KEYS) {
      if (e[k] < 0) throw new Error(`${id} ${k}: ${e[k]}`);
      if (e[k] > 0) kept[k] = e[k];
    }
    out[id] = kept;
  }
  // The United States first, then the states as statesData lists them.
  const order = ["us", ...states.map((s) => s.id).filter((id) => out[id])];
  if (order.length !== 51) throw new Error(`${order.length} places in order`);

  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    OUT,
    `/**
 * What each US state government spends, by function, and what it raises in
 * taxes: fiscal year ${YEAR}, in thousands of dollars, as the Census Bureau
 * publishes them.
 *
 * GENERATED by build-state-finance.cjs on ${today} — do not edit by hand;
 * change the script and re-run it. See that script for the source and what
 * it does and does not cover: state government only, not counties, cities or
 * school districts. A tax the state does not levy is absent.
 * The twelve functions add up to \`generalExpenditure\` (checked by the script).
 */
export const STATE_FINANCE_YEAR = ${YEAR};
export const STATE_FINANCE_SOURCE = {
  label: "US Census Bureau — ${YEAR} Annual Survey of State Government Finances, State Government Finances time series (GS00STATEFIN01)${fileDate ? `, file of ${fileDate}` : ""}",
  url: "https://www.census.gov/data/tables/${YEAR}/econ/state/historical-tables.html",
};
export const STATE_FINANCE_RETRIEVED = "${today}";

export type StateFinanceKey =
${KEYS.map((k) => `  | "${k}"`).join("\n")};

/** By lowercase state code, as statesData.ts keys them; "us" is all fifty states together. Thousands of dollars. */
export const STATE_FINANCE: Record<string, Partial<Record<StateFinanceKey, number>>> = {
${order.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(out[id])},`).join("\n")}
};
`,
  );
  const ca = out.ca;
  console.log(`wrote ${path.relative(__dirname, OUT)}: ${order.length - 1} states and the US, FY${YEAR}${fileDate ? `, file of ${fileDate}` : ""}`);
  console.log(`  CA: general $${(ca.generalExpenditure / 1e6).toFixed(1)}bn; education $${(ca.education / 1e6).toFixed(1)}bn (${((100 * ca.education) / ca.generalExpenditure).toFixed(1)}%); welfare $${(ca.publicWelfare / 1e6).toFixed(1)}bn; highways $${(ca.highways / 1e6).toFixed(1)}bn`);
  const gaps = Object.entries(out).flatMap(([id, e]) => KEYS.filter((k) => e[k] === undefined).map((k) => `${id}.${k}`));
  console.log(`  left out as zero: ${gaps.length ? gaps.join(", ") : "none"}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
