/**
 * history-official.cjs
 *
 * The official and reference records the History page's line is told from beside Wikidata and Wikipedia
 * (build-history-pins.cjs uses it). Each may be used on a commercial site:
 *
 *   US National Archives        its hundred milestone documents, with its own words on each (CC0, archives.gov's privacy
 *                               and use policy), and its results of each presidential election.
 *   US Office of the Historian  the State Department's guide to when the United States recognised each country (CC0).
 *   Nobel Prize                 every laureate, with the committee's reason (CC0, api.nobelprize.org).
 *   German National Library     the years its authority file gives a person, a state, a war or a body (CC0): a second
 *                               record to hold Wikidata's to. It is linked where the two agree.
 *   NOAA NCEI and UCDP          earthquakes, tsunamis and eruptions, and armed conflicts, from the site's own record of
 *                               events (build-event-history.cjs).
 *   Registers                   the number an item has in the US National Register of Historic Places, Protected Planet,
 *                               legislation.gov.uk, EUR-Lex, the US and UK National Archives and the national libraries
 *                               of the United States and France: a page of theirs to open, not a date checked.
 *
 * The National Archives' robots.txt asks for ten seconds between pages, and is given eleven: the first read takes about
 * twenty minutes, and is kept for ninety days.
 */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const M = MONTHS.join("|");

const plain = (h) =>
  h
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, " ")
    .replace(/<\/p>/g, " ¶ ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&(?:rsquo|lsquo|#0?39|apos|#8217);/g, "’")
    .replace(/&(?:ldquo|#8220);/g, "“")
    .replace(/&(?:rdquo|#8221);/g, "”")
    .replace(/&quot;/g, '"')
    .replace(/&(?:ndash|#8211);/g, "–")
    .replace(/&(?:mdash|#8212);/g, "—")
    .replace(/&([A-Za-z])(acute|grave|uml|circ|tilde|cedil|ring|caron);/g, (_, c, m) => (c + { acute: "\u0301", grave: "\u0300", uml: "\u0308", circ: "\u0302", tilde: "\u0303", cedil: "\u0327", ring: "\u030a", caron: "\u030c" }[m]).normalize("NFC"))
    .replace(/&(oslash|Oslash|aelig|AElig|szlig);/g, (_, c) => ({ oslash: "ø", Oslash: "Ø", aelig: "æ", AElig: "Æ", szlig: "ß" })[c])
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .replace(/ ([,.;:)])/g, "$1");

/** The first whole sentences of a text, up to about 420 letters. */
const opening = (s) => {
  const t = s.replace(/\s+/g, " ").trim();
  const ends = [...t.matchAll(/(?<!\b(?:c|ca|St|Mr|Mrs|Dr|No|vs|Gen|Col|Lt|Capt|Jr|Sr|U\.S|[A-Z]))[.!?]["”’)]?(?=\s+["“‘]?[A-Z0-9]|$)/g)].map((m) => m.index + m[0].length).filter((i) => i <= 420);
  return ends.length ? t.slice(0, ends.at(-1)) : "";
};

/** The one day of a year that a text names; or the year alone, where it names none or several. */
const dayOf = (text, year) => {
  const days = new Set([
    ...[...text.matchAll(new RegExp(`\\b(${M}) (\\d{1,2}),? (${year})\\b`, "g"))].map((m) => `${+m[2]} ${m[1]} ${m[3]}`),
    ...[...text.matchAll(new RegExp(`\\b(\\d{1,2}) (${M}),? (${year})\\b`, "g"))].map((m) => `${+m[1]} ${m[2]} ${m[3]}`),
  ]);
  return days.size === 1 ? [...days][0] : String(year);
};

const ORDINALS = "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third twenty-fourth twenty-fifth twenty-sixth twenty-seventh".split(" ");
/** The words a title turns on, so that "19th Amendment to the U.S. Constitution" and "Nineteenth Amendment to the United States Constitution" are one. */
const key = (t) => {
  let s = t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/u\.s\./g, "united states").replace(/\([^)]*\)|:.*$/g, " ");
  ORDINALS.forEach((w, i) => { s = s.replace(new RegExp(`(?<![-a-z])${w}(?![-a-z])`, "g"), `${i + 1}th`); });
  s = s.replace(/\b(\d+)(?:st|nd|rd)\b/g, "$1th").replace(/to the united states constitution|\b(?:the|of|to|for|and|a|in|with|on)\b|\b1[4-9]\d\d\b|\b20\d\d\b/g, " ");
  return new Set(s.replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => (w.length > 4 ? w.replace(/s$/, "") : w)));
};
/** Whether two titles name one thing: the same words, or all of the shorter one's, two at least, in the other's. */
const same = (a, b) => {
  const [x, y] = [key(a), key(b)].sort((p, q) => p.size - q.size);
  return x.size > 0 && [...x].every((w) => y.has(w)) && (x.size === y.size || (x.size >= 2 && y.size - x.size <= 2));
};

/** The National Archives' milestone documents: { t, y, w, x, u }. */
async function milestoneDocuments({ get, held, sleep }) {
  const SITE = "https://www.archives.gov";
  const list = await get("nara-list.html", `${SITE}/milestone-documents/list`, {}, 90, (t) => { if (!t.includes("/milestone-documents/")) throw new Error("no list"); return t; });
  const out = [];
  for (const [, path, label] of new Map([...list.matchAll(/<a [^>]*href="(?:https?:\/\/www\.archives\.gov)?(\/milestone-documents\/[^"#]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m])).values()) {
    const m = /^(.*?)\s*\((\d{4})\)/.exec(plain(label).trim());
    if (!m) continue;
    const name = `nara-${path.split("/").pop()}.html`;
    const had = held(name);
    if (!had && process.env.QUICK) continue; // for a trial run: only what has been read already
    let page;
    try {
      page = plain(await get(name, SITE + path, {}, 90));
    } catch { continue; } finally { if (!had) await sleep(11000); }
    const from = page.indexOf("Citation:");
    if (from < 0) continue;
    const body = page.slice(from).split(" ¶ ").map((p) => p.trim());
    const text = body.slice(1).find((p) => p.length > 60 && !/^(?:View|Citation|Image|Refer to Caption)\b/.test(p));
    const x = text ? opening(text) : "";
    if (!x) continue;
    const y = +m[2];
    const cited = [...body[0].matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)].filter((c) => +c[3] === y && +c[1] >= 1 && +c[1] <= 12);
    const w = dayOf(x, y);
    out.push({ t: m[1].replace(/^(\d+\w\w Amendment)\b.*?: /, "$1: "), y, w: w === String(y) && cited.length === 1 ? `${+cited[0][2]} ${MONTHS[+cited[0][1] - 1]} ${y}` : w, x, u: SITE + path });
  }
  return out;
}

/** When the United States recognised each country, in the Office of the Historian's words: code -> { t, y, w, x, u }. */
async function recognitions({ get, each, codeFor }) {
  const REPO = "HistoryAtState/rdcr";
  const tree = await get("rdcr-tree.json", `https://api.github.com/repos/${REPO}/git/trees/master?recursive=1`, {}, 90, (t) => { const j = JSON.parse(t); if (!j.tree) throw new Error("no tree"); return j.tree; });
  const out = new Map();
  await each(tree.map((f) => f.path).filter((p) => /^articles\/[a-z-]+\.xml$/.test(p)), 6, async (p) => {
    const slug = p.slice(9, -4);
    const s = await get(`rdcr-${slug}.xml`, `https://raw.githubusercontent.com/${REPO}/master/${p}`, {}, 90);
    const name = plain(/<title type="short">([\s\S]*?)<\/title>/.exec(s)?.[1] ?? "").trim();
    const code = codeFor(name);
    if (!code || code === "US") return;
    const part = /<div type="section" xml:id="recognition">([\s\S]*?)(?=<div type="section"|<div type="appendix"|<\/body>)/.exec(s)?.[1];
    if (!part) return;
    for (const [, head, , rest] of part.matchAll(/<div type="timeline"[^>]*>\s*<head>([\s\S]*?)<\/head>(\s*<figure>[\s\S]*?<\/figure>)?([\s\S]*?)<\/div>/g)) {
      const y = +(/<date[^>]*when="(\d{4})/.exec(head)?.[1] ?? 0);
      const text = plain(/<p>([\s\S]*?)<\/p>/.exec(rest)?.[1] ?? "").trim();
      const t = plain(head).trim().replace(/,?\s*\d{4}\s*(?:[–-]\s*\d{4})?\s*\.?$/, "").replace(/\.$/, "");
      if (!y || !text || !/recogni/i.test(`${t} ${text}`)) continue;
      const x = opening(text);
      if (!x) continue;
      out.set(code, { t: t.replace(/\bU\.S\.(?=\s)/g, "US"), y, w: dayOf(x, y), x, u: `https://history.state.gov/countries/${slug}` });
      break;
    }
  });
  return out;
}

/** The Nobel laureates, a row for each prize: { id, q, name, prize, category, y, w, x, places: [Wikidata countries], u }. */
async function laureates({ get }) {
  const all = await get("nobel.json", "https://api.nobelprize.org/2.1/laureates?limit=2000", {}, 60, (t) => { const j = JSON.parse(t); if (!(j.laureates?.length > 900)) throw new Error("too few laureates"); return j.laureates; });
  const item = (p) => [p?.sameAs ?? []].flat().map((u) => /\/(Q\d+)$/.exec(u)?.[1]).find(Boolean);
  const out = [];
  for (const l of all) {
    const name = (l.knownName ?? l.orgName)?.en;
    if (!name || !l.wikidata?.id) continue;
    for (const p of l.nobelPrizes ?? []) {
      if (p.prizeStatus !== "received" || !p.motivation?.en) continue;
      const day = /^(\d{4})-(\d\d)-(\d\d)$/.exec(p.dateAwarded ?? "");
      const y = day ? +day[1] : +p.awardYear;
      const prize = plain(p.categoryFullName.en).replace(/^The /, "").trim();
      const reason = plain(p.motivation.en).trim();
      out.push({
        id: l.id,
        q: l.wikidata.id,
        name,
        category: p.category.en,
        prize: /Sveriges Riksbank/.test(prize) ? "Prize in Economic Sciences in memory of Alfred Nobel" : prize,
        y,
        w: day ? `${+day[3]} ${MONTHS[+day[2] - 1]} ${day[1]}` : String(y),
        x: `${l.orgName ? "Awarded" : `${name} was awarded`} the prize for ${p.awardYear} “${reason}”${(p.affiliations ?? []).length ? `, while at ${p.affiliations.map((a) => (a.nameNow ?? a.name)?.en).filter(Boolean).slice(0, 2).join(" and ")}` : ""}.`,
        reason,
        places: [...new Set([item(l.birth?.place?.countryNow), item(l.founded?.place?.countryNow), ...(p.affiliations ?? []).map((a) => item(a.countryNow))].filter(Boolean))],
        u: `https://www.nobelprize.org/laureate/${l.id}`,
      });
    }
  }
  return out;
}

/** The years the German National Library's authority file gives: number -> { b, d } or { s, e } (its first and last), and { o } for the one year of an event told by one; kept item by item. */
async function libraryYears(ids, { each, chunks, fs, path, CACHE, UA, sleep }) {
  const at = path.join(CACHE, "i-gnd-years.json");
  const kept = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : {};
  const now = Date.now();
  const todo = ids.filter((g) => !(now - (kept[g]?.[0] ?? 0) < 60 * 864e5));
  const year = (v) => { const m = /^(-?\d{1,4})(?:-\d\d){0,2}$/.exec((v ?? "").trim()); return m ? +m[1] : undefined; };
  let missed = 0;
  await each(chunks(todo, 250), 2, async (c) => {
    const query = `PREFIX gndo: <https://d-nb.info/standards/elementset/gnd#> SELECT ?s ?p ?o WHERE { VALUES ?s { ${c.map((g) => `<https://d-nb.info/gnd/${g}>`).join(" ")} } VALUES ?p { gndo:dateOfBirth gndo:dateOfDeath gndo:dateOfEstablishment gndo:dateOfTermination gndo:dateOfEstablishmentAndTermination gndo:dateOfProduction } ?s ?p ?o }`;
    for (let a = 1; a <= 4; a++) {
      try {
        const r = await fetch("https://sparql.dnb.de/api/gnd", { method: "POST", headers: { "User-Agent": UA, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" }, body: `query=${encodeURIComponent(query)}`, signal: AbortSignal.timeout(60000) });
        if (!r.ok) throw new Error(String(r.status));
        for (const g of c) kept[g] = [now, {}];
        for (const b of (await r.json()).results.bindings) {
          const keys = { dateOfBirth: "b", dateOfDeath: "d", dateOfEstablishment: "s", dateOfTermination: "e", dateOfEstablishmentAndTermination: "se", dateOfProduction: "o" }[b.p.value.split("#")[1]];
          const y = year(b.o.value), on = kept[b.s.value.split("/gnd/")[1]];
          if (on && y !== undefined) for (const k of keys) (on[1][k] ??= []).push(y);
        }
        return;
      } catch { await sleep(3000 * a); }
    }
    missed += c.length;
  });
  fs.writeFileSync(at, JSON.stringify(kept));
  if (missed) console.log(`  the library's years could not be read for ${missed} items`);
  return (g) => kept[g]?.[1];
}

/** An item's page in each register: [Wikidata property, label, address]. The law and the site's own keeper first, the libraries last. */
const REGISTERS = [
  ["P3343", "legislation.gov.uk", (v) => `https://www.legislation.gov.uk/${v}`],
  ["P476", "EUR-Lex", (v) => `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${encodeURIComponent(v)}`],
  ["P649", "US National Park Service", (v) => `https://npgallery.nps.gov/AssetDetail/NRIS/${encodeURIComponent(v)}`],
  ["P809", "Protected Planet", (v) => `https://www.protectedplanet.net/${encodeURIComponent(v)}`],
  ["P1225", "US National Archives", (v) => `https://catalog.archives.gov/id/${encodeURIComponent(v)}`],
  ["P3029", "UK National Archives", (v) => `https://discovery.nationalarchives.gov.uk/details/c/${encodeURIComponent(v)}`],
  ["P244", "Library of Congress", (v) => `https://id.loc.gov/authorities/${encodeURIComponent(v)}`],
  ["P268", "National Library of France", (v) => `https://catalogue.bnf.fr/ark:/12148/cb${encodeURIComponent(v)}`],
];

module.exports = { milestoneDocuments, recognitions, laureates, libraryYears, REGISTERS, same, opening, MONTHS };
