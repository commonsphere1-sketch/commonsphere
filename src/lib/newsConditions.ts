/**
 * What each headline says about the condition of the place it names, as asked: the sides of a place the site measures - its
 * peace and safety, its government and economy, its people, its planet and its progress - with every headline under one of them
 * and no more, so that no two banners of the News page repeat each other and none of its headlines is left out.
 *
 * A headline goes to the condition most of its words are about. Words that say who is speaking rather than what it is about -
 * a president's name, "scientists say", "police" - count for half (`weak`); where two come out level, the first below in SORT
 * has it, the narrower before the wider. One with none of these words goes by its desk (a crime desk's to crime), or to
 * "Everything else". Worked out from the words alone, it is wrong at times: the page says that it is.
 *
 * Tried on the 5,870 headlines the site held from 17 to 30 December 2026.
 */

export type ConditionId =
  | "war" | "security" | "unrest" | "crime"
  | "government" | "economy" | "industry"
  | "society" | "aid" | "health"
  | "climate" | "disaster" | "tech" | "other";

/** `page`: the page of the site given to it, where one is. */
export type Condition = { id: ConditionId; label: string; page?: { to: string; name: string } };

/** As the page sets them out. */
export const CONDITION_GROUPS: { label: string; items: Condition[] }[] = [
  {
    label: "Peace and safety",
    items: [
      { id: "war", label: "Wars and conflicts" },
      { id: "security", label: "Defence and security" },
      { id: "unrest", label: "Unrest and coups" },
      { id: "crime", label: "Crime and justice" },
    ],
  },
  {
    label: "Government and economy",
    items: [
      { id: "government", label: "Government and policy", page: { to: "/dashboard/policy", name: "Policy" } },
      { id: "economy", label: "Economy and trade", page: { to: "/dashboard/economies", name: "Economies" } },
      { id: "industry", label: "Industry and work", page: { to: "/dashboard/economies", name: "Economies" } },
    ],
  },
  {
    label: "People",
    items: [
      { id: "society", label: "Society and rights", page: { to: "/dashboard/indexes", name: "Indexes" } },
      { id: "aid", label: "Migration and aid", page: { to: "/dashboard/indexes", name: "Indexes" } },
      { id: "health", label: "Health", page: { to: "/dashboard/indexes", name: "Indexes" } },
    ],
  },
  {
    label: "Planet and progress",
    items: [
      { id: "climate", label: "Climate and environment" },
      { id: "disaster", label: "Disasters and accidents" },
      { id: "tech", label: "Technology, science and discovery" },
      { id: "other", label: "Everything else" },
    ],
  },
];
export const CONDITIONS: Condition[] = CONDITION_GROUPS.flatMap((g) => g.items);
const LABEL = new Map(CONDITIONS.map((c) => [c.id, c.label]));
export const conditionLabel = (id: ConditionId): string => LABEL.get(id)!;
export const isCondition = (id: unknown): id is ConditionId => LABEL.has(id as ConditionId);

/* Whole words, any case. */
const words = (list: string) => new RegExp(`\\b(?:${list})\\b`, "gi");
/** A country, as one that strikes or is struck. */
const STRIKERS = "US|U\\.S\\.|American|Israel|Israeli|Russia|Russian|Ukraine|Ukrainian|Iran|Iranian|Saudi|Pakistan|Pakistani|India|Indian|Turkish|missile|rocket|drone|air|military|deadly";

type Test = { id: ConditionId; strong: RegExp; weak?: RegExp };
const SORT: Test[] = [
  {
    id: "disaster",
    strong: words(
      "earthquakes?|quakes?|aftershocks?|tsunamis?|volcan(?:o|oes|ic)|eruptions?|hurricanes?|typhoons?|cyclones?|(?:snow|ice)?storms?|nor[’']easter|tornado(?:es)?|floods|(?<!in )flood|flooded|flooding|floodwaters?|landslides?|mudslides?|avalanches?|wildfires?|bushfires?|fires?(?= (?:danger|kill|kills|rips|destroy|destroys|broke|breaks|at|in|service|crews))|(?:brush|house|flat|apartment|hotel|hostel|nightclub|warehouse|factory|school|university|hospital|market) fires?|blazes?|firefighters?|inferno|heat ?waves?|cold snap|blizzards?|droughts?|snowfall|torrential|monsoon|El Niño|El Nino|La Niña|stampedes?|crush|(?:plane|train|bus|car|truck|helicopter|jet|ferry|tram|highway|road|flight|air) crash(?:es)?|crash(?:es|ed)?(?= (?:kill|kills|in|on|near|into|landing|site))|derail(?:s|ed|ment)?|capsiz(?:e|es|ed|ing)|shipwrecks?|sinking|mine (?:disaster|explosion|collapse)|factory (?:blast|blasts|explosion|explosions|fire)|building collapse|dam (?:burst|collapse)|death toll (?:rises|climbs|hits|reaches|crosses)",
    ),
    weak: words("disasters?|catastroph(?:e|ic)|rescuers?|survivors?|weather"),
  },
  {
    id: "unrest",
    strong: words(
      "protests?|protesters?|protested|protesting|demonstrators?|demonstrations?|riots?|rioters?|rioting|unrest|tear gas|curfews?|general strike|coups?|coup d'état|putsch|juntas?|uprisings?|insurrections?|revolts?|rebellions?|overthrow(?:n|s)?|ousted|seize[ds]? power|state of emergency|martial law|revolution|street clashes|rall(?:y|ies|ied) (?:against|across|for)",
    ),
    weak: words("crackdowns?|tensions?|activists?"),
  },
  {
    id: "war",
    strong: words(
      `(?<!(?:trade|price|culture|tariff|bidding|turf|format|talent|streaming|console|flame|word|chip|star|cold) )wars?|warfare|wartime|troops|soldiers?|ceasefires?|truces?|air ?strikes?|missiles?|shelling|shelled|front ?lines?|offensive|invasion|invade[ds]?|occupied|rebels?|insurgents?|militias?|paramilitar(?:y|ies)|hostages?|genocide|peace (?:deal|talks|plan|process|agreement|accord)|peacekeep(?:ers?|ing)|bombardment|bombed|bombing|Hamas|Hezbollah|Houthis?|IDF|RSF|M23|Taliban|Revolutionary Guards?|armed (?:groups?|conflict)|battlefield|combat|blockades?|prisoners? of war|POWs?|(?:${STRIKERS}) (?:strikes?|attacks?)|strikes? (?:on|against|kill|kills|killed|hit|hits)|struck (?:by|off|at)|(?:Cuba|Iran|Yemen|Gaza|Lebanon|Syria|Kyiv) strikes?|under fire|warring|conflict`,
    ),
    weak: words("attacks?|Gaza|West Bank|Kyiv|Donbas|Darfur|escalat(?:e|es|ion)|attacking|hostilities|violence"),
  },
  {
    id: "security",
    strong: words(
      "military|militaries|army|armies|navy|naval|air force|warships?|warplanes?|(?:fighter|stealth|military) (?:jets?|drones?|fighters?)|fighter|submarines?|aircraft carriers?|nuclear (?:weapons?|arms|tests?|warheads?|deterrent|programme|program|talks|deal)|NATO|defen[cs]e (?:minister|ministry|spending|budget|chief|pact|deal|secretary|industry|overhaul)|weapons?|arms (?:deal|sales|control|race|embargo)|drones?|espionage|spy|spies|spying|intelligence (?:agency|agencies|chief|service|services|officials?)|terror(?:ism|ist|ists)?|jihadists?|Islamic State|ISIS|al-Qaeda|al-Shabaab|Boko Haram|militants?|extremis(?:m|ts?)|suicide bomb(?:er|ers|ing)?|car bomb|bombs?|sabotage|cyber[- ]?(?:attacks?|security)|hack(?:ers?|ed|ing)|border (?:guards?|patrol|clash|clashes|security)|Security Council|Coast Guard|Pentagon",
    ),
    weak: words("security|defen[cs]e|explosions?|blasts?|threats?"),
  },
  {
    id: "health",
    strong: words(
      "health(?! minist)|healthcare|hospitals?|hospitali[sz]ed|CT scan(?:s|ners?)?|clinics?|patients?|doctors?|nurses?|NHS|vaccin(?:e|es|ation|ations|ated)|virus(?:es)?|epidemics?|pandemics?|outbreaks?(?! of (?:violence|fighting|war|hostilities|unrest))|cholera|measles|ebola|mpox|dengue|malaria|polio|bird flu|flu|covid(?:-19)?|HIV|tuberculosis|diseases?|cancer|dementia|diabetes|obesity|medic(?:al|ine|ines|aid|are)|surger(?:y|ies)|surgeons?|mental health|maternity|abortions?|opioids?|fentanyl|overdoses?|World Health Organi[sz]ation|weight[- ]loss (?:drugs?|jabs?)|infections?",
    ),
    weak: words("drugs?|deaths?"),
  },
  {
    id: "aid",
    strong: words(
      "migrants?|migration|immigra(?:tion|nts?)|refugees?|asylum|deport(?:ed|ation|ations|ing|s|ees?)?|displaced|displacement|humanitarian|famine|starvation|hunger|malnutrition|aid (?:workers?|convoys?|agencies|cuts?|groups?|curbs?)|(?:food|foreign) aid|UNHCR|UNICEF|WFP|OCHA|UNRWA|Red Cross|Red Crescent|MSF|visas?|small boats?|border crossings?|ICE (?:agents?|raids?|detention|custody|contractor)|undocumented|citizenship|emergency aid|relief (?:effort|efforts|supplies)",
    ),
    weak: words("flee|flees|fled|fleeing|aid"),
  },
  {
    id: "tech",
    strong: words(
      "technolog(?:y|ies|ical)|tech|AI|artificial intelligence|chatbots?|ChatGPT|OpenAI|Anthropic|Nvidia|DeepSeek|robots?|robotics?|humanoids?|semiconductors?|chipmakers?|chips?|quantum|software|algorithms?|smartphones?|iPhones?|data ?cent(?:re|er)s?|start-?ups?|innovat(?:ion|ions|ive|ors?)|invent(?:ion|ions|ed|ors?)|breakthroughs?|science|scientific|physic(?:s|ists?)|astronom(?:y|ers?)|astronauts?|NASA|SpaceX|space(?:craft| station| agency| telescope| mission| launch| race| probe| flight|flight)|satellites?|rocket launch(?:es)?|lunar|moon (?:landing|mission|base|rover)|Mars|telescopes?|asteroids?|comets?|eclipse|fossils?|dinosaurs?|archaeolog(?:y|ists?|ical)|excavat(?:ion|ions|ed)|unearth(?:ed|s)?|discover(?:y|ies)|genom(?:e|es|ic)|gene (?:editing|therapy)|genetics?|DNA|Nobel Prize|patents?|driverless|self-driving|autonomous vehicles?|deepfakes?",
    ),
    weak: words("scientists?|researchers?|study|discover(?:ed|s)?|experts?|social media|internet|TikTok|online"),
  },
  {
    id: "climate",
    strong: words(
      "climate|emissions?|carbon|CO2|greenhouse|glaciers?|sea[- ]levels?|global (?:warming|heating)|renewables?|solar|wind (?:power|farms?|energy|turbines?)|fossil fuels?|coal|net[- ]zero|COP\\d+|pollut(?:ion|ed|ants?|ing)|contaminat(?:ed|ion)|toxic|air quality|smog|plastics?|wildlife|species|extinct(?:ion)?|endangered|biodiversity|deforestation|forests?|rainforests?|oceans?|coral|reefs?|conservation(?:ists?)?|environment(?:al|alists?)?|recycling|clean energy|water (?:scarcity|shortages?|crisis)|sewage|whales?|national parks?|rewilding|methane|pesticides?|temperatures?|Celsius|hottest|coldest|warmest|(?:cold|hot|extreme|wet) weather|\\d{2}C|water restrictions",
    ),
    weak: words("weather|nature|animals?|birds?"),
  },
  {
    id: "crime",
    strong: words(
      "crimes?(?<!war crimes?)|criminals?|murder(?:s|ed|er)?|homicides?|killings|stabb(?:ed|ing|ings)|shootings?|shooter|gunman|gunmen|gunfire|gangs?|cartels?|mafia|traffick(?:ing|ers?)|smuggl(?:ing|ers?|ed)|fraud|fraudsters?|scams?|scammers?|money[- ]laundering|corruption|brib(?:e|es|ery)|embezzl(?:ed|ement|ing)|courts?|judges?|jur(?:y|ors?)|trial|lawsuits?|sue[sd]?|suing|prosecut(?:ors?|ion|ed|e)|convict(?:ed|ion|ions)|sentenced?|jail(?:ed)?|prisons?|prisoners?(?! of war)|inmates?|charged (?:with|over)|indict(?:ed|ment|ments)|guilty|acquitted|extradit(?:ed|ion)|rap(?:e|ed|ist)|sexual (?:assault|abuse)|kidnap(?:ped|ping|pings)?|abduct(?:ed|ion|ions)|death penalty|Epstein|manhunt|cocaine|heroin|meth|drug (?:seizures?|busts?|trade|crisis)|theft|thieves|robber(?:y|ies)|heist|Supreme Court|legal (?:battle|challenge|action)|gun (?:violence|control|laws?)",
    ),
    weak: words("police|arrest(?:s|ed)?|detained|suspects?|lawyers?|charges|abuse|investigat(?:ion|ors?|e|es|ing)|accused"),
  },
  {
    id: "industry",
    strong: words(
      "industr(?:y|ies|ial)|manufactur(?:ing|ers?|e)|factor(?:y|ies)|carmakers?|automakers?|car makers?|electric (?:cars?|vehicles?)|EVs?|steel|alumin(?:i)?um|copper|lithium|rare earths?|minerals?|mining|miners?|crude|oil|natural gas|LNG|OPEC\\+?|gas (?:prices|supplies|supply|fields?)|refiner(?:y|ies)|pipelines?|shipping|shipbuild(?:ing|ers?)|airlines?|airports?|aerospace|Boeing|Airbus|BYD|Tesla|supply chains?|layoffs|job (?:cuts|losses)|jobs|workers|workforce|trade unions?|labou?r (?:unions?|market|laws?|shortages?)|(?:rail|train|bus|port|pilots?|teachers?|workers?|lorry|dock)[’']? strikes?|walkouts?|farmers?|farming|agricultur(?:e|al)|harvests?|crops?|fisher(?:y|ies|men)|railways?|high-speed rail|power (?:plants?|grid|outages?|cuts)|nuclear (?:power|plants?|energy|reactors?)|energy (?:prices|supply|crisis|grid)|electricity|blackouts?|tourism|retail(?:ers?)?",
    ),
    weak: words("compan(?:y|ies)|firms?|businesses|flights?"),
  },
  {
    id: "economy",
    strong: words(
      "econom(?:y|ic|ies|ists?|ics)|inflation|recession|GDP|FDI|tariffs?|trade|exports?|imports?|stock markets?|stocks|shares|markets|investors?|investments?|central bank|interest rates?|rate (?:cuts?|hikes?)|Federal Reserve|the Fed|Bank of England|ECB|IMF|World Bank|budgets?|debts?|deficits?|unemployment|jobless|wages?|taxe?s?|taxation|taxpayers?|cost[- ]of[- ]living|affordability|house prices?|mortgages?|rents?|currenc(?:y|ies)|yuan|rupee|yen|dollar|eurozone|sterling|bitcoin|crypto(?:currency|currencies)?|bonds?|banks?|banking|bankruptc(?:y|ies)|bankrupt|billionaires?|IPO|mergers?|takeovers?|profits?|revenues?|sanctions?|consumer (?:spending|confidence)|finance ministers?|subsid(?:y|ies)",
    ),
    weak: words("prices?|gold|silver|growth|funding|financial|fund|business|billions?"),
  },
  {
    id: "society",
    strong: words(
      "education|schools?|teachers?|students?|pupils?|universit(?:y|ies)|colleges?|poverty|inequality|housing|homeless(?:ness)?|welfare|pensions?|pensioners?|religio(?:n|us)|church(?:es)?|mosques?|synagogues?|temples?|Pope|Vatican|bishops?|Muslims?|Christians?|Jew(?:s|ish)|antisemitism|antisemitic|Islamophobia|Hindus?|racis(?:m|t)|racial|discrimination|gender|women|women[’']s|girls|LGBTQ?|transgender|trans|gay|same-sex|marriages?|birth rates?|population|ageing|aging|census|childcare|teenagers?|teens|civil rights|human rights|free speech|press freedom|journalists?|Indigenous|Aboriginal|First Nations|slavery|reparations|disab(?:led|ility)|elderly|loneliness",
    ),
    weak: words("famil(?:y|ies)|children|child|youth|young people|communit(?:y|ies)|women|parents?"),
  },
  {
    id: "government",
    strong: words(
      "elections?|electoral|voters?|voting|votes?|voted|ballots?|referendums?|polls?|parliament(?:ary)?|congress(?:ional)?|senate|senators?|lawmakers?|MPs|legislat(?:ure|ures|ion|ive|ors?)|coalition|opposition|political|politics|politicians?|impeach(?:ment|ed)?|diplomacy|diplomatic|summits?|treat(?:y|ies)|embass(?:y|ies)|constitution(?:al)?|sovereignty|bilateral|candidates?|redistricting|gerrymander(?:ing|ed)?|reforms?|polic(?:y|ies)|resign(?:s|ed|ation)?|cabinet",
    ),
    weak: words(
      "presiden(?:t|ts|tial|cy)|vice[- ]president|prime ministers?|PM|premier|chancellor|ministers?|ministry|governments?|governors?|mayors?|ambassadors?|diplomats?|White House|Kremlin|Downing Street|Democrats?|Democratic|Republicans?|GOP|MAGA|Tories|Tory|Labour|Lib Dems?|Reform UK|Trump|Vance|Rubio|Putin|Orban|regime|surveillance|influence|Xi|Modi|Netanyahu|Eisenkot|Zelensky+|Zelenskiy|Macron|Merz|Burnham|Erdogan|Meloni|Carney|Albanese|Milei|Lula|bills?|laws?|independence|United Nations|UN|European Union|EU|BRICS|ASEAN|African Union|leaders?|leadership|campaign|king|queen|monarchy|minister[’']s",
    ),
  },
];

/** A desk that reads one subject only, for a headline whose words say none. */
const BY_DESK: Record<string, ConditionId> = { crime: "crime", climate: "climate", economy: "economy", humanitarian: "aid", policy: "government" };

export function sortHeadline(title: string, desks: readonly string[] = []): ConditionId {
  let best: ConditionId | null = null;
  let most = 0;
  for (const t of SORT) {
    const score = (title.match(t.strong)?.length ?? 0) + (t.weak ? (title.match(t.weak)?.length ?? 0) / 2 : 0);
    if (score > most) {
      best = t.id;
      most = score;
    }
  }
  if (best) return best;
  const desk = desks.find((d) => d in BY_DESK);
  return desk ? BY_DESK[desk] : "other";
}

/* Worked out once for each headline: the page asks for it at every pick. */
const known = new WeakMap<object, ConditionId>();
export function conditionOf(h: { title: string; topics?: readonly string[] }): ConditionId {
  let c = known.get(h);
  if (!c) known.set(h, (c = sortHeadline(h.title, h.topics)));
  return c;
}
