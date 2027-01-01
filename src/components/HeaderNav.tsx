import React, { useState, useRef, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  MagnifyingGlass,
  Moon,
  Sun,
  List,
  X,
  MapPin,
  Flag,
  Buildings,
  ChartLine,
  Bell,
  TreeStructure,
  MapTrifold,
  SquaresFour,
  House,
  UserCircle,
  Handshake,
  ChartBar,
  Lightbulb,
  Tree,
  Rows,
  GearSix,
  GlobeHemisphereWest,
  Gauge,
  Briefcase,
  ClockCounterClockwise,
  CalendarBlank,
  Scales,
  Scroll,
  Newspaper,
  GraduationCap,
  type Icon,
} from "@phosphor-icons/react";
import { useTheme } from "@/contexts/ThemeContext";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  useProfilePhoto,
  avatarTextColor,
  GLASS_AVATAR,
} from "@/contexts/ProfilePhotoContext";
import { useProfile } from "@/contexts/ProfileContext";
import { GROUPS, askForSearch, opensAnew, searchIsWhole, searchSite, useSearchParts, type GroupId, type SearchResult, type SearchType } from "@/lib/siteSearch";
import { LIMITS } from "@/lib/security";
import { useAuth } from "@/contexts/AuthContext";
import { ROW_GLOW } from "@/lib/rowGlow";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { LogoImages } from "./SiteMark";

interface HeaderNavProps {
  onMenuToggle: () => void;
  mobileSidebarOpen: boolean;
}

/** The mark of each kind of thing the search finds (lib/siteSearch). */
const TYPE_MARK: Record<SearchType, Icon> = {
  Page: SquaresFour,
  Section: Rows,
  Setting: GearSix,
  State: MapPin,
  Country: Flag,
  City: Buildings,
  Division: TreeStructure,
  County: MapTrifold,
  Town: House,
  Map: GlobeHemisphereWest,
  Person: UserCircle,
  Figure: ChartBar,
  Index: Gauge,
  Economy: ChartLine,
  Commodity: Tree,
  Company: Briefcase,
  History: ClockCounterClockwise,
  Event: CalendarBlank,
  Policy: Scales,
  Law: Scroll,
  News: Newspaper,
  Group: Handshake,
  Idea: Lightbulb,
  University: GraduationCap,
};
/** How many answers are listed: of every kind at once, or of the one kept to. */
const LISTED = { all: 14, one: 60 };

export function HeaderNav({ onMenuToggle, mobileSidebarOpen }: HeaderNavProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, isConfigured, openAuth } = useAuth();
  const { items: watched, changeCount } = useWatchlist();
  const { photo, avatarColor } = useProfilePhoto();
  const { displayName: savedName } = useProfile();
  const [searchValue, setSearchValue] = useState("");
  /** The kind of thing the list is kept to: every kind until one is chosen, and again once the words are new. */
  const [group, setGroup] = useState<GroupId>("all");
  const parts = useSearchParts();
  const typed = searchValue.slice(0, LIMITS.SEARCH_QUERY).trim();
  // Read again as each part of the list comes in.
  const { counts, results } = useMemo(() => searchSite(typed, group, group === "all" ? LISTED.all : LISTED.one), [typed, group, parts]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState(false);
  /** The result the arrow keys are on, -1 for none: a screen reader hears it through aria-activedescendant. */
  const [at, setAt] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  /** A phone's width: the search's words are shortened to fit the bar, and its list spans the screen. */
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  /** Whether the search box has the keyboard: on a phone it then takes the bar's width, its buttons set aside until done. */
  const [focused, setFocused] = useState(false);
  const searching = narrow && (focused || open);
  /** The height the list may take: down to the foot of what is in view - above a phone's keyboard, where one is up - and
   * no more than 34rem, scrolling inside itself past that, rather than running on down the page. */
  const [room, setRoom] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const fit = () => {
      const list = document.getElementById("global-search-panel");
      if (!list) return;
      const bottom = vv ? vv.height + vv.offsetTop : window.innerHeight;
      setRoom(Math.max(160, Math.min(544, Math.floor(bottom - list.getBoundingClientRect().top - 12))));
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [open, narrow]);
  const navigate = useNavigate();
  /** The kinds that answer: the one kept to stays, though the last of it has gone. */
  const groups = GROUPS.filter((g) => counts[g.id] || g.id === group);

  useEffect(() => {
    const asked = typed.length >= 2;
    if (asked) askForSearch();
    setOpen(asked);
    setGroup("all");
  }, [typed]);
  useEffect(() => setAt(-1), [typed, group]);
  // The result the arrow keys are on is kept in sight: the list holds more than it shows.
  useEffect(() => {
    if (at >= 0) document.getElementById(`global-search-result-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [at]);
  const { pathname } = useLocation();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (result: SearchResult) => {
    navigate(result.to, opensAnew(result.to, pathname) ? { state: { fresh: Date.now() } } : undefined);
    setSearchValue("");
    setOpen(false);
  };

  return (
    <header
      // Above the floating buttons (the calendar's, the notes') while its list of results is open, so they do not sit on it.
      className={`fixed top-0 left-0 right-0 ${open ? "z-[60]" : "z-40"} h-16 border-b border-border/40 flex items-center px-3 gap-2 sm:px-5 sm:gap-5 header-bar`}
      style={{
        boxShadow:
          "0 1px 0 rgba(255, 220, 120, 0.05), inset 0 -1px 0 rgba(255, 255, 255, 0.02), 0 4px 32px rgba(0,0,0,0.5)",
      }}
    >
      {/* The header's fill and blur live on this layer, not on <header>.
          An element with backdrop-filter becomes a backdrop root: anything
          inside it can only blur what lies within its own box. The search
          dropdown hangs below the 64px bar, so with the blur on <header> its
          own frosting sampled nothing and the page read straight through it.
          On a sibling layer the header looks the same and the dropdown can
          blur the page. */}
      <div
        aria-hidden
        className="header-bar-bg absolute inset-0 -z-10 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(7, 7, 7, 0.95) 0%, rgba(4, 4, 4, 0.92) 100%)",
          backdropFilter: "blur(28px) saturate(180%)",
          WebkitBackdropFilter: "blur(28px) saturate(180%)",
        }}
      />
      {/* Logo */}
      <Link
        to="/dashboard"
        className="flex items-center gap-2 shrink-0 hover:opacity-90 transition-opacity duration-150"
        aria-label="CommonSphere Home"
      >
        {/* Logo mark: the site's globe, black on the light theme and white on the dark, in a 32px box - the size of the
            avatar on the right. The files are cropped about the globe, so it fills the box without being scaled. */}
        <div className="w-8 h-8 shrink-0 relative overflow-hidden">
          <LogoImages alt="CommonSphere logo" />
        </div>
        {/* Wordmark */}
        <span
          className="header-logo-text text-primary-foreground hidden sm:block"
          style={{
            fontFamily:
              "'Playfair Display', 'Cormorant Garant', Georgia, serif",
            fontSize: "1.1rem",
            fontWeight: 600,
            letterSpacing: "-0.01em",
          }}
        >
          Common<span style={{ color: "hsl(0, 0%, 75%)" }}>Sphere</span>
        </span>
      </Link>

      {/* Search */}
      <div className="flex-1 min-w-0 flex justify-center">
        <div ref={wrapperRef} data-tour="search" className="relative w-full min-w-0 max-w-xl">
          <MagnifyingGlass
            size={18}
            weight="bold"
            className="header-search-icon absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10 text-white/60"
          />
          <Input
            type="search"
            placeholder={narrow ? "Search…" : "Search places, people, figures, history, policy…"}
            value={searchValue}
            onChange={(e) =>
              setSearchValue(e.target.value.slice(0, LIMITS.SEARCH_QUERY))
            }
            onFocus={() => {
              // The larger list is asked for as the search is first reached, so that it is in by the time something is typed.
              askForSearch();
              setFocused(true);
              if (typed.length >= 2) setOpen(true);
            }}
            onBlur={() => setFocused(false)}

            className="header-search-input pl-10 pr-8 border text-foreground focus:ring-ring h-9 text-sm rounded-full transition-colors duration-150"
            role="combobox"
            aria-label="Global search"
            aria-expanded={open}
            aria-controls="global-search-results"
            aria-activedescendant={open && at >= 0 ? `global-search-result-${at}` : undefined}
            aria-autocomplete="list"
            onKeyDown={(e) => {
              // Down and up move through the results, Enter opens the one chosen or, with none chosen, the first; Escape closes the list.
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                if (!results.length) return;
                e.preventDefault();
                setOpen(true);
                setAt((i) => (e.key === "ArrowDown" ? (i + 1) % results.length : i <= 0 ? results.length - 1 : i - 1));
              } else if (e.key === "Enter" && open && results.length) {
                e.preventDefault();
                handleSelect(results[at] ?? results[0]);
              } else if (e.key === "Escape" && open) {
                e.preventDefault();
                setOpen(false);
                setAt(-1);
              }
            }}
            autoComplete="off"
            spellCheck={false}
          />
          {searchValue && (
            <button
              onClick={() => {
                setSearchValue("");
                setOpen(false);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-150"
              aria-label="Clear search"
            >
              <X size={14} weight="bold" />
            </button>
          )}

          {open && (
            <div
              // On a phone it hangs under the whole bar, from edge to edge, not under the narrow box alone.
              className="search-dropdown-glass absolute top-full mt-2 left-0 right-0 max-sm:fixed max-sm:top-[4.25rem] max-sm:left-2 max-sm:right-2 max-sm:mt-0 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col
                bg-card border border-border"
              style={{ maxHeight: room }}
              id="global-search-panel"
            >
              {/* The kinds that answer, and how many of each: one keeps the list to it. On one line that moves sideways. */}
              {groups.length > 1 && (
                <div className="cs-chip-row flex items-center gap-1.5 px-3 sm:px-4 py-2 overflow-x-auto shrink-0 border-b border-border/60" role="group" aria-label="What to look among">
                  {[{ id: "all" as GroupId, label: "All" }, ...groups].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={group === g.id}
                      onClick={() => setGroup(g.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        group === g.id ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                      }`}
                    >
                      {g.label} <span className="font-mono text-[10px] opacity-70">{(counts[g.id] ?? 0).toLocaleString("en-US")}</span>
                    </button>
                  ))}
                </div>
              )}
              {results.length === 0 ? (
                <p className="px-4 py-3 text-[12px] font-sans text-muted-foreground">
                  {searchIsWhole() ? <>Nothing on the site by the name “{typed}”.</> : "Looking…"}
                </p>
              ) : (
                <div role="listbox" id="global-search-results" aria-label="Search results" className="overflow-y-auto overflow-x-hidden overscroll-contain min-h-0">
                  {results.map((r, i) => {
                    const Mark = TYPE_MARK[r.type];
                    return (
                      <button
                        key={r.id}
                        id={`global-search-result-${i}`}
                        aria-selected={i === at}
                        tabIndex={-1}
                        onMouseEnter={() => setAt(i)}
                        onClick={() => handleSelect(r)}
                        className={`w-full flex items-center gap-2.5 px-3 py-1.5 sm:px-4 text-left transition-colors duration-100 group border-b border-border/40 last:border-b-0 ${i === at ? "bg-secondary/10 dark:bg-white/10" : ""}
                    hover:bg-secondary/10
                    dark:border-white/10 dark:hover:bg-white/10`}
                        role="option"
                      >
                        <Mark size={14} weight="fill" className="text-secondary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm leading-tight font-sans font-medium text-foreground dark:text-white group-hover:text-secondary transition-colors duration-100 block truncate">
                            {r.label}
                          </span>
                          <span className="text-xs leading-tight font-sans text-muted-foreground dark:text-white/70 block truncate">
                            {r.sublabel}
                          </span>
                        </div>
                        <span
                          className="text-[10px] sm:text-xs font-mono shrink-0 px-1.5 py-px rounded
                    text-foreground bg-muted border border-border
                    dark:text-white/90 dark:bg-white/15 dark:border-white/20"
                        >
                          {r.type}
                        </span>
                      </button>
                    );
                  })}
                  {(counts[group] ?? 0) > results.length && (
                    <p className="px-3 sm:px-4 py-2 text-[11px] font-sans text-muted-foreground">
                      The first {results.length} of {(counts[group] ?? 0).toLocaleString("en-US")}. {group === "all" && groups.length > 1 ? "Keep to one kind above, or type more of the name." : "Type more of the name to narrow them."}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {/* How many results there are, said once the list changes, as a sighted reader sees it appear. */}
          <div role="status" className="sr-only">
            {searchValue.trim().length >= 2 ? (results.length ? `${results.length} result${results.length === 1 ? "" : "s"}. Use the up and down arrows to choose one.` : "No results.") : ""}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div data-tour="header-actions" className={`flex items-center gap-1 sm:gap-2 ml-auto shrink-0 ${searching ? "max-sm:hidden" : ""}`}>
        <button
          onClick={toggleTheme}
          // Lit when pointed at, as asked - the tint, fine edge and glow of the explorer's rows and tabs (ROW_GLOW), in the
          // theme's ink - in a round button; the icon keeps its ink rather than dimming (.header-glow).
          className={`header-action-icon header-glow p-2 rounded-full ${ROW_GLOW}`}
          style={{ "--row": theme === "dark" ? "#ffffff" : "#0f172a" } as React.CSSProperties}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? (
            <Sun size={22} weight="regular" />
          ) : (
            <Moon size={22} weight="regular" />
          )}
        </button>

        {/* Watch-list alerts: shown once something is watched, with the
            number of figures that changed since the reader last looked. */}
        {watched.length > 0 && (
          <button
            onClick={() => navigate("/dashboard/settings#alert-subscriptions")}
            // Lit when pointed at as the theme button beside it is, as asked: ROW_GLOW in the theme's ink, a round button,
            // the icon keeping its ink (.header-glow).
            className={`header-action-icon header-glow relative p-2 rounded-full ${ROW_GLOW}`}
            style={{ "--row": theme === "dark" ? "#ffffff" : "#0f172a" } as React.CSSProperties}
            aria-label={
              changeCount
                ? `${changeCount} change${changeCount === 1 ? "" : "s"} in places you watch`
                : "Watch list: no changes"
            }
            title={changeCount ? `${changeCount} new` : "Watch list"}
          >
            <Bell size={22} weight={changeCount ? "fill" : "regular"} />
            {changeCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary text-secondary-foreground text-[10px] font-bold leading-[18px] text-center">
                {changeCount > 99 ? "99+" : changeCount}
              </span>
            )}
          </button>
        )}

        {/* Signed out, on a site with accounts: a way in instead of a menu
            for an account that does not exist. While the stored session is
            still being read (user undefined) nothing shows, so the button
            does not flash for someone who is signed in. */}
        {isConfigured && user === null ? (
          <button
            onClick={() => openAuth("signin")}
            className="px-3.5 py-1.5 rounded-full text-sm font-sans font-medium bg-secondary text-secondary-foreground hover:bg-secondary/85 transition-colors"
          >
            Sign in
          </button>
        ) : isConfigured && user === undefined ? (
          <span className="w-8 h-8" aria-hidden />
        ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-2 p-1 rounded-md hover:bg-muted transition-colors duration-150 cursor-pointer"
              aria-label="User profile menu"
            >
              <span className="header-username text-primary-foreground text-sm font-normal hidden md:block">
                {savedName || user?.name || user?.email || "Account"}
              </span>
              <Avatar className="h-8 w-8">
                <AvatarImage
                  src={photo || ""}
                  alt="User avatar"
                />
                <AvatarFallback
                  className={`text-xs font-bold avatar-surface${
                    avatarColor === GLASS_AVATAR ? " avatar-glass" : ""
                  }`}
                  style={
                    avatarColor === GLASS_AVATAR
                      ? undefined
                      : {
                          background: avatarColor,
                          color: avatarTextColor(avatarColor),
                        }
                  }
                >
                  {(() => {
                    // Same precedence as the label above, so the initials never
                    // disagree with the name shown next to them.
                    const name = savedName || user?.name;
                    if (name) {
                      return name
                        .split(" ")
                        .filter(Boolean)
                        .map((n: string) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase();
                    }
                    return user?.email?.[0]?.toUpperCase() ?? "?";
                  })()}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="dropdown-glass border-border text-card-foreground w-48"
          >
            {user?.email && (
              <>
                <p className="px-2 py-1.5 text-[11px] font-sans text-muted-foreground truncate">
                  {user.email}
                </p>
                <DropdownMenuSeparator className="bg-border" />
              </>
            )}
            <DropdownMenuItem
              className="cursor-pointer hover:bg-muted text-card-foreground"
              onClick={() => navigate("/dashboard/settings")}
            >
              Profile Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer hover:bg-muted text-card-foreground"
              onClick={() => navigate("/dashboard/notes")}
            >
              My Notes
            </DropdownMenuItem>
            {user && (
              <>
                <DropdownMenuSeparator className="bg-border" />
                <DropdownMenuItem
                  className="cursor-pointer hover:bg-muted text-destructive"
                  onClick={() => {
                    // Stays put if the reader chose to stay signed in, or it could not be done.
                    void logout().then((out) => out && navigate("/dashboard")).catch(() => {});
                  }}
                >
                  Sign Out
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        )}

        {/* Mobile hamburger */}
        <button
          data-tour="menu-button"
          className="header-action-icon md:hidden p-2 text-primary-foreground hover:text-secondary transition-colors duration-150 rounded-md"
          onClick={onMenuToggle}
          aria-label={
            mobileSidebarOpen ? "Close navigation menu" : "Open navigation menu"
          }
        >
          {mobileSidebarOpen ? (
            <X size={24} weight="bold" />
          ) : (
            <List size={24} weight="bold" />
          )}
        </button>
      </div>
    </header>
  );
}
