/* The browser tab's title on each page, which is also what history, bookmarks and search results show: the page's name as
   the side menu gives it (components/SidebarNav.tsx), then the site's. The Dashboard is the site itself. Set by
   DashboardLayout whenever the path changes; a page not named here keeps the site's name alone. */
const PAGE_NAMES: Record<string, string> = {
  "/dashboard/worldview": "Worldview",
  "/dashboard/states": "US States",
  "/dashboard/countries": "Countries",
  "/dashboard/subnations": "Municipalities",
  "/dashboard/cities": "Cities",
  "/dashboard/economies": "Economies",
  "/dashboard/world-leaders": "World Leaders",
  "/dashboard/elections": "History",
  "/dashboard/policy": "Policy",
  "/dashboard/rankings": "Compare",
  "/dashboard/comparisons": "Compare",
  "/dashboard/news": "News",
  "/dashboard/notes": "My Notes",
  "/dashboard/maps": "World Maps",
  "/dashboard/indexes": "Global Indexes & Indicators",
  "/dashboard/settings": "Settings",
  "/dashboard/membership": "Membership",
  "/dashboard/legal": "Terms & Policies",
  "/dashboard/about": "About",
  "/auth/callback": "Signing in",
  "/auth/reset": "Choose a new password",
};

export function pageTitle(pathname: string): string {
  const name = PAGE_NAMES[pathname.replace(/\/+$/, "")];
  return name ? `${name} · CommonSphere` : "CommonSphere";
}

/** The id a page's description carries, for its header to point at. */
export const PAGE_ABOUT_ID = "page-about";

/* What each page holds and how it is laid out: beside the page's name, as asked, and said by a screen reader after it
   (components/PageName.tsx). The Dashboard's is for a screen reader alone: only the globe stands at its top. Each says only what is on the page, without
   counts that would go out of date; a change to what a page holds changes its line here. When the polls go live, or a paid
   plan goes on sale, the lines for those two pages change too. */
const PAGE_ABOUT: Record<string, string> = {
  "/dashboard":
    "Your own page of the site. Pick a country or a US state, turn a globe with a ray for every country, as long as its life expectancy, its GDP or another figure, see the latest headlines from everywhere, the most developed countries of every region, the US states and the largest cities, then add everything you have saved and bookmarked, or any section of any other page: a country's figures, a map, a comparison, a history or its news. The Customize button adds, moves and sizes the cards.",
  "/dashboard/worldview":
    "The world as a whole. Pick a country on the starburst globe, or any place on the map it turns into, to see its figures and current status, or read down for the world's economy, people, planet, rights, technology and security.",
  "/dashboard/states":
    "The fifty US states. National highs and lows come first, then filters by region and party, headlines, and a card for each state that opens its people, economy, politics and laws.",
  "/dashboard/countries":
    "Every country and territory on the site. International highs and lows come first, then filters by continent, headlines, and a card for each country that opens its leaders, economy, people, law and divisions.",
  "/dashboard/subnations":
    "The states, provinces, regions and other divisions of each country, down to their counties and towns where the records hold them. Filter by continent, then open a country to see its divisions.",
  "/dashboard/cities":
    "The cities the United Nations counts, listed by country. Filter by continent, then open a country to see its cities.",
  "/dashboard/economies":
    "World output, growth and inflation, the current status of the world economy and a currency converter, then headlines, a card for the global economy and one for each economy. A second view lists natural resources and commodities.",
  "/dashboard/world-leaders":
    "The ideologies, governments, philosophies and doctrines people are led by, then current and former leaders by country, royal families and monarchies, and alliances and international agencies, each in its own view. Leaders can be filtered by region and by ideology.",
  "/dashboard/elections":
    "The history of the world, its continents, its countries and the US states on a line of pins, from the first societies to today: their politics, leaders, ideologies and laws, rights, people, economy, science, building, culture, religion, migrations, sport, nature, wars and disasters, all together or one at a time. Below it, how each place has been governed, and every protest, revolution, war, attack, disaster and epidemic the records hold for a country.",
  "/dashboard/policy":
    "What governments spend and on what, and the laws, orders and programmes behind it, for countries and US states. Filter by policy area, search a policy by name, use the calculator to move spending from one area to another, or open a place's card.",
  "/dashboard/rankings":
    "Countries and US states side by side. Compare up to six by their figures or their systems of government, or read the full list ranked by economy, development, justice, health or infrastructure.",
  "/dashboard/comparisons": "Countries or US states side by side. Add the ones to compare, and their figures are set next to each other.",
  "/dashboard/news":
    "Headlines from established outlets, each linking to the outlet. Save a story with its bookmark, and use Customize to choose the categories you see. Read down for headlines by region, and the condition of a place as the news has it.",
  "/dashboard/notes":
    "Your own notes, and the places you follow. A note can be about a place, a person, a page or a single figure, and the list can be filtered by kind.",
  "/dashboard/maps":
    "The world region by region: swipe through the continents, take them apart and put them together, or draw out one country, state, county or town beside its neighbours. Then living conditions mapped by country, the United States by state, then counties and municipalities. The world map and the United States map have layers to choose from.",
  "/dashboard/indexes":
    "Published indexes and indicators grouped by subject, from quality of life to international position. Show the core ones, the extended ones or both.",
  "/dashboard/settings": "Your profile, Dashboard, news categories, election season, page buttons, calendar, watch list and alerts, appearance, maps, the tour of the site, and security.",
  "/dashboard/membership":
    "The plans and what each one includes. Everything the site offers today is free, and the paid plans are not on sale yet. Other views cover official analysts, students and educators, and advertising.",
  "/dashboard/legal":
    "The Terms of Use, Privacy Policy and Cookie Policy, your privacy rights, data and accuracy, and accessibility, with a link to each section.",
};

/** What the page at this address holds, in a sentence or two; nothing for a page that is not described. */
export function pageAbout(pathname: string): string | undefined {
  return PAGE_ABOUT[pathname.replace(/\/+$/, "")];
}
