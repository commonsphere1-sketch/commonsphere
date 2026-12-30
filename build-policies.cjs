/**
 * The policies behind the Policy page's cards: for each country and US state, and each of the page's eight areas, the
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
 *   US states      the Department of Energy's Alternative Fuels Data Center (public domain): fuel, vehicle and charging laws;
 *                  and the Department of Agriculture's food-aid waivers (public domain).
 *
 * Usage: node build-policies.cjs      (writes static/policies/*.json and src/data/policyList.ts)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const OUT_DIR = path.join(__dirname, "static/policies");
const OUT = path.join(__dirname, "src/data/policyList.ts");
const CACHE = path.join(os.tmpdir(), "commonsphere-policies");
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
const UA = "Mozilla/5.0 (compatible; commonsphere-data-build/1.0)";
const TODAY = new Date().toISOString().slice(0, 10);
const AREAS = ["Climate", "Healthcare", "Infrastructure", "Education", "Economy", "Defense", "Technology", "Social"];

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

// ── The United States ────────────────────────────────────────────────────────
/** A law: its bill, the parts of the Congressional Research Service's summary quoted (by how each begins), and its name where the act gives itself none. */
const US_LAWS = {
  Climate: [
    { bill: "119hr1", name: "2025 budget reconciliation act: clean-energy credits ended", say: [/^This subchapter terminates multiple energy-related/, /^\(Sec\. 70502\)/, /^\(Sec\. 70512\)/] },
    { bill: "117hr5376", name: "Inflation Reduction Act of 2022: clean-electricity credits", say: [/Sec\. 13701\)/, /^\(Sec\. 13702\)/], since: { text: "Public Law 119-21 of July 2025 ends these credits early: for wind and solar, when placed into service after December 31, 2027.", bill: "119hr1", needs: /placed into service after December 31, 2027/ } },
    { bill: "119hjres88", name: "California's Advanced Clean Cars II waiver revoked", say: [/^This joint resolution revokes/] },
    { bill: "119hjres87", name: "California's clean-truck waivers revoked", say: [/^This joint resolution revokes/] },
    { bill: "119hjres35", name: "Charge on methane waste emissions nullified", say: [/^This joint resolution eliminates/] },
    { bill: "119s1020", name: "Hydropower construction deadlines extended", say: [/^This act authorizes the Federal Energy/] },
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
    { bill: "119hr1", name: "2025 budget reconciliation act: taxes and the debt limit", say: [/^\(Sec\. 70101\)/, /^\(Sec\. 70201\)/, /^\(Sec\. 72001\)/] },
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
  Social: [
    { bill: "119hr6644", say: [/^This act establishes and modifies/] },
    { bill: "119hr1", name: "2025 budget reconciliation act: food aid (SNAP)", say: [/^\(Sec\. 10102\)/, /^This section raises the age/] },
    { bill: "118hr82", say: [/^This act repeals provisions/, /^These changes are effective/] },
    { bill: "118hr9076", say: [/^This title reauthorizes through FY2029/] },
    { bill: "117hr8404", say: [/^This act provides statutory authority/] },
  ],
};
/** Executive orders by number: the Federal Register's own titles, none of them marked revoked. An order is not described: it carries no official abstract. */
const US_ORDERS = {
  Climate: [14421, 14315, 14262, 14261, 14162, 14156, 14154],
  Healthcare: [14437, 14420, 14407, 14401, 14336, 14297, 14273, 14221, 14155],
  Infrastructure: [14318, 14305, 14269, 14408],
  Education: [14283, 14280, 14279, 14278, 14277, 14242, 14191],
  Economy: [14435, 14406, 14403, 14393, 14389, 14388, 14233, 14192],
  Defense: [14415, 14386, 14383, 14372, 14347, 14265, 14186],
  Technology: [14434, 14413, 14412, 14409, 14390, 14369, 14365, 14320, 14307, 14179],
  Social: [14438, 14376, 14359, 14321, 14218],
};

async function theUnitedStates() {
  const bills = [...new Set(Object.values(US_LAWS).flat().flatMap((l) => [l.bill, ...(l.since ? [l.since.bill] : [])]))];
  const read = new Map();
  await each(bills, 8, async (id) => {
    const [, c, t, n] = id.match(/^(\d+)([a-z]+)(\d+)$/);
    const x = await get(`bill-${id}.xml`, `https://www.govinfo.gov/bulkdata/BILLSTATUS/${c}/${t}/BILLSTATUS-${id}.xml`);
    const law = x.match(/<laws>[\s\S]*?<number>(\d+-\d+)<\/number>/)?.[1];
    if (!law) throw new Error(`${id} is no public law in its own record`);
    // The day it was signed: the action that made it law.
    const day = [...x.matchAll(/<item>\s*<actionDate>(\d{4}-\d{2}-\d{2})<\/actionDate>(?:(?!<\/item>)[\s\S])*?<text>Signed by President/g)][0]?.[1] ?? x.match(/<actionDate>(\d{4}-\d{2}-\d{2})<\/actionDate>\s*<text>Became Public Law/)?.[1];
    if (!day) throw new Error(`${id}: the day it was signed was not read`);
    const titles = [...x.matchAll(/<item>\s*<titleType>(.*?)<\/titleType>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => [m[1], un(m[2])]);
    const short = titles.find((t) => /^Short Titles? as Enacted$/i.test(t[0]))?.[1] ?? titles.find((t) => /Short.*Enacted$/i.test(t[0]))?.[1] ?? titles.find((t) => /^Short/i.test(t[0]))?.[1];
    const sums = [...x.matchAll(/<summary>\s*<versionCode>.*?<\/versionCode>\s*<actionDate>.*?<\/actionDate>\s*<actionDesc>(.*?)<\/actionDesc>\s*<updateDate>.*?<\/updateDate>\s*<(?:text|cdata)>([\s\S]*?)<\/(?:text|cdata)>/g)];
    const s = sums.find((m) => /Public Law/i.test(m[1])) ?? sums.at(-1);
    const paras = un(un(s?.[2] ?? ""))
      .split(/<\/p>|<br\s*\/?>|<\/li>/)
      .map((p) => p.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/\s+([,.;)])/g, "$1").trim())
      .filter(Boolean);
    read.set(id, { law, day, short, paras });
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
      put("US", area, { k: "us-law", t: l.name ?? b.short, n: `Public Law ${b.law}`, d: b.day, s: said, u: `https://www.govinfo.gov/app/details/PLAW-${c}publ${n}`, ...(l.since ? { x: l.since.text } : {}) });
    }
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
  Climate: ["32021R1119", "32003L0087", "32018L2001", "32023L1791", "32023R0956", "32024R1787", "32024R1991", "32023R0955"],
  Healthcare: ["32011L0024", "32025R0327", "32022R2371", "32021R0522", "32021R2282", "32014L0040", "32017R0745", "32024R1938"],
  Infrastructure: ["32024R1679", "32021R1153", "32023R1804", "32024R1309", "32022R0869", "32020L2184", "32024L3019"],
  Education: ["32021R0817", "32005L0036", "32021R0888"],
  Economy: ["32024R1263", "32022L2523", "32006L0123", "32006L0112", "32022R1925", "32023R1114", "32024R1252"],
  Defense: ["32021R0697", "32025R1106", "32025R2643", "32023R2418", "32009L0081", "32019R0452"],
  Technology: ["32024R1689", "32022R2065", "32016R0679", "32023R2854", "32023R1781", "32022L2555", "32024R2847"],
  Social: ["32022L2041", "32019L1158", "32023L0970", "32024L1385", "32021R1057", "32003L0088", "32004R0883", "32019L0882", "32024L2831"],
};
/** Names for acts whose titles name them at length: what each is known as; its own words stand under it. */
const EU_SHORT = { "32014L0040": "Tobacco products", "32023L0970": "Pay transparency and equal pay", "32022L2523": "Minimum tax on multinational groups", "32003L0087": "Emissions trading system", "32023R0956": "Carbon border adjustment mechanism", "32024R1252": "Critical raw materials", "32025R1106": "Security Action for Europe (SAFE)", "32025R2643": "European Defence Industry Programme", "32023R2418": "Defence industry reinforcement through common procurement", "32009L0081": "Defence and security procurement", "32019R0452": "Screening of foreign direct investment", "32021R0817": "Erasmus+", "32021R0888": "European Solidarity Corps", "32021R0697": "European Defence Fund", "32021R1057": "European Social Fund Plus", "32021R1153": "Connecting Europe Facility", "32023R0955": "Social Climate Fund", "32021R0522": "EU4Health", "32024R1679": "Trans-European transport network", "32022R0869": "Trans-European energy infrastructure", "32020L2184": "Drinking water quality", "32018L2001": "Renewable energy", "32024R1938": "Safety of substances of human origin", "32024R1263": "Economic policy coordination and budget surveillance", "32003L0088": "Working time", "32024R1787": "Methane emissions in the energy sector" };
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
  const query = `PREFIX cdm:<http://publications.europa.eu/ontology/cdm#> SELECT ?c ?t ?f ?d WHERE { VALUES ?cs { ${all.map((c) => `"${c}"^^<http://www.w3.org/2001/XMLSchema#string>`).join(" ")} } ?w cdm:resource_legal_id_celex ?cs . BIND(STR(?cs) AS ?c) ?w cdm:resource_legal_in-force ?f . ?w cdm:work_date_document ?d . ?e cdm:expression_belongs_to_work ?w ; cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> ; cdm:expression_title ?t }`;
  const j = JSON.parse(await get("eu.json", "https://publications.europa.eu/webapi/rdf/sparql", { method: "POST", headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" }, body: "query=" + encodeURIComponent(query) }));
  const by = new Map(j.results.bindings.map((b) => [b.c.value, { t: b.t.value, f: b.f.value, d: b.d.value }]));
  const missing = all.filter((c) => !by.has(c));
  const ended = all.filter((c) => by.has(c) && !/^(1|true)$/.test(by.get(c).f));
  if (missing.length || ended.length) console.log("  EU acts left out - not found:", missing.join(" ") || "none", "- no longer in force:", ended.join(" ") || "none");
  for (const [area, list] of Object.entries(EU_ACTS))
    for (const c of list) {
      const a = by.get(c);
      if (!a || !/^(1|true)$/.test(a.f)) continue;
      const { name: given, about } = euName(a.t);
      const name = EU_SHORT[c] ?? given;
      const [, y, kind, no] = c.match(/^3(\d{4})([RL])(\d{4})$/);
      const number = +y >= 2015 ? `${kind === "R" ? "Regulation" : "Directive"} (EU) ${y}/${+no}` : (a.t.match(/^(?:Council )?(?:Directive|Regulation)[^ ]* (?:\(E[CU]\) )?(?:No )?\d+\/\d+(?:\/E[CU])?/)?.[0] ?? c);
      put("EU", area, { k: "eu", t: name, n: number, d: a.d, ...(about !== name ? { s: `${about}.` } : {}), u: `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${c}` });
    }
}

// ── The United Kingdom's Acts ────────────────────────────────────────────────
/** An Act's area, by the words of its short title; the rest are left out. */
const UK_AREA = [
  ["Economy", /^(Non-Domestic|National Insurance|Taxation|Property \()/],
  ["Climate", /^(Environment|Energy|Great British Energy|Nuclear Energy|Climate|Sustainable Aviation Fuel|Water \(Special|Biodiversity|Fisheries|Agriculture|Ivory|Offshore Petroleum|Energy Prices)/],
  ["Healthcare", /(Health|Medic|Tobacco|Care Act|Down Syndrome|Mental|Organ Donation|Autism|Surrogacy)/],
  ["Infrastructure", /(Planning|Infrastructure|Railway|Rail |Bus Service|Building Safety|High Speed|Automated Vehicles|Product Regulation|Pedicabs|Transport|Space Industry|Telecommunications|Airports|Ports|Water)/],
  ["Education", /(School|Education|Skills|Student|Teacher|Universit)/],
  ["Defense", /(Armed Forces|National Security|Defence|Overseas Operations|Military|Sanctions|Counter-Terrorism|Terrorism)/],
  ["Technology", /(Online Safety|Data |Data\(|Digital|Artificial|Cyber|Computer|Advanced Research|Product Security|Electronic Trade|Media Act)/],
  ["Economy", /(Finance|Economic|Procurement|Trade|Employment|Crown Estate|National Insurance|Bank|Subsidy|Budget|Tax|Pension|Enterprise|Competition|Small Business|Corporate|Financial|Non-Domestic)/],
  ["Social", /(Renters|Tenant|Housing|Child|Domestic Abuse|Social|Welfare|Victims|Carer|Leasehold|Marriage|Divorce|Family|Equality|Neonatal|Universal Credit|Disabilit|Hillsborough|Homeless|Rent)/],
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
      const area = only(/^Health$/) ? "Healthcare" : only(/^(Transport|Buildings|Urban|Water|Residential and Commercial|Coastal zones)$/) ? "Infrastructure" : "Climate";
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
  [/Education|Tertiary|Workforce Development/, "Education"],
  [/Social Protection/, "Social"],
  [/Renewable|Forestry|Waste Management/, "Climate"],
  [/ICT|Information and Comm/, "Technology"],
  [/Transport|Roads|Ports|Aviation|Railways|Water|Sanitation|Energy|Power|Irrigation|Housing/, "Infrastructure"],
  [/./, "Economy"],
];
const WB_NAMED = [
  [/public (sector|financ|administration)|fiscal|governance|revenue|tax/i, "Economy"],
  [/health|nutrition|hospital|medical/i, "Healthcare"],
  [/education|learning|school|skills|universit|teacher/i, "Education"],
  [/social protection|safety net|social assistance|social inclusion|livelihood|gender|women|refugee|cash transfer/i, "Social"],
  [/digital|broadband|telecom|innovation/i, "Technology"],
  [/road|transport|rail|port\b|water|sanitation|energy|electri|power|urban|housing|infrastructure|irrigation/i, "Infrastructure"],
  [/climate|forest|solar|renewable|biodiversity|landscape|resilien|environment|disaster|flood/i, "Climate"],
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
  Climate: /^(environment|climate change|environmental mitigation|pollution liability|air quality|alternative and renewable resources|energy|energy efficiency and conservation|energy prices|waste management|recycling|biodiversity|wildlife|hazardous waste|natural resources|oil and gas|animal protection|mineral resources and mines)$/,
  Healthcare: /^(public health|health|patients' rights|health facilities and institutions|prescription drugs|mental health|medical personnel|tobacco and smoking|health insurance|drug safety|health promotion and preventive care|health information and medical records|abortion|family planning and birth control|pregnancy|child health|death and dying|controlled substances)$/,
  Infrastructure: /^(transportation and public works|transportation safety and security|motor vehicles|aviation and airports|public transit|roads and highways|infrastructure development|navigation|power generation and transmission|housing and community development|real estate)$/,
  Education: /^(education|higher education|elementary and secondary education|school administration)$/,
  Economy: /^(taxation|tax reform|tax administration and collection|banks and financial institutions|financial services|foreign investments|business investment and capital|commerce|labor|wages and hours|trade agreements and negotiations|import and export|free trade|currency|securities|corporations and associations|competition, antitrust, and monopolies|budget|cryptocurrency|consumer protection|investment|economic development|worker safety and health|labor-management relations|employee hiring|economics and public finance|finance and financial sector|foreign trade and international finance)$/,
  Defense: /^(armed forces|military personnel|military law|war|national security|terrorism|espionage|sanctions|defense|crimes against the state)$/,
  Technology: /^(internet|artificial intelligence \(a\.i\.\)|data protection|social media|cybersecurity|cybercrime|technical innovation|science and technology|communications|cell phones|research and development|patents|product development and innovation|electronic surveillance)$/,
  Social: /^(social welfare|families|child welfare|marriage and family status|social security|employee benefits|women's rights|people with disabilities|poverty and welfare assistance|domestic violence|lgbt rights|discrimination|citizenship and nationality|immigration|children's rights|child support|adoption and foster care|equal protection|same-sex marriage|divorce|child custody|naturalization)$/,
};
/** What a law's adoption is told with; and what is not one, or not yet: a ruling, a bill, a proposal, a debate, an arrest. */
const ENACTED = /\b(law|act|decree|ordinance|code|rules?|regulations?|legislation|reform|amendments?|strategy|policy)\b.*\b(enact|adopt|approv|pass|promulgat|enter|in force|into force|take|effect|introduc|amend|replac|issu|sign|publish|extend|chang|creat|establish|ban|prohibit|requir|allow|legaliz|expand|increas|implement|strengthen|provid)|\b(enact|adopt|approv|pass|promulgat|introduc|amend|replac|issu|sign|publish|extend|creat|establish|ban|prohibit|requir|allow|legaliz|expand|increas|implement|strengthen|new|revis)\w*\b.*\b(law|act|decree|ordinance|code|rules?|regulations?|legislation|reform|amendments?|strategy|policy)\b/i;
const NOT_ENACTED = /\b(court|tribunal|judge|judges|ruling|ruled|rules that|held|holds|upholds?|upheld|strikes?|struck|sentence[ds]?|convict\w*|bills?|draft|propos\w*|consider\w*|plans? to|plan(ned|ning)|seeks?|consult\w*|debat\w*|reject\w*|referendum|elections?|president (resigns|elected)|arrest\w*|lawsuit|sues?|suit|dismiss\w*|unconstitutional|constitutional council|opinion|report|commission recommends|calls? for|urges?|may |could |would |announc\w*|agreement|treaty|convention|committee|coronavirus|covid|pandemic|legislation introduced|lower house|senate passes|repeal\w*|suspend\w*|expire\w*|temporar\w*|emergency)\b/i;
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
    for (const x of list.slice(0, 6)) { n++; put(c, area, x); }
  }
  console.log("  legal reports read", rows.length, "- laws adopted", laws, "- shown", n);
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
    const infra = /charg|infrastructure|station|EVSE|weight|highway|HOV|lane|registration fee|road user|parking|fueling/i;
    for (const [list, cap] of [[read(laws, "State law or rule"), 5], [read(incentives, "State incentive"), 3]])
      for (const area of ["Climate", "Infrastructure"])
        for (const e of list.filter((e) => e.t && e.s && (area === "Infrastructure") === infra.test(e.t)).slice(0, cap)) {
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
}

// ── Together ─────────────────────────────────────────────────────────────────
const SOURCES = {
  "us-law": { label: "US Government Publishing Office - GovInfo: public laws, with the Congressional Research Service's summaries", url: "https://www.govinfo.gov/bulkdata/BILLSTATUS" },
  "us-order": { label: "Federal Register - executive orders", url: "https://www.federalregister.gov/presidential-documents/executive-orders" },
  eu: { label: "EUR-Lex - EU law in force (European Union, CC BY 4.0)", url: "https://eur-lex.europa.eu/" },
  uk: { label: "legislation.gov.uk - Acts of Parliament (Open Government Licence v3.0)", url: "https://www.legislation.gov.uk/ukpga" },
  cclw: { label: "Climate Change Laws of the World - Grantham Research Institute and Climate Policy Radar (CC BY 4.0)", url: "https://climate-laws.org" },
  wb: { label: "World Bank - active projects (CC BY 4.0)", url: "https://projects.worldbank.org/" },
  stip: { label: "OECD - STIP Compass, science, technology and innovation policies (CC BY 4.0)", url: "https://stip.oecd.org/" },
  glm: { label: "Law Library of Congress - Global Legal Monitor", url: "https://www.loc.gov/collections/global-legal-monitor/" },
  cia: { label: "CIA World Factbook - military service age and obligation", url: "https://github.com/factbook/factbook.json" },
  afdc: { label: "US Department of Energy - Alternative Fuels Data Center: state laws and incentives", url: "https://afdc.energy.gov/laws" },
  snap: { label: "US Department of Agriculture - SNAP food restriction waivers", url: "https://www.fns.usda.gov/snap/waivers/foodrestriction" },
};
(async () => {
  await codes();
  await theUnitedStates();
  console.log("United States read");
  await Promise.all([theUnion(), theKingdom(), climateLaws(), worldBank(), oecd(), militaryService(), theStates()]);
  await legalMonitor();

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
/** The records, by the key each policy carries. */
export const POLICY_SOURCES: Record<string, { label: string; url: string }> = ${JSON.stringify(SOURCES, null, 2)};
export const POLICIES_RETRIEVED = "${TODAY}";
`,
  );
  const withAll = Object.entries(counts).filter(([p]) => !/^(us-|EU)/.test(p));
  console.log(`wrote ${held.size} places, ${total} policies`);
  AREAS.forEach((a, i) => console.log(`  ${a}: ${withAll.filter(([p, c]) => c[i] || (EU_MEMBERS.includes(p) && counts.EU[i])).length} countries`));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
