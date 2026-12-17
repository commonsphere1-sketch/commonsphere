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
  "/dashboard/elections": "Polls & Elections",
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
