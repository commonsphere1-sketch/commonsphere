/**
 * The tour of the site, for someone new to it, as asked: a short walk round
 * the menu, the Dashboard and its globe, the search, a place's window, the
 * sources, following, the rows that move sideways, the maps, the leaders, the
 * history, comparing, the news, the calendar, notes, the theme and the
 * account, and Settings. A change to what a page does changes its step here.
 *
 * Each step lights the part of the page it is about - the rest of the page
 * dimmed round it - and sets its words beside it, in a window of the site's
 * own glass with its name at the top left and the way out at the top right.
 * Where the part is not on the screen (the side menu on a phone, a page
 * button taken off in Settings) the step's window stands in the middle and
 * says where to find it.
 *
 * It opens by itself on a first visit, once, and not over a place's window
 * that a link has opened (?open=): that visit is for the place, and the tour
 * waits for the next. Settings opens it again whenever it is asked for
 * (openTour). Whether it has been seen is kept in this browser.
 *
 * The parts are found by their data-tour names, set on them where they are
 * drawn: side-menu, menu-button, customize, globe, search, saved, calendar,
 * notes, header-actions, and nav-<page> on each of the menu's pages.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { X } from "@phosphor-icons/react";
import { WindowTitle } from "./WindowTitle";
import { useAuth } from "@/contexts/AuthContext";

const SEEN_KEY = "cs-tour-seen";
const OPEN_EVENT = "cs:open-tour";

/** Opens the tour from anywhere - Settings' button. */
export function openTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return true; // storage refused: never open it by itself, since it could not remember being closed
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* not kept: it may open again on the next visit */
  }
}

interface Step {
  title: string;
  /** The parts it lights, first one on the screen wins. */
  target?: string[];
  body: (o: { phone: boolean; accounts: boolean; found: boolean }) => string;
}

const STEPS: Step[] = [
  {
    title: "Welcome to CommonSphere",
    body: () =>
      "An atlas of the world as it stands: countries, US states, cities, economies, leaders, history and policy, side by side, every figure with its source and its year. This short tour shows where everything is. Leave it whenever you like: it is in Settings to take again.",
  },
  {
    title: "The menu",
    target: ["[data-tour=side-menu]", "[data-tour=menu-button]"],
    body: ({ phone }) =>
      `${phone ? "Every page is in the menu behind this button." : "Every page is on the menu at the left."} The first pages are places: the Dashboard, Worldview, US States, Countries, Municipalities, Cities and Economies. Under Analysis are World Leaders, History, Policy, Compare, News, My Notes and World Maps; under Account, Settings, Membership and Terms & Policies. About, at its foot, says what the site is for and where its figures come from.${phone ? "" : " The arrow on its edge folds it to its icons and opens it again."}`,
  },
  {
    title: "Your Dashboard",
    target: ["[data-tour=customize]", "[data-tour=nav-dashboard]", "[data-tour=menu-button]"],
    body: ({ accounts }) =>
      `The Dashboard opens on a country or a US state to pick, a globe with a ray for every country, the news from everywhere, and the most developed countries of every region, with the US states and the world's cities beside them. Its Customize button makes it yours: place everything you have saved and bookmarked on it, or any section of any other page, then move it, size it or take it off.${accounts ? " Signed in, it is kept in this browser for your account; without an account it lasts until you close the tab." : " It lasts until you close the tab."}`,
  },
  {
    title: "The globe",
    // Only itself: on another page, or where it has been taken off the Dashboard, the step stands in the middle.
    target: ["[data-tour=globe]"],
    body: ({ phone, found }) =>
      `${found ? "Every country has a ray" : "On your Dashboard is a globe with a ray for every country"}, as long as its figure: life expectancy, GDP and more, chosen by the buttons over it. ${phone ? "Turn it with a finger, moved sideways, or with the arrows under it. Tap a ray to read its figure, or tap it twice to open the country's window." : "Turn it with the mouse, a touchpad, the arrow keys or the arrows under it. Press a ray to read its figure, or double-click it to open the country's window."}`,
  },
  {
    title: "Search",
    target: ["[data-tour=search]"],
    body: () =>
      "Type two letters or more to find anything the site holds: a place, a leader now or before, a law, an event in history, a measure, a commodity, an idea or a section of a page. Put a place and a measure together, as in “life expectancy Japan”, and the figure is the answer. The buttons over the list keep it to one kind.",
  },
  {
    title: "Every place has a window",
    body: () =>
      "Press a country, a state or a city - on a map, on a card or in the search - and its window opens over the page, with its figures in tabs. The cross at its top right closes it, as it closes every window on the site.",
  },
  {
    title: "Where each figure comes from",
    body: () =>
      "Every figure names its publisher and the year it describes, under the Sources pill beside it, with a link to the source itself. Nothing is estimated: a figure the site does not hold is marked Not held, and anything worked out here says so.",
  },
  {
    title: "Follow places",
    target: ["[data-tour=saved]"],
    // The Saved bar is drawn only once something is followed: for someone new, it is not there to light yet.
    body: ({ found }) =>
      `Press the ☆ on a place's card or window to follow it. ${found ? "Everything you follow gathers on the Saved bar at the foot of every page" : "Once you follow a place, a Saved bar appears at the foot of every page, with everything you follow on it"}; for the countries and states you follow, a bell at the top of the page counts the figures that have changed since you last looked.`,
  },
  {
    title: "Rows that move sideways",
    body: ({ phone }) =>
      `Many rows of cards go on past the edge of the page. ${phone ? "Swipe one to move along it." : "Swipe one on a touchpad, or use its arrows, to move along it."} The buttons over a row choose what it shows, and those there is no room for are in the list at their end.`,
  },
  {
    title: "Worldview and World Maps",
    target: ["[data-tour=nav-maps]", "[data-tour=menu-button]"],
    body: () =>
      "World Maps opens on the world region by region: swipe to the region next door, press a country to go into it, then a state, a county and a town, or take the continents apart and put them together. Worldview opens on the Dashboard's starburst globe, the buttons over it turn it into a map and back, and a place you press on either shows its figures and its current status, with its history at the foot of the page.",
  },
  {
    title: "World Leaders",
    target: ["[data-tour=nav-world-leaders]", "[data-tour=menu-button]"],
    body: () =>
      "At its top are the ideologies, governments, philosophies and doctrines people are led by, each on a card that opens. Below them are current and former leaders by country, royal families, and alliances and international agencies.",
  },
  {
    title: "History",
    target: ["[data-tour=nav-elections]", "[data-tour=menu-button]"],
    body: () =>
      "The history of the world, a continent, a country or a US state on one line, from the first societies to today. The buttons over the line choose a subject: politics, laws, science, culture and more. Below it are the same events in order, and how the place has been governed, with each move towards democracy or autocracy on a row you can swipe.",
  },
  {
    title: "Compare",
    target: ["[data-tour=nav-rankings]", "[data-tour=menu-button]"],
    body: ({ phone }) =>
      `Compare${phone ? ", in the menu," : ""} sets up to six countries or states side by side, figure by figure, and ranks them all. Open a place in the list for where it stands best and lowest, and every figure with who publishes it.`,
  },
  {
    title: "News",
    target: ["[data-tour=nav-news]", "[data-tour=menu-button]"],
    body: () =>
      "Headlines by region and by what they say of the condition of a place, each linking to the outlet that published it. A story's bookmark saves it to My Notes, and Customize, at the top of the page, chooses the categories you see.",
  },
  {
    title: "The calendar",
    target: ["[data-tour=calendar]"],
    body: ({ found }) =>
      `The calendar holds elections, the international meetings the site lists and the quarter tracker. Settings sets the area it opens on.${found ? "" : " Its button is off at the moment: Page buttons, in Settings, brings it back."}`,
  },
  {
    title: "Notes",
    target: ["[data-tour=notes]"],
    body: ({ found }) =>
      `Your own notepad opens here on every page, and stays open as you move about. Type in it, drag it where you want it, and set its name, paper, typeface and ink; it keeps as many as twenty pages in this browser. From it you can save a page to My Notes, or write a Quick Note on a place, a person or a page, with links and images.${found ? "" : " Its button is off at the moment: Page buttons, in Settings, brings it back, and the notepad still opens from My Notes."}`,
  },
  {
    title: "Your view and your account",
    target: ["[data-tour=header-actions]"],
    body: ({ accounts }) =>
      `The sun and the moon switch between the light and the dark theme.${accounts ? " Signing in keeps the countries and states you follow on every device; without an account they are kept in this browser." : ""}`,
  },
  {
    title: "Settings",
    target: ["[data-tour=nav-settings]", "[data-tour=menu-button]"],
    body: ({ phone }) =>
      `Your profile, your Dashboard, the news categories you see, election season, the page buttons, the area the calendar opens on, your watch list, the theme and security are all in Settings${phone ? ", in the menu" : ""} - and this tour, whenever you want it again.`,
  },
];

/** The first of the selectors whose element is on the screen, and where it is. */
function locate(selectors: string[] | undefined): DOMRect | null {
  if (!selectors) return null;
  for (const s of selectors) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(s))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight) return r;
    }
  }
  return null;
}

/**
 * A menu page below the foot of a short screen is in the menu's own scroll: bring it into sight there, so the step can
 * light it. Only one drawn across the screen and off it above or below - not the phone's menu, slid away to the left.
 * One partly in sight, as the globe can be, is brought in whole.
 */
function reveal(selectors: string[] | undefined) {
  if (!selectors) return;
  const seen = locate(selectors);
  if (seen && (seen.bottom <= window.innerHeight || seen.height > window.innerHeight)) return;
  for (const s of selectors) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(s))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth) {
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
    }
  }
}

const GAP = 12;
const PAD = 6;

export function OnboardingTutorial() {
  const { isConfigured } = useAuth();
  const { search } = useLocation();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  // By itself, once, on a first visit - not over a place a link has opened.
  const first = useRef(search);
  useEffect(() => {
    if (seen() || /[?&]open=/.test(first.current)) return;
    const t = setTimeout(() => {
      setAt(0);
      setOpen(true);
    }, 900);
    return () => clearTimeout(t);
  }, []);

  // From Settings, whenever asked.
  useEffect(() => {
    const go = () => {
      setAt(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, go);
    return () => window.removeEventListener(OPEN_EVENT, go);
  }, []);

  const close = useCallback(() => {
    markSeen();
    setOpen(false);
  }, []);

  const step = STEPS[at];
  const last = at === STEPS.length - 1;

  // Where the step's part is, kept as the page is scrolled, resized or redrawn under it.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const read = () => {
      setPhone(window.matchMedia("(max-width: 767px)").matches);
      const r = locate(step.target);
      // Only a move redraws: the check every half second would otherwise redraw the window each time.
      setRect((was) => (was && r && was.left === r.left && was.top === r.top && was.width === r.width && was.height === r.height ? was : r));
    };
    // Scrolling and resizing fire many times a frame: read once a frame for them. A new step is read at once.
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    reveal(step.target);
    read();
    const seenAgain = setInterval(measure, 500); // a part that slides in (the menu opening) or is drawn late
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(seenAgain);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step]);

  // The window beside the part it is about - to its right, below it, to its left or above it, whichever fits first - or in the middle.
  useLayoutEffect(() => {
    if (!open || !card.current) return;
    const w = card.current.offsetWidth;
    const h = card.current.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampX = (x: number) => Math.min(Math.max(GAP, x), vw - w - GAP);
    // Below the header where there is room; never above the top of the screen where there is not.
    const clampY = (y: number) => Math.max(GAP, Math.min(Math.max(GAP + 64, y), vh - h - GAP));
    if (!rect) {
      setPos({ left: (vw - w) / 2, top: Math.max(GAP, (vh - h) / 2) });
      return;
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (rect.right + PAD + GAP + w <= vw - GAP) setPos({ left: rect.right + PAD + GAP, top: clampY(cy - h / 2) });
    else if (rect.bottom + PAD + GAP + h <= vh - GAP) setPos({ left: clampX(cx - w / 2), top: rect.bottom + PAD + GAP });
    else if (rect.left - PAD - GAP - w >= GAP) setPos({ left: rect.left - PAD - GAP - w, top: clampY(cy - h / 2) });
    else if (rect.top - PAD - GAP - h >= GAP) setPos({ left: clampX(cx - w / 2), top: rect.top - PAD - GAP - h });
    // Where none has the room for all of it, at the right edge, over as little of the part as can be; in the middle for one as wide as the page.
    else if (rect.width < vw * 0.7) setPos({ left: vw - w - GAP, top: clampY(cy - h / 2) });
    else setPos({ left: (vw - w) / 2, top: Math.max(GAP, (vh - h) / 2) });
  }, [open, rect, at, phone]);

  // The keys: Escape leaves, the arrows step.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) close();
      else if (e.key === "ArrowRight") setAt((i) => Math.min(STEPS.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setAt((i) => Math.max(0, i - 1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  // The next button takes the keyboard at each step.
  useEffect(() => {
    if (open) next.current?.focus({ preventScroll: true });
  }, [open, at]);

  if (!open) return null;

  const words = step.body({ phone, accounts: isConfigured, found: !!rect });

  return createPortal(
    // Not "fixed inset-0": the light theme lightens any such layer holding a window (index.css), which would light the dimmed page too.
    <div style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: 300 }}>
      {/* The page is dimmed, and not pressed, while the tour is open: with a part lit, the dimming is the light's shadow. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={rect ? undefined : { background: "rgba(0, 0, 0, 0.55)" }}
      />
      {rect && (
        <div
          aria-hidden
          className="absolute rounded-2xl pointer-events-none motion-safe:transition-all motion-safe:duration-300"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55), 0 0 0 2px var(--color-foreground)",
          }}
        />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-tour-title"
        aria-describedby="site-tour-words"
        className="absolute modal-glass border rounded-2xl p-6 pt-0 overflow-y-auto motion-safe:transition-[left,top] motion-safe:duration-300"
        style={{
          width: "min(22rem, calc(100vw - 1.5rem))",
          // On a short screen the window scrolls rather than run off it.
          maxHeight: "calc(100vh - 1.5rem)",
          left: pos?.left ?? -9999,
          top: pos?.top ?? 0,
          visibility: pos ? "visible" : "hidden",
        }}
      >
        <WindowTitle
          className="!mx-[-1.5rem] !mt-0"
          title={<span id="site-tour-title" className="text-base">{step.title}</span>}
          note={`${at + 1} of ${STEPS.length}`}
        >
          <button
            type="button"
            onClick={close}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            aria-label="Close the tour"
            title="Close the tour"
          >
            <X size={18} />
          </button>
        </WindowTitle>
        <p id="site-tour-words" className="text-sm font-sans text-foreground leading-relaxed">
          {words}
        </p>
        {/* How far through: one dot a step, the one now filled; each one goes to its step. */}
        <div className="flex items-center justify-center gap-1.5 mt-4" role="group" aria-label="Steps of the tour">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setAt(i)}
              aria-label={`Step ${i + 1}: ${s.title}`}
              aria-current={i === at ? "step" : undefined}
              // The theme's colours are whole values here, so a faded dot is the ink at a lower opacity, not a "/40" colour.
              className={`w-1.5 h-1.5 rounded-full bg-foreground transition-opacity cursor-pointer ${i === at ? "" : "opacity-30 hover:opacity-70"}`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 mt-4">
          {/* At the last step Done ends it, so there is nothing to skip. */}
          {last ? (
            <span />
          ) : (
            <button
              type="button"
              onClick={close}
              className="text-xs font-sans text-muted-foreground hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
            >
              Skip the tour
            </button>
          )}
          <div className="flex items-center gap-2">
            {at > 0 && (
              <button
                type="button"
                onClick={() => setAt(at - 1)}
                className="px-3.5 py-1.5 rounded-full text-sm font-sans font-medium border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              ref={next}
              type="button"
              onClick={() => (last ? close() : setAt(at + 1))}
              className="px-3.5 py-1.5 rounded-full text-sm font-sans font-medium chip-selected border transition-colors cursor-pointer"
            >
              {last ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
