/**
 * Builds src/data/stateTaxes.ts - what each US state government has collected
 * in taxes over the twelve months to June 2026, and over the twelve before.
 *
 * What this is for. The newest year for which the Census Bureau has published
 * what the states spend is fiscal 2024 (see build-state-finance.cjs). What
 * they collect in taxes it publishes every quarter, so this carries the page
 * to 2026. It is money raised, not money spent, and the page says so.
 *
 * Source: Quarterly Summary of State and Local Government Tax Revenues, Table
 * 3, "State government tax collections by state and type of tax": one small
 * workbook a quarter, revised by the Bureau as the states report. The row is
 * "Total Taxes", in thousands of dollars.
 *
 * July to June is the fiscal year of forty-six states. New York's starts in
 * April, Texas's in September, Alabama's and Michigan's in October: for those
 * the twelve months are the same twelve months, not their fiscal year, and so
 * every state is told of as "the year to June", never as "fiscal 2026".
 *
 * A star on a state's name in a quarter's table means that one or more of its
 * taxes were filled in by the Bureau that quarter ("imputed"). The number of
 * such quarters among the four is kept, and the page says it.
 *
 * Checks: every state in every quarter; the fifty add up to the Bureau's own
 * US total; the year to June 2024, added up the same way, against each July-
 * to-June state's fiscal 2024 total in stateFinance.ts, another survey.
 *
 *   node build-state-taxes.cjs
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { readXlsx } = require("./xlsx-lite.cjs");

const OUT = path.join(__dirname, "src/data/stateTaxes.ts");
const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const CACHE = path.join(os.tmpdir(), "commonsphere-qtax");
/** The June the newest twelve months end in: raise it by one when the second quarter of the next year is out (September). */
const YEAR = 2026;
const NOT_JULY = ["new york", "texas", "alabama", "michigan"];

const url = (y, q) => `https://www2.census.gov/programs-surveys/qtax/tables/${y}/q${q}t3.xlsx`;
const year = (end) => [[end - 1, 3], [end - 1, 4], [end, 1], [end, 2]];

async function table(y, q) {
  const file = path.join(CACHE, `${y}q${q}t3.xlsx`);
  const r = await fetch(url(y, q), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`${y} Q${q}: ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  const { rows } = readXlsx(file);
  if (!rows.some((x) => new RegExp(`Year ${y}, Quarter ${q}`).test(x[0] ?? ""))) throw new Error(`${y} Q${q}: the table is of another quarter`);
  if (!rows.some((x) => /thousands of dollars/.test(x[0] ?? ""))) throw new Error(`${y} Q${q}: not in thousands`);
  const names = rows.find((x) => x[0] === "Tax Description");
  const total = rows.find((x) => x[0] === "Total Taxes");
  const num = (v) => (/^-?\d+(\.\d+)?$/.test(v ?? "") ? Number(v) : NaN);
  // Each name stands over its mark ("r/") or over its figure: the figure is the first number at or after it, before the next name.
  const at = names.map((n, i) => [n, i]).filter(([n, i]) => i > 1 && n?.trim());
  const out = { us: NaN, states: {}, date: r.headers.get("date") };
  at.forEach(([n, i], k) => {
    const cells = total.slice(i, at[k + 1]?.[1] ?? total.length).map(num).filter((v) => !Number.isNaN(v));
    if (cells.length !== 1) throw new Error(`${y} Q${q}: ${cells.length} figures for ${n}`);
    if (/^U\.S\. Total/.test(n)) out.us = cells[0];
    // Some quarters list the District too, which the Bureau leaves out of its US total.
    else if (!/^Washington, D/.test(n)) out.states[n.replace(/\*/g, "").trim()] = { v: cells[0], imputed: n.includes("*") };
  });
  const list = Object.values(out.states);
  if (list.length !== 50) throw new Error(`${y} Q${q}: ${list.length} states`);
  const sum = list.reduce((t, s) => t + s.v, 0);
  if (Math.abs(sum - out.us) > 50) throw new Error(`${y} Q${q}: the states come to ${sum}, the US total is ${out.us}`);
  return out;
}

(async () => {
  fs.mkdirSync(CACHE, { recursive: true });
  const ends = [YEAR, YEAR - 1, 2024];
  const got = await Promise.all(ends.map((e) => Promise.all(year(e).map(([y, q]) => table(y, q)))));
  const names = Object.keys(got[0][0].states).sort();
  const sum = (tables, n) => tables.reduce((t, x) => t + x.states[n].v, 0);

  const finance = fs.readFileSync(path.join(__dirname, "src/data/stateFinance.ts"), "utf8");
  const ids = new Map([...fs.readFileSync(path.join(__dirname, "src/data/statesData.ts"), "utf8").matchAll(/id: "([a-z]{2})",\s*name: "([^"]+)"/g)].map((m) => [m[2], m[1]]));
  const off = [];
  const rows = names.map((n) => {
    const id = ids.get(n);
    if (!id) throw new Error(`no id for ${n}`);
    const annual = Number(finance.match(new RegExp(`^  "${id}": \\{[^\\n]*?"totalTaxes":(\\d+)`, "m"))?.[1]);
    if (!annual) throw new Error(`no fiscal 2024 total for ${n}`);
    const gap = (100 * (sum(got[2], n) - annual)) / annual;
    if (!NOT_JULY.includes(n.toLowerCase())) off.push([n, gap]);
    return { id, now: sum(got[0], n), before: sum(got[1], n), imputed: got[0].filter((t) => t.states[n].imputed).length };
  });
  off.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  console.log(`year to June 2024 against the annual survey, ${off.length} states: ${off.filter(([, g]) => Math.abs(g) <= 1).length} within 1%, ${off.filter(([, g]) => Math.abs(g) <= 3).length} within 3%`);
  console.log("furthest:", off.slice(0, 8).map(([n, g]) => `${n} ${g.toFixed(1)}%`).join(", "));

  const day = new Date(got[0][0].date).toISOString().slice(0, 10);
  rows.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(
    OUT,
    `/**
 * What each US state government collected in taxes over the twelve months to
 * June ${YEAR} and over the twelve before, in thousands of dollars.
 *
 * GENERATED by build-state-taxes.cjs on ${day} - do not edit by hand; change
 * the script and re-run it. See that script for the source, for why the year
 * is told of as "the year to June", and for what "imputed" is.
 */
export const STATE_TAXES_YEAR = ${YEAR};
export const STATE_TAXES_RETRIEVED = "${day}";
export const STATE_TAXES_SOURCE = {
  label: "US Census Bureau — Quarterly Summary of State and Local Government Tax Revenues, Table 3",
  url: "https://www.census.gov/programs-surveys/qtax.html",
};

/** Four quarters each; \`imputed\`: how many of the newest four the Bureau partly filled in itself. */
export const STATE_TAXES: Record<string, { now: number; before: number; imputed: number }> = {
${rows.map((r) => `  ${`"${r.id}"`}: { now: ${r.now}, before: ${r.before}, imputed: ${r.imputed} },`).join("\n")}
};
`,
  );
  console.log(`${rows.length} states written; the fifty: $${(rows.reduce((t, r) => t + r.now, 0) / 1e9).toFixed(3)} trillion to June ${YEAR}, $${(rows.reduce((t, r) => t + r.before, 0) / 1e9).toFixed(3)} trillion the year before; a quarter filled in for ${rows.filter((r) => r.imputed).length}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
