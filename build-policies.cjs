/**
 * The policies behind the Policy page's cards: for each country and US state, and each of the page's thirteen areas, the
 * laws, orders and programmes an open official record names - each with its date, what the record says of it and its link.
 *
 * These take the place of about 1,600 policy names and descriptions typed into the page by hand, which named no source
 * and no date. Nothing here is written by the site but the short names of the EU's acts, cut from their own titles: a
 * description is the record's own, cut only at the end of a sentence, and a place with no policy in any record for an
 * area has none.
 *
 *   United States  GovInfo (bill status and public laws: the Congressional Research Service's summaries, public domain)
 *                  and the Federal Register (executive orders, public domain). Which law or order stands in which area is
 *                  chosen below, by number; each is checked against its record, and an order the Federal Register marks
 *                  revoked stops the build.
 *   EU members     EUR-Lex, through the Publications Office's open endpoint (CC BY 4.0): each act checked to be in force.
 *   United Kingdom legislation.gov.uk (Open Government Licence v3.0): Acts since 2018, with their own long titles.
 *   Every country  Climate Change Laws of the World (Grantham Research Institute and Climate Policy Radar, CC BY 4.0); the
 *                  World Bank's active projects (CC BY 4.0): programmes a government runs with its finance; the OECD's
 *                  STIP Compass (CC BY 4.0): science, technology and skills; the Law Library of Congress's Global Legal
 *                  Monitor (public domain): laws adopted since 2019, court rulings, bills and pandemic rules left out; and
 *                  the CIA World Factbook (public domain): military service.
 *   Being considered (static/agenda), kept apart from what is in force: US bills passed by a chamber (GovInfo) and rules
 *                  open for comment (Federal Register); the UK Parliament's and the Oireachtas's own lists of government
 *                  bills; the European Commission's proposals not yet adopted (EUR-Lex); and what the Global Legal Monitor
 *                  reported as proposed in the last year.
 *                  The World Bank's Women, Business and the Law (CC BY 4.0) for what the law provides at work, against
 *                  violence and for families, and UNESCO's years of compulsory schooling.
 *   US states      the CDC's record of tobacco laws (public domain); the Department of Energy's Alternative Fuels Data Center (public domain): fuel, vehicle and charging laws;
 *                  and the Department of Agriculture's food-aid waivers (public domain).
 *
 * Usage: node build-policies.cjs      (writes static/policies/*.json, static/agenda/*.json and src/data/policyList.ts)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const OUT_DIR = path.join(__dirname, "static/policies");
const AGENDA_DIR = path.join(__dirname, "static/agenda");
const OUT = path.join(__dirname, "src/data/policyList.ts");
const CACHE = path.join(os.tmpdir(), "commonsphere-policies");
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
const UA = "Mozilla/5.0 (compatible; commonsphere-data-build/1.0)";
/** The day, by a public server's clock: this computer's own can be hours out. */
const TODAY = (() => {
  try {
    const d = require("child_process").execFileSync("curl", ["-sI", "--max-time", "20", "https://www.govinfo.gov/"]).toString().match(/^date: (.*)$/im);
    return new Date(d[1]).toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
})();
const AREAS = ["Climate", "Energy", "Healthcare", "Infrastructure", "Urban", "Education", "Economy", "Labor", "Criminal justice", "Immigration", "Defense", "Technology", "Social"];

const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
/** A page of a source, kept for three days so a second run asks nobody twice. */
async function get(name, url, init = {}, days = 3) {
  const at = path.join(CACHE, name);
  if (fs.existsSync(at) && Date.now() - fs.statSync(at).mtimeMs < days * 864e5) return fs.readFileSync(at, "utf8");
  let last;
  for (let a = 1; a <= 4; a++) {
    try {
      const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(90000) });
      if (r.ok) {
        const t = await r.text();
        fs.writeFileSync(at, t);
        return t;
      }
      last = new Error(`HTTP ${r.status}`);
      if (r.status === 404) break;
    } catch (e) {
      last = e;
    }
    await sleep(1500 * a);
  }
  throw new Error(`${url}: ${last.message}`);
}
/** Runs the jobs a few at a time. */
async function each(list, n, fn) {
  const todo = [...list.entries()];
  await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = todo.shift()); ) await fn(x[1], x[0]); }));
}
const un = (s) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#0?39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, "-")
    .replace(/&nbsp;/g, " ")
    .replace(/&eacute;/g, "é")
    .replace(/&#(\d+);/g, (_, n) => MARKS[String.fromCodePoint(+n)] ?? String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
/** The quote marks and dashes old records hold as control characters, put back. */
const MARKS = { "\u0091": "‘", "\u0092": "’", "\u0093": "“", "\u0094": "”", "\u0096": "–", "\u0097": "—" };
/** A title a record gives all in capitals, in ordinary ones: its short words that are not joining words (AI, GDP) and names in brackets as they are. */
const calm = (t) => {
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length < 12 || letters !== letters.toUpperCase()) return t;
  return t.replace(/\([^)]*\)|[A-Za-z]+/g, (w, i) => (w[0] === "(" ? w : i > 0 && /^(of|for|the|and|in|to|on|until|with|by|at|from)$/i.test(w) ? w.toLowerCase() : w.length > 3 ? w[0] + w.slice(1).toLowerCase() : w));
};
const plain = (html) => un(un(String(html ?? "")).replace(/<\/(p|li|h\d|ul|ol|div)>|<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/<\/?[a-z][^>]*$/i, "")).replace(/[\u0091-\u0097]/g, (c) => MARKS[c] ?? "").replace(/\s+/g, " ").trim();
/** The text's opening sentences that fit: never cut inside one. Nothing where the first alone does not fit twice over. */
function opening(text, max = 420) {
  if (!text) return "";
  if (text.length <= max) return /[.!?)"']$/.test(text) ? text : text.replace(/[,;:\s]*$/, "");
  const ends = [...text.matchAll(/(?<!\b(?:No|Art|Arts|U\.S|e\.g|i\.e|Inc|Dr|Mr|Ms|St|vs|para|Sec|approx|Dec|Jan|Feb|Aug|Sept|Oct|Nov))[.!?]["')\]]?(?=\s+[A-Z0-9"'(])/g)].map((m) => m.index + m[0].length);
  const at = ends.filter((e) => e <= max).at(-1) ?? ends.find((e) => e <= max * 2);
  return at ? text.slice(0, at).trim() : text.length <= max * 2 ? text : "";
}

/** The place files being filled: place (ISO 3166-1 alpha-2, or "us-ca") -> area -> its policies. */
const held = new Map();
const put = (place, area, item) => {
  if (!held.has(place)) held.set(place, Object.fromEntries(AREAS.map((a) => [a, []])));
  held.get(place)[area].push(item);
};

/** What a bill on elections, offices of state or the budget is told under: no area of the page's, so on the agenda alone. */
const GOVERNMENT = "Government";
/** What is before each place's lawmakers and not yet law: place -> its bills and proposals. */
const agenda = new Map();
const propose = (place, item) => {
  if (!AREAS.includes(item.a) && item.a !== GOVERNMENT) throw new Error(`no area ${item.a}: ${item.t}`);
  if (!item.s) delete item.s;
  (agenda.get(place) ?? agenda.set(place, []).get(place)).push(item);
};

// ── The United States ────────────────────────────────────────────────────────
/** A law: its bill, the parts of the Congressional Research Service's summary quoted (by how each begins), and its name where the act gives itself none. */
const US_LAWS = {
  Climate: [
    { bill: "119hjres88", name: "California's Advanced Clean Cars II waiver revoked", say: [/^This joint resolution revokes/] },
    { bill: "119hjres87", name: "California's clean-truck waivers revoked", say: [/^This joint resolution revokes/] },
    { bill: "119hjres35", name: "Charge on methane waste emissions nullified", say: [/^This joint resolution eliminates/] },
  ],
  Energy: [
    { bill: "119hr1", name: "2025 budget reconciliation act: clean-energy credits ended", say: [/^This subchapter terminates multiple energy-related/, /^\(Sec\. 70502\)/, /^\(Sec\. 70512\)/] },
    { bill: "119hr1", name: "2025 budget reconciliation act: oil, gas and coal leasing", say: [/^\(Sec\. 50101\)/, /^\(Sec\. 50102\)/, /^\(Sec\. 50201\)/] },
    { bill: "117hr5376", name: "Inflation Reduction Act of 2022: clean-electricity credits", say: [/Sec\. 13701\)/, /^\(Sec\. 13702\)/], since: { text: "Public Law 119-21 of July 2025 ends these credits early: for wind and solar, when placed into service after December 31, 2027.", bill: "119hr1", needs: /placed into service after December 31, 2027/ } },
    { bill: "119s1020", name: "Hydropower construction deadlines extended", say: [/^This act authorizes the Federal Energy/] },
    { bill: "118s870", name: "ADVANCE Act of 2024: nuclear energy", say: [/^\(Sec\. 101\) The.Nuclear Regulatory Commission/] },
  ],
  Healthcare: [
    { bill: "119hr1", name: "2025 budget reconciliation act: Medicaid", say: [/^\(Sec\. 71119\)/, /^Specifically, the section requires these individuals to, on a monthly basis/, /^\(Sec\. 71107\)/] },
    { bill: "119hr2483", say: [/^This act reauthorizes and revises/] },
    { bill: "117hr5376", name: "Inflation Reduction Act of 2022: Medicare drug prices", say: [/^\(Sec\. 11001\)/, /^\(Sec\. 11201\)/, /^\(Sec\. 11406\)/] },
    { bill: "119s2398", say: [/^This act reauthorizes/] },
    { bill: "111hr3590", name: "Patient Protection and Affordable Care Act", say: [/Amends the Public Health Service Act to prohibit a health plan/, /^Prohibits a health plan from rescinding/] },
  ],
  Infrastructure: [
    { bill: "117hr3684", list: [/^Among other provisions, this bill provides new funding/, 14] },
    { bill: "118hr3935", name: "FAA Reauthorization Act of 2024", say: [/^This act reauthorizes through FY2028/] },
    { bill: "118s4367", say: [/^\(Sec\. 1401\)/, /^\(Sec\. 1102\)/] },
    { bill: "117s3580", say: [/^This act revises requirements/] },
  ],
  Education: [
    { bill: "119hr1", name: "2025 budget reconciliation act: student loans", say: [/^The section terminates the ability of graduate/, /^\(Sec\. 82001\)/] },
    { bill: "118hr5646", say: [/^This act requires institutions/] },
    { bill: "118hr8932", say: [/^This act requires the Department/] },
    { bill: "114s1177", name: "Every Student Succeeds Act", say: [/^The bill maintains the requirement for a state to administer/] },
  ],
  Economy: [
    { bill: "119hr1520", name: "Further Continuing Appropriations, Legislative Branch, Military Construction and Veterans Affairs, and Extensions Act, 2027", say: [/This bill provides full-year FY2027 appropriations/] },
    { bill: "119s3971", say: [/^This act reauthorizes through FY2031/] },
    { bill: "119s1582", name: "GENIUS Act", say: [/^This act establishes a regulatory framework/] },
    { bill: "119hr1", name: "2025 budget reconciliation act: taxes and the debt limit", say: [/^\(Sec\. 70101\)/, /^\(Sec\. 72001\)/] },
    { bill: "116hr5430", say: [/^This bill provides statutory authority for the trade agreement/] },
  ],
  Defense: [
    { bill: "119hr1", name: "2025 budget reconciliation act: defense", say: [/^This title provides additional funding for, and modifies, various defense/] },
    { bill: "119s1071", say: [/^This bill sets forth policies and authorities for FY2026/] },
    { bill: "118hr5009", say: [/^This bill authorizes for FY2025/] },
    { bill: "118hr815", name: "Emergency appropriations for Ukraine, Israel and the Indo-Pacific", say: [/^This act provides FY2024 supplemental/] },
  ],
  Technology: [
    { bill: "119s98", say: [/^This act requires the Federal Communications/] },
    { bill: "119s146", name: "TAKE IT DOWN Act", say: [/^This act generally prohibits/] },
    { bill: "118hr815", name: "Protecting Americans from Foreign Adversary Controlled Applications Act", say: [/^\(Sec\. 2\) This division prohibits distributing/] },
    { bill: "117hr4346", name: "CHIPS and Science Act", say: [/^This act provides funds to support the domestic production/] },
    { bill: "117hr3684", name: "Infrastructure Investment and Jobs Act: broadband", say: [/^Specifically, the title establishes the Broadband Equity, Access/] },
  ],
  Urban: [
    { bill: "119hr6644", say: [/^This act establishes and modifies/] },
    { bill: "119hr1", name: "2025 budget reconciliation act: the low-income housing tax credit", say: [/^\(Sec\. 70422\)/] },
  ],
  Labor: [
    { bill: "119hr1", name: "2025 budget reconciliation act: tips and overtime", say: [/^\(Sec\. 70201\)/, /^\(Sec\. 70202\)/] },
    { bill: "117hr4445", say: [/^This bill invalidates arbitration/] },
    { bill: "111s181", name: "Lilly Ledbetter Fair Pay Act of 2009", say: [/unlawful employment practice occurs when/] },
    { bill: "110hr2206", name: "Fair Minimum Wage Act of 2007", say: [/Fair Minimum Wage Act of 2007 - /] },
  ],
  "Criminal justice": [
    { bill: "117s2938", name: "Bipartisan Safer Communities Act", say: [/^This act makes various changes/, /^The act also reauthorizes/] },
    { bill: "115s756", name: "First Step Act of 2018", say: [/^\(Sec\. 101\)/, /^The bill modifies the computation of good time/] },
  ],
  Immigration: [
    { bill: "119hr1", name: "2025 budget reconciliation act: border and immigration enforcement", say: [/^\(Sec\. 90001\)/, /^\(Sec\. 90003\)/, /^\(Sec\. 100052\)/, /^\(Sec\. 100002\)/] },
  ],
  Social: [
    { bill: "119hr1", name: "2025 budget reconciliation act: food aid (SNAP)", say: [/^\(Sec\. 10102\)/, /^This section raises the age/] },
    { bill: "118hr82", say: [/^This act repeals provisions/, /^These changes are effective/] },
    { bill: "118hr9076", say: [/^This title reauthorizes through FY2029/] },
    { bill: "117hr8404", say: [/^This act provides statutory authority/] },
  ],
};
/** Executive orders by number: the Federal Register's own titles, none of them marked revoked. An order is not described: it carries no official abstract. */
const US_ORDERS = {
  Climate: [14428, 14414, 14408, 14314, 14313, 14308, 14225, 14162],
  Energy: [14421, 14386, 14315, 14302, 14301, 14300, 14299, 14270, 14262, 14261, 14260, 14213, 14156, 14154, 14153],
  Healthcare: [14437, 14420, 14407, 14401, 14379, 14336, 14297, 14273, 14221, 14216, 14155],
  Infrastructure: [14318, 14305, 14304, 14286, 14269],
  Urban: [14438, 14394, 14393, 14377, 14376, 14344],
  Education: [14283, 14280, 14279, 14277, 14242, 14235, 14191, 14190],
  Economy: [14435, 14406, 14405, 14389, 14388, 14331, 14330, 14233, 14192],
  Labor: [14426, 14410, 14403, 14356, 14343, 14281, 14278, 14251, 14173],
  "Criminal justice": [14443, 14395, 14367, 14342, 14341, 14340, 14333, 14321, 14294, 14288, 14206, 14164, 14157],
  Immigration: [14431, 14419, 14418, 14351, 14287, 14218, 14165, 14163, 14161, 14160, 14159],
  Defense: [14415, 14383, 14372, 14347, 14265, 14186],
  Technology: [14434, 14413, 14412, 14409, 14390, 14369, 14365, 14320, 14307, 14179],
  Social: [14359, 14296, 14168],
};
/**
 * The newest laws of the last Congress and this one, as well as those chosen above: each in the area its policy area in the
 * Congressional Research Service's own index falls in. Its other areas - Congress itself, lands, coins, names - are none of the page's.
 */
const CRS_AREA = {
  "Environmental Protection": "Climate",
  Energy: "Energy",
  Health: "Healthcare",
  "Transportation and Public Works": "Infrastructure",
  "Water Resources Development": "Infrastructure",
  "Housing and Community Development": "Urban",
  Education: "Education",
  "Finance and Financial Sector": "Economy",
  Taxation: "Economy",
  Commerce: "Economy",
  "Foreign Trade and International Finance": "Economy",
  "Labor and Employment": "Labor",
  "Crime and Law Enforcement": "Criminal justice",
  Immigration: "Immigration",
  "Armed Forces and National Security": "Defense",
  "Science, Technology, Communications": "Technology",
  "Social Welfare": "Social",
  Families: "Social",
  // Read for the agenda alone: a law of these is in none of the page's areas.
  "Government Operations and Politics": "Government",
  "Economics and Public Finance": "Government",
  "International Affairs": "Government",
  "Civil Rights and Liberties, Minority Issues": "Government",
};
/** Named for a person, a building or a coin, or one that only carries a date on: not a policy to read. */
const SMALL = /\b(coin|medal|post office|designat\w*|named|naming|memorial\w*|(medical|health care) center|clinic|stamp|airway extension|airport and airway|building|courthouse|congressional gold)\b/i;
const CONGRESS = Math.floor((+TODAY.slice(0, 4) - 1789) / 2) + 1 - (TODAY.slice(4) < "-01-03" && +TODAY.slice(0, 4) % 2 ? 1 : 0);
/** The day this Congress ends: a bill that has not passed by then lapses. One already sent to the President has ten days, Sundays apart, to be signed. */
const CONGRESS_ENDS = `${1789 + CONGRESS * 2}-01-03`;
/** The versions of each bill GovInfo holds, by its number: "enr" is one both chambers passed, "eh" and "es" one that passed the House or the Senate. */
async function billVersions() {
  const by = new Map();
  await each([CONGRESS - 1, CONGRESS].flatMap((c) => [1, 2].flatMap((n) => ["hr", "s", "hjres", "sjres"].map((t) => [c, n, t]))), 8, async ([c, n, t]) => {
    let j;
    try { j = JSON.parse(await get(`list-${c}-${n}-${t}.json`, `https://www.govinfo.gov/bulkdata/json/BILLS/${c}/${n}/${t}`, { headers: { Accept: "application/json" } }, 1)); } catch { return; } // a session not begun
    for (const f of j.files ?? []) {
      const m = (f.name ?? f.justFileName ?? "").match(/^BILLS-(\d+)([a-z]+?)(\d+)([a-z]+)\.xml$/);
      if (m) (by.get(m[1] + m[2] + m[3]) ?? by.set(m[1] + m[2] + m[3], new Set()).get(m[1] + m[2] + m[3])).add(m[4]);
    }
  });
  return by;
}
/** A bill's own record: its law's number and the day it was signed, where it is one; its short title, its area, its latest action and its summary, a paragraph each. */
async function billRecord(id) {
  const [, c, t, n] = id.match(/^(\d+)([a-z]+)(\d+)$/);
  const x = await get(`bill-${id}.xml`, `https://www.govinfo.gov/bulkdata/BILLSTATUS/${c}/${t}/BILLSTATUS-${id}.xml`);
  const law = x.match(/<laws>[\s\S]*?<number>(\d+-\d+)<\/number>/)?.[1];
  // The day it was signed: the action that made it law.
  const day = [...x.matchAll(/<item>\s*<actionDate>(\d{4}-\d{2}-\d{2})<\/actionDate>(?:(?!<\/item>)[\s\S])*?<text>Signed by President/g)][0]?.[1] ?? x.match(/<actionDate>(\d{4}-\d{2}-\d{2})<\/actionDate>\s*<text>Became Public Law/)?.[1];
  const titles = [...x.matchAll(/<item>\s*<titleType>(.*?)<\/titleType>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => [m[1], un(m[2])]);
  // The whole bill's short title, never one of its parts': as enacted, as enrolled, then the one it is shown by, where that is a name and not its long title.
  const whole = titles.filter((t) => !/portion/i.test(t[0]));
  const short = [/^Short Titles? ?(\(s\) )?as Enacted/i, /^Short.*\bENR\b/i, /^Display Title$/i, /^Short.*as Passed/i, /^Short/i]
    .map((re) => whole.find((t) => re.test(t[0]) && t[1].length < 120 && !/^(an act|a bill|a joint resolution|to |providing for|making )/i.test(t[1]))?.[1])
    .find(Boolean)
    ?.replace(/^(H\.R\.|S\.) \d+, (the )?/, "");
  // A bill can be emptied and filled with another matter, and keep the subject it was brought in under: its first name shows it.
  const same = (t) => (t ?? "").toLowerCase().replace(/^the /, "").replace(/( act)? of \d{4}$| act$/, "").replace(/[^a-z0-9]+/g, "");
  const first = whole.find((t) => /^Short.*as Introduced/i.test(t[0]))?.[1];
  const refilled = !!first && !!short && !whole.some((t) => /^Short.*as Introduced/i.test(t[0]) && same(t[1]) === same(short));
  const voted = /<recordedVote>/.test(x);
  const sums = [...x.matchAll(/<summary>\s*<versionCode>.*?<\/versionCode>\s*<actionDate>.*?<\/actionDate>\s*<actionDesc>(.*?)<\/actionDesc>\s*<updateDate>.*?<\/updateDate>\s*<(?:text|cdata)>([\s\S]*?)<\/(?:text|cdata)>/g)];
  const s = sums.find((m) => /Public Law/i.test(m[1])) ?? sums.at(-1);
  const paras = un(un(s?.[2] ?? ""))
    .split(/<\/p>|<br\s*\/?>|<\/li>/)
    .map((p) => p.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/\s+([,.;)])/g, "$1").trim())
    .filter(Boolean);
  const last = [...x.matchAll(/<latestAction>\s*<actionDate>([^<]+)<\/actionDate>[\s\S]*?<text>([\s\S]*?)<\/text>/g)].map((m) => [m[1], un(m[2])]).sort((a, b) => b[0].localeCompare(a[0]))[0];
  return { id, law, day, short, paras, area: CRS_AREA[un(x.match(/<policyArea>\s*<name>([^<]+)/)?.[1] ?? "")], last, refilled, voted };
}
/** A summary's opening, without the line that only names the act again. */
const summary = ({ short, paras }) => opening(paras.filter((p, i) => !/^(TITLE|DIVISION|Subtitle|PART) [^a-z]*$/.test(p) && !/^(\(This measure has not been amended|The following analysis is based)/.test(p) && !(i < 2 && (p === short || (p.length < 120 && !/[.:]$/.test(p))))).slice(0, 2).map((p) => p.replace(/^[^A-Za-z(]*(?:(?:TITLE|DIVISION|Subtitle|PART) [IVXLC\dA-Z]+(?:--|—)[A-Z ,;&-]+)+(?=[A-Z][a-z])/, "").replace(/^\(?Sec\. [^)]*\)\s*/, "")).join(" "), 420);

async function theUnitedStates() {
  const bills = [...new Set(Object.values(US_LAWS).flat().flatMap((l) => [l.bill, ...(l.since ? [l.since.bill] : [])]))];
  const read = new Map();
  await each(bills, 8, async (id) => {
    const b = await billRecord(id);
    if (!b.law) throw new Error(`${id} is no public law in its own record`);
    if (!b.day) throw new Error(`${id}: the day it was signed was not read`);
    read.set(id, b);
  });
  for (const [area, list] of Object.entries(US_LAWS))
    for (const l of list) {
      const b = read.get(l.bill);
      let said;
      if (l.list) {
        // A paragraph that ends "for", and the list under it.
        const at = b.paras.findIndex((p) => l.list[0].test(p));
        if (at < 0) throw new Error(`${l.bill}: the paragraph quoted was not found`);
        const items = [];
        for (const p of b.paras.slice(at + 1, at + 1 + l.list[1])) {
          items.push(p);
          if (/\.$/.test(p)) break;
        }
        said = `${b.paras[at]} ${items.join(" ")}`;
        if (!/\.$/.test(said)) said = said.replace(/[;,]?\s*(and)?$/, ".");
      } else {
        const hits = l.say.map((re) => b.paras.find((p) => re.test(p))).filter(Boolean).map((p) => p.replace(/^.{0,400}? - \(Sec\. [^)]*\)\s*/, ""));
        if (!hits.length) throw new Error(`${l.bill} (${area}): no paragraph begins as named`);
        said = opening(hits.map((p) => p.replace(/^(Part \d+--[^(]*)?\((Sec\. [^)]*)\)\s*/, "")).map((p) => opening(p, 430)).filter(Boolean).join(" "), 950);
      }
      if (l.since && !read.get(l.since.bill).paras.some((p) => l.since.needs.test(p))) throw new Error(`${l.bill}: what is said of it since is not in ${l.since.bill}'s summary`);
      const [c, n] = b.law.split("-");
      if (!(l.name ?? b.short)) throw new Error(`${l.bill}: the act gives itself no short title - name it in the list`);
      put("US", area, { k: "us-law", t: l.name ?? b.short, n: `Public Law ${b.law}`, d: b.day, s: said, u: `https://www.govinfo.gov/app/details/PLAW-${c}publ${n}`, ...(l.since ? { x: l.since.text } : {}), keep: 1 });
    }
  // The newest laws beside them - those voted on by name before those passed on the nod - and the bills that have passed one chamber or both and wait for the rest.
  const versions = await billVersions();
  const recent = [];
  const half = [];
  await each([...versions].filter(([id, v]) => v.has("enr") || (id.startsWith(String(CONGRESS)) && /^\d+(hr|s)\d/.test(id) && (v.has("eh") || v.has("es")))).map(([id]) => id), 16, async (id) => {
    const b = await billRecord(id);
    if (!b.area || !b.short || b.refilled || SMALL.test(b.short)) return;
    if (b.law && b.day) recent.push(b);
    else if (id.startsWith(String(CONGRESS)) && /^\d+(hr|s)\d/.test(id) && b.last && !/became public law|failed|veto|vacat/i.test(b.last[1])) half.push(b);
  });
  const named = new Set(Object.entries(US_LAWS).flatMap(([a, l]) => l.map((x) => `${a}|${x.bill}`)));
  let more = 0;
  for (const area of AREAS)
    for (const b of recent.filter((b) => b.area === area && !named.has(`${area}|${b.id}`) && summary(b)).sort((x, y) => y.voted - x.voted || y.day.localeCompare(x.day)).slice(0, 8)) {
      const [c, n] = b.law.split("-");
      more++;
      put("US", area, { k: "us-law", t: b.short, n: `Public Law ${b.law}`, d: b.day, s: summary(b), u: `https://www.govinfo.gov/app/details/PLAW-${c}publ${n}` });
    }
  // The same bill can stand in both chambers under two numbers: the one that went furthest is told.
  const told = new Set(recent.map((b) => b.short));
  const upTo = new Map();
  let bills2 = 0;
  for (const area of [...AREAS, GOVERNMENT])
    for (const b of half.filter((b) => b.area === area).sort((x, y) => /presented to president/i.test(y.last[1]) - /presented to president/i.test(x.last[1]) || y.voted - x.voted || y.last[0].localeCompare(x.last[0])).slice(0, 12)) {
      if (told.has(b.short) || upTo.get(area) >= 5) continue;
      told.add(b.short);
      upTo.set(area, (upTo.get(area) ?? 0) + 1);
      const [, c, t, n] = b.id.match(/^(\d+)([a-z]+)(\d+)$/);
      const st = /presented to president/i.test(b.last[1]) ? "Passed by both chambers; sent to the President" : versions.get(b.id).has("enr") ? "Passed by both chambers" : t === "hr" ? "Passed the House; before the Senate" : "Passed the Senate; before the House";
      bills2++;
      propose("US", { k: "us-bill", a: area, t: b.short, n: `${t === "hr" ? "H.R." : "S."} ${n}`, st, d: b.last[0], e: /sent to the President/.test(st) ? new Date(Date.parse(b.last[0]) + 12 * 864e5).toISOString().slice(0, 10) : CONGRESS_ENDS, s: summary(b), u: `https://www.congress.gov/bill/${c}th-congress/${t === "hr" ? "house" : "senate"}-bill/${n}` });
    }
  console.log("  newest US laws", more, "of", recent.length, "- bills passed by a chamber", bills2, "of", half.length);
  const q = ["title", "signing_date", "executive_order_number", "html_url", "executive_order_notes"].map((f) => `fields%5B%5D=${f}`).join("&");
  const orders = JSON.parse(await get("orders.json", `https://www.federalregister.gov/api/v1/documents.json?per_page=1000&order=newest&conditions%5Bpresidential_document_type%5D%5B%5D=executive_order&conditions%5Bsigning_date%5D%5Bgte%5D=2025-01-20&${q}`, {}, 1)).results;
  for (const [area, list] of Object.entries(US_ORDERS))
    for (const no of list) {
      const o = orders.find((r) => +r.executive_order_number === no);
      if (!o) throw new Error(`executive order ${no} is not in the Federal Register's list`);
      const revoked = (o.executive_order_notes ?? "").match(/(Revoked|Superseded) by:?[^\n]*/i);
      if (revoked && !/in part/i.test(revoked[0])) throw new Error(`executive order ${no}: ${revoked[0]}`);
      put("US", area, { k: "us-order", t: o.title, n: `Executive Order ${no}`, d: o.signing_date, u: o.html_url });
    }
}

// ── The European Union: the acts in force that bind, or run in, every member ─────────────────────────────────────────
const EU_MEMBERS = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");
const EU_ACTS = {
  Climate: ["32021R1119", "32003L0087", "32023R0956", "32024R1991", "32023R0955", "32018R0842", "32018R0841", "32023R1115", "32019R0631"],
  Energy: ["32018L2001", "32023L1791", "32024R1787", "32022R0869", "32019R0943", "32024R1747", "32024L1788", "32024R1789", "32017R1938"],
  Healthcare: ["32011L0024", "32025R0327", "32022R2371", "32021R0522", "32021R2282", "32014L0040", "32017R0745", "32024R1938"],
  Infrastructure: ["32024R1679", "32021R1153", "32023R1804", "32024R1309", "32020L2184"],
  Urban: ["32024L1275", "32024L3019", "32021R1058", "32002L0049", "32024R1028"],
  Education: ["32021R0817", "32005L0036", "32021R0888"],
  Economy: ["32024R1263", "32022L2523", "32006L0123", "32006L0112", "32022R1925", "32023R1114", "32024R1252"],
  Labor: ["32022L2041", "32003L0088", "32024L2831", "32023L0970", "32019L1152", "32019L1158", "32000L0078", "31989L0391", "32018L0957", "32024R3015", "32008L0104", "32019R1149"],
  "Criminal justice": ["32024L1385", "32024L1712", "32011L0036", "32024L1260", "32024L1203", "32017L0541", "32011L0093", "32012L0029", "32018L1673", "32017L1371", "32023R1543", "32016L0343", "32002F0584"],
  Immigration: ["32024R1351", "32024R1348", "32024R1356", "32024R1359", "32024R1358", "32024L1346", "32024R1347", "32021L1883", "32024L1233", "32008L0115", "32016R0399", "32019R1896"],
  Defense: ["32021R0697", "32025R1106", "32025R2643", "32023R2418", "32009L0081", "32019R0452"],
  Technology: ["32024R1689", "32022R2065", "32016R0679", "32023R2854", "32023R1781", "32022L2555", "32024R2847"],
  Social: ["32021R1057", "32004R0883", "32019L0882", "32000L0043", "32004L0113"],
};
/** Names for acts whose titles name them at length: what each is known as; its own words stand under it. */
const EU_SHORT = { "32014L0040": "Tobacco products", "32023L0970": "Pay transparency and equal pay", "32022L2523": "Minimum tax on multinational groups", "32003L0087": "Emissions trading system", "32023R0956": "Carbon border adjustment mechanism", "32024R1252": "Critical raw materials", "32025R1106": "Security Action for Europe (SAFE)", "32025R2643": "European Defence Industry Programme", "32023R2418": "Defence industry reinforcement through common procurement", "32009L0081": "Defence and security procurement", "32019R0452": "Screening of foreign direct investment", "32021R0817": "Erasmus+", "32021R0888": "European Solidarity Corps", "32021R0697": "European Defence Fund", "32021R1057": "European Social Fund Plus", "32021R1153": "Connecting Europe Facility", "32023R0955": "Social Climate Fund", "32021R0522": "EU4Health", "32024R1679": "Trans-European transport network", "32022R0869": "Trans-European energy infrastructure", "32020L2184": "Drinking water quality", "32018L2001": "Renewable energy", "32024R1938": "Safety of substances of human origin", "32024R1263": "Economic policy coordination and budget surveillance", "32003L0088": "Working time", "32024R1787": "Methane emissions in the energy sector",
  "32018R0842": "National targets for greenhouse gas emissions", "32018R0841": "Greenhouse gas emissions and removals from land use", "32023R1115": "Deforestation-free products", "32019R0631": "CO2 standards for new cars and vans",
  "32023L1791": "Energy efficiency", "32019R0943": "The internal market for electricity", "32024R1747": "Electricity market design", "32024L1788": "Rules for the markets in gas and hydrogen", "32024R1789": "Gas and hydrogen networks", "32017R1938": "Security of gas supply",
  "32024L1275": "Energy performance of buildings", "32024L3019": "Urban wastewater treatment", "32021R1058": "European Regional Development Fund and Cohesion Fund", "32002L0049": "Environmental noise", "32024R1028": "Short-term rentals: data collection and sharing",
  "32022L2041": "Adequate minimum wages", "32024L2831": "Platform work", "32019L1152": "Transparent and predictable working conditions", "32019L1158": "Work-life balance for parents and carers", "32000L0078": "Equal treatment in employment", "31989L0391": "Safety and health at work", "32018L0957": "Posted workers", "32024R3015": "Products made with forced labour banned", "32008L0104": "Temporary agency work", "32019R1149": "European Labour Authority",
  "32024L1385": "Violence against women and domestic violence", "32024L1712": "Trafficking in human beings: the 2024 amendments", "32011L0036": "Trafficking in human beings", "32024L1260": "Asset recovery and confiscation", "32024L1203": "Environmental crime", "32017L0541": "Combating terrorism", "32011L0093": "Sexual abuse and exploitation of children", "32012L0029": "Rights of victims of crime", "32018L1673": "Money laundering as a crime", "32017L1371": "Fraud against the Union's finances", "32023R1543": "Electronic evidence in criminal proceedings", "32016L0343": "Presumption of innocence", "32002F0584": "European arrest warrant",
  "32024R1351": "Asylum and migration management", "32024R1348": "Asylum procedure", "32024R1356": "Screening at the external borders", "32024R1359": "Crisis and force majeure in migration and asylum", "32024R1358": "Eurodac: fingerprints of asylum applicants", "32024L1346": "Reception conditions for asylum applicants", "32024R1347": "Who qualifies for international protection", "32021L1883": "EU Blue Card for highly qualified workers", "32024L1233": "Single permit to live and work", "32008L0115": "Return of people staying illegally", "32016R0399": "Schengen Borders Code", "32019R1896": "European Border and Coast Guard",
  "32000L0043": "Racial equality", "32004L0113": "Equal treatment of men and women in goods and services", "32004R0883": "Coordination of social security between members", "32019L0882": "Accessibility of products and services" };
/** An act's name, from its own title: the one it gives itself in brackets, or what it is about. */
function euName(title) {
  const t = title.replace(/\s*\((Text with EEA relevance[^)]*|recast|codified version|codification)\)/gi, "").replace(/\s+/g, " ").replace(/\.$/, "").trim();
  const own = t.match(/\((?:‘|'|“)?([A-Z][^()]*?(?:Act|Law|Regulation|Directive|\(CRMA\)))(?:’|'|”)?\)$/) ?? t.match(/\((?:‘|')([^()]+)(?:’|')\)/);
  const about = (t.match(/ (?:of \d{1,2} \w+ \d{4}) (?:on|laying down|establishing|concerning|amending|as regards)?.*/)?.[0] ?? t)
    .replace(/^ of \d{1,2} \w+ \d{4} /, "")
    .replace(/,? (and )?(amending|repealing) .*$/, "")
    .replace(/^on (the )?/, "")
    .replace(/^concerning (the )?/, "")
    .replace(/\s*\([^()]*\)$/, "");
  return { name: own ? own[1] : about.charAt(0).toUpperCase() + about.slice(1), about: about.charAt(0).toUpperCase() + about.slice(1) };
}
async function theUnion() {
  const all = Object.values(EU_ACTS).flat();
  const ask = (acts) => `PREFIX cdm:<http://publications.europa.eu/ontology/cdm#> SELECT ?c ?t ?f ?d WHERE { VALUES ?cs { ${acts.map((c) => `"${c}"^^<http://www.w3.org/2001/XMLSchema#string>`).join(" ")} } ?w cdm:resource_legal_id_celex ?cs . BIND(STR(?cs) AS ?c) ?w cdm:resource_legal_in-force ?f . ?w cdm:work_date_document ?d . ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> ; cdm:expression_title ?t }`;
  // Forty acts at a time: the endpoint refuses a longer question.
  const by = new Map();
  for (let i = 0; i < all.length; i += 40) {
    const acts = all.slice(i, i + 40);
    const name = `eu-${require("crypto").createHash("md5").update(acts.join()).digest("hex").slice(0, 8)}.json`;
    const j = JSON.parse(await get(name, "https://publications.europa.eu/webapi/rdf/sparql", { method: "POST", headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" }, body: "query=" + encodeURIComponent(ask(acts)) }));
    for (const b of j.results.bindings) by.set(b.c.value, { t: b.t.value, f: b.f.value, d: b.d.value });
  }
  const missing = all.filter((c) => !by.has(c));
  const ended = all.filter((c) => by.has(c) && !/^(1|true)$/.test(by.get(c).f));
  if (missing.length || ended.length) console.log("  EU acts left out - not found:", missing.join(" ") || "none", "- no longer in force:", ended.join(" ") || "none");
  // Denmark stands outside the Union's acts on asylum and crime, and Ireland takes part in them one by one: each act says so itself.
  const out = new Map();
  await each([...EU_ACTS["Criminal justice"], ...EU_ACTS.Immigration].filter((c) => by.has(c)), 6, async (c) => {
    const t = plain(await get(`eu-text-${c}.html`, `https://publications.europa.eu/resource/celex/${c}`, { headers: { Accept: "application/xhtml+xml, text/html;q=0.8", "Accept-Language": "eng" } }, 60));
    if (t.length < 5000) throw new Error(`${c}: its text was not read`);
    out.set(c, [["DK", /\bDenmark (is|are) (therefore )?not (taking part|participating|bound)/], ["IE", /\bIreland (is|are) (therefore )?not (taking part|participating|bound)|\band Ireland are not (taking part|participating|bound)/]].filter(([, re]) => re.test(t)).map(([m]) => m));
  });
  console.log("  EU acts Denmark is outside", [...out.values()].filter((o) => o.includes("DK")).length, "- Ireland", [...out.values()].filter((o) => o.includes("IE")).length, "- of", out.size);
  for (const [area, list] of Object.entries(EU_ACTS))
    for (const c of list) {
      const a = by.get(c);
      if (!a || !/^(1|true)$/.test(a.f)) continue;
      const { name: given, about } = euName(a.t);
      const name = EU_SHORT[c] ?? given;
      const [, y, kind, no] = c.match(/^3(\d{4})([RLF])(\d{4})$/);
      const number = kind === "F" ? `Framework Decision ${y}/${+no}/JHA` : +y >= 2015 ? `${kind === "R" ? "Regulation" : "Directive"} (EU) ${y}/${+no}` : (a.t.match(/^(?:Council )?(?:Directive|Regulation)[^ ]* (?:\(E[CU]\) )?(?:No )?\d+\/\d+(?:\/(?:EC|EU|EEC))?/)?.[0] ?? c);
      put("EU", area, { k: "eu", t: name, n: number, d: a.d, ...(about !== name ? { s: `${about}.` } : {}), ...(out.get(c)?.length ? { o: out.get(c) } : {}), u: `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${c}` });
    }
}

// ── The United Kingdom's Acts ────────────────────────────────────────────────
/** An Act's area, by the words of its short title; the rest are left out. */
const UK_AREA = [
  ["Economy", /^(Non-Domestic|National Insurance|Taxation|Property \()/],
  ["Defense", /(Armed Forces|National Security|Defence|Overseas Operations|Military|Sanctions|Terrorism)/],
  ["Immigration", /(Immigration|Asylum|Nationality|Border Security|Illegal Migration|Safety of Rwanda)/],
  ["Labor", /Protection from Redundancy/],
  ["Social", /Child Support/],
  ["Infrastructure", /Telecommunications Infrastructure/],
  ["Criminal justice", /(Crime|Criminal|Sentencing|Police|Policing|Courts|Victims|Domestic Abuse|Prison|Offen[cs]|Violence|Stalking|Public Order|Fraud|Garda|Protection from|Judicial Review)/],
  ["Labor", /(Employment|Workers|Strikes|Neonatal Care|Carer's Leave|Paternity Leave|Redundancy|Wages|Labour)/],
  ["Energy", /(Energy|Nuclear|Electricity|Petroleum|Aviation Fuel|Domestic Gas)/],
  ["Climate", /^(Environment|Climate|Water \(Special|Biodiversity|Fisheries|Agriculture|Ivory)/],
  ["Healthcare", /(Health|Medic|Tobacco|Care Act|Down Syndrome|Mental|Organ Donation|Autism|Surrogacy)/],
  ["Urban", /(Renters|Tenant|Housing|Leasehold|Commonhold|Homeless|Rent |Rent\)|Building Safety|Levelling-up|English Devolution|High Street|Visitor Levy)/],
  ["Infrastructure", /(Planning|Infrastructure|Railway|Rail |Bus Service|High Speed|Automated Vehicles|Product Regulation|Pedicabs|Transport|Space Industry|Telecommunications|Airports|Ports|Water|Highways|Civil Aviation|Construction)/],
  ["Education", /(School|Education|Skills|Student|Teacher|Universit)/],
  ["Technology", /(Online Safety|Data |Data\(|Digital|Artificial|Cyber|Computer|Advanced Research|Product Security|Electronic Trade|Media Act)/],
  ["Economy", /(Finance|Economic|Procurement|Trade|Crown Estate|National Insurance|Bank|Subsidy|Budget|Tax|Pension|Enterprise|Competition|Small Business|Corporate|Financial|Non-Domestic|Commercial Payments|Resale of Tickets|Steel|Industrial Development|Patent)/],
  ["Social", /(Child|Social|Welfare|Carer|Marriage|Divorce|Family|Equality|Universal Credit|Disabilit)/],
];
async function theKingdom() {
  let kept = 0;
  for (let y = 2018; y <= +TODAY.slice(0, 4); y++)
    for (let p = 1, more = true; more && p <= 6; p++) {
      const x = await get(`uk-${y}-${p}.xml`, `https://www.legislation.gov.uk/ukpga/${y}/data.feed?page=${p}`);
      for (const e of x.split("<entry>").slice(1)) {
        const t = plain(e.match(/<title>([\s\S]*?)<\/title>/)?.[1]);
        const s = plain(e.match(/<summary>([\s\S]*?)<\/summary>/)?.[1]).replace(/\s*\[.*$/, "");
        const no = e.match(/<ukm:Number Value="(\d+)"/)?.[1];
        const d = e.match(/<ukm:CreationDate Date="(\d{4}-\d{2}-\d{2})"/)?.[1];
        if (!t || !no || /repealed|\(Repeal|Animal|Appropriation|Supply and|^Finance|Ways and Means|Consolidat|\(Amendment\)|Vagrancy|Coronavirus|Withdrawal|European Union|Northern Ireland|Commemorat/i.test(t)) continue;
        const area = UK_AREA.find(([, re]) => re.test(t))?.[0];
        if (!area) continue;
        kept++;
        put("GB", area, { k: "uk", t, n: `${y} chapter ${no}`, d, s: opening(s, 380), u: `https://www.legislation.gov.uk/ukpga/${y}/${no}` });
      }
      more = /<leg:morePages>[1-9]/.test(x);
    }
  console.log("  UK Acts", kept);
}

// ── Codes ────────────────────────────────────────────────────────────────────
let ISO2 = {}; // from ISO 3166-1 alpha-3
async function codes() {
  const j = JSON.parse(await get("wb-countries.json", "https://api.worldbank.org/v2/country?format=json&per_page=400", {}, 60));
  for (const c of j[1]) if (c.region.id !== "NA") ISO2[c.id] = c.iso2Code;
  // Places the World Bank does not list, whose laws the climate records hold.
  Object.assign(ISO2, { COK: "CK", NIU: "NU", TWN: "TW", XKX: "XK", VAT: "VA" });
  // The World Bank gives Kosovo and others its own two letters where ISO's differ: checked against the names in worldBank().
}
const NAMES = new Intl.DisplayNames(["en"], { type: "region" });
const ALIAS = { "turkey": "TR", "russian federation": "RU", "burma": "MM", "czech republic": "CZ", "slovak republic": "SK", "macedonia": "MK", "swaziland": "SZ", "côte d'ivoire": "CI", "hong kong": "HK", "macau": "MO", "vatican city state": "VA", "holy see": "VA", "kyrgyz republic": "KG", "england": "GB", "wales": "GB", "scotland": "GB", "great britain": "GB", "palestinian territory": "PS", "palestine": "PS", "bosnia": "BA", "trinidad and tobago": "TT", "antigua and barbuda": "AG", "saint kitts and nevis": "KN", "saint lucia": "LC", "the democratic republic of the": "CD", "micronesia": "FM", "curacao": "CW" };
const CODE_OF = new Map(Object.entries(ALIAS));
for (let a = 65; a < 91; a++)
  for (let b = 65; b < 91; b++) {
    const c = String.fromCharCode(a, b);
    let n;
    try { n = NAMES.of(c); } catch { continue; }
    if (n && n !== c && !/^(EU|EZ|UN|QO|XA|XB|ZZ|SU|YU|DD|BU|TP|ZR|FX|AN|CS|NT|VD|HV|RH|DY|JT|MI|NH|NQ|PC|PU|PZ|WK|UK)$/.test(c)) CODE_OF.set(n.toLowerCase(), c);
  }

// ── Climate Change Laws of the World ─────────────────────────────────────────
async function climateLaws() {
  const all = new Map();
  for (let p = 1, done = false; !done; p += 6) {
    const pages = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => get(`cclw-${p + i}.json`, `https://api.climatepolicyradar.org/families/?corpus.import_id=CCLW.corpus.i00000001.n0000&page_size=100&page=${p + i}`).then((t) => JSON.parse(t).data)));
    for (const f of pages.flat()) all.set(f.import_id, f);
    done = pages.some((d) => !d.length);
  }
  const by = new Map();
  for (const f of all.values()) {
    // One the record itself marks as ended is no longer a policy.
    if ((f.events ?? []).some((e) => /repeal|replaced|closed|expired|withdrawn/i.test(`${e.event_type ?? ""} ${e.title ?? ""}`))) continue;
    if (!/^(LEGISLATIVE|EXECUTIVE)$/.test(f.category ?? "") || !f.published_date) continue;
    for (const g of f.geographies ?? []) {
      const c = ISO2[g];
      if (!c || c === "US") continue; // the United States' own laws are read above, with what has changed since
      const sectors = f.metadata?.sector ?? [];
      const only = (re) => sectors.length > 0 && sectors.every((x) => re.test(x));
      const own = f.category === "LEGISLATIVE" && (f.metadata?.framework ?? []).length > 0;
      const aboutEnergy = !own && !/climate|emission|greenhouse|carbon|low-carbon|net[- ]zero/i.test(f.title) && (only(/^Energy$/) || (sectors.includes("Energy") && /\b(energ\w*|electric\w*|power|renewables?|nuclear|petroleum|oil|gas|hydrogen|biofuels?|solar|wind|geothermal|hydro\w*)\b/i.test(f.title)));
      const area = only(/^Health$/) ? "Healthcare" : aboutEnergy ? "Energy" : only(/^(Buildings|Urban|Residential and Commercial)$/) ? "Urban" : only(/^(Transport|Water|Coastal zones)$/) ? "Infrastructure" : "Climate";
      const key = `${c}|${area}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(f);
    }
  }
  let n = 0;
  for (const [key, all] of by) {
    const [c, area] = key.split("|");
    // Not a draft, nor a bill the record does not call an act.
    const list = all.filter((f) => !/\bdraft\b/i.test(f.title) && !(/\bbill\b/i.test(f.title) && !/\bact\b/i.test(f.title)));
    list.sort((a, b) => b.published_date.localeCompare(a.published_date));
    // The newest of its laws and of its policies, and always the law the country frames its climate policy with.
    const framing = list.filter((f) => f.category === "LEGISLATIVE" && ((f.metadata?.framework ?? []).length || /\bclimate\b.*\b(act|law)\b|\b(act|law) on climate/i.test(f.title)));
    const frame = [...framing.filter((f) => (f.metadata?.framework ?? []).length), ...framing].filter((f, i, all) => all.indexOf(f) === i).slice(0, 2);
    const pick = [...new Set([...frame, ...list.filter((f) => f.category === "LEGISLATIVE").slice(0, 5), ...list.filter((f) => f.category === "EXECUTIVE").slice(0, 5)])].slice(0, 10);
    for (const f of pick) {
      n++;
      const d = f.published_date.slice(0, 10);
      put(c, area, { k: "cclw", t: plain(f.title), n: f.category === "LEGISLATIVE" ? "Law" : "Policy", d: /-01-01$/.test(d) ? d.slice(0, 4) : d, s: opening(plain(f.summary)), u: `https://climate-laws.org/document/${f.slug}`, ...(frame.includes(f) ? { keep: 1 } : {}) });
    }
  }
  console.log("  climate laws read", all.size, "- shown", n);
}

// ── The World Bank's active projects ─────────────────────────────────────────
/** The Bank's own two letters where they are not ISO 3166-1's. */
const WB_ISO = { RY: "YE", ZR: "CD", TP: "TL", YF: "RS", GZ: "PS" };
const WB_AREA = [
  [/Health/, "Healthcare"],
  [/Workforce Development|Vocational/, "Labor"],
  [/Education|Tertiary/, "Education"],
  [/Social Protection/, "Social"],
  [/Law and Justice/, "Criminal justice"],
  [/Renewable|Energy|Power|Oil and Gas/, "Energy"],
  [/Urban|Housing/, "Urban"],
  [/Water|Sanitation|Irrigation|Transport|Roads|Ports|Aviation|Railways/, "Infrastructure"],
  [/Forestry|Waste Management/, "Climate"],
  [/ICT|Information and Comm/, "Technology"],
  [/./, "Economy"],
];
const WB_NAMED = [
  [/\b(justice|police|policing|judicial|rule of law|crime)\b/i, "Criminal justice"],
  [/public (sector|financ|administration)|fiscal|governance|revenue|tax/i, "Economy"],
  [/health|nutrition|hospital|medical/i, "Healthcare"],
  [/\b(jobs?|employment|employability|labou?r|workforce|apprentic\w*|vocational|skills)\b/i, "Labor"],
  [/education|learning|school|universit|teacher/i, "Education"],
  [/\b(refugees?|displace\w*|host communit\w*|migra\w*)\b/i, "Immigration"],
  [/social protection|safety net|social assistance|social inclusion|livelihood|gender|women|cash transfer/i, "Social"],
  [/digital|broadband|telecom|innovation/i, "Technology"],
  [/\b(energy|electri\w*|power|solar|renewables?|geothermal|hydropower|gas|mini-?grids?)\b/i, "Energy"],
  [/\b(urban|housing|cit(y|ies)|municipal\w*|metropolitan|slums?)\b/i, "Urban"],
  [/road|transport|rail|port\b|water|sanitation|infrastructure|irrigation/i, "Infrastructure"],
  [/climate|forest|biodiversity|landscape|resilien|environment|disaster|flood/i, "Climate"],
];
const usd = (n) => (n >= 1e9 ? `US$${(n / 1e9).toFixed(1).replace(/\.0$/, "")} billion` : `US$${Math.round(n / 1e6)} million`);
async function worldBank() {
  const fl = "id,project_name,countrycode,countryshortname,sector,project_abstract,totalamt,boardapprovaldate,closingdate,url";
  const all = new Map();
  for (let at = 0, total = 1; at < total; at += 1000) {
    const j = JSON.parse(await get(`wb-${at}.json`, `https://search.worldbank.org/api/v2/projects?format=json&status_exact=Active&rows=1000&os=${at}&fl=${fl}`));
    total = +j.total;
    for (const p of Object.values(j.projects)) all.set(p.id, p);
  }
  const by = new Map();
  const odd = new Set();
  for (const p of all.values()) {
    const w = [].concat(p.countrycode)[0];
    if (!w || /\d/.test(w)) continue; // a region's
    const c = WB_ISO[w] ?? w;
    let name;
    try { name = NAMES.of(c); } catch { continue; }
    const first = (s) => s.normalize("NFD").replace(/[^A-Za-z ]/g, "").toLowerCase().split(" ").filter((x) => x.length > 3 && !/^(republic|democratic|people|islamic|kingdom|saint|islands|federal|federative)/.test(x));
    if (!first(p.countryshortname ?? "").some((x) => first(name).some((y) => y.slice(0, 4) === x.slice(0, 4)))) odd.add(`${w} ${p.countryshortname} = ${name}`);
    const end = p.closingdate ? new Date(p.closingdate) : null;
    if (end && end.toISOString().slice(0, 10) < TODAY) continue;
    const amount = +String(p.totalamt ?? "").replace(/,/g, "");
    if (!(amount > 0) || !p.boardapprovaldate || /covid/i.test(p.project_name)) continue;
    // One with no closing day given, approved more than five years ago, is not taken as running still.
    if (!end && +p.boardapprovaldate.slice(0, 4) < +TODAY.slice(0, 4) - 5) continue;
    // Its area: what its own name says it is for; failing that, the area most of its sectors fall in.
    const sectors = [].concat(p.sector ?? []).map((s) => s.Name).filter(Boolean).map((s) => WB_AREA.find(([re]) => re.test(s))[1]);
    if (!sectors.length) continue;
    const most = [...new Set(sectors)].sort((a, b) => sectors.filter((x) => x === b).length - sectors.filter((x) => x === a).length)[0];
    const area = WB_NAMED.find(([re]) => re.test(p.project_name))?.[1] ?? most;
    const key = `${c}|${area}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push({ p, amount, end });
  }
  if (odd.size) console.log("  World Bank codes whose names differ:", [...odd].join("; "));
  let n = 0;
  for (const [key, list] of by) {
    const [c, area] = key.split("|");
    list.sort((a, b) => b.p.boardapprovaldate.localeCompare(a.p.boardapprovaldate));
    for (const { p, amount, end } of list.slice(0, 5)) {
      n++;
      const abs = plain(p.project_abstract?.["cdata!"] ?? p.project_abstract?.cdata ?? "");
      put(c, area, { k: "wb", t: plain(p.project_name), n: usd(amount), d: p.boardapprovaldate.slice(0, 10), ...(end ? { e: end.toISOString().slice(0, 10) } : {}), s: opening(abs), u: `https://projects.worldbank.org/en/projects-operations/project-detail/${p.id}` });
    }
  }
  console.log("  World Bank projects", all.size, "- shown", n);
}

/** Which of these links are gone: a page not found, or a site that is no more. Each is asked once a month; one that only refuses or is slow is not taken as gone. */
async function gone(urls) {
  const at = path.join(CACHE, "links.json");
  const kept = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : {};
  const old = Date.now() - 30 * 864e5;
  await each(urls.filter((u) => !(kept[u]?.at > old)), 40, async (u) => {
    let is = false;
    try {
      const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": UA } });
      is = r.status === 404 || r.status === 410;
      r.body?.cancel();
    } catch (e) {
      is = /ENOTFOUND|ERR_TLS_CERT_ALTNAME_INVALID/.test(e.cause?.code ?? "");
    }
    kept[u] = { at: Date.now(), ...(is ? { gone: 1 } : {}) };
  });
  fs.writeFileSync(at, JSON.stringify(kept));
  return new Set(urls.filter((u) => kept[u]?.gone));
}

// ── What each country's law provides, by the World Bank's reading of it ──────
/** The questions of Women, Business and the Law shown, by area: what each is, in the words of its own title. */
const WBL = {
  Labor: ["Rights at work: what the law provides", { WRK_LAW_NONDISCEMP: "a ban on gender discrimination in employment", PAY_LAW_EQREMEQVAL: "equal pay for work of equal value", PAR_LAW_MATLEAVE: "paid leave for mothers", PAR_LAW_PATLEAVE: "paid leave for fathers", PAR_LAW_NONDISMPREG: "a ban on dismissing pregnant workers", WRK_LAW_REQFLEX: "a right to ask for flexible work" }],
  "Criminal justice": ["Safety from violence: what the law covers", { SAF_LAW_DOMVIOL: "domestic violence", SAF_LAW_SEXHARASS: "sexual harassment", SAF_LAW_CHILDMARR: "child marriage", SAF_LAW_FEMICIDE: "femicide" }],
  Social: ["Childcare, pensions and family: what the law provides", { CHC_LAW_CTRCHC: "rules for childcare centres", CHC_LAW_SUPPFAM: "support for families with the cost of childcare", PEN_LAW_PENSAGEEQ: "the same pension age for women and men", PEN_LAW_CARECRED: "pension credit for time spent raising children", MAR_LAW_DIVORCE: "divorce on the same terms for women and men", MOB_LAW_CITIZEN: "citizenship passed on equally by women and men" }],
};
async function whatTheLawProvides() {
  const ask = async (id, more = "") => (JSON.parse(await get(`wbi-${id}.json`, `https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&per_page=20000&date=${+TODAY.slice(0, 4) - 6}:${TODAY.slice(0, 4)}${more}`, {}, 20))[1] ?? []).filter((r) => r.value !== null && ISO2[r.countryiso3code]);
  const newest = (rows) => { const m = new Map(); for (const r of rows) { const c = ISO2[r.countryiso3code]; if (!m.has(c) || r.date > m.get(c).date) m.set(c, r); } return m; };
  const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
  const answers = new Map();
  await each(Object.values(WBL).flatMap(([, q]) => Object.keys(q)), 6, async (q) => answers.set(q, newest(await ask(`GD_WBL_${q}`, "&source=14"))));
  let laws = 0;
  for (const [area, [t, questions]] of Object.entries(WBL)) {
    const places = new Set(Object.keys(questions).flatMap((q) => [...answers.get(q).keys()]));
    for (const c of places) {
      if (c === "US") continue; // read for New York alone, whose laws are not the country's
      const at = (q) => answers.get(q).get(c)?.value;
      const full = Object.entries(questions).filter(([q]) => at(q) === 1).map(([, w]) => w);
      const part = Object.entries(questions).filter(([q]) => at(q) > 0 && at(q) < 1).map(([, w]) => w);
      if (!full.length && !part.length) continue;
      const year = [...new Set(Object.keys(questions).map((q) => answers.get(q).get(c)?.date).filter(Boolean))].sort().at(-1);
      laws++;
      // Nought is left out, not told as "no law": it can be a law that falls short of the Bank's measure.
      put(c, area, { k: "wbl", t, n: "The World Bank's reading of the law", d: year, s: `${full.length ? `In full: ${and(full)}. ` : ""}${part.length ? `In part: ${and(part)}. ` : ""}Read for its largest business city; what is not named here has no law, or one short of the Bank's measure.`, u: "https://wbl.worldbank.org/", keep: 1 });
    }
  }
  const school = newest(await ask("SE.COM.DURS"));
  for (const [c, r] of school) if (c !== "US" && r.value > 0) put(c, "Education", { k: "uis", t: `Compulsory schooling: ${r.value} year${r.value === 1 ? "" : "s"}`, d: r.date, s: `The law requires children to attend school for ${r.value} year${r.value === 1 ? "" : "s"}, as UNESCO's Institute for Statistics records it.`, u: `https://data.worldbank.org/indicator/SE.COM.DURS?locations=${c}`, keep: 1 });
  console.log("  what the law provides", laws, "- compulsory schooling", school.size);
}

// ── The OECD's STIP Compass ──────────────────────────────────────────────────
async function oecd() {
  const L = (await get("stip.csv", "https://stip.oecd.org/assets/downloads/STIP_Survey.csv", {}, 30)).split(/\r?\n/);
  const H = L[0].split("|");
  const at = (n) => { const i = H.indexOf(n); if (i < 0) throw new Error(`the OECD file has no ${n}`); return i; };
  const [ID, NAME, CC, FROM, TO, SAID, WHO, LINK, SEEN] = ["InitiativeID", "NameEnglish", "CountryCode", "StartDateYear", "EndDateYear", "ShortDescription", "NameResponsibleOrganisation", "InternetLinks1", "LastModifiedInSurvey"].map(at);
  const T = (n) => { const i = H.indexOf(n); return (r) => i >= 0 && !!r[i] && r[i] !== "0" && !/^false$/i.test(r[i]); };
  const any = (...ns) => { const f = ns.map(T); return (r) => f.some((g) => g(r)); };
  const education = any("TH51", "TH52", "TH53");
  const plan = any("TH13", "TH89", "TH82", "TH111", "TH109", "TH30", "TH108");
  const firms = any("TH113", "TH114", "TH38", "TH35");
  const year = +TODAY.slice(0, 4);
  const seen = new Map();
  for (const l of L.slice(2)) {
    const r = l.split("|");
    if (r.length === H.length) seen.set(r[ID], r);
  }
  const by = new Map();
  for (const r of seen.values()) {
    const c = ISO2[r[CC]];
    const from = +r[FROM];
    // In the 2025 survey still, begun since 2015, and not said to have ended.
    if (!c || c === "US" || !(from >= 2015) || (r[TO] && +r[TO] < year) || r[SEEN] < "2025" || !r[SAID] || !r[NAME] || /consultation|forum|award|prize|conference|bullying/i.test(r[NAME])) continue;
    const area = plan(r) ? "Technology" : education(r) ? "Education" : firms(r) ? "Economy" : null;
    if (!area) continue;
    const key = `${c}|${area}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(r);
  }
  let n = 0;
  const shown = [];
  for (const [key, list] of by) {
    const [c, area] = key.split("|");
    list.sort((a, b) => +b[FROM] - +a[FROM] || a[NAME].localeCompare(b[NAME]));
    for (const r of list.slice(0, area === "Technology" ? 8 : 5)) {
      n++;
      const record = r[ID].replace(/^http:/, "https:");
      const policy = { k: "stip", t: plain(r[NAME]), ...(r[WHO] ? { n: plain(r[WHO]).split(/[;¬]/)[0].replace(/\s*\([^)]*$/, "").trim() } : {}), d: r[FROM], ...(r[TO] ? { e: r[TO] } : {}), s: opening(plain(r[SAID].replace(/¬/g, "; ")), 380), u: /^https?:\/\//.test(r[LINK]) ? r[LINK] : record };
      put(c, area, policy);
      if (policy.u !== record) shown.push([policy, policy.u, record]);
    }
  }
  // A policy whose own page is gone is linked to its record at the OECD instead.
  const dead = await gone([...new Set(shown.map(([, link]) => link))]);
  for (const [p, link, record] of shown) if (dead.has(link)) p.u = record;
  console.log("  OECD policies read", seen.size, "- shown", n, "- links gone", dead.size);
}

// ── The Global Legal Monitor ─────────────────────────────────────────────────
const GLM_AREA = {
  Climate: /^(environment|climate change|environmental mitigation|environmental technology|pollution liability|air quality|soil pollution|water quality|marine pollution|waste management|recycling|biodiversity|endangered species|wildlife|hazardous waste|toxic substances|natural resources|animal protection|conservation|ecology)$/,
  Energy: /^(energy|energy efficiency and conservation|energy prices|energy assistance|alternative and renewable resources|oil and gas|coal|nuclear power|radioactive waste|power generation and transmission|public utilities and utility rates)$/,
  Healthcare: /^(public health|health|patients' rights|health facilities and institutions|health care funding|prescription drugs|mental health|medical personnel|medical devices|medical research|tobacco and smoking|health insurance|drug safety|health promotion and preventive care|health information and medical records|abortion|family planning and birth control|pregnancy|child health|death and dying|euthanasia|organ and tissue donation and transplantation)$/,
  Infrastructure: /^(transportation and public works|transportation safety and security|motor vehicles|motor carriers|traffic|aviation and airports|public transit|roads and highways|infrastructure development|navigation|ships and boats|harbors)$/,
  Urban: /^(housing and community development|urban planning|homelessness|building construction|real estate|landlord and tenant|rural development)$/,
  Education: /^(education|higher education|elementary and secondary education|preschool education|vocational education|private schools|education funding|school administration)$/,
  Economy: /^(taxation|tax reform|tax administration and collection|income tax|corporate income tax|value-added tax|banks and financial institutions|financial services|foreign investments|business investment and capital|commerce|trade agreements and negotiations|import and export|free trade|tariffs|currency|securities|corporations and associations|competition, antitrust, and monopolies|budget|cryptocurrency|consumer protection|investment|economic development|small business|bankruptcy|public contracts and procurement|financial crises and stabilization|foreign trade and international finance|tourism|manufacturing|monetary policy|consumer credit)$/,
  Labor: /^(labor|wages and hours|worker safety and health|labor-management relations|employee hiring|employee benefits|employment and training programs|unemployment benefits|temporary and part-time employment|self-employment|migrant labor|guest workers|child labor)$/,
  "Criminal justice": /^(crime and law enforcement|criminal code|criminal procedure|sentencing|crime prevention|crime victims|sex offenses|fraud and financial crimes|crimes against women|crimes against children|correctional facilities and imprisonment|money laundering|organized crime and gangs|domestic violence|police power|homicide|corruption|bribery|drug trafficking|controlled substances|law enforcement officers|juvenile crime|capital punishment|hate crimes|human trafficking|probation and parole|prisoners' rights|assault and battery|harassment|child abuse|weapons|white-collar crime|driving while intoxicated)$/,
  Immigration: /^(immigration|asylum|refugees|visas and passports|border security|undocumented immigrants|citizenship and nationality|naturalization|employment-based immigration|family-based immigration)$/,
  Defense: /^(armed forces|military personnel|military law|military alliances|war|national security|terrorism|espionage|sanctions|defense|defense spending|crimes against the state|arms sales|intelligence activities)$/,
  Technology: /^(internet|artificial intelligence \(a\.i\.\)|data protection|social media|cybersecurity|cybercrime|technical innovation|science and technology|communications|cell phones|research and development|patents|product development and innovation|electronic surveillance|space flight and exploration)$/,
  Social: /^(social welfare|families|family services|child welfare|marriage and family status|social security|women's rights|people with disabilities|poverty and welfare assistance|lgbt rights|discrimination|children's rights|child support|adoption and foster care|equal protection|same-sex marriage|divorce|child custody|paternity|aging)$/,
};
/** What a law's adoption is told with; and what is not one, or not yet: a ruling, a bill, a proposal, a debate, an arrest. */
const ENACTED = /\b(law|act|decree|ordinance|code|rules?|regulations?|legislation|reform|amendments?|strategy|policy)\b.*\b(enact|adopt|approv|pass|promulgat|enter|in force|into force|take|effect|introduc|amend|replac|issu|sign|publish|extend|chang|creat|establish|ban|prohibit|requir|allow|legaliz|expand|increas|implement|strengthen|provid)|\b(enact|adopt|approv|pass|promulgat|introduc|amend|replac|issu|sign|publish|extend|creat|establish|ban|prohibit|requir|allow|legaliz|expand|increas|implement|strengthen|new|revis)\w*\b.*\b(law|act|decree|ordinance|code|rules?|regulations?|legislation|reform|amendments?|strategy|policy)\b/i;
const NOT_ENACTED = /\b(court|tribunal|judge|judges|ruling|ruled|rules that|held|holds|upholds?|upheld|strikes?|struck|sentenced|life sentence (?:for|to)|convict\w*|bills?|draft|propos\w*|consider\w*|plans? to|plan(ned|ning)|seeks?|consult\w*|debat\w*|reject\w*|referendum|elections?|president (resigns|elected)|arrest\w*|lawsuit|sues?|suit|dismiss\w*|unconstitutional|constitutional council|opinion|report|commission recommends|calls? for|urges?|may |could |would |announc\w*|agreement|treaty|convention|committee|coronavirus|covid|pandemic|legislation introduced|lower house|senate passes|repeal\w*|suspend\w*|expire\w*|temporar\w*|emergency)\b/i;
/** A report's opening: the day it was posted taken off its start, and, where the listing cuts it short, the sentence it stops in. */
function said(description) {
  const whole = plain([].concat(description ?? []).join(" ")).replace(/^\([A-Z][a-z]{2,8}\.? \d{1,2}, \d{4}\)\s*/, "");
  const cut = whole.replace(/\s*\[?(&hellip;|…|\.\.\.)\]?\s*$/, "");
  if (cut === whole) return opening(whole);
  const ends = [...cut.matchAll(/(?<!\b(?:No|Art|Arts|U\.S|U\.K|e\.g|i\.e|Dr|Mr|Sec|Dec|Jan|Feb|Aug|Sept|Oct|Nov|para))[.!?]["')\]]?(?=\s+[A-Z"'(])/g)].map((m) => m.index + m[0].length);
  return ends.length ? opening(cut.slice(0, ends.at(-1))) : "";
}
async function legalMonitor() {
  const rows = [];
  for (let sp = 1; ; sp++) {
    const name = `glm-${sp}.json`;
    const fresh = !fs.existsSync(path.join(CACHE, name));
    const j = JSON.parse(await get(name, `https://www.loc.gov/collections/global-legal-monitor/?fo=json&c=250&sp=${sp}&at=results,pagination`, {}, 7));
    rows.push(...(j.results ?? []));
    if (!(j.results ?? []).length || rows.at(-1).date < "2019-01-01") break;
    if (fresh) await sleep(3000); // within the Library's twenty searches a minute
  }
  const by = new Map();
  let laws = 0;
  for (const r of rows) {
    const subjects = [].concat(r.subject ?? []);
    if (r.date < "2019-01-01" || subjects.some((s) => /epidemics|infectious/.test(s))) continue;
    const cut = r.title.indexOf(": ");
    if (cut < 0) continue;
    const t = plain(r.title.slice(cut + 2));
    if (!ENACTED.test(t) || NOT_ENACTED.test(t)) continue;
    const scored = Object.entries(GLM_AREA).map(([a, re]) => [a, subjects.filter((s) => re.test(s)).length]).sort((a, b) => b[1] - a[1]);
    if (!scored[0][1]) continue;
    laws++;
    for (const c of new Set([].concat(r.location ?? []).map((l) => CODE_OF.get(l)).filter(Boolean))) {
      if (c === "US") continue;
      const key = `${c}|${scored[0][0]}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key).push({ k: "glm", t, d: r.date, s: said(r.description), u: r.url });
    }
  }
  let n = 0;
  for (const [key, list] of by) {
    const [c, area] = key.split("|");
    list.sort((a, b) => b.d.localeCompare(a.d));
    for (const x of list.slice(0, 8)) { n++; put(c, area, x); }
  }
  // And what it has reported in the last year as proposed, drafted or passed by a parliament but not yet said to be law.
  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  let proposals = 0;
  const toldOf = new Set();
  for (const r of rows.filter((r) => r.date >= since).sort((a, b) => b.date.localeCompare(a.date))) {
    const cut = r.title.indexOf(": ");
    if (cut < 0) continue;
    const t = plain(r.title.slice(cut + 2));
    if (!/\b(bills?|propos\w*|draft (law|act|regulations?|decree\S*|\w+ law))\b/i.test(t) || /\b(court|tribunal|judges?|high court|struck|unconstitutional|rejects?|rejected|withdraw\w*|pass(es|ed)|enacts?|enacted)\b/i.test(t)) continue;
    if (/\b(parliament|assembly|senate|congress|house)\b[^.]*\b(passed|adopted|enacted)\b/i.test(said(r.description))) continue; // passed since
    const subjects = [].concat(r.subject ?? []);
    const scored = Object.entries(GLM_AREA).map(([a, re]) => [a, subjects.filter((x) => re.test(x)).length]).sort((a, b) => b[1] - a[1]);
    for (const c of new Set([].concat(r.location ?? []).map((l) => CODE_OF.get(l)).filter(Boolean))) {
      if (c === "US" || toldOf.has(`${c}|${t}`)) continue;
      toldOf.add(`${c}|${t}`);
      proposals++;
      propose(c, { k: "glm", a: scored[0][1] ? scored[0][0] : GOVERNMENT, t, st: "As the Law Library of Congress reported it", d: r.date.slice(0, 10), s: said(r.description), u: r.url });
    }
  }
  console.log("  legal reports read", rows.length, "- laws adopted", laws, "- shown", n, "- proposals of the last year", proposals);
}

// ── What is being considered ─────────────────────────────────────────────────
/** A bill's long title: whole where it is short, and otherwise up to the last of its clauses that fits. */
function longTitle(html) {
  const t = plain(html).replace(/^A Bill to ([A-Z])/i, (_, c) => `A Bill to ${c.toLowerCase()}`);
  const whole = opening(t, 380);
  if (whole) return whole;
  const at = t.lastIndexOf(";", 380);
  return at > 60 ? `${t.slice(0, at)} …` : "";
}
/** The British and Irish governments' bills before their parliaments. */
async function billsOfParliament() {
  const area = (t) => UK_AREA.find(([, re]) => re.test(t))?.[0] ?? GOVERNMENT;
  const all = JSON.parse(await get("uk-bills.json", "https://bills-api.parliament.uk/api/v1/Bills?SortOrder=DateUpdatedDescending&BillType=1&Take=100", {}, 1)).items;
  // The session now sitting: a bill of an earlier one that did not pass has fallen.
  const session = Math.max(...all.flatMap((b) => b.includedSessionIds ?? []));
  const open = all.filter((b) => b.includedSessionIds?.includes(session) && !b.isAct && !b.billWithdrawn && !b.isDefeated && !/royal assent/i.test(b.currentStage?.description ?? ""));
  await each(open, 6, async (b) => {
    const one = JSON.parse(await get(`uk-bill-${b.billId}.json`, `https://bills-api.parliament.uk/api/v1/Bills/${b.billId}`, {}, 3));
    const t = plain(b.shortTitle).replace(/\s*\[HL\]$/, "");
    propose("GB", { k: "uk-bill", a: area(t), t, st: `${b.currentStage.description.replace(" / ", "/")}, House of ${b.currentStage.house === "Lords" ? "Lords" : "Commons"}`, d: b.lastUpdate.slice(0, 10), s: longTitle(one.longTitle), u: `https://bills.parliament.uk/bills/${b.billId}` });
  });
  const irish = JSON.parse(await get("ie-bills.json", "https://api.oireachtas.ie/v1/legislation?bill_status=Current&bill_source=Government&limit=200&lang=en&date_start=2024-11-29", {}, 1)).results.map((r) => r.bill);
  let ie = 0;
  for (const b of irish) {
    const e = b.mostRecentStage?.event;
    const d = e?.dates?.at(-1)?.date;
    if (!e || !d || b.act || d < "2024-11-29") continue; // not taken up since this Dáil was elected
    ie++;
    const t = plain(b.shortTitleEn);
    propose("IE", { k: "ie-bill", a: area(t), t, n: `Bill ${b.billNo} of ${b.billYear}`, st: `${e.showAs}, ${e.chamber?.showAs ?? "Oireachtas"}`, d, s: longTitle(plain(b.longTitleEn).replace(/^Bill entitled an Act/, "An Act")), u: `https://www.oireachtas.ie/en/bills/bill/${b.billYear}/${b.billNo}/` });
  }
  console.log("  bills: United Kingdom", open.length, "- Ireland", ie);
}
/** What a proposal of the Commission's is about, by the words of its title: the first that fits; a fishing quota, a codification or a set of statistics is none. */
const EU_AREA = [
  [null, /fish|codification|poultry|statistic|national and regional accounts|farm sustainability|agricultural goods|school scheme|2021\/2115|common agriculture|counterfeiting|ukraine|global europe|delegated acts|332\/2002|spatial information|bananas|implementing powers|rights for the application and enforcement/i],
  ["Economy", /competitiveness fund|public contracts|product compliance|vat rules/i],
  ["Labor", /working conditions|workers|qualifications|skills|labour authority|posted/i],
  ["Social", /social security|social fund|pension|retirement|agoraeu|disabilit/i],
  ["Criminal justice", /criminal|europol|eurojust|firearms|drug precursors|internal security|justice programme/i],
  ["Education", /erasmus|researchers selected/i],
  ["Immigration", /third-country nationals|asylum|migration|border and coast guard|readmission|schengen|visa/i],
  ["Defense", /defence|military/i],
  ["Urban", /housing|regional development|economic, social and territorial cohesion/i],
  ["Healthcare", /medical devices|health emergency|biotechnology|tobacco/i],
  ["Climate", /climate|co2|greenhouse|2003\/87|2015\/757|waste|landfill|circular|decarboni|2023\/956|environmental assess|biological diversity|2008\/98|2023\/1542/i],
  ["Energy", /energy|electricity|liquid fuels|nuclear|ecodesign|2018\/2001/i],
  ["Infrastructure", /\brail\b|transport|vehicle|passenger|multimodal|roadworthiness|connecting europe|engine type/i],
  ["Technology", /digital|quantum|cloud|semiconductor|cyber|satellite|space|innovation|research|business wallets|critical communication|2022\/2555|horizon europe/i],
  ["Economy", /vat |tax|capital market|customs|trade|consumer|securitisation|financial|competitiveness|corporate|credit institutions|single market|dumped|standardisation|public contracts|product compliance|excise|settlement|supplies of goods|undisclosed know-how/i],
];
function euProposal(title) {
  const t = plain(title).replace(/\s*\((recast|Text with EEA relevance[^)]*)\)/gi, "").replace(/\.$/, "").trim();
  const what = t.replace(/^(Proposal for an? (COUNCIL )?(REGULATION|DIRECTIVE|DECISION)( OF THE EUROPEAN PARLIAMENT AND OF THE COUNCIL)?)\s*(on (?=amending))?/i, "");
  // The short title it gives itself, in brackets or in quotes.
  const own = what.match(/\(["'‘“]?([A-Z][^()]*?\b(?:Act|Law)(?: \d\.\d)?)["'’”]?\)/)?.[1] ?? what.match(/["'‘“](EU INC\.?|[A-Z][\w ]*(?:Act|Law))["'’”]/)?.[1];
  let about = /^amending/i.test(what) ? (what.match(/\b(?:as regards|for the purposes? of|concerning|with regard to)\s+(.*)$/)?.[1] ?? what.match(/\bto (exempt .*)$/)?.[1] ?? "") : what;
  about = about
    .replace(/^(on|establishing|laying down|creating|setting|regarding|concerning|suspending|implementing|to)\s+/i, "")
    .replace(/^(on|establishing)\s+/i, "")
    .replace(/^(the|a|an)\s+/i, "")
    .replace(/,?\s+(and\s+)?(amending|repealing|complementing|extending)\b.*$/i, "")
    .replace(/\s+and (Regulation|Directive)s? \((EU|EC)\).*$/, "")
    .replace(/\s*\([^()]*\)\s*$/, "")
    .replace(/\s+of the European Parliament and of the Council.*$/i, "")
    .trim();
  about = about.charAt(0).toUpperCase() + about.slice(1);
  return { own, about, council: /^Proposal for a COUNCIL/i.test(t) };
}
async function proposalsOfTheUnion() {
  const q = `PREFIX cdm:<http://publications.europa.eu/ontology/cdm#> PREFIX xsd:<http://www.w3.org/2001/XMLSchema#> SELECT DISTINCT ?c ?t ?d WHERE { VALUES ?k { cdm:proposal_directive_ec cdm:proposal_regulation_ec } ?w a ?k ; cdm:work_date_document ?d ; cdm:resource_legal_id_celex ?c ; cdm:resource_legal_date_end-of-validity ?z . FILTER(?d >= "2024-12-01"^^xsd:date && ?z = "9999-12-31"^^xsd:date) ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> ; cdm:expression_title ?t } ORDER BY DESC(?d)`;
  const rows = JSON.parse(await get("agenda-eu.json", "https://publications.europa.eu/webapi/rdf/sparql", { method: "POST", headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" }, body: "query=" + encodeURIComponent(q) })).results.bindings;
  const by = new Map();
  const told = new Set();
  const none = [];
  for (const r of rows) {
    const c = r.c.value;
    const m = c.match(/^5(\d{4})PC(\d{4})$/);
    if (!m || EU_AREA[0][1].test(r.t.value)) continue;
    const { own, about, council } = euProposal(r.t.value);
    const name = own ?? about;
    // By what it is about; failing that, by the acts its whole title names.
    const area = EU_AREA.slice(1).find(([, re]) => re.test(`${own ?? ""} ${about}`)) ?? EU_AREA.slice(1).find(([, re]) => re.test(r.t.value));
    if (!area || (!own && name.length < 8) || name.length > 170) { none.push(`${c} ${r.t.value.slice(60, 160)}`); continue; }
    if (told.has(name.toLowerCase()) || (by.get(area[0]) ?? 0) >= 6) continue;
    told.add(name.toLowerCase());
    by.set(area[0], (by.get(area[0]) ?? 0) + 1);
    propose("EU", { k: "eu-prop", a: area[0], t: name, n: `COM(${m[1]}) ${+m[2]}`, st: council ? "Proposed by the Commission; before the Council" : "Proposed by the Commission; before the Parliament and the Council", d: r.d.value, ...(own && about ? { s: `${about}.` } : {}), u: `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${c}` });
  }
  console.log("  EU proposals pending", rows.length, "- shown", [...by.values()].reduce((a, b) => a + b, 0), none.length ? `- left out, no area or name: ${none.length}` : "");
  if (process.env.SHOW) console.log(none.join("\n"));
}
/** The area an American agency's rules fall in. */
const RULE_AREA = [
  ["Energy", /pipeline|energy department|nuclear regulatory|land management|safety and environmental enforcement|ocean energy|federal energy/i],
  ["Labor", /occupational safety|mine safety|employee benefits|workers' compensation|wage and hour|employment and training|labor/i],
  ["Immigration", /immigration|citizenship|customs and border|homeland security department/i],
  ["Healthcare", /food and drug|medicare|health and human|disease control|drug enforcement/i],
  ["Urban", /housing and urban/i],
  ["Education", /education department/i],
  ["Social", /social security|food and nutrition|children and families|veterans/i],
  ["Climate", /environmental protection|forest service|fish and wildlife|oceanic/i],
  ["Economy", /securities and exchange|commodity futures|financial|treasury|internal revenue|trade commission|currency|deposit insurance|federal reserve/i],
  ["Infrastructure", /highway|aviation|maritime|coast guard|railroad|transit|transportation|office of the secretary/i],
  ["Criminal justice", /justice department|prisons|alcohol, tobacco, firearms/i],
  ["Defense", /defense|state department|army|navy/i],
  ["Technology", /communications commission|patent|telecommunications/i],
];
/** The rules agencies have proposed and are still taking comments on. */
async function proposedRules() {
  const from = new Date(Date.now() - 240 * 864e5).toISOString().slice(0, 10);
  const f = ["title", "publication_date", "comments_close_on", "html_url", "agencies", "action", "abstract"].map((x) => `fields%5B%5D=${x}`).join("&");
  const all = JSON.parse(await get("us-rules.json", `https://www.federalregister.gov/api/v1/documents.json?per_page=1000&order=newest&conditions%5Btype%5D%5B%5D=PRORULE&conditions%5Bsignificant%5D=1&conditions%5Bpublication_date%5D%5Bgte%5D=${from}&${f}`, {}, 1)).results;
  const bare = (t) => plain(t).replace(/^Proposed Rule: /i, "").replace(/;? (Extension|Reopening) of (the )?(Public )?Comment Period.*$/i, "").replace(/; (Correction|Withdrawal).*$/i, "");
  const gone = new Set(all.filter((r) => /withdraw/i.test(`${r.title} ${r.action}`)).map((r) => bare(r.title).toLowerCase()));
  const by = new Map();
  for (const r of all) {
    const t = bare(r.title);
    const key = t.toLowerCase();
    if (!r.comments_close_on || gone.has(key)) continue;
    // Told once, by its own notice, with the latest day comments are taken.
    const had = by.get(key);
    if (had) { had.e = had.e > r.comments_close_on ? had.e : r.comments_close_on; if (r.abstract && !/extend|correct/i.test(r.abstract.slice(0, 160))) { had.r = r; } continue; }
    if (r.comments_close_on < TODAY) continue;
    by.set(key, { t, e: r.comments_close_on, r });
  }
  let n = 0;
  for (const { t, e, r } of by.values()) {
    const who = (r.agencies ?? []).map((a) => a.name ?? a.raw_name).filter(Boolean);
    const area = RULE_AREA.find(([, re]) => re.test(who.at(-1) ?? ""))?.[0] ?? RULE_AREA.find(([, re]) => who.some((w) => re.test(w)))?.[0] ?? GOVERNMENT;
    n++;
    propose("US", { k: "us-rule", a: area, t, n: who.at(-1), st: "Proposed rule, open for comment", d: r.publication_date, e, s: opening(plain(r.abstract), 420), u: r.html_url });
  }
  console.log("  US proposed rules open for comment", n, "of", all.length);
}

// ── Military service, from the World Factbook ────────────────────────────────
const REPO = "https://raw.githubusercontent.com/factbook/factbook.json/master";
async function militaryService() {
  const { FIPS } = { FIPS: JSON.parse(await get("fb-tree.json", "https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1", {}, 60)).tree.map((t) => t.path).filter((p) => /^[a-z-]+\/[a-z]{2}\.json$/.test(p) && !/^(meta|oceans|antarctica|world)/.test(p)) };
  let n = 0;
  await each(FIPS, 12, async (p) => {
    let j;
    try { j = JSON.parse(await get(`fb-${p.replace("/", "-")}`, `${REPO}/${p}`, {}, 60)); } catch { return; }
    const f = j["Military and Security"]?.["Military service age and obligation"]?.text;
    const code = j.Communications?.["Internet country code"]?.text?.match(/\.([a-z]{2})\b/)?.[1]?.toUpperCase();
    if (!f || !code) return;
    const c = code === "UK" ? "GB" : code;
    if (c === "US") return;
    const text = plain(f).replace(/\s*\*?\*?note\b.*$/i, "").trim();
    const y = text.match(/\((\d{4})\)\s*$/)?.[1];
    // Only what the Factbook dates: when it was so is part of it.
    if (!y || +y < 2023 || text.length > 700) return;
    const said = text.replace(/\s*\(\d{4}\)\s*$/, "").trim();
    n++;
    put(c, "Defense", { k: "cia", t: "Military service", d: y, s: said.charAt(0).toUpperCase() + said.slice(1), u: `https://github.com/factbook/factbook.json/blob/master/${p}` });
  });
  console.log("  military service", n);
}

// ── The US states ────────────────────────────────────────────────────────────
const STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
const STATE_NAMES = { Arkansas: "AR", Colorado: "CO", Florida: "FL", Hawaii: "HI", Idaho: "ID", Indiana: "IN", Iowa: "IA", Kansas: "KS", Louisiana: "LA", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", "South Carolina": "SC", Tennessee: "TN", Texas: "TX", Utah: "UT", Virginia: "VA", "West Virginia": "WV", Wyoming: "WY" };
async function theStates() {
  let n = 0;
  await each(STATES, 5, async (st) => {
    const x = (await get(`afdc-${st}.html`, `https://afdc.energy.gov/laws/all?state=${st}`, {}, 7)).replace(/<script[\s\S]*?<\/script>/g, "");
    const part = (from, to) => { const i = x.search(from); if (i < 0) return ""; const rest = x.slice(i + 10); const j = rest.search(to); return j < 0 ? rest : rest.slice(0, j); };
    const laws = part(/<h2[^>]*>\s*Laws and Regulations\s*<\/h2>/, /<div class='alert|<h2/);
    const incentives = part(/<h2[^>]*>\s*State Incentives\s*<\/h2>/, /<h2/);
    const read = (html, kind) =>
      html.split(/<h3[^>]*>/).slice(1).map((e) => {
        const [t, ...rest] = e.split("</h3>");
        const body = plain(rest.join("</h3>").split(/\(Reference/)[0]).replace(/\s*(Point of Contact|For more information)[\s\S]*$/i, "");
        const ref = plain(rest.join("</h3>").match(/\(Reference ([\s\S]*?)\)\s*<\/p>/)?.[1] ?? "");
        return { t: plain(t), n: ref && ref.length < 110 ? ref : kind, s: opening(body, 360) };
      });
    const energy = /fuel|ethanol|biodiesel|renewable|hydrogen|natural gas|propane|utility|electricity|biofuel|biogas/i;
    const infra = /charg|infrastructure|station|EVSE|weight|highway|HOV|lane|registration fee|road user|parking|fueling/i;
    for (const [list, cap] of [[read(laws, "State law or rule"), 5], [read(incentives, "State incentive"), 3]])
      for (const area of ["Climate", "Energy", "Infrastructure"])
        for (const e of list.filter((e) => e.t && e.s && area === (infra.test(e.t) ? "Infrastructure" : energy.test(e.t) ? "Energy" : "Climate")).slice(0, cap)) {
          n++;
          put(`us-${st.toLowerCase()}`, area, { k: "afdc", t: e.t, n: e.n, s: e.s, u: `https://afdc.energy.gov/laws/all?state=${st}` });
        }
  });
  const snap = (await get("snap.html", "https://www.fns.usda.gov/snap/waivers/foodrestriction", {}, 3)).replace(/<script[\s\S]*?<\/script>/g, "");
  let w = 0;
  for (const row of snap.slice(snap.indexOf("<table")).split(/<tr[^>]*>/).slice(1)) {
    const cells = row.split(/<\/t[dh]>/).map(plain);
    const st = STATE_NAMES[cells[0]];
    if (!st) { if (/^[A-Z][a-z]+( [A-Z][a-z]+)?$/.test(cells[0] ?? "") && cells[0] !== "State") console.log("  a waiver's state not known:", cells[0]); continue; }
    // A waiver a court has set aside, or one only proposed, is not in the list.
    if (!/^[A-Z][a-z]{2,8}\.? \d{1,2}, \d{4}$/.test(cells[1])) continue;
    const slug = row.match(/href="(\/snap\/waivers\/foodrestriction\/[a-z-]+)"/)?.[1];
    w++;
    put(`us-${st.toLowerCase()}`, "Social", { k: "snap", t: "Food-aid (SNAP) purchase restrictions", n: `Target start ${cells[1]}`, d: new Date(`${cells[1].replace(".", "")} UTC`).toISOString().slice(0, 10), s: cells[2], u: `https://www.fns.usda.gov${slug ?? "/snap/waivers/foodrestriction"}` });
  }
  console.log("  state fuel, vehicle and charging laws", n, "- food-aid waivers", w);

  // Each state's tobacco laws in force, from the CDC's quarterly record of them: the age for buying, and where smoking is banned.
  const cdc = async (name, id, q) => JSON.parse(await get(name, `https://data.cdc.gov/resource/${id}.json?${q}`, {}, 14));
  const newest = (await cdc("cdc-newest.json", "hgv5-3wrn", "$select=year,quarter&$group=year,quarter&$order=year%20DESC,quarter%20DESC&$limit=8")).find((x) => `${x.year}-${String(x.quarter * 3).padStart(2, "0")}` <= TODAY.slice(0, 7));
  const when = `year='${newest.year}'%20AND%20quarter='${newest.quarter}'`;
  const [ages, smoke] = await Promise.all([
    cdc("cdc-ages.json", "hgv5-3wrn", `$where=${when}%20AND%20provisiondesc='Minimum%20Age%20(Years)'%20AND%20measuredesc='Cigarette%20Sales'&$limit=200`),
    cdc("cdc-smoke.json", "2snk-eav4", `$where=${when}&$limit=200`),
  ]);
  const asOf = `As it stood in the ${["first", "second", "third", "fourth"][newest.quarter - 1]} quarter of ${newest.year}, the newest the record holds.`;
  const from = `https://data.cdc.gov/d/`;
  let health = 0;
  for (const st of STATES) {
    const a = ages.find((r) => r.locationabbr === st && /^\d+$/.test(r.provisionvalue));
    if (a) { health++; put(`us-${st.toLowerCase()}`, "Healthcare", { k: "cdc", t: `Tobacco sales: ${a.provisionvalue} and over`, ...(a.citation ? { n: plain(a.citation).replace(/\u00ad/g, "") } : {}), ...(a.effective_date ? { d: a.effective_date.slice(0, 10) } : {}), s: `The state's own minimum age for buying cigarettes is ${a.provisionvalue}. ${asOf}${+a.provisionvalue < 21 ? " Federal law has set 21 since December 2019." : ""}`, u: `${from}hgv5-3wrn` }); }
    const s1 = smoke.find((r) => r.locationabbr === st);
    if (s1) {
      const banned = [["workplaces", s1.private_worksites], ["restaurants", s1.restaurants], ["bars", s1.bars]].filter((x) => x[1] === "Banned").map((x) => x[0]);
      health++;
      put(`us-${st.toLowerCase()}`, "Healthcare", { k: "cdc", t: banned.length ? `Smoke-free by state law: ${banned.join(", ")}` : "Smoking indoors: no state-wide ban in workplaces, restaurants or bars", s: `Private workplaces: ${s1.private_worksites.toLowerCase()}. Restaurants: ${s1.restaurants.toLowerCase()}. Bars: ${s1.bars.toLowerCase()}. ${asOf}`, u: `${from}2snk-eav4` });
    }
  }
  console.log("  state tobacco laws", health, `(${newest.year} quarter ${newest.quarter})`);
}

// ── Together ─────────────────────────────────────────────────────────────────
const SOURCES = {
  "us-law": { label: "US Government Publishing Office - GovInfo: public laws, with the Congressional Research Service's summaries", url: "https://www.govinfo.gov/bulkdata/BILLSTATUS" },
  "us-order": { label: "Federal Register - executive orders", url: "https://www.federalregister.gov/presidential-documents/executive-orders" },
  eu: { label: "EUR-Lex - EU law in force (European Union, CC BY 4.0)", url: "https://eur-lex.europa.eu/" },
  uk: { label: "legislation.gov.uk - Acts of Parliament (Open Government Licence v3.0)", url: "https://www.legislation.gov.uk/ukpga" },
  cclw: { label: "Climate Change Laws of the World - Grantham Research Institute and Climate Policy Radar (CC BY 4.0)", url: "https://climate-laws.org" },
  wb: { label: "World Bank - active projects (CC BY 4.0)", url: "https://projects.worldbank.org/" },
  wbl: { label: "World Bank - Women, Business and the Law: what the law provides (CC BY 4.0)", url: "https://wbl.worldbank.org/" },
  uis: { label: "UNESCO Institute for Statistics, through the World Bank - duration of compulsory education (CC BY 4.0)", url: "https://data.worldbank.org/indicator/SE.COM.DURS" },
  stip: { label: "OECD - STIP Compass, science, technology and innovation policies (CC BY 4.0)", url: "https://stip.oecd.org/" },
  glm: { label: "Law Library of Congress - Global Legal Monitor", url: "https://www.loc.gov/collections/global-legal-monitor/" },
  cia: { label: "CIA World Factbook - military service age and obligation", url: "https://github.com/factbook/factbook.json" },
  afdc: { label: "US Department of Energy - Alternative Fuels Data Center: state laws and incentives", url: "https://afdc.energy.gov/laws" },
  cdc: { label: "US Centers for Disease Control and Prevention - State Tobacco Activities Tracking and Evaluation System: state laws", url: "https://www.cdc.gov/statesystem/" },
  "us-bill": { label: "US Government Publishing Office - GovInfo: bills before Congress, with the Congressional Research Service's summaries", url: "https://www.govinfo.gov/bulkdata/BILLSTATUS" },
  "us-rule": { label: "Federal Register - proposed rules open for comment", url: "https://www.federalregister.gov/documents/search?conditions%5Btype%5D%5B%5D=PRORULE" },
  "uk-bill": { label: "UK Parliament - Bills before Parliament (Open Parliament Licence v3.0)", url: "https://bills.parliament.uk/" },
  "ie-bill": { label: "Houses of the Oireachtas - Bills before the Oireachtas (Oireachtas Open Data PSI Licence)", url: "https://www.oireachtas.ie/en/bills/" },
  "eu-prop": { label: "EUR-Lex - proposals of the European Commission not yet adopted (European Union, CC BY 4.0)", url: "https://eur-lex.europa.eu/" },
  snap: { label: "US Department of Agriculture - SNAP food restriction waivers", url: "https://www.fns.usda.gov/snap/waivers/foodrestriction" },
};
(async () => {
  await codes();
  await theUnitedStates();
  console.log("United States read");
  await Promise.all([theUnion(), theKingdom(), climateLaws(), worldBank(), whatTheLawProvides(), oecd(), militaryService(), theStates(), billsOfParliament(), proposalsOfTheUnion(), proposedRules()]);
  await legalMonitor();

  // What is being considered: a file for each place that has any, the newest first.
  fs.mkdirSync(AGENDA_DIR, { recursive: true });
  for (const f of fs.readdirSync(AGENDA_DIR)) fs.unlinkSync(path.join(AGENDA_DIR, f));
  const open = {};
  for (const [place, list] of [...agenda].sort((a, b) => a[0].localeCompare(b[0]))) {
    list.sort((x, y) => y.d.localeCompare(x.d) || x.t.localeCompare(y.t));
    open[place] = list.length;
    fs.writeFileSync(path.join(AGENDA_DIR, `${place}.json`), JSON.stringify(list.map((x) => ({ ...x, t: calm(x.t) }))));
  }
  const counts = {};
  const names = {};
  let total = 0;
  for (const f of fs.readdirSync(OUT_DIR)) fs.unlinkSync(path.join(OUT_DIR, f));
  for (const [place, areas] of [...held].sort((a, b) => a[0].localeCompare(b[0]))) {
    for (const a of AREAS) {
      // The same policy told twice keeps its first telling; the newest first; those with no date after them.
      const seen = new Set();
      areas[a] = areas[a]
        .filter((x) => {
          const key = x.t.toLowerCase().replace(/[^a-z0-9]+/g, "");
          return key && !seen.has(key) && seen.add(key);
        })
        .sort((x, y) => (y.d ?? "").localeCompare(x.d ?? ""))
        .filter((x, i) => i < 16 || x.keep)
        .map(({ keep, ...x }) => { if (!x.s) delete x.s; x.t = calm(x.t); return x; });
    }
    counts[place] = AREAS.map((a) => areas[a].length);
    names[place] = AREAS.map((a) => areas[a].map((x) => x.t).join("\n"));
    total += counts[place].reduce((n, c) => n + c, 0);
    fs.writeFileSync(path.join(OUT_DIR, `${place}.json`), JSON.stringify(Object.fromEntries(AREAS.filter((a) => areas[a].length).map((a) => [a, areas[a]]))));
  }
  const union = held.get("EU");
  const outside = Object.fromEntries(["DK", "IE"].map((m) => [m, AREAS.map((a) => union[a].filter((x) => x.o?.includes(m)).length)]));
  fs.writeFileSync(path.join(OUT_DIR, "names.json"), JSON.stringify(names));
  fs.writeFileSync(
    OUT,
    `/**
 * How many policies each place has in each area of the Policy page, and the records they are read from. The policies
 * themselves are in static/policies, a file for each place, read when its cards are opened.
 *
 * GENERATED by build-policies.cjs on ${TODAY} — do not edit by hand; change the script and re-run it.
 */
/** The areas, in the order of each place's counts. */
export const POLICY_AREAS = ${JSON.stringify(AREAS)} as const;
/** Each place's count in each area: a country by its ISO code, a US state as "us-ca", the acts of the European Union as "EU" (shown with each of its members'). */
export const POLICY_COUNTS: Record<string, number[]> = ${JSON.stringify(counts)};
/** The European Union's members: its acts in force stand with their own policies. */
export const EU_MEMBERS: string[] = ${JSON.stringify(EU_MEMBERS)};
/** How many of the Union's acts in each area a member stands outside, by the acts' own words. */
export const EU_OUTSIDE: Record<string, number[]> = ${JSON.stringify(outside)};
/** How many bills and proposals not yet law each place has in the records, in static/agenda. The other places have no open record of theirs. */
export const AGENDA_COUNTS: Record<string, number> = ${JSON.stringify(open)};
/** The records, by the key each policy carries. */
export const POLICY_SOURCES: Record<string, { label: string; url: string }> = ${JSON.stringify(SOURCES, null, 2)};
export const POLICIES_RETRIEVED = "${TODAY}";
`,
  );
  const reaches = (p, i) => EU_MEMBERS.includes(p) && counts.EU[i] - (outside[p]?.[i] ?? 0) > 0;
  const withAll = Object.entries(counts).filter(([p]) => !/^(us-|EU)/.test(p));
  console.log(`wrote ${held.size} places, ${total} policies`);
  AREAS.forEach((a, i) => console.log(`  ${a}: ${withAll.filter(([p, c]) => c[i] || reaches(p, i)).length} countries`));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
