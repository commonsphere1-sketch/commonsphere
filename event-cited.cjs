/**
 * event-cited.cjs
 *
 * The pages other than Wikimedia's own that a historic account can be read at, for the accounts that would otherwise cite only
 * Wikidata and Wikipedia (used by build-event-checks.cjs; its own run fills the cache that the build reads).
 *
 * Two places they are looked for in, both read through their public services:
 *
 *   the event's Wikidata item     the pages it cites for the event's date, place, deaths and the like, or says it is described at
 *   its Wikipedia article         the outside pages it links to, where the page's own address names the event
 *
 * Only a page of a public body, a reference work, a museum or archive, a university, an established aid or rights
 * organisation, or an established newsroom is taken (PUBLIC, KNOWN), and never a front page, a map, a dashboard, a social
 * post, or a record the site may not use (the Global Terrorism Database, EM-DAT). It is linked, no more: nothing in it is
 * copied, and no date is taken as borne out by it.
 *
 * Every page chosen is opened once, a site's one after another: one that is gone, or leads to its site's front page, gives
 * way to the next that names the event. A site that turns scripts away cannot be tried, and its pages are taken as they are.
 *
 *   node event-cited.cjs          reads what is not in the cache yet (about half an hour from nothing)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const UA = "CommonSphere-build/1.0 (https://commonsphere.vercel.app)";
const CACHE = path.join(os.tmpdir(), "commonsphere-event-checks");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Who a page is by, from its host. The fuller host before the shorter: history.state.gov before state.gov. [host, name, rank]: 0 a public body, a reference work, a museum; 1 a newsroom. */
const KNOWN = [
  // Public bodies
  ["volcano.si.edu", "Smithsonian Global Volcanism Program"], ["si.edu", "Smithsonian Institution"], ["smithsonianmag.com", "Smithsonian Magazine"],
  ["earthquake.usgs.gov", "US Geological Survey"], ["usgs.gov", "US Geological Survey"], ["inciweb.nwcg.gov", "InciWeb, US wildfire service"], ["fire.ca.gov", "Cal Fire"],
  ["ncei.noaa.gov", "NOAA NCEI"], ["ngdc.noaa.gov", "NOAA NCEI"], ["ncdc.noaa.gov", "NOAA NCEI"], ["nhc.noaa.gov", "US National Hurricane Center"], ["weather.gov", "US National Weather Service"], ["noaa.gov", "NOAA"],
  ["nasa.gov", "NASA"], ["cdc.gov", "US Centers for Disease Control"], ["nps.gov", "US National Park Service"], ["loc.gov", "Library of Congress"], ["archives.gov", "US National Archives"],
  ["history.state.gov", "Office of the Historian"], ["state.gov", "US State Department"], ["history.navy.mil", "US Naval History and Heritage Command"], ["history.army.mil", "US Army Center of Military History"], ["army.mil", "US Army"], ["af.mil", "US Air Force"],
  ["jma.go.jp", "Japan Meteorological Agency"], ["fdma.go.jp", "Japan's Fire and Disaster Management Agency"], ["bom.gov.au", "Australian Bureau of Meteorology"], ["awm.gov.au", "Australian War Memorial"], ["nma.gov.au", "National Museum of Australia"],
  ["nationalarchives.gov.uk", "UK National Archives"], ["parliament.uk", "UK Parliament"], ["gov.uk", "UK Government"], ["metoffice.gov.uk", "Met Office"], ["battlefields.rcahmw.gov.uk", "Inventory of Historic Battlefields in Wales"], ["meysyddbrwydro.cbhc.gov.uk", "Inventory of Historic Battlefields in Wales"],
  ["nzhistory.govt.nz", "New Zealand History"], ["teara.govt.nz", "Te Ara, Encyclopedia of New Zealand"], ["canada.ca", "Government of Canada"], ["veterans.gc.ca", "Veterans Affairs Canada"], ["bundesarchiv.de", "German Federal Archives"],
  ["reliefweb.int", "ReliefWeb, United Nations"], ["who.int", "World Health Organization"], ["paho.org", "Pan American Health Organization"], ["ecdc.europa.eu", "European Centre for Disease Prevention"], ["europa.eu", "European Union"], ["news.un.org", "UN News"], ["un.org", "United Nations"], ["unhcr.org", "UNHCR"], ["unicef.org", "UNICEF"], ["wmo.int", "World Meteorological Organization"], ["iaea.org", "IAEA"], ["osce.org", "OSCE"], ["icj-cij.org", "International Court of Justice"], ["icty.org", "International Criminal Tribunal for the former Yugoslavia"], ["icc-cpi.int", "International Criminal Court"],
  // Reference works, museums, archives
  ["britannica.com", "Britannica"], ["thecanadianencyclopedia.ca", "The Canadian Encyclopedia"], ["encyclopedia.1914-1918-online.net", "1914-1918 Online"], ["iranicaonline.org", "Encyclopaedia Iranica"], ["treccani.it", "Treccani"], ["islamansiklopedisi.org.tr", "TDV Encyclopedia of Islam"], ["snl.no", "Great Norwegian Encyclopedia"], ["lex.dk", "Lex, Danish national encyclopedia"], ["hls-dhs-dss.ch", "Historical Dictionary of Switzerland"], ["enciclopedia.cat", "Gran Enciclopèdia Catalana"], ["ne.se", "Nationalencyklopedin"], ["encyclopediaofukraine.com", "Encyclopedia of Ukraine"], ["larousse.fr", "Larousse"], ["universalis.fr", "Encyclopædia Universalis"], ["historisches-lexikon-bayerns.de", "Historical Lexicon of Bavaria"], ["adb.anu.edu.au", "Australian Dictionary of Biography"],
  ["tshaonline.org", "Handbook of Texas"], ["encyclopediaofarkansas.net", "Encyclopedia of Arkansas"], ["encyclopediavirginia.org", "Encyclopedia Virginia"], ["georgiaencyclopedia.org", "New Georgia Encyclopedia"], ["ncpedia.org", "NCpedia"], ["okhistory.org", "Oklahoma Historical Society"], ["blackpast.org", "BlackPast"], ["battlefields.org", "American Battlefield Trust"], ["worldhistory.org", "World History Encyclopedia"], ["zinnedproject.org", "Zinn Education Project"], ["ushmm.org", "US Holocaust Memorial Museum"], ["yadvashem.org", "Yad Vashem"], ["iwm.org.uk", "Imperial War Museums"], ["nam.ac.uk", "National Army Museum"], ["historicengland.org.uk", "Historic England"], ["battlefieldstrust.com", "The Battlefields Trust"], ["sahistory.org.za", "South African History Online"], ["ina.fr", "INA, French audiovisual archive"], ["nationalgeographic.com", "National Geographic"], ["sciencehistory.org", "Science History Institute"],
  // Aid, rights and research organisations
  ["hrw.org", "Human Rights Watch"], ["amnesty.org", "Amnesty International"], ["icrc.org", "Red Cross, ICRC"], ["ifrc.org", "Red Cross and Red Crescent, IFRC"], ["crisisgroup.org", "International Crisis Group"], ["msf.org", "Médecins Sans Frontières"], ["rsf.org", "Reporters Without Borders"], ["cfr.org", "Council on Foreign Relations"], ["csis.org", "CSIS"], ["ucdp.uu.se", "UCDP"], ["globalvoices.org", "Global Voices", 1], ["eeri.org", "Earthquake Engineering Research Institute"], ["cidrap.umn.edu", "CIDRAP, University of Minnesota"], ["splcenter.org", "Southern Poverty Law Center"],
  // Newsrooms
  ...[
    ["bbc.com", "BBC"], ["bbc.co.uk", "BBC"], ["reuters.com", "Reuters"], ["apnews.com", "Associated Press"], ["afp.com", "Agence France-Presse"], ["nytimes.com", "The New York Times"], ["washingtonpost.com", "The Washington Post"], ["latimes.com", "Los Angeles Times"], ["wsj.com", "The Wall Street Journal"], ["usatoday.com", "USA Today"], ["npr.org", "NPR"], ["pbs.org", "PBS"], ["cnn.com", "CNN"], ["nbcnews.com", "NBC News"], ["cbsnews.com", "CBS News"], ["abcnews.go.com", "ABC News (US)"], ["time.com", "Time"], ["theatlantic.com", "The Atlantic"], ["newyorker.com", "The New Yorker"], ["politico.com", "Politico"], ["politico.eu", "Politico"], ["chicagotribune.com", "Chicago Tribune"], ["sfgate.com", "SFGate"], ["seattletimes.com", "The Seattle Times"], ["bostonglobe.com", "The Boston Globe"], ["csmonitor.com", "The Christian Science Monitor"], ["voanews.com", "Voice of America"], ["rferl.org", "Radio Free Europe"], ["rfa.org", "Radio Free Asia"], ["bloomberg.com", "Bloomberg"], ["cnbc.com", "CNBC"], ["economist.com", "The Economist"], ["ft.com", "Financial Times"], ["foreignpolicy.com", "Foreign Policy"],
    ["theguardian.com", "The Guardian"], ["guardian.co.uk", "The Guardian"], ["independent.co.uk", "The Independent"], ["telegraph.co.uk", "The Telegraph"], ["thetimes.co.uk", "The Times"], ["news.sky.com", "Sky News"], ["itv.com", "ITV News"], ["channel4.com", "Channel 4 News"], ["scotsman.com", "The Scotsman"], ["irishtimes.com", "The Irish Times"], ["rte.ie", "RTÉ"], ["belfasttelegraph.co.uk", "Belfast Telegraph"],
    ["cbc.ca", "CBC News"], ["radio-canada.ca", "Radio-Canada"], ["ctvnews.ca", "CTV News"], ["globalnews.ca", "Global News"], ["theglobeandmail.com", "The Globe and Mail"], ["thestar.com", "Toronto Star"], ["abc.net.au", "ABC News (Australia)"], ["smh.com.au", "The Sydney Morning Herald"], ["theage.com.au", "The Age"], ["sbs.com.au", "SBS News"], ["rnz.co.nz", "RNZ"], ["nzherald.co.nz", "The New Zealand Herald"], ["stuff.co.nz", "Stuff"],
    ["lemonde.fr", "Le Monde"], ["lefigaro.fr", "Le Figaro"], ["liberation.fr", "Libération"], ["francetvinfo.fr", "France Info"], ["france24.com", "France 24"], ["rfi.fr", "RFI"], ["leparisien.fr", "Le Parisien"], ["ouest-france.fr", "Ouest-France"], ["dw.com", "Deutsche Welle"], ["dw.de", "Deutsche Welle"], ["spiegel.de", "Der Spiegel"], ["zeit.de", "Die Zeit"], ["faz.net", "Frankfurter Allgemeine"], ["sueddeutsche.de", "Süddeutsche Zeitung"], ["tagesschau.de", "Tagesschau"], ["tagesspiegel.de", "Der Tagesspiegel"], ["taz.de", "taz"], ["rbb24.de", "rbb24"], ["nzz.ch", "Neue Zürcher Zeitung"], ["swissinfo.ch", "Swissinfo"], ["derstandard.at", "Der Standard"], ["orf.at", "ORF"],
    ["elpais.com", "El País"], ["elmundo.es", "El Mundo"], ["rtve.es", "RTVE"], ["lavanguardia.com", "La Vanguardia"], ["europapress.es", "Europa Press"], ["abc.es", "ABC (Spain)"], ["eldiario.es", "elDiario.es"], ["ccma.cat", "CCMA, Catalan public broadcaster"], ["3cat.cat", "3Cat"], ["ara.cat", "Ara"], ["vilaweb.cat", "VilaWeb"], ["publico.pt", "Público"], ["corriere.it", "Corriere della Sera"], ["repubblica.it", "la Repubblica"], ["ansa.it", "ANSA"], ["lastampa.it", "La Stampa"], ["rainews.it", "Rai News"], ["nrk.no", "NRK"], ["svt.se", "SVT"], ["sverigesradio.se", "Swedish Radio"], ["dn.se", "Dagens Nyheter"], ["dr.dk", "DR"], ["yle.fi", "Yle"], ["hs.fi", "Helsingin Sanomat"], ["nos.nl", "NOS"], ["volkskrant.nl", "de Volkskrant"], ["vrt.be", "VRT"], ["lesoir.be", "Le Soir"], ["rtbf.be", "RTBF"], ["ekathimerini.com", "Kathimerini"], ["radio.cz", "Radio Prague"], ["ceskatelevize.cz", "Czech Television"], ["err.ee", "ERR"], ["lrt.lt", "LRT"], ["lsm.lv", "LSM"], ["balkaninsight.com", "Balkan Insight"], ["kyivindependent.com", "The Kyiv Independent"], ["pravda.com.ua", "Ukrainska Pravda"], ["meduza.io", "Meduza"], ["themoscowtimes.com", "The Moscow Times"], ["hurriyetdailynews.com", "Hürriyet Daily News"], ["aa.com.tr", "Anadolu Agency"],
    ["aljazeera.com", "Al Jazeera"], ["aljazeera.net", "Al Jazeera"], ["haaretz.com", "Haaretz"], ["timesofisrael.com", "The Times of Israel"], ["jpost.com", "The Jerusalem Post"], ["ynetnews.com", "Ynetnews"], ["middleeasteye.net", "Middle East Eye"], ["arabnews.com", "Arab News"], ["thenationalnews.com", "The National"], ["dailystar.com.lb", "The Daily Star (Lebanon)"], ["dawn.com", "Dawn"], ["tribune.com.pk", "The Express Tribune"], ["thehindu.com", "The Hindu"], ["indianexpress.com", "The Indian Express"], ["hindustantimes.com", "Hindustan Times"], ["timesofindia.indiatimes.com", "The Times of India"], ["ndtv.com", "NDTV"], ["indiatoday.in", "India Today"], ["livemint.com", "Mint"], ["deccanherald.com", "Deccan Herald"], ["telegraphindia.com", "The Telegraph (India)"], ["newindianexpress.com", "The New Indian Express"], ["thedailystar.net", "The Daily Star (Bangladesh)"], ["kathmandupost.com", "The Kathmandu Post"], ["dailymirror.lk", "Daily Mirror (Sri Lanka)"], ["irrawaddy.com", "The Irrawaddy"], ["bangkokpost.com", "Bangkok Post"], ["straitstimes.com", "The Straits Times"], ["channelnewsasia.com", "CNA"], ["thejakartapost.com", "The Jakarta Post"], ["rappler.com", "Rappler"], ["inquirer.net", "Philippine Daily Inquirer"], ["philstar.com", "The Philippine Star"], ["vnexpress.net", "VnExpress"], ["scmp.com", "South China Morning Post"], ["taipeitimes.com", "Taipei Times"], ["focustaiwan.tw", "Focus Taiwan"], ["cna.com.tw", "Central News Agency"], ["japantimes.co.jp", "The Japan Times"], ["nhk.or.jp", "NHK"], ["asahi.com", "The Asahi Shimbun"], ["mainichi.jp", "The Mainichi"], ["koreatimes.co.kr", "The Korea Times"], ["koreaherald.com", "The Korea Herald"], ["yna.co.kr", "Yonhap"], ["hani.co.kr", "The Hankyoreh"],
    ["allafrica.com", "allAfrica"], ["jeuneafrique.com", "Jeune Afrique"], ["news24.com", "News24"], ["dailymaverick.co.za", "Daily Maverick"], ["mg.co.za", "Mail & Guardian"], ["iol.co.za", "IOL"], ["nation.africa", "Nation (Kenya)"], ["punchng.com", "Punch"], ["premiumtimesng.com", "Premium Times"], ["vanguardngr.com", "Vanguard (Nigeria)"], ["sudantribune.com", "Sudan Tribune"], ["ahram.org.eg", "Al-Ahram"], ["egyptindependent.com", "Egypt Independent"],
    ["clarin.com", "Clarín"], ["lanacion.com.ar", "La Nación (Argentina)"], ["infobae.com", "Infobae"], ["pagina12.com.ar", "Página 12"], ["folha.uol.com.br", "Folha de S.Paulo"], ["estadao.com.br", "O Estado de S. Paulo"], ["oglobo.globo.com", "O Globo"], ["g1.globo.com", "G1"], ["agenciabrasil.ebc.com.br", "Agência Brasil"], ["emol.com", "Emol"], ["latercera.com", "La Tercera"], ["biobiochile.cl", "BioBioChile"], ["elcomercio.pe", "El Comercio (Peru)"], ["elcomercio.com", "El Comercio (Ecuador)"], ["eluniverso.com", "El Universo"], ["eltiempo.com", "El Tiempo"], ["elespectador.com", "El Espectador"], ["semana.com", "Semana"], ["eluniversal.com.mx", "El Universal"], ["jornada.com.mx", "La Jornada"], ["proceso.com.mx", "Proceso"], ["elnacional.com", "El Nacional"], ["jamaicaobserver.com", "Jamaica Observer"], ["jamaica-gleaner.com", "The Gleaner"], ["miamiherald.com", "Miami Herald"],
  ].map(([h, n]) => [h, n, 1]),
].sort((a, b) => b[0].length - a[0].length);

/* A government's, a parliament's, a force's or a university's own host. */
const PUBLIC = /(?:^|\.)(?:gov|mil|edu)$|(?:^|\.)(?:gov|govt|gob|gouv|gub|go|gv|mil|edu|ac)\.[a-z]{2}$/;
/* Not a page on an event, whoever's it is. */
const NEVER = /start\.umd\.edu|inciweb\.[^/]+\/(?:photos|incident\/\d)|academia\.edu|emdat|maps\.|arcgis|dashboard|drive\.|\/~|\/search|[?&](?:q|query|search)=|\/tag\/|\/topics?\/$|\.(?:jpg|jpeg|png|gif|zip|kml|csv|xlsx?)$/i;

/** A page as it stands, out of the web archive's copy of it. */
const bare = (u) => u.replace(/^https?:\/\/(?:web|wayback)\.archive\.org\/web\/[^/]+\/(?=https?:)/, "").replace(/#.*$/, "").replace(/([?&])(?:(?:utm|ns)_[a-z]+|smid|fbclid|ocid|ref|cmpid|CMP|partner|emc|_r)=[^&]*(?=&|$)/g, "$1").replace(/[?&]+$/, "").replace(/\?&+/, "?");
/** [who it is by, its address, its rank], or null where it is not one to send a reader to. */
function known(address) {
  let u;
  try { u = new URL(bare(address)); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || (u.pathname.length < 3 && !u.search) || NEVER.test(u.href) || /["'<>\s]/.test(u.href) || u.href.length > 220) return null;
  const host = u.hostname.toLowerCase().replace(/^(?:www\d?|m|edition|amp|mobile|news|en|beta|articles|blogs|web)\.(?=[^.]+\.[^.]+)/, (p, at, h) => (KNOWN.some(([k]) => k === h) ? p : ""));
  const whole = u.hostname.toLowerCase();
  // gov.uk is one site; a council's or an archive's own under it goes by its own name.
  const by = KNOWN.find(([k]) => (k === "gov.uk" ? /^(?:www\.|.*\.service\.)gov\.uk$/.test(whole) : whole === k || whole.endsWith(`.${k}`)));
  // Britannica's page is one on the event itself, not on the country it was in.
  if (by?.[1] === "Britannica" && !/^\/(?:event|topic|EBchecked)\//.test(u.pathname)) return null;
  if (by) return [by[1], u.href, by[2] ?? 0];
  return PUBLIC.test(whole) ? [host, u.href, 0] : null;
}

const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/* What kind of thing it was: too common to tell one event by, but it does tell a page on a place from a page on what happened there. */
const SORTS = [
  "battle siege sack war wars invasion campaign offensive operation insurgency conflict raid airstrike airstrikes ambush clash clashes fighting intervention occupation bataille batalla guerra guerre krieg schlacht",
  "attack attacks attaque attentat atentado bomb bombs bomba bombe bombing bombings blast shooting shootings shoot stabbing stabbings explosion explosions massacre killed killing kills dead deadly terror terrorist terrorism hostage hostages anschlag",
  "protest protests protesters protestas strike strikes huelga greve streik riot riots rioting unrest march marches rally demonstration demonstrations demonstrators boycott manifestation manifestantes walkout",
  "rebellion revolt revolution uprising mutiny coup putsch golpe overthrown overthrow junta",
  "earthquake earthquakes quake quakes temblor sismo terremoto seisme erdbeben aftershock tsunami",
  "flood floods flooding flooded inundaciones inondations hochwasser rain rains landslide landslides mudslide",
  "wildfire wildfires bushfire bushfires fire fires blaze incendio incendios incendi incendie",
  "storm storms hurricane typhoon cyclone tornado tornadoes twister", "eruption erupts volcano volcanic volcan", "avalanche avalanches snow", "drought", "heatwave heatwaves heat",
  "outbreak epidemic pandemic plague cholera ebola measles covid coronavirus virus influenza flu dengue disease lockdown cases vaccination",
].map((l) => new Set(l.split(" ")));
const SORT = new Set(SORTS.flatMap((l) => [...l]));
const COMMON = new Set("first second third fourth great north south east west northern southern eastern western central upper lower general national district county city state states united island islands province region river lake mount mountain saint fort port world civil from with during against after before between under over near into black white army naval military police movement incident series january february march april june july august september october november december asia africa europe america americas pacific middle atlantic people republic kingdom empire mosque church temple train station airport university school prison".split(" "));
const ORDER = [/\b(?:first|1st|premiere|primera|primo|prima|erste)\b/, /\b(?:second|2nd|seconde|deuxieme|segunda|secondo|seconda|zweite)\b/, /\b(?:third|3rd|troisieme|tercera|terzo|terza|dritte)\b/];
const MONTH = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAY = 864e5;

/** The day an address says its page is of, or the month's first where it gives no day; null where it says none. */
function dayOf(at) {
  const m = /(?:^|\D)((?:18|19|20)\d\d)[/-](0?[1-9]|1[0-2])(?:[/-](0?[1-9]|[12]\d|3[01]))?(?!\d)/.exec(at) ?? /(?:^|\D)((?:19|20)\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d)/.exec(at);
  if (m) return { t: Date.UTC(+m[1], m[2] - 1, +(m[3] ?? 1)), loose: m[3] ? 0 : 31 };
  const w = new RegExp(`((?:19|20)\\d\\d)[/-](${MONTH.join("|")})[a-z]*(?:[/-](\\d{1,2}))?`).exec(at);
  return w ? { t: Date.UTC(+w[1], MONTH.indexOf(w[2]), +(w[3] ?? 1)), loose: w[3] ? 0 : 31 } : null;
}
/** The day an account says its event began, with how far out that may be. */
function began(when, year) {
  const m = /(?:(\d{1,2}) )?(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})/.exec(when ?? "");
  if (m) return { t: Date.UTC(+m[3], MONTH.indexOf(m[2].slice(0, 3).toLowerCase()), +(m[1] ?? 1)), loose: m[1] ? 0 : 31 };
  return year > 1000 ? { t: Date.UTC(year, 0, 1), loose: 366 } : null;
}

/**
 * Whether a page's address names the event: two of its own words, or its only one with what kind of thing it was, or one with
 * the days it happened in. A page of a day before it began is not on it; nor is one on the second of what this is the first.
 */
function names(address, title, year, when) {
  let at;
  try { at = plain(decodeURIComponent(new URL(address).pathname)); } catch { return false; }
  const spaced = at.replace(/[^a-z0-9]+/g, " "), said = new Set(spaced.split(" ")), name = plain(title);
  const has = (w) => said.has(w) || (w.length > 5 && at.includes(w));
  const words = [...new Set(name.split(/[^a-z0-9]+/))].filter((w) => w.length > 3 && !/^\d+$/.test(w));
  const own = words.filter((w) => !SORT.has(w) && !COMMON.has(w)), met = own.filter(has).length;
  if (!met) return false;
  const nth = ORDER.findIndex((o) => o.test(name));
  if (nth >= 0 && ORDER.some((o, i) => i !== nth && o.test(spaced))) return false;
  const start = began(when, year), page = dayOf(at);
  const late = start && page ? (page.t + page.loose * DAY - start.t) / DAY : null;
  if (late !== null && late < -1) return false;
  const inName = /\b(1\d{3}|20\d\d)\b/.exec(name)?.[1], inPage = /(?:^|\D)(1[5-9]\d\d|20[0-2]\d)(?!\d)/.exec(at)?.[1];
  if (!page && inName && inPage && Math.abs(inName - inPage) > 1) return false;
  const sorts = SORTS.filter((l) => words.some((w) => l.has(w)));
  const alike = sorts.some((l) => [...l].some((w) => said.has(w))) || (sorts.some((l) => l === SORTS[0] || l === SORTS[1]) && [...SORTS[0], ...SORTS[1]].some((w) => said.has(w)));
  if (met >= 2) return !!start || alike;
  const near = late !== null && start.loose < 40;
  return (own.length === 1 && alike && !!start && (late === null || late < 400 + start.loose)) || (near && late < 15 + page.loose && (alike || own.length === 1));
}

/* The statements whose cited pages are about something other than what happened: how its name is said, its point on a map. */
const ASIDE = new Set(["P443", "P625", "P31", "P279", "P17", "P646", "P18"]);

/**
 * The two pages at most to add to an account, [who it is by, its address], the public records and reference works first.
 * `cited` is its item's list, `linked` its article's; `when` is its date in the account's words.
 */
function pagesFor({ title, year, when, cited = [], linked = [] }) {
  const out = [];
  const add = (address, sure) => {
    const k = known(address);
    if (!k || gone(k[1]) || out.some((o) => o[1] === k[1] || o[0] === k[0])) return;
    const about = names(k[1], title, year, when);
    if (sure || about) out.push([k[0], k[1], k[2] * 2 + (about ? 0 : 1)]);
  };
  for (const [u, p] of cited) if (!ASIDE.has(p)) add(u, true);
  for (const u of linked) add(u, false);
  return out.sort((a, b) => a[2] - b[2]).slice(0, 2).map(([by, u]) => [by, u]);
}

const store = (name) => {
  const at = path.join(CACHE, name);
  const v = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")) : {};
  return { v, save: () => fs.writeFileSync(at, JSON.stringify(v)) };
};

/* What came of opening each page: "ok"; "gone"; "refused", where the site turns scripts away; "silent", where it gave no answer. */
let tried;
const pages = () => (tried ??= store("pages.json"));
/** Whether a page is not there to send a reader to; a site that gives no answer is passed over too, unless it is a known one. */
const gone = (u) => { const [how] = pages().v[u] ?? []; return how === "gone" || (how === "silent" && !KNOWN.some(([k]) => new URL(u).hostname.endsWith(k))); };
const LOST = /page (?:not|was not|cannot be|can't be|could not be) found|not found|\b404\b|no longer (?:available|exists)|seite nicht gefunden|page (?:introuvable|non trouvée)|página no encontrada|pàgina no trobada|pagina non trovata/i;

async function open(u) {
  for (let a = 1; ; a++) {
    try {
      const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/pdf,*/*" }, signal: AbortSignal.timeout(12000) });
      const back = (how) => { r.body?.cancel().catch(() => {}); return how; };
      if (r.status === 404 || r.status === 410) return back("gone");
      if (r.status >= 500) { back(); throw new Error(`HTTP ${r.status}`); }
      if (!r.ok) return back("refused");
      // Sent on to a front page: what was there is not any more.
      const at = new URL(r.url);
      if (r.url !== u && at.pathname.length < 5 && !at.search) return back("gone");
      if (!/html/.test(r.headers.get("content-type") ?? "")) return back("ok");
      let head = "";
      const text = new TextDecoder("utf-8");
      for await (const part of r.body) { head += text.decode(part, { stream: true }); if (/<\/title>/i.test(head) || head.length > 200000) break; }
      return LOST.test(/<title[^>]*>([^<]*)/i.exec(head)?.[1] ?? "") ? "gone" : "ok";
    } catch (e) {
      const code = e.cause?.code ?? "";
      if (/ENOTFOUND|CERT|ALTNAME|SELF_SIGNED/.test(code)) return "gone";
      if (a === 2) return "silent";
      await sleep(1500);
    }
  }
}

/** Opens the pages not opened yet, up to 24 sites at once and one page of a site at a time. */
async function tryPages(list, say = console.log) {
  const { v, save } = pages(), sites = new Map(), heard = new Map(), day = new Date().toISOString().slice(0, 10);
  for (const [u, [how]] of Object.entries(v)) { const h = new URL(u).hostname, t = heard.get(h) ?? {}; t[how] = (t[how] ?? 0) + 1; heard.set(h, t); }
  for (const u of new Set(list)) if (!v[u]) { const h = new URL(u).hostname; sites.set(h, [...(sites.get(h) ?? []), u]); }
  const queue = [...sites.values()].sort((a, b) => b.length - a.length), all = queue.reduce((n, l) => n + l.length, 0);
  let done = 0;
  const kept = setInterval(() => { save(); say(`  pages opened: ${done} of ${all}`); }, 30000);
  await Promise.all(Array.from({ length: 24 }, async () => {
    for (let l; (l = queue.shift()); ) {
      // Four refusals running, or three pages without an answer and none with one, and the site is not asked again.
      const was = heard.get(new URL(l[0]).hostname) ?? {};
      let no = 0, quiet = was.ok ? 0 : (was.silent ?? 0);
      for (const u of l) {
        const how = quiet >= 3 ? "silent" : no >= 4 ? "refused" : await open(u);
        no = how === "refused" ? no + 1 : 0;
        quiet = how === "silent" ? quiet + 1 : 0;
        v[u] = [how, day];
        done++;
        if (no < 4 && quiet < 3) await sleep(700);
      }
    }
  }));
  clearInterval(kept);
  save();
  return all;
}

/** Reads the outside pages each article links to, keeping those of the hosts above. */
async function readLinked(articles, say = console.log) {
  const kept = store("linked.json");
  const todo = articles.filter((a) => !kept.v[a]);
  const batches = Array.from({ length: Math.ceil(todo.length / 50) }, (_, i) => todo.slice(i * 50, i * 50 + 50));
  let done = 0, missed = 0;
  const one = async (batch) => {
    const found = new Map(batch.map((t) => [t, []]));
    let next = {};
    for (let n = 0; next && n < 60; n++) {
      const body = new URLSearchParams({ action: "query", prop: "extlinks", ellimit: "500", format: "json", formatversion: "2", redirects: "1", maxlag: "5", titles: batch.join("|"), ...next });
      let j;
      for (let a = 1; ; a++) {
        try {
          const r = await fetch("https://en.wikipedia.org/w/api.php", { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(30000) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          j = await r.json();
          if (j.error) throw new Error(j.error.code);
          break;
        } catch (e) { if (a === 5) throw e; await sleep(3000 * a); }
      }
      const from = new Map();
      for (const r of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) from.set(r.to, from.get(r.from) ?? r.from);
      for (const p of j.query?.pages ?? []) {
        const list = found.get(p.title) ?? found.get(from.get(p.title));
        if (list) for (const x of p.extlinks ?? []) { const k = known(x.url); if (k && !list.includes(k[1])) list.push(k[1]); }
      }
      next = j.continue;
    }
    for (const [t, l] of found) kept.v[t] = l;
  };
  const queue = [...batches];
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      try { await one(queue.shift()); } catch { missed++; }
      if (++done % 25 === 0) { kept.save(); say(`  articles' own sources: ${done * 50} of ${todo.length} read`); }
    }
  }));
  kept.save();
  if (missed) say(`  ${missed} batches could not be read; run again for them`);
  return kept.v;
}

module.exports = { pagesFor, readLinked, known, names, citedPages: () => store("cited.json").v, linkedPages: () => store("linked.json").v };

if (require.main === module) {
  const dir = path.join(__dirname, "src/data/eventHistory"), WIKI = "https://en.wikipedia.org/wiki/", want = new Set(), accounts = new Map();
  for (const f of fs.readdirSync(dir))
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).events) {
      if (!e.m && !(e.l ?? []).every((l) => /wiki(?:data|pedia)\.org/.test(l[1]))) continue;
      const a = (e.l ?? []).find((l) => l[1].startsWith(WIKI)), q = (e.l ?? []).map((l) => /wikidata\.org\/wiki\/(Q\d+)/.exec(l[1])?.[1]).find(Boolean);
      let article;
      try { article = a && decodeURIComponent(a[1].slice(WIKI.length)).replace(/_/g, " ").split("#")[0]; } catch { /* an address that cannot be read */ }
      if (article) want.add(article);
      accounts.set(`${q}|${article}|${e.t}`, { title: e.t, year: e.y, when: e.w, q, article });
    }
  console.log(`${want.size} articles of accounts that cite only Wikidata and Wikipedia`);
  (async () => {
    const linked = await readLinked([...want]), cited = store("cited.json").v;
    console.log(`${Object.values(linked).filter((l) => l.length).length} of ${Object.keys(linked).length} link to a page of these hosts`);
    const chosen = () => [...accounts.values()].flatMap((e) => pagesFor({ ...e, cited: cited[e.q], linked: linked[e.article] }).map((p) => p[1]));
    for (let round = 1; round <= 40; round++) {
      const n = await tryPages(chosen());
      console.log(`round ${round}: ${n} pages opened`);
      if (!n) break;
    }
    const how = {};
    for (const u of new Set(chosen())) { const k = pages().v[u]?.[0] ?? "not opened"; how[k] = (how[k] ?? 0) + 1; }
    console.log("the pages chosen:", JSON.stringify(how), "gone, and passed over:", Object.values(pages().v).filter((p) => p[0] === "gone").length);
  })();
}
