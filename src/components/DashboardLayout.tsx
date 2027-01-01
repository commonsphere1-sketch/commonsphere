import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { HeaderNav } from "./HeaderNav";
import { SidebarNav } from "./SidebarNav";
import { NotesPopup } from "./NotesPopup";
import { Notepad } from "./Notepad";
import { FigureNotes } from "./FigureNotes";
import { CalendarPopup } from "./CalendarPopup";
import { ElectionBroadcast } from "./ElectionBroadcast";
import { SavedBar } from "./FollowedPlaces";
import { OnboardingTutorial } from "./OnboardingTutorial";
import { pageTitle } from "../lib/pageTitle";

/** Tablet widths: where the desktop sidebar shows (768px up) but the page is not yet desktop-wide. */
const TABLET = "(max-width: 1023px)";

export function DashboardLayout() {
  /* On a tablet the full sidebar takes nearly a quarter of the width, so it
     starts as the icon rail there and opens out on a desktop. Crossing between
     the two sets it again; in between, the reader's own choice stands. */
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia(TABLET).matches);
  useEffect(() => {
    const tablet = window.matchMedia(TABLET);
    const onChange = () => setSidebarOpen(!tablet.matches);
    tablet.addEventListener("change", onChange);
    return () => tablet.removeEventListener("change", onChange);
  }, []);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  /* This layout stays mounted from page to page and the window is what
     scrolls, so without this a new page opened as far down as the last one
     had been scrolled. Only the path counts: a query change (?compare=,
     ?open=) is the same page. Back/forward (POP) is left to the browser.
     A page that scrolls itself on arrival (the maps page's ?country=) does
     so a frame later, after this. */
  const { pathname, state } = useLocation();
  /* A page that reads its address once, as it opens, is opened anew by a result of the header's search that leads to the
     page the reader is on (lib/siteSearch, opensAnew). */
  const [fresh, setFresh] = useState(0);
  const anew = (state as { fresh?: number } | null)?.fresh ?? 0;
  if (anew && anew !== fresh) setFresh(anew);
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    if (navigationType === "POP") return;
    window.scrollTo(0, 0);
  }, [pathname, fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tab's title names the page, as the side menu does.
  useEffect(() => {
    document.title = pageTitle(pathname);
  }, [pathname]);

  /* A new page is otherwise silent to a screen reader: the address changes, but the reader stays on the link it
     followed. So, from the second page on, the keyboard is taken to the new page's heading, which the reader then
     says, with the page's description after it (PageName); if the page has none, to the page itself, with its name said. A window opening with the page (?open=)
     takes the keyboard itself, so then nothing is moved. */
  const [said, setSaid] = useState("");
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    setSaid("");
    let tries = 0;
    let timer = 0;
    const land = () => {
      if (document.querySelector("[aria-modal='true']")) return;
      const main = document.getElementById("main-content");
      if (!main) return;
      const head = Array.from(main.querySelectorAll<HTMLElement>("h1")).find((h) => !h.closest(".modal-glass"));
      if (!head && ++tries < 20) {
        // A page still loading draws its heading a moment later.
        timer = window.setTimeout(land, 100);
        return;
      }
      if (head) {
        if (!head.hasAttribute("tabindex")) head.setAttribute("tabindex", "-1");
        head.style.outline = "none";
        head.focus({ preventScroll: true });
      } else {
        main.focus({ preventScroll: true });
        setSaid(pageTitle(pathname).replace(/ · CommonSphere$/, "") + " page");
      }
    };
    timer = window.setTimeout(land, 50);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return (
    <div
      className="min-h-screen bg-background text-foreground flex flex-col"
      // The side menu's width, for what is fixed to the screen beside it (the bar of followed places).
      style={{ ["--side" as string]: sidebarOpen ? "11rem" : "3.5rem" } as React.CSSProperties}
    >
      {/* The first thing a keyboard reaches: past the header and the side menu, straight to the page (WCAG 2.4.1). Unseen until focused. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-card focus:text-foreground focus:text-sm focus:font-semibold focus:font-sans focus:border focus:border-border focus:shadow-lg"
      >
        Skip to the page
      </a>
      <HeaderNav
        onMenuToggle={() => setMobileSidebarOpen((v) => !v)}
        mobileSidebarOpen={mobileSidebarOpen}
      />
      <div className="flex flex-1 pt-16">
        {/* Desktop Sidebar */}
        <aside
          data-tour="side-menu"
          className={`sidebar-bar hidden md:flex flex-col fixed left-0 top-16 bottom-0 z-30 border-r border-transparent transition-all duration-300 ease-in-out ${
            sidebarOpen ? "w-44" : "w-14"
          }`}
          style={{
            backdropFilter: "blur(24px) saturate(150%)",
          }}
        >
          <SidebarNav
            collapsed={!sidebarOpen}
            onToggle={() => setSidebarOpen((v) => !v)}
          />
          {/* An arrow half-way down the bar, on its outer edge: opens and
              closes the sidebar from wherever the page is, without scrolling
              the bar to a toggle at its head or foot - which are still there.
              Only the arrow is drawn, centred on the edge's line; the button
              around it is a larger, unseen target. */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2 z-10 w-5 h-11 bg-transparent text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 rounded"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? "Collapse the menu" : "Expand the menu"}
          >
            {sidebarOpen ? <CaretLeft size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
          </button>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
        {/* Mobile Sidebar */}
        <aside
          className={`sidebar-bar fixed left-0 top-0 bottom-0 z-50 w-64 border-r border-border/50 flex flex-col md:hidden transition-transform duration-300 ease-in-out ${
            mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          style={{
            backdropFilter: "blur(24px) saturate(150%)",
          }}
        >
          <div className="flex items-center justify-between px-4 h-16 border-b border-border">
            <span className="text-foreground font-bold text-lg font-sans">
              CommonSphere
            </span>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="text-muted-foreground hover:text-foreground transition-colors duration-150 p-2"
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>
          <SidebarNav
            collapsed={false}
            onToggle={() => setMobileSidebarOpen(false)}
            mobile
          />
        </aside>

        {/* Main Content */}
        <main
          className={`flex-1 min-h-0 min-w-0 transition-all duration-300 ease-in-out focus:outline-none ${
            sidebarOpen ? "md:ml-44" : "md:ml-14"
          }`}
          id="main-content"
          // Focusable by the skip link only, so the keyboard carries on from the page's head.
          tabIndex={-1}
        >
          {/* Election season: the 2026 midterm counts at the head of every page while it is on. */}
          <ElectionBroadcast />
          <Fragment key={fresh}>
            <Outlet />
          </Fragment>
        </main>
      </div>
      {/* The page's name, said to a screen reader when a page with no heading opens (above). */}
      <div role="status" aria-live="polite" className="sr-only">
        {said}
      </div>
      {/* The reader's own notepad, brought up on any page and kept open from one to the next, as asked. */}
      <Notepad />
      <NotesPopup />
      {/* The reader's notes on figures: each figure marked, and its note shown under the pointer, as asked. */}
      <FigureNotes />
      {/* The calendar and the quarter tracker: a button at the top right of every page, as the notes are at the bottom right. */}
      <CalendarPopup />
      {/* Everything followed - countries, states, cities, municipalities, leaders, economies - on a bar at the foot of every
          page, folded until opened, as asked. */}
      <SavedBar />
      {/* The tour of the site: by itself on a first visit, and from Settings whenever asked. */}
      <OnboardingTutorial />
    </div>
  );
}
