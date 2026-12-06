/**
 * The site's polls, as asked: questions on the world's most pressing issues - political commentary, political theory,
 * law, conflict, governance, technology and medicine - for readers to answer, on the Polls view of the Polls & Elections page.
 *
 * As the owner chose (5 Dec 2026):
 * - each is written by the site, in wording that leans neither way, on a fact, a law or an event its sources state,
 *   with those sources; nothing in a poll's context is the site's own claim;
 * - once live, voting needs an account: one vote each per poll, which the reader can change;
 * - results are the tally of the votes cast here, for the world and by the country each voter gives.
 *
 * These are drafts, for the owner to approve before any goes live. No vote is held, and none is shown.
 * The context of each was checked against its sources on 5 Dec 2026; the conflict figures are the site's own UCDP layer.
 */
import { CONFLICT_EVENTS_META, CONFLICT_SOURCES } from "./conflictEventsMeta";
import { REGIMES, REGIME_SOURCE } from "./regimes";

export type PollTopic = "commentary" | "theory" | "law" | "conflict" | "governance" | "technology" | "medicine";

/** The topics, in the bar's order. */
export const POLL_TOPICS: { id: PollTopic; label: string }[] = [
  { id: "commentary", label: "Commentary" },
  { id: "theory", label: "Political theory" },
  { id: "law", label: "Law" },
  { id: "conflict", label: "Conflict" },
  { id: "governance", label: "Governance" },
  { id: "technology", label: "Technology" },
  { id: "medicine", label: "Medicine" },
];

export type Poll = {
  id: string;
  topic: PollTopic;
  question: string;
  /** What the question rests on, as its sources state it. */
  context: string;
  /** The answers, in the order shown; "Not sure" last where it is offered. */
  options: string[];
  sources: { label: string; url: string }[];
};

const n = (v: number) => v.toLocaleString("en-US");
const month = new Date(`${CONFLICT_EVENTS_META.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const killed = CONFLICT_EVENTS_META.deaths.reduce((s, d) => s + d, 0);
// V-Dem's latest year, and its count of each regime type in it: the site's own data/regimes.ts, so the poll keeps up with it.
const regimeYear = Math.max(...Object.values(REGIMES).map((r) => r[1]));
const regimeCount = [0, 1, 2, 3].map((t) => Object.values(REGIMES).filter((r) => r[1] === regimeYear && r[0] === t).length);
const regimeTotal = regimeCount.reduce((s, c) => s + c, 0);

export const POLLS: Poll[] = [
  {
    id: "un-veto",
    topic: "governance",
    question: "Should the five permanent members of the UN Security Council keep their veto?",
    context:
      'Under Article 27 of the UN Charter, a Security Council decision on anything other than procedure needs nine votes "including the concurring votes of the permanent members": a vote against by any one of the five blocks it.',
    options: ["Keep it as it is", "Keep it, but not where mass atrocities are at stake", "Abolish it", "Not sure"],
    sources: [
      { label: "United Nations, Office of Legal Affairs — Repertory of Practice, Article 27", url: "https://legal.un.org/repertory/art27.shtml" },
      { label: "Charter of the United Nations — the Avalon Project, Yale Law School", url: "https://avalon.law.yale.edu/20th_century/unchart.asp" },
    ],
  },
  {
    id: "conflict-deaths",
    topic: "conflict",
    question: "What should the world do first to bring down the deaths in armed conflict?",
    context: `In ${month}, the latest month it has released, the Uppsala Conflict Data Program recorded ${n(killed)} people killed in ${n(CONFLICT_EVENTS_META.events)} events of organised violence: its best estimate, which it may still revise.`,
    options: ["Mediation and peace talks", "More UN peacekeeping", "Arms embargoes on the warring sides", "Sanctions on the warring sides", "Stay out of other countries' wars", "Not sure"],
    sources: [CONFLICT_SOURCES[0]],
  },
  {
    id: "compulsory-voting",
    topic: "law",
    question: "Should voting be compulsory in your country?",
    context:
      "International IDEA lists the countries whose laws provide for compulsory voting; Belgium brought it in in 1892, Argentina in 1914 and Australia in 1924. In Australia, its electoral commission says, every eligible citizen must enrol and vote in federal elections, by-elections and referendums.",
    options: ["Yes", "No", "Not sure"],
    sources: [
      { label: "International IDEA — Compulsory voting", url: "https://www.idea.int/data-tools/data/voter-turnout-database/compulsory-voting" },
      { label: "Australian Electoral Commission — Frequently asked questions", url: "https://www.aec.gov.au/FAQs/" },
    ],
  },
  {
    id: "ai-rules",
    topic: "technology",
    question: "How should governments regulate artificial intelligence?",
    context:
      "The European Union's AI Act, Regulation (EU) 2024/1689, follows what it calls a risk-based approach: rules set by the risk of each use of AI, and some uses banned outright - among them scoring people by their social behaviour, under the conditions the act sets.",
    options: ["By the risk of each use, as the EU does", "License the most powerful systems before release", "Leave it to the companies' own rules", "Not regulate it", "Not sure"],
    sources: [{ label: "EUR-Lex — Regulation (EU) 2024/1689, the Artificial Intelligence Act", url: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj" }],
  },
  {
    id: "liberty-equality",
    topic: "theory",
    question: "When liberty and equality conflict, which should a government put first?",
    context: "Political philosophers disagree on it. The Stanford Encyclopedia of Philosophy's entries on equality and on positive and negative liberty set out the positions.",
    options: ["Liberty", "Equality", "It depends on the case", "Not sure"],
    sources: [
      { label: "Stanford Encyclopedia of Philosophy — Equality", url: "https://plato.stanford.edu/entries/equality/" },
      { label: "Stanford Encyclopedia of Philosophy — Positive and Negative Liberty", url: "https://plato.stanford.edu/entries/liberty-positive-negative/" },
    ],
  },
  {
    id: "trust-news",
    topic: "commentary",
    question: "How much do you trust the news media in your country to report the news accurately and fairly?",
    context: "Gallup has reported Americans' trust in the mass media at a new low of 28%. This asks readers everywhere about their own country's news media.",
    options: ["A great deal", "A fair amount", "Not very much", "Not at all"],
    sources: [{ label: "Gallup — Media Use and Evaluation", url: "https://news.gallup.com/poll/1663/media-use-evaluation.aspx" }],
  },
  {
    id: "world-priority",
    topic: "commentary",
    question: "Which should the world's governments put first in 2027?",
    context: "The world's measures, and which of them improved or worsened over about ten years, are in the World window on the Worldview page, each with its source.",
    options: ["Ending wars", "Climate change", "The cost of living", "Health", "Artificial intelligence", "Not sure"],
    sources: [{ label: "CommonSphere — Worldview, the world's figures", url: "/dashboard/worldview" }],
  },
  // More, as asked (5 Dec 2026), each checked against its source that day.
  {
    id: "term-limits",
    topic: "governance",
    question: "Should a country's leader be limited in how many terms they can serve?",
    context: 'The United States\' Constitution limits its president: "No person shall be elected to the office of the President more than twice", in the words of its 22nd Amendment.',
    options: ["Yes, two terms at most", "Yes, but more than two", "No: leave it to the voters", "Not sure"],
    sources: [{ label: "Legal Information Institute, Cornell Law School — U.S. Constitution, 22nd Amendment", url: "https://www.law.cornell.edu/constitution/amendmentxxii" }],
  },
  {
    id: "democracy-direction",
    topic: "governance",
    question: "Is democracy in your country growing stronger or weaker?",
    context: `V-Dem's Regimes of the World, for ${regimeYear}, counts ${n(regimeCount[2] + regimeCount[3])} of ${n(regimeTotal)} countries as democracies - ${n(regimeCount[2])} electoral and ${n(regimeCount[3])} liberal - and ${n(regimeCount[0] + regimeCount[1])} as autocracies: ${n(regimeCount[1])} electoral and ${n(regimeCount[0])} closed. Each country's regime, year by year, is on the Elections view of this page.`,
    options: ["Stronger", "Weaker", "About the same", "Not sure"],
    sources: [REGIME_SOURCE],
  },
  {
    id: "paris-goal",
    topic: "governance",
    question: "Is your country doing enough to meet the Paris Agreement's goal?",
    context:
      "Article 2 of the Paris Agreement sets its aim as holding the increase in the global average temperature to well below 2 °C above pre-industrial levels, and pursuing efforts to limit it to 1.5 °C.",
    options: ["Doing enough", "Not doing enough", "Doing more than it should", "Not sure"],
    sources: [{ label: "EUR-Lex — the Paris Agreement, as published in the Official Journal of the European Union", url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:22016A1019(01)" }],
  },
  {
    id: "direct-democracy",
    topic: "theory",
    question: "Should citizens decide more laws themselves, by referendum?",
    context: "In a direct democracy citizens decide laws themselves; in a representative democracy they elect others to decide them. The Encyclopaedia Britannica has an entry on each.",
    options: ["Yes, more by referendum", "No: leave laws to elected representatives", "It depends on the law", "Not sure"],
    sources: [
      { label: "Encyclopaedia Britannica — Direct democracy", url: "https://www.britannica.com/topic/direct-democracy" },
      { label: "Encyclopaedia Britannica — Representative democracy", url: "https://www.britannica.com/topic/representative-democracy" },
    ],
  },
  {
    id: "nuclear-ban",
    topic: "conflict",
    question: "Should every country join the Treaty on the Prohibition of Nuclear Weapons?",
    context:
      "The treaty entered into force on 22 January 2021. Its parties undertake not to develop, test, produce, acquire, possess, stockpile, use or threaten to use nuclear weapons, as the UN Office for Disarmament Affairs sets out.",
    options: ["Yes", "No", "Not sure"],
    sources: [{ label: "United Nations Office for Disarmament Affairs — Treaty on the Prohibition of Nuclear Weapons", url: "https://disarmament.unoda.org/wmd/nuclear/tpnw/" }],
  },
  {
    id: "minimum-tax",
    topic: "law",
    question: "Is a minimum tax rate of 15% for the largest multinational companies right?",
    context:
      "The European Union's Directive 2022/2523 puts into law the minimum tax rate of 15% agreed by the OECD/G20 Inclusive Framework, for groups with at least €750 million a year in revenue.",
    options: ["Right as it is", "Too low", "Too high", "There should be none", "Not sure"],
    sources: [{ label: "EUR-Lex — Council Directive (EU) 2022/2523, on a global minimum level of taxation", url: "https://eur-lex.europa.eu/eli/dir/2022/2523/oj" }],
  },
  // At least three for each topic, as asked (5 Dec 2026), each checked against its source that day.
  {
    id: "children-future",
    topic: "commentary",
    question: "Will children in your country grow up better or worse off than their parents?",
    context:
      "In a report published in January 2025, the Pew Research Center found that across the countries it surveyed, a median of 57% said children in their country will grow up to be financially worse off than their parents, and a median of 34% said better off.",
    options: ["Better off", "Worse off", "About the same", "Not sure"],
    sources: [{ label: "Pew Research Center — Views of children's financial future", url: "https://www.pewresearch.org/global/2025/01/09/views-of-childrens-financial-future/" }],
  },
  {
    id: "civil-disobedience",
    topic: "theory",
    question: "Is it right to break a law you believe is unjust?",
    context:
      "Philosophers differ on whether there is a moral duty to obey the law, and on what would justify breaking it in protest. The Stanford Encyclopedia of Philosophy's entry on civil disobedience sets out the positions.",
    options: ["Yes", "Only openly and without violence", "No: change it by lawful means", "Not sure"],
    sources: [{ label: "Stanford Encyclopedia of Philosophy — Civil Disobedience", url: "https://plato.stanford.edu/entries/civil-disobedience/" }],
  },
  {
    id: "death-penalty",
    topic: "law",
    question: "Should the death penalty be abolished?",
    context:
      'The Second Optional Protocol to the International Covenant on Civil and Political Rights, adopted by UN General Assembly resolution 44/128 in 1989 and in force since 11 July 1991, says: "No one within the jurisdiction of a State Party to the present Protocol shall be executed."',
    options: ["Yes, for every crime", "Keep it only for the gravest crimes", "No", "Not sure"],
    sources: [{ label: "University of Minnesota Human Rights Library — Second Optional Protocol to the ICCPR, aiming at the abolition of the death penalty", url: "http://hrlibrary.umn.edu/instree/b5ccprp2.htm" }],
  },
  {
    id: "self-defence",
    topic: "conflict",
    question: "How should other countries help a country defending itself against an armed attack?",
    context:
      'Article 51 of the UN Charter says nothing in it shall impair "the inherent right of individual or collective self-defence if an armed attack occurs against a Member of the United Nations", until the Security Council has taken the measures needed to maintain international peace and security; measures taken in self-defence are to be reported to the Council at once.',
    options: ["Send weapons", "Send weapons and troops", "Sanction the attacker only", "Stay out", "Not sure"],
    sources: [{ label: "United Nations, Office of Legal Affairs — Repertory of Practice, Article 51", url: "https://legal.un.org/repertory/art51.shtml" }],
  },
  // Technology: more, as asked.
  {
    id: "facial-recognition",
    topic: "technology",
    question: "Should police be allowed to use live facial recognition in public places?",
    context:
      'The EU\'s AI Act bans police use of "real-time" remote biometric identification in publicly accessible spaces, except where strictly necessary to search for victims of abduction, trafficking or sexual exploitation or for missing persons; to prevent a specific, substantial and imminent threat to life or a terrorist attack; or to find a suspect of the crimes it lists that carry at least four years. Each use needs the authorisation of a judicial or independent administrative authority: beforehand or, if urgent, within 24 hours.',
    options: ["Yes", "Only in narrow cases, with approval, as the EU allows", "No, never", "Not sure"],
    sources: [{ label: "EUR-Lex — Regulation (EU) 2024/1689, the Artificial Intelligence Act, Article 5", url: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj" }],
  },
  {
    id: "data-protection",
    topic: "technology",
    question: "Is the law protecting people's personal data in your country strict enough?",
    context:
      "Under the EU's General Data Protection Regulation, breaking its basic principles or the rights it gives people can bring a fine of up to €20 million or, for a company, up to 4% of its total worldwide annual turnover, whichever is higher.",
    options: ["Not strict enough", "About right", "Too strict", "Not sure"],
    sources: [{ label: "EUR-Lex — Regulation (EU) 2016/679, the General Data Protection Regulation, Article 83", url: "https://eur-lex.europa.eu/eli/reg/2016/679/oj" }],
  },
  {
    id: "platform-rules",
    topic: "technology",
    question: "Should the largest tech platforms have to follow competition rules that smaller ones do not?",
    context:
      'The EU\'s Digital Markets Act sets obligations for "gatekeepers": companies whose core platform service is an important gateway for businesses to reach their customers. A company is presumed to be one if, among the act\'s other tests, it has an annual EU turnover of at least €7.5 billion in each of the last three years or a market value of at least €75 billion, and at least 45 million monthly active users in the EU.',
    options: ["Yes", "No: the same rules for all", "Not sure"],
    sources: [{ label: "EUR-Lex — Regulation (EU) 2022/1925, the Digital Markets Act, Articles 2 and 3", url: "https://eur-lex.europa.eu/eli/reg/2022/1925/oj" }],
  },
  {
    id: "right-to-repair",
    topic: "technology",
    question: "Should manufacturers have to repair what they sell, when the buyer asks?",
    context:
      "Under the EU's Directive 2024/1799, applied from 31 July 2026, a manufacturer must repair goods at the consumer's request where EU law sets repairability requirements for them, unless repair is impossible.",
    options: ["Yes, for all goods", "Yes, for some kinds of goods", "No", "Not sure"],
    sources: [{ label: "EUR-Lex — Directive (EU) 2024/1799, on common rules promoting the repair of goods", url: "https://eur-lex.europa.eu/eli/dir/2024/1799/oj" }],
  },
  {
    id: "platform-liability",
    topic: "technology",
    question: "Should social media companies be legally responsible for what their users post?",
    context:
      'In the United States, 47 U.S.C. § 230 says: "No provider or user of an interactive computer service shall be treated as the publisher or speaker of any information provided by another information content provider."',
    options: ["Yes, as a publisher is", "Only once told of an illegal post", "No", "Not sure"],
    sources: [{ label: "Legal Information Institute, Cornell Law School — 47 U.S. Code § 230", url: "https://www.law.cornell.edu/uscode/text/47/230" }],
  },
  {
    id: "social-media-age",
    topic: "technology",
    question: "Should children under 16 be kept off social media by law?",
    context:
      "Australia's Online Safety Amendment (Social Media Minimum Age) Act 2024 requires the providers of age-restricted social media platforms to take reasonable steps to stop Australian children under 16 from having accounts with them.",
    options: ["Yes", "No: leave it to parents", "Not sure"],
    sources: [{ label: "Federal Register of Legislation, Australia — Online Safety Amendment (Social Media Minimum Age) Act 2024", url: "https://www.legislation.gov.au/C2024A00127/latest/text" }],
  },
  {
    id: "phones-in-school",
    topic: "technology",
    question: "Should smartphones be banned in schools?",
    context:
      "UNESCO's Global Education Monitoring Report argued for technology to be used in class only when it supports learning. By the end of 2024, UNESCO says, 79 education systems (40%) had bans on smartphone use in schools in their laws or policies, up from 60 at the end of 2023.",
    options: ["Yes, for the whole school day", "Only in lessons", "No", "Not sure"],
    sources: [{ label: "UNESCO — Smartphones in school: only when they clearly support learning", url: "https://www.unesco.org/en/articles/smartphones-school-only-when-they-clearly-support-learning" }],
  },
  // Medicine, as asked.
  {
    id: "antibiotics",
    topic: "medicine",
    question: "Should antibiotics be sold only with a doctor's prescription?",
    context:
      "The World Health Organization names the misuse and overuse of antimicrobials as driving the development and spread of drug-resistant pathogens, and says bacterial antimicrobial resistance was estimated to be associated with more than 4.7 million deaths worldwide in 2021.",
    options: ["Yes", "No", "Not sure"],
    sources: [{ label: "World Health Organization — Antimicrobial resistance, fact sheet", url: "https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance" }],
  },
  {
    id: "health-funding",
    topic: "medicine",
    question: "How should health care be paid for in your country?",
    context:
      "The World Health Organization defines universal health coverage as all people having access to the full range of quality health services they need, without financial hardship. It says that in 2023 about 4.6 billion people were not fully covered, and that in 2022 2.1 billion faced financial hardship: 26% of the world's people, down from 34% in 2000.",
    options: ["Mostly by the government, from taxes", "Mostly by insurance people buy", "A mix of both", "Mostly by patients, as they use it", "Not sure"],
    sources: [{ label: "World Health Organization — Universal health coverage, fact sheet", url: "https://www.who.int/news-room/fact-sheets/detail/universal-health-coverage-(uhc)" }],
  },
  {
    id: "school-vaccines",
    topic: "medicine",
    question: "Should children have to be vaccinated to go to school?",
    context:
      "The World Health Organization says 13.5 million children missed out on any vaccination in 2025. That year 85% of children received a third dose of the vaccine against diphtheria, tetanus and pertussis, and 84% a first dose of measles vaccine.",
    options: ["Yes", "Yes, except for medical reasons", "No", "Not sure"],
    sources: [{ label: "World Health Organization — Immunization coverage, fact sheet", url: "https://www.who.int/news-room/fact-sheets/detail/immunization-coverage" }],
  },
  {
    id: "pandemic-agreement",
    topic: "medicine",
    question: "Should your country join the WHO Pandemic Agreement?",
    context:
      "The World Health Assembly adopted the WHO Pandemic Agreement by consensus on 20 May 2025: principles, approaches and tools for better international coordination in pandemic prevention, preparedness and response, including equitable and timely access to vaccines, therapeutics and diagnostics. The WHO said it would open for signature once the Assembly adopted an annex on access to pathogens and sharing their benefits, and enter into force after 60 ratifications.",
    options: ["Yes", "No", "Not sure"],
    sources: [{ label: "World Health Organization — World Health Assembly adopts historic Pandemic Agreement (20 May 2025)", url: "https://www.who.int/news/item/20-05-2025-world-health-assembly-adopts-historic-pandemic-agreement-to-make-the-world-more-equitable-and-safer-from-future-pandemics" }],
  },
  {
    id: "organ-donation",
    topic: "medicine",
    question: "Should organ donation be opt-out in your country?",
    context:
      'All four countries of the United Kingdom, and its Crown Dependencies, now have opt-out systems for organ donation, the NHS says: "deemed consent" in England and Wales, and "deemed authorisation" in Scotland.',
    options: ["Yes: a donor unless you say no", "No: a donor only if you say yes", "Not sure"],
    sources: [{ label: "NHS Blood and Transplant — Organ donation laws in the UK", url: "https://www.organdonation.nhs.uk/uk-laws/" }],
  },
];
