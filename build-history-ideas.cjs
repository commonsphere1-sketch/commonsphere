/**
 * Puts the ideologies on the History page's line, as asked: the political theories, forms of government, philosophies and
 * doctrines of the World Leaders page's section of them (src/data/politicalTheories.ts, compassMoreIdeas.ts), each at the time its record gives.
 *
 * Run after build-history-pins.cjs, which writes the files of static/history afresh; it can be run again by itself.
 *
 * Which are here: those whose own article dates them, or whose Wikidata record does - under half of them. An idea without a
 * dated beginning is not on the line; none is reckoned.
 *
 * How each is dated: DATED, below, was read and written by hand. For each idea it holds the date; what the date is of - its
 * founding, a speech, a word's first use - which the page says under the account; and the words of the article's opening it
 * rests on. The opening is read again at each run, and an idea whose words are no longer in it is left out and named. So is
 * a country where the opening does not name it.
 *
 * Where only a century, a decade or a part of one is given, the pin stands at the middle of it, as the line's other events do.
 * Where Wikidata's record gives another year, one or two apart, the page says so; where they are further apart the idea is
 * left out (the Calvo Doctrine: 1868 and 1889), as the line's other events are.
 *
 * Those that are on the line already as events (Fascism, Carlism in Spain, Mercantilism) stay as they are told there, and
 * are listed with the ideologies.
 */
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "static/history");
const INDEX = path.join(__dirname, "src/data/historyIndex.ts");
const UA = { "User-Agent": "CommonSphere-build/1.0 (https://commonsphere.vercel.app)" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A year before Christ, as the files count: 0 is 1 BC. */
const bc = (n) => 1 - n;

/**
 * [name, the year it stands at, its date in words, what the date is of, the opening's words, { e: the year it ended, in: the
 * places and the word of the opening that names each, o: what Wikidata gives, wd: the date is Wikidata's own }]
 */
const DATED = [
  // ── Doctrines ──
  ["Brezhnev Doctrine", 1968, "26 September 1968", "its first setting out, in Pravda", "in a September 26, 1968 Pravda article", { in: { RU: "Soviet" } }],
  ["Drago Doctrine", 1902, "1902", "its announcement", "was announced in 1902 by Argentine", { in: { AR: "Argentine" } }],
  ["Fukuda Doctrine", 1977, "1977", "the speech it rests on", "based on a 1977 speech", { in: { JP: "Japanese" } }],
  ["Hallstein Doctrine", 1955, "1955 to 1970", "the years it was in force", "from 1955 to 1970", { e: 1970, in: { DE: "West Germany" } }],
  ["Lebensraum", 1895, "1890s to 1940s", "the years its policies were common to German politics", "common to German politics from the 1890s to the 1940s", { e: 1945, in: { DE: "German" } }],
  ["Monroe Doctrine", 1823, "2 December 1823", "the address that first set it out", "first articulated the doctrine on December 2, 1823", { in: { US: "United States" } }],
  ["Open Door Policy", 1899, "6 September 1899", "the note that set it out", "dated September 6, 1899", { in: { US: "United States", CN: "China" } }],
  ["Responsibility to protect", 2005, "2005", "its endorsement by the United Nations' General Assembly", "at the 2005 World Summit", {}],
  ["Roosevelt Corollary", 1904, "1904", "the address that set it out", "in his 1904 State of the Union Address", { in: { US: "United States" } }],
  ["Stimson Doctrine", 1932, "7 January 1932", "the note that set it out", "in a note of January 7, 1932", { in: { US: "United States", JP: "Japan", CN: "China" } }],
  ["Truman Doctrine", 1947, "12 March 1947", "the speech that announced it", "on March 12, 1947", { in: { US: "U.S. foreign policy", GR: "Greece", TR: "Turkey" } }],
  ["Zhdanov Doctrine", 1946, "1946", "its making", "in 1946", { in: { RU: "Soviet" }, o: 1947 }],
  ["Mutually assured destruction", 1962, "1962", "the term's coining", "Hudson Institute in 1962", {}],
  ["Real bills doctrine", 1705, "1705", "the book that first gave its idea", "(1705) originated the basic idea", {}],

  // ── Ways of governing ──
  ["Cloistered rule", 1086, "1086", "its beginning, under Emperor Shirakawa", "put in place by Emperor Shirakawa in 1086", { in: { JP: "Japan" } }],
  ["Deliberative democracy", 1980, "1980", "the term's coining", "in his 1980 work", {}],
  ["Feudalism", 850, "9th century to 15th century", "the centuries it flourished", "from the 9th to 15th centuries", { e: 1450, in: { europe: "medieval Europe" } }],
  ["Meritocracy", 1956, "1956", "the word's first known use; the idea is older", "in the journal Socialist Commentary in 1956", {}],
  ["Panchayati raj", 250, "about 250", "its first mentions", "dating back to around 250 CE", { in: { IN: "Ind" } }],
  ["Polysynody", 1715, "1715 to 1718", "the years it was in use", "between 1715 and 1718", { e: 1718, in: { FR: "France" } }],
  ["Ritsuryō", 645, "645", "the Taika reforms, the first signs of it", "In 645, the Taika reforms were the first signs", { in: { JP: "Japan" } }],
  ["Tanistry", 350, "by the 4th century", "the time by which it was established", "established in Ireland by the 4th century", { in: { IE: "Ireland" } }],

  // ── Philosophies: the ancient world ──
  ["Pre-Socratic philosophy", bc(550), "6th century BC", "its beginning", "began in the 6th century BC", { in: { GR: "Greek" } }],
  ["Ionian school (philosophy)", bc(550), "6th century BC", "its time", "in Ionia in the 6th century BC", {}],
  ["Pythagoreanism", bc(530), "about 530 BC", "its first community, at Croton", "circa 530 BC", { in: { IT: "Italy" } }],
  ["Confucianism", bc(500), "about 500 BC", "its founding by Confucius", "(c. 500 BCE)", { in: { CN: "China" } }],
  ["Hundred Schools of Thought", bc(500), "about 500 BC to 221 BC", "the years they flourished", "(c. 500 – 221 BC)", { e: bc(221), in: { CN: "Chin" } }],
  ["Eleatics", bc(450), "5th century BC", "its time", "in the 5th century BC centered", { in: { IT: "Italy" } }],
  ["Sophistic movement", bc(450), "5th century BC to 4th century BC", "its time", "in the fifth and fourth centuries BC", { e: bc(350), in: { GR: "ancient Greece" } }],
  ["Democracy", bc(450), "5th century BC", "the word's first appearance", "in the 5th century BC in Greek city-states", { in: { GR: "Greek" } }],
  ["Taoism", bc(450), "about 450 BC to 300 BC", "the years the core of its thought took form", "(c. 450 – c. 300 BCE)", { e: bc(300), in: { CN: "Chin" } }],
  ["Cynicism (philosophy)", bc(415), "late 5th century BC", "the first philosopher to set out its themes", "in the late 400s BC", {}],
  ["Megarian school", bc(350), "4th century BC", "its time", "flourished in the 4th century BC", {}],
  ["Cyrenaics", bc(350), "4th century BC", "its founding", "founded in the 4th century BCE", { in: { GR: "Greek" } }],
  ["Legalism (Chinese philosophy)", bc(350), "4th century BC", "its first adoption by a state, Qin", "in the 4th century BCE", { in: { CN: "Chin" } }],
  ["Peripatetic school", bc(335), "335 BC", "its founding by Aristotle", "founded in 335 BC by Aristotle", { in: { GR: "Athens" } }],
  ["Epicureanism", bc(307), "307 BC", "its founding", "founded in 307 BC", { in: { GR: "Greek" }, o: "306 BC" }],
  ["Stoicism", bc(300), "about 300 BC", "its founding by Zeno of Citium", "around 300 BCE", { in: { GR: "Athens" } }],
  ["Academic skepticism", bc(266), "about 266 BC to 90 BC", "the years it was the Academy's philosophy", "from around 266 BC", { e: bc(90) }],
  ["Middle Platonism", bc(90), "about 90 BC", "its beginning", "from about 90 BC", {}],
  ["Pyrrhonism", bc(50), "1st century BC", "its founding by Aenesidemus", "in the first century BC", {}],
  ["Neopythagoreanism", bc(50), "1st century BC", "its beginning", "in the 1st century BC", {}],
  ["Gnosticism", 150, "2nd century", "the time it was fully developed", "by the mid-second century", {}],
  ["Xuanxue", 222, "222 to 589", "the dynasties it is from", "(222-589)", { e: 589, in: { CN: "Chin" } }],
  ["Neoplatonism", 250, "3rd century", "its beginning", "emerged in the 3rd century AD", {}],

  // ── Philosophies: 500 to 1700 ──
  ["Medieval philosophy", 750, "8th century", "its beginning, in Baghdad", "began in Baghdad, in the middle of the 8th century", { in: { IQ: "Baghdad" } }],
  ["Scholasticism", 1100, "about 1100 to 1700", "the years it was the main education in Europe", "from about 1100 to 1700", { e: 1700, in: { europe: "Europe" } }],
  ["Averroism", 1250, "13th century", "its time", "13th-century Latin Christian scholasticism", {}],
  ["Dvaita Vedanta", 1250, "13th century", "its founding by Madhvacharya", "founded by the 13th-century Indian", { in: { IN: "Indian" } }],
  ["Navya-Nyāya", 1250, "13th century", "its founding by Gaṅgeśa", "founded in the 13th century by the philosopher", { in: { IN: "Indian" } }],
  ["Neo-Confucianism", 1250, "13th century to 19th century", "the centuries it dominated Chinese philosophy", "from the 13th through the 19th century", { e: 1850, in: { CN: "Chin" } }],
  ["Modistae", 1250, "13th century to 14th century", "its time", "in the 13th and 14th centuries", { e: 1350, in: { FR: "France", DE: "Germany", GB: "England", DK: "Denmark" } }],
  ["Renaissance philosophy", 1400, "about 1400 to 1600", "its time", "from 1400 to 1600", { e: 1600, in: { europe: "Europe" } }],
  ["Second scholasticism", 1550, "16th century to 17th century", "its time", "in the 16th and 17th centuries", { e: 1650 }],
  ["Neostoicism", 1585, "late 16th century", "its beginning", "arose in the late 16th century", {}],
  ["Cambridge Platonists", 1650, "17th century", "its time", "during the 17th century", { in: { GB: "University of Cambridge" } }],
  ["Cartesianism", 1650, "17th century", "the system of Descartes and those after", "other seventeenth century thinkers", {}],
  ["Pansophism", 1650, "mid-17th century", "its proposal by Comenius", "in the mid-1600s", {}],
  ["Hylozoism", 1678, "1678", "the word's coining; the idea is older", "in 1678", {}],

  // ── Philosophies: 1700 to 1900 ──
  ["Best of all possible worlds", 1710, "1710", "the phrase's coining, by Leibniz", "in his 1710 work", {}],
  ["Theodicy", 1710, "1710", "the word's coining, by Leibniz", "(1710)", {}],
  ["Aesthetics", 1750, "18th century", "its becoming a field of its own", "distinct field of inquiry in the 18th century", {}],
  ["Bundle theory", 1750, "18th century", "its making by David Hume", "by the 18th century Scottish philosopher David Hume", {}],
  ["Philosophes", 1750, "18th century", "their time", "18th-century European Enlightenment", { in: { europe: "European" } }],
  ["Scottish common sense realism", 1750, "18th century", "its beginning", "18th-century Scottish Enlightenment", { in: { GB: "Scottish" } }],
  ["Critical philosophy", 1781, "1781 to 1790", "the publication of its three texts", "published between 1781 and 1790", { e: 1790 }],
  ["Transcendental idealism", 1781, "1781", "the book that set it out", "Critique of Pure Reason (1781)", {}],
  ["Historicism", 1785, "late 18th century", "the term's first use", "introduced in the late eighteenth century", {}],
  ["German idealism", 1785, "late 18th century", "its beginning", "in Germany in the late 18th and early 19th centuries", { in: { DE: "Germany" } }],
  ["Jena Romanticism", 1798, "1798 to 1803", "the years of its circle", "from 1798 to 1803", { e: 1803, in: { DE: "German" } }],
  ["Nihilism", 1750, "18th century to 19th century", "its emergence", "emerging in the 18th and 19th centuries", { e: 1850, in: { DE: "Germany", RU: "Russia" } }],
  ["Personalism", 1799, "1799", "the term's first use in print", "in print in 1799", {}],
  ["Positivism", 1815, "early 19th century", "its first setting out, by Auguste Comte", "first articulated in the early 19th century", {}],
  ["Irrationalism", 1815, "early 19th century", "its beginning", "emerged in the early 19th century", {}],
  ["Transcendentalism", 1828, "late 1820s", "its beginning", "developed in the late 1820s and 1830s", { in: { US: "United States" } }],
  ["Panentheism", 1828, "1828", "the term's coining", "in 1828", {}],
  ["Existentialism", 1850, "19th century to 20th century", "the philosophers it is associated with", "19th- and 20th-century European philosophers", { e: 1950, in: { europe: "European" } }],
  ["Darwinism", 1860, "April 1860", "the term's coining, by Thomas Henry Huxley", "in April 1860", {}],
  ["Neo-scholasticism", 1875, "later 19th century", "its beginning", "second half of the 19th century", {}],
  ["Pragmatism", 1875, "1870s", "its beginning", "began in the United States in the 1870s", { in: { US: "United States" } }],
  ["Fallibilism", 1885, "late 19th century", "the term's coining", "coined in the late 19th century", {}],
  ["Lebensphilosophie", 1885, "late 19th century", "its beginning", "in the late 19th and early 20th centuries", {}],
  ["Formalism (philosophy of mathematics)", 1885, "late 19th century", "its beginning", "during the late nineteenth and early twentieth centuries", {}],
  ["Lwów–Warsaw school", 1895, "1895", "its founding by Kazimierz Twardowski", "in 1895 in Lwów", { in: { UA: "Ukraine" } }],

  // ── Philosophies: since 1900 ──
  ["Analytic philosophy", 1900, "about 1900", "its spread", "around the turn of the twentieth century", {}],
  ["Behaviorism", 1905, "early 1900s", "its beginning", "emerged in the early 1900s", {}],
  ["Doctrine of internal relations", 1905, "early 1900s", "the term's use", "in the early 1900s", { in: { GB: "British" } }],
  ["Logical atomism", 1911, "March 1911", "its naming, by Bertrand Russell", "coined in March 1911 by Russell", {}],
  ["Kyoto School", 1913, "about 1913", "its beginning", "Beginning roughly in 1913", { in: { JP: "Japan" }, o: 1914 }],
  ["Phenomenology (philosophy)", 1915, "early 20th century", "its time", "associated with the early 20th century", {}],
  ["Linguistic turn", 1915, "early 20th century", "its time", "during the early 20th century", {}],
  ["Frankfurt School", 1923, "3 February 1923", "the founding of its institute", "founded on February 3, 1923", { in: { DE: "Frankfurt am Main" } }],
  ["Vienna Circle", 1924, "1924 to 1936", "the years it met", "from 1924 to 1936", { e: 1936, in: { AT: "University of Vienna" } }],
  ["Verificationism", 1925, "1920s to 1930s", "its beginning", "of the 1920s and 1930s", { e: 1935 }],
  ["Religious Science", 1926, "1926", "its founding by Ernest Holmes", "in 1926 by Ernest Holmes", { o: 1927 }],
  ["Logical positivism", 1928, "late 1920s", "its beginning", "emerged in the late 1920s", {}],
  ["Critical rationalism", 1945, "1945", "the term's first use, by Karl Popper", "(1945)", {}],
  ["Continental philosophy", 1950, "20th century", "the time it came first to prominence", "first prominent in 20th-century continental Europe", { in: { europe: "Europe" } }],
  ["Anomalous monism", 1970, "1970", "its proposal by Donald Davidson", "in his 1970 paper", {}],
  ["Critical race theory", 1975, "1970s to 1980s", "its beginning", "in the 1970s and 1980s", { e: 1985, in: { US: "United States" } }],
  ["Feminist aesthetics", 1975, "1970s", "its beginning", "first emerged in the 1970s", {}],
  ["Postmodern philosophy", 1975, "later 20th century", "its beginning", "in the second half of the 20th century", {}],
  ["Analytical Marxism", 1978, "late 1970s", "its beginning", "emerged in the late 1970s", {}],
  ["Capability approach", 1985, "1980s", "its beginning", "conceived in the 1980s", {}],
  ["Ethics of care", 1985, "1980s", "its beginning", "since the 1980s", {}],
  ["Neurophilosophy", 1986, "1986", "the term's coining, by Patricia Churchland", "published in 1986", {}],
  ["Epistemic injustice", 1998, "1998", "the term's coining, by Miranda Fricker", "in 1998", {}],
  ["New Atheism", 2004, "2004 to 2007", "the books that made its name", "between 2004 and 2007", { e: 2007 }],

  // ── Political ideologies ──
  ["Capitalism", 1550, "16th century to 18th century", "the emergence of its modern form", "between the 16th and 18th centuries", { e: 1750, in: { GB: "England" } }],
  ["Plutocracy", 1631, "1631", "the word's first known use in English", "dates from 1631", {}],
  ["Liberalism", 1688, "1688 to 1789", "the three revolutions its philosophy justified", "Glorious Revolution of 1688", { e: 1789, in: { GB: "British", US: "American Revolution", FR: "French Revolution" } }],
  ["Classical liberalism", 1715, "early 18th century", "its beginning", "developed in the early 18th century", {}],
  ["Enlightened absolutism", 1750, "18th century to early 19th century", "its time", "during the 18th and early 19th centuries", { e: 1815, in: { europe: "European" } }],
  ["Laissez-faire", 1750, "mid-18th century", "its emergence", "emerged in the mid-18th century", {}],
  ["Traditionalist conservatism", 1750, "18th century", "its first forms", "arose in Europe during the 18th century", { in: { europe: "Europe" } }],
  ["Socialism", 1775, "later 18th century", "the movements it came from", "mid-to-late 18th century", {}],
  ["Classical radicalism", 1785, "late 18th century to early 20th century", "its time", "between the late 18th and early 20th century", { e: 1915 }],
  ["Feminism", 1785, "late 18th century", "its beginning", "Originating in late 18th-century Europe", { in: { europe: "Europe" } }],
  ["Bonapartism", 1814, "1814", "its emergence", "emerged in 1814", { in: { FR: "France" } }],
  ["Conservatism", 1818, "1818", "the word's first use in politics", "originated in 1818", {}],
  ["Saint-Simonianism", 1825, "earlier 19th century", "its time", "first half of the 19th century", { in: { FR: "French" } }],
  ["Carlism", 1830, "1830", "its beginning, in Wikidata's record", "early 19th-century dispute", { wd: true, in: { ES: "Spain" } }],
  ["Yugoslavism", 1835, "1830s", "the movement it has its roots in", "in the 1830s Illyrian movement", { in: { HR: "Croatia" } }],
  ["Christian socialism", 1850, "19th century", "its becoming a movement", "beginning in the 19th century", { in: { GB: "United Kingdom" } }],
  ["Communism", 1850, "19th century", "the emergence of its modern form", "in 19th-century Europe", { in: { europe: "Europe" } }],
  ["Marxism", 1850, "19th century", "the works it comes from", "works of 19th-century German philosophers", { in: { DE: "German" } }],
  ["Social democracy", 1850, "19th century", "the labour movement it comes from", "19th-century labour movement", {}],
  ["Democratic socialism", 1850, "19th century", "the thinkers it is traced to", "19th-century socialist thinkers across Europe", { in: { europe: "Europe" } }],
  ["Green anarchism", 1850, "19th century", "its first setting out", "first formulated during the 19th century", {}],
  ["Integral nationalism", 1850, "19th century", "its beginning", "originated in 19th-century France", { in: { FR: "France" } }],
  ["Integralism", 1850, "19th century to early 20th century", "its emergence", "during the 19th and early 20th century polemics", { e: 1915, in: { FR: "France" } }],
  ["Liberal feminism", 1850, "19th century", "the movement it has its roots in", "in 19th century first-wave feminism", {}],
  ["Turanism", 1850, "19th century", "its emergence", "emerged in the 19th century", {}],
  ["Voluntaryism", 1850, "19th century", "the term's coining", "Auberon Herbert in the 19th century", {}],
  ["Corporatism", 1855, "1850s", "its beginning", "developed during the 1850s", {}],
  ["Sonnō jōi", 1855, "1850s to 1860s", "its time", "in the 1850s and 1860s", { e: 1865, in: { JP: "Japan" } }],
  ["Phyletism", 1872, "1872", "its condemnation by a council", "Council of Constantinople of 1872", {}],
  ["Anarchism", 1875, "later 19th century to early 20th century", "the time its movement flourished", "latter half of the 19th and the first decades of the 20th century", { e: 1915 }],
  ["Macedonian nationalism", 1875, "later 19th century", "its first forming", "second half of the 19th century", { in: { MK: "Macedonia" } }],
  ["Syndicalism", 1875, "1870s", "its first unions", "emerged in Spain and North America in the 1870s", { in: { ES: "Spain" } }],
  ["Distributism", 1885, "late 19th century", "its beginning", "developed in the late 19th and early 20th centuries", {}],
  ["Pan-Arabism", 1885, "late 19th century", "its beginning", "originated in the late 19th century", {}],
  ["Pan-Turkism", 1885, "1880s", "its emergence", "emerged during the 1880s", { in: { TR: "Turkey", AZ: "Azerbaijan", RU: "Russia" } }],
  ["Populism", 1885, "late 19th century", "the term's first use", "developed in the late 19th century", {}],
  ["Zionism", 1885, "late 19th century", "its emergence", "emerged in the late 19th century", { in: { europe: "Europe", IL: "State of Israel", PS: "Palestine" } }],
  ["Pan-Islamism", 1888, "late 19th century", "its promotion in the Ottoman Empire", "during the last quarter of the 19th century", { in: { TR: "Ottoman Empire" } }],
  ["New liberalism (ideology)", 1895, "end of the 19th century", "its emergence", "at the end of the 19th century", { in: { GB: "England" } }],
  ["Three Principles of the People", 1905, "1905", "their first setting out, by Sun Yat-sen", "first set forth the Principles in 1905", { in: { CN: "China" } }],
  ["New Nationalism (Theodore Roosevelt)", 1910, "31 August 1910", "the speech that proposed it", "on August 31, 1910", { in: { US: "United States", "US-KS": "Osawatomie, Kansas" } }],
  ["Guild socialism", 1912, "early 20th century", "the time of its most influence", "first quarter of the 20th century", { in: { GB: "United Kingdom" } }],
  ["Left communism", 1914, "1914 to 1918", "the First World War, when it emerged", "in Europe during the First World War", { e: 1918, in: { europe: "Europe" } }],
  ["Neoliberalism", 1915, "early 20th century", "its beginning", "classical liberalism in the early 20th century", {}],
  ["Leninism", 1917, "1917", "the revolution after which it prevailed in Russia", "October Revolution (1917)", { in: { RU: "Russia" } }],
  ["Nazism", 1919, "1919", "the founding of its party's forerunner", "German Workers' Party, was founded in 1919", { in: { DE: "Germany" } }],
  ["Anarcho-syndicalism", 1922, "1922", "the founding of its International", "(IWA) in 1922", {}],
  ["Totalitarianism", 1922, "early 1920s", "the word's first use", "first used in the early 1920s", { in: { IT: "Italian" } }],
  ["Hindutva", 1923, "1923", "its setting out by V. D. Savarkar", "in Essentials of Hindutva in 1923", { in: { IN: "Bharatiya Janata Party" } }],
  ["Marxism–Leninism", 1924, "1924", "Lenin's death, after which it became a movement", "After Lenin's death in 1924", { in: { RU: "Soviet Union" } }],
  ["Clerical fascism", 1925, "1920s", "the term's coining", "coined in 1920s Italy", { in: { IT: "Italy" } }],
  ["Council communism", 1925, "1920s", "its emergence", "emerged in the 1920s", { in: { DE: "Germany", NL: "Netherlands" } }],
  ["Market socialism", 1925, "1920s", "the term's first use", "only emerged in the 1920s", {}],
  ["Social credit", 1925, "1920s to 1930s", "its making by C. H. Douglas", "developed in the 1920s and 1930s", { e: 1935 }],
  ["Stalinism", 1927, "1927 to 1953", "the years it was in force", "from 1927 to 1953", { e: 1953, in: { RU: "Soviet Union" } }],
  ["Open society", 1932, "1932", "the term's coining, by Henri Bergson", "in 1932", {}],
  ["Keynesian economics", 1936, "1936", "the book it comes from", "in his 1936 book", {}],
  ["Trotskyism", 1938, "1938", "the founding of its Fourth International", "in the French Third Republic in 1938", { in: { FR: "French" } }],
  ["Objectivism", 1943, "1943", "the novel that first told it", "(1943)", {}],
  ["Peronism", 1946, "1946", "Juan Perón's election as president", "elected president of Argentina in 1946", { in: { AR: "Argentina" } }],
  ["Social market economy", 1949, "1949", "its first adoption", "Konrad Adenauer in 1949", { in: { DE: "West Germany" } }],
  ["Neo-Marxism", 1950, "20th century", "its beginning", "originated from 20th-century approaches", {}],
  ["Pan-Africanism", 1950, "20th century", "its emergence as a movement", "in the twentieth century that Pan-Africanism emerged", { in: { africa: "Africa" } }],
  ["Ordoliberalism", 1950, "1950", "the term's coining", "coined in 1950", { in: { DE: "German" } }],
  ["Maoism", 1951, "1951", "the English word's coining", "coined in 1951", { in: { CN: "Chin" } }],
  ["Ujamaa", 1961, "1961", "the independence after which it was Tanzania's policy", "in 1961", { in: { TZ: "Tanzania" } }],
  ["Socialist feminism", 1965, "1960s to 1970s", "its rise", "rose in the 1960s and 1970s", { e: 1975 }],
  ["Dominion theology", 1975, "1970s", "most of its movements' beginning", "arose in the 1970s", {}],
  ["Eurocommunism", 1975, "1970s to 1980s", "its time", "in the 1970s and 1980s", { e: 1985, in: { europe: "Western European" } }],
  ["Green politics", 1975, "1970s", "its beginning", "in the 1970s", {}],
  ["Juche", 1975, "1970s", "its being declared an ideology of its own", "a distinct ideology in the 1970s", { in: { KP: "North Korea" } }],
  ["Monetarism", 1975, "1970s", "its coming to prominence", "gained prominence in the 1970s", {}],
  ["Neoconservatism", 1975, "1970s", "its beginning", "in the United States during the 1970s", { in: { US: "United States" } }],
  ["Christian right", 1978, "late 1970s", "its becoming a dominant feature of conservatism", "from the late 1970s", { in: { US: "U.S." } }],
  ["Hoxhaism", 1978, "late 1970s", "its beginning", "developed in the late 1970s", { in: { AL: "Albania" } }],
  ["Thatcherism", 1979, "1979 to 1990", "the years of Margaret Thatcher's government", "from the 1979 general election to her resignation", { e: 1990, in: { GB: "British" } }],
  ["Geolibertarianism", 1981, "1981", "the term's coining, by Fred Foldvary", "in 1981", {}],
  ["Third Way", 1985, "1980s", "the thinking it came from", "progressive movements in the 1980s", {}],
  ["Chavismo", 1999, "1999", "its beginning, in Wikidata's record", "Hugo Chávez", { wd: true, in: { VE: "Venezuela" } }],
  ["Alt-right", 2008, "late 2000s", "its beginning", "in the United States during the late 2000s", { in: { US: "United States" } }],
  ["Dark Enlightenment", 2008, "late 2000s", "its beginning", "in the late 2000s", {}],
];

/** The continent whose file each place is told in as well. */
const CONTINENT = {
  US: "north-america", "US-KS": "north-america",
  AR: "south-america", VE: "south-america",
  TZ: "africa",
  JP: "asia", CN: "asia", IN: "asia", KP: "asia", IQ: "asia", IL: "asia", PS: "asia", AZ: "asia", TR: "asia",
  RU: "europe", DE: "europe", GR: "europe", FR: "europe", IE: "europe", IT: "europe", GB: "europe", DK: "europe", UA: "europe", AT: "europe", ES: "europe", HR: "europe", MK: "europe", NL: "europe", AL: "europe",
};
const STRETCHES = [-Infinity, -2999, -999, 1, 500, 1000, 1500, 1700, 1800, 1850, 1900, 1945, 1990];

const plain = (s) => s.replace(/\s+/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
const isWiki = (u) => /en\.wikipedia\.org\/wiki\//.test(u);
const titleOf = (u) => decodeURIComponent(u.split("/wiki/")[1]).replace(/_/g, " ");
const wikiOf = (x) => x.sources.find((s) => isWiki(s.url)).url;
const wikiKey = (l) => {
  const w = l.find((x) => isWiki(x[1]));
  return w ? titleOf(w[1]).toLowerCase() : "";
};
const label = (l) => (/Britannica/.test(l) ? "Britannica" : /^Wikipedia/.test(l) ? "Wikipedia" : /^Wikidata/.test(l) ? "Wikidata" : l);

/** The opening sentences, of the length the line's other accounts have; without the ways a word is said or written in other letters. */
function account(said) {
  const s = said
    .replace(/\s*\((?=[^()]*(?:[^\x00-\u024f\u2010-\u201f]|romanized|pronunciation|IPA|\bFASH\b))[^()]*\)/g, "")
    .replace(/\s*\([\s,;]*\)/g, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  let out = "";
  for (const one of s.split(/(?<=[.!?]["')]?)\s+(?=[A-Z"“])/)) {
    if (out && out.length + one.length > 400) break;
    out = out ? `${out} ${one}` : one;
    if (out.length > 260) break;
  }
  return out;
}

const get = async (url) => {
  for (let n = 0; ; n++) {
    const r = await fetch(url, { headers: UA });
    const j = r.ok ? await r.json() : null;
    if (j && !j.error) return j;
    if (n > 3) throw new Error(`${r.status} ${JSON.stringify(j?.error ?? "").slice(0, 120)} ${url.slice(0, 90)}`);
    await wait(3000 * (n + 1));
  }
};

/** The same dates by the idea's name, for the World Leaders page's section of the ideas (src/lib/ideas.ts): [the year it stands at, its date in words, what the date is of]. Read off the world's line; `--began` does this alone. */
function began(ideas) {
  const pins = JSON.parse(fs.readFileSync(path.join(OUT, "world.json"), "utf8")).filter((p) => p.k === "ideas");
  const at = new Map(pins.map((p) => [wikiKey(p.l), p]));
  const out = {};
  for (const idea of ideas) {
    const p = at.get(titleOf(wikiOf(idea)).toLowerCase());
    if (p) out[idea.name] = [p.y, p.w, p.o ?? ""];
  }
  fs.mkdirSync(path.join(__dirname, "static/ideas"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "static/ideas/began.json"), JSON.stringify(out));
  console.log(`static/ideas/began.json: ${Object.keys(out).length} ideas`);
}

(async () => {
  const ideas = fs.readFileSync(path.join(__dirname, "src/data/politicalTheories.ts"), "utf8").split("\n").filter((l) => l.startsWith('  {"kind"')).map((l) => JSON.parse(l.replace(/,\s*$/, "")));
  const text = fs.readFileSync(path.join(__dirname, "src/data/compassMoreIdeas.ts"), "utf8");
  ideas.push(...JSON.parse(text.slice(text.indexOf("= [") + 2).trim().replace(/;\s*$/, "").replace(/,(\s*[\]}])/g, "$1")));
  if (process.argv.includes("--began")) return began(ideas);
  const byName = new Map(ideas.map((x) => [x.name, x]));

  const unknown = DATED.filter((d) => !byName.has(d[0]));
  if (unknown.length) throw new Error(`not among the ideas: ${unknown.map((d) => d[0]).join(", ")}`);

  // The openings, and in how many languages each has an article.
  const titles = DATED.map((d) => titleOf(wikiOf(byName.get(d[0]))));
  const opening = new Map();
  const tongues = new Map();
  for (let i = 0; i < titles.length; i += 20) {
    const some = titles.slice(i, i + 20);
    const j = await get(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops&ppprop=wikibase_item&exintro=1&explaintext=1&exlimit=20&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(some.join("|"))}`);
    const to = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((r) => [r.from, r.to]));
    const page = new Map(j.query.pages.map((p) => [p.title, p]));
    const ids = j.query.pages.map((p) => p.pageprops?.wikibase_item).filter(Boolean);
    const w = await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks&format=json&ids=${ids.join("|")}`);
    for (const t of some) {
      let at = t;
      for (let k = 0; k < 4 && !page.has(at) && to.has(at); k++) at = to.get(at);
      const p = page.get(at);
      opening.set(t, p?.extract ?? "");
      tongues.set(t, Object.keys(w.entities?.[p?.pageprops?.wikibase_item]?.sitelinks ?? {}).filter((s) => /^[a-z_]+wiki$/.test(s) && !/^(commons|species|meta)/.test(s)).length);
    }
    await wait(400);
  }

  // Each idea's event, and where it is told.
  const told = [];
  const dropped = [];
  DATED.forEach(([name, y, w, of, words, more], i) => {
    const idea = byName.get(name);
    const read = plain(`${opening.get(titles[i])} ${idea.said} ${(idea.origin?.where ?? []).join(" ")}`);
    if (!read.includes(plain(words))) return dropped.push(`${name}: the opening no longer says "${words}"`);
    const theirs = idea.origin?.when;
    if (more.wd && String(theirs) !== w) return dropped.push(`${name}: Wikidata's record gives ${theirs ?? "no year"}, not ${w}`);
    // A year Wikidata gives that is not this one is told, or the idea is left out.
    const their = theirs && (/BC/.test(theirs) ? bc(parseInt(theirs, 10)) : parseInt(theirs, 10));
    if (theirs && !more.wd && !more.o && !(their >= y - 10 && their <= (more.e ?? y) + 10 && (/s$|century|s to /.test(w) || their === y))) return dropped.push(`${name}: Wikidata's record gives ${theirs}, and ${w} is given here`);
    const places = new Set(["world"]);
    for (const [key, word] of Object.entries(more.in ?? {})) {
      if (!read.includes(plain(word))) {
        dropped.push(`${name} in ${key}: the opening does not say "${word}"`);
        continue;
      }
      places.add(key);
      if (CONTINENT[key]) places.add(CONTINENT[key]);
    }
    const links = idea.sources.filter((s) => !/\/wiki\/Template/i.test(s.url)).map((s) => [label(s.label), s.url]);
    told.push({
      places,
      tongues: tongues.get(titles[i]),
      pin: {
        k: "ideas",
        t: name.replace(/ \((philosophy|ideology|Theodore Roosevelt|Chinese philosophy)\)$/, ""),
        y,
        w,
        ...(more.e !== undefined ? { e: more.e } : {}),
        s: idea.classed || "political ideology",
        x: account(idea.said),
        o: `${/ to /.test(w) ? "The dates are those of" : "The date is that of"} ${of}.${more.o ? ` Wikidata's record gives ${more.o}.` : ""}`,
        l: [...links.filter((l) => !/^Wiki/.test(l[0])), ...links.filter((l) => l[0] === "Wikidata"), ...links.filter((l) => l[0] === "Wikipedia")],
      },
    });
  });

  // Into the files: this script's own earlier ones are taken out first, and an idea told there already as an event is not told twice.
  const all = new Set(ideas.map((x) => titleOf(wikiOf(x)).toLowerCase()));
  const index = fs.readFileSync(INDEX, "utf8");
  const held = JSON.parse(index.slice(index.lastIndexOf("= {") + 2).trim().replace(/;\s*$/, ""));
  const wrote = {};
  let moved = 0;
  for (const key of Object.keys(held)) {
    const file = path.join(OUT, `${key}.json`);
    const pins = JSON.parse(fs.readFileSync(file, "utf8")).filter((p) => !(p.k === "ideas" && /^The dates? (is|are) (that|those)? ?of /.test(p.o ?? "")));
    for (const p of pins) {
      if (p.k !== "ideas" && p.k !== "people" && all.has(wikiKey(p.l))) {
        p.k = "ideas";
        moved++;
      }
    }
    const here = new Set(pins.map((p) => wikiKey(p.l)));
    const mine = told.filter((x) => x.places.has(key) && !here.has(wikiKey(x.pin.l)));
    // Where a place has highlights, the best known idea of each age is among them, as one of each other sort is.
    const top = new Set();
    if (pins.some((p) => p.h)) {
      STRETCHES.forEach((from, n) => {
        const best = mine.filter((x) => x.pin.y >= from && x.pin.y < (STRETCHES[n + 1] ?? Infinity)).sort((a, b) => b.tongues - a.tongues)[0];
        if (best && best.tongues >= 60) top.add(best);
      });
    }
    pins.push(...mine.map((x) => (top.has(x) ? { ...x.pin, h: 1 } : x.pin)));
    pins.sort((a, b) => a.y - b.y);
    fs.writeFileSync(file, JSON.stringify(pins));
    held[key] = [pins.length, pins[0].y];
    if (mine.length) wrote[key] = mine.length;
  }
  fs.writeFileSync(INDEX, index.slice(0, index.lastIndexOf("= {") + 2) + JSON.stringify(held) + ";\n");

  began(ideas);
  console.log(`${told.length} of ${ideas.length} ideas have a dated beginning; ${moved} told already are listed with them`);
  console.log(Object.entries(wrote).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", "));
  if (dropped.length) console.log(`left out:\n  ${dropped.join("\n  ")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
