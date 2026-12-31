import React, { useState, useRef, useEffect } from "react";
import { PageName } from "../components/PageName";
import {
  User,
  Bell,
  CalendarBlank,
  CheckSquare,
  Compass,
  Lock,
  MapTrifold,
  Palette,
  Moon,
  Sun,
  Globe,
  MapPin,
  MagnifyingGlass,
  Newspaper,
  SquaresFour,
  X,
  Check,
  Trash,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countriesData } from "@/data/countriesData";
import { usStatesData } from "@/data/statesData";
import { sanitizeText, validateEmail, LIMITS } from "@/lib/security";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  useProfilePhoto,
  avatarTextColor,
  GLASS_AVATAR,
  AVATAR_COLORS,
} from "@/contexts/ProfilePhotoContext";
import { useProfile } from "@/contexts/ProfileContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { passwordProblem } from "@/components/AuthModal";
import { exportAccountData } from "@/lib/supabaseData";
import { useWatchlist, type WatchItem } from "@/contexts/WatchlistContext";
import { TOPICS } from "@/lib/watchlist";
import { useFollowedCities } from "@/lib/followedCities";
import { followedFallback, followedKind, followedLink } from "@/lib/noteKinds";
import { StyledSelect } from "@/components/StyledSelect";
import { AREA_OPTIONS, useCalendarArea } from "@/lib/calendarArea";
import { STANDARD, isStandard, useDashboardLayout, type Block } from "../lib/dashboardLayout";
import { useElectionSeason } from "../lib/electionSeason";
import { CATEGORY_COUNT, countOff } from "../lib/newsCategories";
import { useFloatingButton } from "../lib/floatingButtons";
import { openTour } from "../components/OnboardingTutorial";
import { useGoogleMapsAlways } from "../components/GoogleMap";
import { cleanCode, confirmTwoStep, isCode, removeTwoStep, startTwoStep, twoStepStatus } from "@/lib/twoStep";

/** A search result: "country-ke" / "state-ca" plus what to show. */
interface WatchedEntity {
  id: string;
  name: string;
  type: "Country" | "State";
}

// ─── Searchable add-row ───────────────────────────────────────────────────────
function EntitySearch({
  onAdd,
  existingIds,
}: {
  onAdd: (e: WatchedEntity) => void;
  existingIds: Set<string>;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const results = React.useMemo(() => {
    const lower = q.trim().toLowerCase();
    if (lower.length < 2) return [];
    const countries = countriesData
      .filter(
        (c) =>
          !existingIds.has(`country-${c.id}`) &&
          c.name.toLowerCase().includes(lower),
      )
      .slice(0, 5)
      .map((c) => ({
        id: `country-${c.id}`,
        name: c.name,
        type: "Country" as const,
      }));
    const states = usStatesData
      .filter(
        (s) =>
          !existingIds.has(`state-${s.id}`) &&
          s.name.toLowerCase().includes(lower),
      )
      .slice(0, 5)
      .map((s) => ({
        id: `state-${s.id}`,
        name: s.name,
        type: "State" as const,
      }));
    return [...countries, ...states];
  }, [q, existingIds]);

  useEffect(() => {
    setOpen(results.length > 0);
  }, [results]);

  useEffect(() => {
    function outside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <MagnifyingGlass
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search countries or states…"
          className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-muted border border-border rounded-full text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {q && (
          <button
            onClick={() => {
              setQ("");
              setOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X size={12} weight="bold" />
          </button>
        )}
      </div>
      {open && (
        <div className="search-dropdown-glass absolute top-full mt-1.5 left-0 right-0 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden animate-fade-in">
          {results.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                onAdd(r);
                setQ("");
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted transition-colors"
            >
              {r.type === "Country" ? (
                <Globe
                  size={13}
                  weight="fill"
                  className="text-secondary shrink-0"
                />
              ) : (
                <MapPin
                  size={13}
                  weight="fill"
                  className="text-secondary shrink-0"
                />
              )}
              <span className="text-[12px] font-medium text-foreground flex-1 truncate">
                {r.name}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-muted border border-border shrink-0">
                {r.type}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Single watched entity row ────────────────────────────────────────────────
function WatchedRow({ item }: { item: WatchItem }) {
  const { toggleTopic, remove, markSeen } = useWatchlist();
  const topics = TOPICS.filter((t) => t.for.includes(item.type));
  return (
    <div className="bg-muted/50 border border-border/60 rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {item.type === "country" ? (
            <Globe size={14} weight="fill" className="text-secondary shrink-0" />
          ) : (
            <MapPin size={14} weight="fill" className="text-secondary shrink-0" />
          )}
          <span className="text-[13px] font-semibold text-foreground truncate">{item.name}</span>
          <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-card border border-border shrink-0">
            {item.type === "country" ? "Country" : "State"}
          </span>
          {item.changes.length > 0 && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-secondary text-secondary-foreground shrink-0">
              {item.changes.length} new
            </span>
          )}
        </div>
        <button
          onClick={() => void remove(item)}
          className="p-1 text-muted-foreground hover:text-destructive transition-colors rounded shrink-0"
          aria-label={`Stop watching ${item.name}`}
        >
          <Trash size={13} weight="bold" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {topics.map((t) => {
          const active = item.topics.includes(t.id);
          return (
            <button
              key={t.id}
              onClick={() => void toggleTopic(item, t.id)}
              aria-pressed={active}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${
                active
                  ? "chip-selected"
                  : "bg-transparent text-muted-foreground border-border hover:border-secondary/40 hover:text-secondary"
              }`}
            >
              {active && <Check size={9} weight="bold" />}
              {t.label}
            </button>
          );
        })}
      </div>
      {item.changes.length > 0 && (
        <div className="rounded-lg border border-secondary/30 bg-card px-3 py-2 space-y-1">
          {item.changes.map((c) => (
            <p key={c.key} className="text-[11px] font-sans text-foreground leading-snug">
              <span className="text-muted-foreground">{c.label}:</span> {c.from}{" "}
              <span className="text-muted-foreground">→</span> <span className="font-semibold">{c.to}</span>
            </p>
          ))}
          <button
            onClick={() => void markSeen(item)}
            className="text-[11px] font-semibold text-secondary hover:underline pt-0.5"
          >
            Mark as seen
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export function SettingsPage() {
  /* The area the calendar opens on, as asked: kept in this browser, and changed in the calendar too. */
  const [calendarArea, setCalendarArea] = useCalendarArea();
  const {
    photo,
    setPhotoFromFile,
    removePhoto,
    isSaving: isSavingPhoto,
    avatarColor,
    setAvatarColor,
    stored: photoStored,
  } = useProfilePhoto();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");
  // Read the real theme rather than a local copy. This button used to drive
  // its own useState seeded to true, so it flipped its own icon while the page
  // stayed put — and it claimed "Dark" even when the app was in light mode.
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const {
    displayName: savedName,
    email: savedEmail,
    username: savedUsername,
    source: profileSource,
    save: saveProfile,
  } = useProfile();
  const { user, isConfigured } = useAuth();
  // Empty until the reader's own details arrive: no made-up person, and no address at a domain the site does not own.
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");

  // The context reads localStorage in an effect, so the saved values arrive on
  // the render after mount. Adopt them once they land, rather than seeding
  // useState, which would keep showing the placeholder.
  useEffect(() => {
    if (savedName) setDisplayName(savedName);
  }, [savedName]);
  useEffect(() => {
    if (savedEmail) setEmail(savedEmail);
  }, [savedEmail]);
  useEffect(() => {
    setUsername(savedUsername);
  }, [savedUsername]);
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const watch = useWatchlist();
  /* The cities and municipalities followed with a star: kept in this browser, and not part of the watch list. */
  const followedLocal = useFollowedCities();
  const navigate = useNavigate();
  /* Arriving from the header bell (#alert-subscriptions) or the reset page
     (#security-settings): go to that section. After a tick, because the
     layout scrolls every newly opened page to the top first. */
  const { hash } = useLocation();
  useEffect(() => {
    if (!/^#[a-z-]+$/.test(hash)) return;
    const t = setTimeout(
      () => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60,
    );
    return () => clearTimeout(t);
  }, [hash]);
  const { isConfigured: accountsOn, openAuth } = useAuth();
  const existingIds = React.useMemo(
    () => new Set(watch.items.map((w) => `${w.type}-${w.id}`)),
    [watch.items],
  );

  async function handleProfileSave() {
    const cleanName = sanitizeText(displayName);
    const cleanEmail = sanitizeText(email).toLowerCase();
    const cleanUsername = username.trim().replace(/^@/, "");
    if (!cleanName.trim()) {
      setProfileError("Display name cannot be empty.");
      return;
    }
    if (cleanName.length > LIMITS.NAME) {
      setProfileError(`Name must be under ${LIMITS.NAME} characters.`);
      return;
    }
    const ev = validateEmail(cleanEmail);
    if (!ev.ok) {
      setProfileError(ev.message);
      return;
    }
    if (cleanUsername && !/^[a-zA-Z0-9_.]{3,30}$/.test(cleanUsername)) {
      setProfileError("Usernames are 3–30 letters, numbers, underscores or dots.");
      return;
    }
    setProfileSaving(true);
    const result = await saveProfile(cleanName, cleanEmail, cleanUsername);
    setProfileSaving(false);
    if (!result.ok) {
      setProfileError(result.message ?? "Could not save your changes.");
      return;
    }
    // Show what was actually stored. Sanitizing can strip characters, and
    // leaving the raw text in the field would misreport what was saved.
    setDisplayName(cleanName);
    setUsername(cleanUsername);
    // An email change on an account waits for confirmation, so the field
    // goes back to the address still in effect.
    setEmail(profileSource === "account" ? savedEmail : cleanEmail);
    setProfileError("");
    setProfileNotice(result.message ?? "");
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  }

  function addEntity(e: WatchedEntity) {
    const [type, ...rest] = e.id.split("-");
    void watch.add(type === "state" ? "state" : "country", rest.join("-"));
  }

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div>
            <PageName>Settings</PageName>
          </div>
        </div>

        {/* Profile */}
        <section
          aria-labelledby="profile-settings"
          className="bg-card border border-border rounded-lg p-6 mb-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <User size={20} weight="fill" className="text-secondary" />
            <h2
              id="profile-settings"
              className="text-base font-semibold font-sans text-foreground"
            >
              Profile
            </h2>
          </div>
          <div className="space-y-4">
            {/* Profile photo */}
            <div>
              <span className="block text-xs text-muted-foreground font-sans mb-2">
                Profile Photo
              </span>
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16 shrink-0">
                  {photo && (
                    <AvatarImage src={photo} alt="Your profile photo" />
                  )}
                  <AvatarFallback
                    className={`text-sm font-bold avatar-surface${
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
                    {displayName
                      ? displayName
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()
                      : "?"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        // reset so re-picking the same file still fires onChange
                        e.target.value = "";
                        if (!file) return;
                        setPhotoError("");
                        const err = await setPhotoFromFile(file);
                        if (err) setPhotoError(err);
                      }}
                    />
                    <Button
                      onClick={() => photoInputRef.current?.click()}
                      disabled={isSavingPhoto}
                      className="bg-muted text-foreground hover:bg-secondary/20 text-xs font-sans h-8"
                    >
                      {isSavingPhoto
                        ? "Saving…"
                        : photo
                          ? "Change photo"
                          : "Upload photo"}
                    </Button>
                    {photo && (
                      <Button
                        onClick={() => {
                          removePhoto();
                          setPhotoError("");
                        }}
                        className="bg-transparent border border-border text-muted-foreground hover:text-foreground text-xs font-sans h-8"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  {!photo && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-muted-foreground font-sans">
                        Colour
                      </span>
                      {/* Glass sits with the swatches because it answers the
                          same question: what fills the avatar when there is
                          no photo. */}
                      <button
                        onClick={() => setAvatarColor(GLASS_AVATAR)}
                        aria-label="Use a glass avatar"
                        aria-pressed={avatarColor === GLASS_AVATAR}
                        title="Glass"
                        className={`avatar-surface avatar-glass w-5 h-5 rounded-full shrink-0 cursor-pointer transition-transform hover:scale-110 ${
                          avatarColor === GLASS_AVATAR
                            ? "ring-2 ring-offset-2 ring-offset-card ring-foreground"
                            : ""
                        }`}
                      />
                      {AVATAR_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => setAvatarColor(c)}
                          aria-label={`Use ${c} as the avatar colour`}
                          aria-pressed={
                            avatarColor.toLowerCase() === c.toLowerCase()
                          }
                          className={`avatar-surface w-5 h-5 rounded-full shrink-0 cursor-pointer transition-transform hover:scale-110 ${
                            avatarColor.toLowerCase() === c.toLowerCase()
                              ? "ring-2 ring-offset-2 ring-offset-card ring-foreground"
                              : ""
                          }`}
                          style={{ background: c }}
                        />
                      ))}
                      {/* Free choice beyond the swatches. The initials colour
                          follows whatever is picked, so any value stays
                          readable. */}
                      <label
                        className="text-[11px] text-muted-foreground font-sans underline cursor-pointer"
                        title="Pick any colour"
                      >
                        custom
                        <input
                          type="color"
                          value={avatarColor}
                          onChange={(e) => setAvatarColor(e.target.value)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  )}
                  <p className="text-[11px] text-muted-foreground font-sans leading-snug">
                    {photoStored === "account"
                      ? "Resized to 256px and saved to your account, so it follows you to any device. The photo is public to anyone with its link, like a profile picture on most sites."
                      : "Stored on this device only — the photo is resized to 256px and never uploaded, so neither it nor the colour will follow you to another browser."}
                  </p>
                  {photoError && (
                    <p className="text-xs text-destructive">{photoError}</p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="display-name"
                className="block text-xs text-muted-foreground font-sans mb-1"
              >
                Display Name
              </label>
              <Input
                id="display-name"
                value={displayName}
                maxLength={LIMITS.NAME}
                placeholder="How your name shows"
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setProfileError("");
                }}
                className="bg-muted border-border text-foreground placeholder:text-muted-foreground h-9 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="username"
                className="block text-xs text-muted-foreground font-sans mb-1"
              >
                Username
              </label>
              <Input
                id="username"
                value={username}
                maxLength={31}
                placeholder="letters, numbers, _ or ."
                autoComplete="username"
                onChange={(e) => {
                  setUsername(e.target.value);
                  setProfileError("");
                }}
                className="bg-muted border-border text-foreground placeholder:text-muted-foreground h-9 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="email"
                className="block text-xs text-muted-foreground font-sans mb-1"
              >
                Email Address
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                maxLength={LIMITS.EMAIL}
                placeholder="you@example.com"
                autoComplete="email"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setProfileError("");
                }}
                className="bg-muted border-border text-foreground placeholder:text-muted-foreground h-9 text-sm"
              />
            </div>
            {profileError && (
              <p className="text-xs text-destructive">{profileError}</p>
            )}
            {user?.pendingEmail && (
              <p className="text-xs text-muted-foreground">
                Waiting for you to confirm {user.pendingEmail} from the links we emailed.
              </p>
            )}
            {profileSaved && (
              <p className="text-xs text-success">{profileNotice || "Changes saved."}</p>
            )}
            <p className="text-[11px] text-muted-foreground font-sans leading-snug">
              {profileSource === "account"
                ? "Saved to your account. Changing your email sends a confirmation link to both the old and the new address."
                : isConfigured
                  ? "Saved in this browser only. Sign in to keep your profile on every device."
                  : "Saved in this browser only."}
            </p>
            <Button
              onClick={handleProfileSave}
              disabled={profileSaving}
              className="bg-secondary text-secondary-foreground hover:bg-tertiary text-sm font-normal h-9 px-4"
            >
              {profileSaving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </section>

        {/* What the reader has arranged and chosen elsewhere on the site, found and changed from here too. */}
        <DashboardSetting />
        <NewsSetting />

        {/* Election season, as asked: the 2026 midterm counts across the site - the bar at the head of every page and the layer on the map. */}
        <ElectionSeasonSetting />
        <FloatingButtonsSetting />

        {/* Calendar: the area it opens on, as asked - everywhere, the international meetings, a country or a US state. */}
        <section aria-labelledby="calendar-settings" className="bg-card border border-border rounded-lg p-6 mb-6">
          <div className="flex items-center gap-2 mb-1">
            <CalendarBlank size={20} weight="fill" className="text-secondary" />
            <h2 id="calendar-settings" className="text-base font-semibold font-sans text-foreground">
              Calendar
            </h2>
          </div>
          <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
            The area the calendar at the top right opens on. A country or a US state shows its elections and, for the US cities that publish them, its city council
            meetings, beside the meetings the site lists there; it can still be changed in the calendar. Saved in this browser.
          </p>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-sans text-foreground">Opens on</p>
            <StyledSelect
              value={calendarArea}
              onValueChange={setCalendarArea}
              options={AREA_OPTIONS}
              ariaLabel="The area the calendar opens on"
              triggerClassName="px-3 py-1.5 rounded-full border border-border text-foreground"
            />
          </div>
        </section>

        {/* Alert Subscriptions */}
        <section
          aria-labelledby="alert-subscriptions"
          className="bg-card border border-border rounded-lg p-6 mb-6"
        >
          <div className="flex items-center gap-2 mb-1">
            <Bell size={20} weight="fill" className="text-secondary" />
            <h2
              id="alert-subscriptions"
              className="text-base font-semibold font-sans text-foreground"
            >
              Watch list &amp; alerts
            </h2>
          </div>
          <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
            Watch countries and states. When a data update changes a figure you
            follow — a new head of state, a revised inflation rate, a new
            minimum wage — it is listed here and counted on the bell at the top
            of every page, until you mark it seen.
          </p>

          {/* Email digest: an honest opt-in. Nothing sends email yet. */}
          <div className="flex items-center justify-between gap-4 mb-4 pb-4 border-b border-border/60">
            <div>
              <p className="text-sm font-sans text-foreground">Email digest</p>
              <p className="text-xs text-muted-foreground font-sans leading-snug">
                {watch.mode === "account"
                  ? "Not sent yet. Turn this on to be emailed these changes once digests start; nothing is sent until then."
                  : accountsOn
                    ? "Needs an account, so there is an address to send to."
                    : "Needs an account, which this site does not offer yet."}
              </p>
            </div>
            {watch.mode === "account" ? (
              <button
                role="switch"
                aria-checked={watch.emailDigest}
                onClick={() => void watch.setEmailDigest(!watch.emailDigest)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring ${watch.emailDigest ? "bg-secondary" : "bg-muted"}`}
                aria-label="Email me a digest once digests start"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-foreground transition-transform duration-200 ${watch.emailDigest ? "translate-x-6" : "translate-x-1"}`}
                />
              </button>
            ) : accountsOn ? (
              <button
                onClick={() => openAuth("signin")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80 shrink-0"
              >
                Sign in
              </button>
            ) : null}
          </div>

          {watch.deviceCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 rounded-lg border border-border px-3 py-2">
              <p className="text-xs text-muted-foreground">
                {watch.deviceCount} place{watch.deviceCount === 1 ? " was" : "s were"} watched in this browser before you signed in.
              </p>
              <button
                onClick={() => void watch.importDevice()}
                className="px-3 py-1 rounded-lg text-xs font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80"
              >
                Add to my account
              </button>
            </div>
          )}

          {watch.changeCount > 0 && (
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-foreground">
                {watch.changeCount} change{watch.changeCount === 1 ? "" : "s"} since you last looked
              </p>
              <button
                onClick={() => void watch.markAllSeen()}
                className="text-xs font-semibold text-secondary hover:underline"
              >
                Mark all as seen
              </button>
            </div>
          )}

          {watch.error && <p className="text-xs text-destructive mb-3">{watch.error}</p>}

          {/* Watched places */}
          <div className="space-y-2 mb-3">
            {!watch.isPending && watch.items.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">
                Nothing watched yet. Search below to add a country or state.
              </p>
            )}
            {watch.items.map((w) => (
              <WatchedRow key={w.key} item={w} />
            ))}
          </div>

          {/* The cities and municipalities followed with a star: listed here, and unfollowed here. */}
          {followedLocal.ids.length > 0 && (
            <div className="mb-3 pt-3 border-t border-border/60">
              <p className="text-xs font-semibold text-foreground mb-2">Cities and municipalities you follow · {followedLocal.ids.length}</p>
              <div className="flex flex-wrap gap-2">
                {followedLocal.ids.map((id) => {
                  const about = followedLocal.about(id);
                  const to = about?.to ?? followedLink(id);
                  return (
                    <span key={id} className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full border border-border text-xs font-sans text-foreground">
                      {to ? (
                        <button type="button" onClick={() => navigate(to)} className="hover:text-secondary transition-colors cursor-pointer">
                          {about?.name ?? followedFallback(id)}
                        </button>
                      ) : (
                        <span>{about?.name ?? followedFallback(id)}</span>
                      )}
                      <span className="text-[10px] font-mono text-muted-foreground">{followedKind(id)}</span>
                      <button type="button" onClick={() => followedLocal.toggle(id)} className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={`Stop following ${about?.name ?? "it"}`} title="Stop following">
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-foreground mt-2 leading-snug">Followed with the ☆ on a city's or a municipality's card. Kept in this browser only: their figures change when the site's data is rebuilt, so there is nothing to alert on.</p>
            </div>
          )}

          {/* Search to add */}
          <EntitySearch onAdd={addEntity} existingIds={existingIds} />
          <p className="text-[11px] text-muted-foreground mt-2 leading-snug">
            {watch.mode === "account"
              ? "Saved to your account. "
              : "Saved in this browser. "}
            Choose topics per place: figures change only when the site's data is
            updated, and each figure's source and year are on the place's card.
          </p>
        </section>

        {/* Appearance */}
        <section
          aria-labelledby="appearance-settings"
          className="bg-card border border-border rounded-lg p-6 mb-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Palette size={20} weight="fill" className="text-secondary" />
            <h2
              id="appearance-settings"
              className="text-base font-semibold font-sans text-foreground"
            >
              Appearance
            </h2>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p id="theme-switch-label" className="text-sm font-sans text-foreground">Dark Mode</p>
              <p className="text-xs text-muted-foreground font-sans">
                Toggle between light and dark themes
              </p>
            </div>
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-muted text-muted-foreground hover:bg-border hover:text-foreground transition-colors duration-150 cursor-pointer text-sm font-normal font-sans"
              // A switch named by the words beside it and the theme it shows, so what is said is what is seen (WCAG 2.5.3).
              role="switch"
              aria-checked={isDark}
              aria-labelledby="theme-switch-label theme-switch-state"
            >
              {isDark ? (
                <>
                  <Moon size={18} weight="fill" className="text-secondary" />
                  <span id="theme-switch-state" className="text-foreground">Dark</span>
                </>
              ) : (
                <>
                  <Sun size={18} weight="fill" className="text-warning" />
                  <span id="theme-switch-state" className="text-foreground">Light</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Google's maps, as asked: shown only when asked for; "always" is remembered, and taken back here. */}
        <GoogleMapsSetting />

        {/* The tour of the site, to take again, as asked: it opens by itself on a first visit, and here whenever it is wanted. */}
        <section aria-labelledby="site-tour" className="bg-card border border-border rounded-lg p-6 mb-6">
          <div className="flex items-center gap-2 mb-1">
            <Compass size={20} weight="fill" className="text-secondary" />
            <h2 id="site-tour" className="text-base font-semibold font-sans text-foreground">
              Tour of the site
            </h2>
          </div>
          <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
            A short walk round the site: the menu, your Dashboard, search, a place's window, where each figure comes from,
            following places, comparing them, the news, the calendar, notes, the theme and your account. It opens by itself on a first visit; take it again
            here whenever you like.
          </p>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-sans text-foreground">How to use and find your way round CommonSphere</p>
            <button
              type="button"
              onClick={openTour}
              className="px-3.5 py-1.5 rounded-full text-sm font-sans font-medium chip-selected border transition-colors cursor-pointer shrink-0"
            >
              Take the tour
            </button>
          </div>
        </section>

        {/* Security */}
        <section
          aria-labelledby="security-settings"
          className="bg-card border border-border rounded-lg p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Lock size={20} weight="fill" className="text-secondary" />
            <h2
              id="security-settings"
              className="text-base font-semibold font-sans text-foreground"
            >
              Security
            </h2>
          </div>
          <SecurityPanel />
        </section>
      </div>
    </div>
  );
}

/**
 * Password, sessions and account deletion, for a signed-in account.
 *
 * Every action here does what it says against Supabase Auth and reports what
 * came back. Supabase checks that a password change comes from a recent
 * sign-in; when it does not, it emails a code, and the change goes through
 * once that code is entered.
 */
function SecurityPanel() {
  const {
    user,
    isConfigured,
    openAuth,
    updatePassword,
    requestReauthentication,
    signOutEverywhere,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [nonce, setNonce] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sessMsg, setSessMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState("");

  if (!isConfigured) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-sans text-foreground">No account on this device</p>
        <p className="text-xs text-muted-foreground font-sans leading-snug">
          This site is not set up for accounts yet, so there is no password to
          manage. Everything you save stays in this browser.
        </p>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground font-sans leading-snug">
          Sign in to change your password, sign out other devices, or delete your account.
        </p>
        <Button
          onClick={() => openAuth("signin")}
          className="bg-secondary text-secondary-foreground hover:bg-tertiary text-sm font-normal h-9 px-4"
        >
          Sign in
        </Button>
      </div>
    );
  }

  const field = "bg-muted border-border text-foreground placeholder:text-muted-foreground h-9 text-sm";

  async function changePassword() {
    const problem = passwordProblem(pw);
    if (problem) return setPwMsg({ ok: false, text: problem });
    if (pw !== pw2) return setPwMsg({ ok: false, text: "The two passwords do not match." });
    if (needsCode && !/^\d{6}$/.test(nonce.trim()))
      return setPwMsg({ ok: false, text: "Enter the 6-digit code from the email." });
    setPwBusy(true);
    setPwMsg(null);
    const r = await updatePassword(pw, needsCode ? nonce.trim() : undefined);
    if (!r.ok && r.code === "reauthentication_needed") {
      const sent = await requestReauthentication();
      setNeedsCode(sent.ok);
      setPwMsg({
        ok: sent.ok,
        text: sent.ok
          ? `To confirm it is you, enter the code we just sent to ${user!.email}.`
          : sent.message,
      });
    } else if (r.ok) {
      setPw("");
      setPw2("");
      setNonce("");
      setNeedsCode(false);
      setPwMsg({ ok: true, text: r.message ?? "Your password has been changed." });
    } else {
      setPwMsg({ ok: false, text: r.message });
    }
    setPwBusy(false);
  }

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground font-sans">
        Signed in as <span className="font-semibold text-foreground">{user.email}</span>
      </p>

      {/* Password */}
      <div className="space-y-2">
        <p className="text-sm font-sans text-foreground">Change password</p>
        <Input
          type="password"
          value={pw}
          maxLength={72}
          placeholder="New password"
          autoComplete="new-password"
          aria-label="New password"
          onChange={(e) => setPw(e.target.value)}
          className={field}
        />
        <Input
          type="password"
          value={pw2}
          maxLength={72}
          placeholder="Type it again"
          autoComplete="new-password"
          aria-label="Type the new password again"
          onChange={(e) => setPw2(e.target.value)}
          className={field}
        />
        {needsCode && (
          <Input
            value={nonce}
            inputMode="numeric"
            maxLength={6}
            placeholder="6-digit code from the email"
            autoComplete="one-time-code"
            aria-label="Confirmation code"
            onChange={(e) => setNonce(e.target.value)}
            className={field}
          />
        )}
        <p className="text-[11px] text-muted-foreground font-sans">
          At least 10 characters, with letters and numbers.
        </p>
        {pwMsg && (
          <p className={`text-xs ${pwMsg.ok ? "text-success" : "text-destructive"}`}>{pwMsg.text}</p>
        )}
        <Button
          onClick={changePassword}
          disabled={pwBusy || !pw}
          className="bg-secondary text-secondary-foreground hover:bg-tertiary text-sm font-normal h-9 px-4"
        >
          {pwBusy ? "Saving…" : needsCode ? "Confirm and change" : "Change password"}
        </Button>
      </div>

      {/* Two-step sign-in, as asked: a code from an authenticator app after the password. */}
      <TwoStepSetting field={field} />

      {/* Sessions */}
      <div className="space-y-2 pt-4 border-t border-border/60">
        <p className="text-sm font-sans text-foreground">Sign out everywhere</p>
        <p className="text-xs text-muted-foreground font-sans leading-snug">
          Ends every session on every device, including this one — use it if you
          signed in on a computer that is not yours.
        </p>
        {sessMsg && (
          <p className={`text-xs ${sessMsg.ok ? "text-success" : "text-destructive"}`}>{sessMsg.text}</p>
        )}
        <Button
          onClick={async () => {
            const r = await signOutEverywhere();
            if (r.ok) navigate("/dashboard");
            else setSessMsg({ ok: false, text: r.message });
          }}
          className="bg-transparent border border-border text-foreground hover:bg-muted text-sm font-normal h-9 px-4"
        >
          Sign out of all devices
        </Button>
      </div>

      {/* Export */}
      <div className="space-y-2 pt-4 border-t border-border/60">
        <p className="text-sm font-sans text-foreground">Download your data</p>
        <p className="text-xs text-muted-foreground font-sans leading-snug">
          A file with your profile, notes, links, pins and watch list, as JSON.
        </p>
        {exportMsg && <p className="text-xs text-destructive">{exportMsg}</p>}
        <Button
          disabled={exporting}
          onClick={async () => {
            setExporting(true);
            setExportMsg("");
            try {
              const json = await exportAccountData(user.id, user.email);
              const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = `commonsphere-data-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (e) {
              setExportMsg(e instanceof Error ? e.message : "Your data could not be exported.");
            } finally {
              setExporting(false);
            }
          }}
          className="bg-transparent border border-border text-foreground hover:bg-muted text-sm font-normal h-9 px-4"
        >
          {exporting ? "Preparing…" : "Download my data"}
        </Button>
      </div>

      {/* Delete */}
      <div className="space-y-2 pt-4 border-t border-border/60">
        <p className="text-sm font-sans text-destructive font-semibold">Delete account</p>
        <p className="text-xs text-muted-foreground font-sans leading-snug">
          Permanently deletes your account, profile, photo, notes, links, voice
          recordings, pins and watch list, and the images this browser keeps for those notes. Images
          kept in another browser stay there until you clear the site's data in it. This cannot be
          undone. Type DELETE to confirm.
        </p>
        <Input
          value={confirmDelete}
          onChange={(e) => setConfirmDelete(e.target.value)}
          placeholder="DELETE"
          aria-label="Type DELETE to confirm"
          className={field}
        />
        {delMsg && <p className="text-xs text-destructive">{delMsg}</p>}
        <Button
          disabled={confirmDelete !== "DELETE" || delBusy}
          onClick={async () => {
            setDelBusy(true);
            setDelMsg("");
            const r = await deleteAccount();
            setDelBusy(false);
            if (r.ok) navigate("/dashboard");
            else setDelMsg(r.message);
          }}
          className="bg-destructive text-destructive-foreground hover:bg-destructive/85 text-sm font-normal h-9 px-4 disabled:opacity-50"
        >
          {delBusy ? "Deleting…" : "Delete my account"}
        </Button>
      </div>
    </div>
  );
}

/**
 * Two-step sign-in, as asked: turned on by scanning a code into an authenticator app and confirming the first code it
 * shows; from then on the app's code is asked for at every sign-in (TwoStepGate). The setup key is shown with the
 * picture, to keep: it adds the account to a new app if the phone is lost. Turning it off needs this session to have
 * given the code, which a session past the gate has.
 */
function TwoStepSetting({ field }: { field: string }) {
  const [state, setState] = useState<"loading" | "off" | "setup" | "on" | "confirm-off">("loading");
  const [factorId, setFactorId] = useState("");
  const [onSince, setOnSince] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function load(note?: { ok: boolean; text: string }) {
    const r = await twoStepStatus();
    if (!r.ok) {
      setState("off");
      setMsg({ ok: false, text: r.message });
      return;
    }
    if (r.value.on) {
      setFactorId(r.value.on.id);
      setOnSince(new Date(r.value.on.updated_at || r.value.on.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }));
      setState("on");
    } else setState("off");
    setMsg(note ?? null);
  }
  useEffect(() => {
    void load();
  }, []);

  async function begin() {
    setBusy(true);
    setMsg(null);
    const r = await startTwoStep();
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    setFactorId(r.value.factorId);
    setQr(r.value.qr);
    setSecret(r.value.secret);
    setCode("");
    setCopied(false);
    setState("setup");
  }
  async function confirm() {
    if (!isCode(code)) return setMsg({ ok: false, text: "Enter the 6 digits the app shows." });
    setBusy(true);
    const r = await confirmTwoStep(factorId, cleanCode(code));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    setQr("");
    setSecret("");
    await load({ ok: true, text: "Two-step sign-in is on. The app's code will be asked for every time you sign in." });
  }
  async function remove(note: string) {
    setBusy(true);
    const r = await removeTwoStep(factorId);
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    setQr("");
    setSecret("");
    await load({ ok: true, text: note });
  }

  const quiet = "bg-transparent border border-border text-foreground hover:bg-muted text-sm font-normal h-9 px-4";
  const strong = "bg-secondary text-secondary-foreground hover:bg-tertiary text-sm font-normal h-9 px-4";
  return (
    <div className="space-y-2 pt-4 border-t border-border/60">
      <div className="flex items-center gap-2">
        <p className="text-sm font-sans text-foreground">Two-step sign-in</p>
        {(state === "on" || state === "confirm-off") && (
          <span className="text-[10px] font-semibold font-sans px-2 py-0.5 rounded-full chip-selected">On</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground font-sans leading-snug">
        {state === "on" || state === "confirm-off"
          ? `Your account asks for a code from your authenticator app after the password, at every sign-in. On since ${onSince}.`
          : "After your password, a 6-digit code from an authenticator app on your phone - Google Authenticator, Microsoft Authenticator, 1Password or any other - so your password alone cannot open your account."}
      </p>

      {state === "loading" && <p className="text-xs text-muted-foreground font-sans">Checking…</p>}

      {state === "off" && (
        <Button onClick={begin} disabled={busy} className={strong}>
          {busy ? "Starting…" : "Turn on two-step sign-in"}
        </Button>
      )}

      {state === "setup" && (
        <div className="space-y-3 rounded-lg border border-border/60 p-3">
          <p className="text-xs text-foreground font-sans font-semibold">1. Scan this with your authenticator app</p>
          {/* White under the code, as a scanner needs, in either theme. */}
          {qr && <img src={qr} alt="The code to scan into your authenticator app" className="w-40 h-40 rounded-lg bg-white p-2" />}
          <p className="text-xs text-foreground font-sans font-semibold">2. Or type this setup key into the app, and keep it somewhere safe</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="text-xs font-mono break-all rounded-md border border-border/60 px-2 py-1 text-foreground">{secret}</code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(secret).then(() => setCopied(true));
              }}
              className="text-xs font-sans text-muted-foreground hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground font-sans leading-snug">
            The key adds CommonSphere to a new app if you lose your phone. Anyone who has it can make your codes, so keep it as you
            would a password.
          </p>
          <p className="text-xs text-foreground font-sans font-semibold">3. Enter the code the app shows</p>
          <Input
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={9}
            placeholder="6-digit code"
            aria-label="The code from your authenticator app"
            onChange={(e) => {
              setCode(e.target.value);
              setMsg(null);
            }}
            className={field}
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm} disabled={busy} className={strong}>
              {busy ? "Checking…" : "Confirm and turn on"}
            </Button>
            <Button onClick={() => remove("Nothing was changed: two-step sign-in is still off.")} disabled={busy} className={quiet}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {state === "on" && (
        <Button onClick={() => setState("confirm-off")} className={quiet}>
          Turn off two-step sign-in
        </Button>
      )}

      {state === "confirm-off" && (
        <div className="space-y-2">
          <p className="text-xs text-foreground font-sans">Turn it off? Your password alone will open your account again.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => remove("Two-step sign-in is off. You can delete CommonSphere from your authenticator app.")} disabled={busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/85 text-sm font-normal h-9 px-4">
              {busy ? "Turning off…" : "Turn it off"}
            </Button>
            <Button onClick={() => setState("on")} disabled={busy} className={quiet}>
              Keep it on
            </Button>
          </div>
        </div>
      )}

      {msg && <p className={`text-xs ${msg.ok ? "text-success" : "text-destructive"}`}>{msg.text}</p>}
    </div>
  );
}

/** The reader's own Dashboard: whether it is the standard page or theirs, the way to arrange it, and the standard page back. */
function DashboardSetting() {
  const navigate = useNavigate();
  const { user, isConfigured, openAuth } = useAuth();
  const { blocks, save } = useDashboardLayout(user?.id ?? null);
  /** What was put aside for the standard page a moment ago, to bring back. */
  const [aside, setAside] = useState<Block[] | null>(null);
  const own = blocks && !isStandard(blocks) ? blocks : null;
  const pill = "px-3.5 py-1.5 rounded-full text-sm font-sans font-medium border transition-colors cursor-pointer shrink-0";
  return (
    <section aria-labelledby="dashboard-setting" className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <SquaresFour size={20} weight="fill" className="text-secondary" />
        <h2 id="dashboard-setting" className="text-base font-semibold font-sans text-foreground">
          Dashboard
        </h2>
      </div>
      <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
        The standard page has a country or a US state to pick, all you have saved and bookmarked, the world region by region on a map, the most developed countries, the news, the largest economies, and questions on how well you know the world. Any
        section of the site's other pages can be placed on it, and each card moved, sized or taken off.{" "}
        {user ? "Kept in this browser, for your account." : isConfigured ? "Kept until you close this tab; signed in, it is kept in this browser for your account." : "Kept until you close this tab."}
      </p>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm font-sans text-foreground" role="status">
          {own ? `Yours: ${own.length} card${own.length === 1 ? "" : "s"}` : "The standard page"}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {!user && isConfigured && own && (
            <button type="button" onClick={() => openAuth("signin")} className={`${pill} border-border text-foreground hover:bg-muted/60`}>
              Sign in to keep it
            </button>
          )}
          {own ? (
            <button
              type="button"
              onClick={() => {
                setAside(own);
                save(STANDARD);
              }}
              className={`${pill} border-border text-foreground hover:bg-muted/60`}
            >
              Standard layout
            </button>
          ) : (
            aside && (
              <button
                type="button"
                onClick={() => {
                  save(aside);
                  setAside(null);
                }}
                className={`${pill} border-border text-foreground hover:bg-muted/60`}
              >
                Bring mine back
              </button>
            )
          )}
          <button type="button" onClick={() => navigate("/dashboard?arrange")} className={`${pill} chip-selected`}>
            Customize
          </button>
        </div>
      </div>
    </section>
  );
}

/** Which categories of news the reader sees: chosen on the News page, and said here. */
function NewsSetting() {
  const navigate = useNavigate();
  const [off] = useState(countOff);
  return (
    <section aria-labelledby="news-setting" className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <Newspaper size={20} weight="fill" className="text-secondary" />
        <h2 id="news-setting" className="text-base font-semibold font-sans text-foreground">
          News
        </h2>
      </div>
      <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
        The regions, subjects and banners the News page and the Dashboard's news show. A headline you save with its bookmark is a note, under My Notes. The choice of
        categories is saved in this browser.
      </p>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-sans text-foreground">{off ? `${CATEGORY_COUNT - off} of ${CATEGORY_COUNT} categories shown` : `All ${CATEGORY_COUNT} categories shown`}</p>
        <button
          type="button"
          onClick={() => navigate("/dashboard/news#categories")}
          className="px-3.5 py-1.5 rounded-full text-sm font-sans font-medium chip-selected border transition-colors cursor-pointer shrink-0"
        >
          Choose categories
        </button>
      </div>
    </section>
  );
}

/** Whether Google's maps in the places' Map tabs are shown without asking: the choice "Always show Google's maps" made, taken back. */
function GoogleMapsSetting() {
  const [always, setAlways] = useGoogleMapsAlways();
  return (
    <section aria-labelledby="google-maps-setting" className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <MapTrifold size={20} weight="fill" className="text-secondary" />
        <h2 id="google-maps-setting" className="text-base font-semibold font-sans text-foreground">
          Google&rsquo;s maps
        </h2>
      </div>
      <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
        The Map tab of a country, city or town shows Google&rsquo;s map. Loading it sends your IP address to Google, which may set
        its own cookies, so it waits for you to press &ldquo;Show the map&rdquo; unless you choose to see it without asking. Saved in this browser.
      </p>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-sans text-foreground">Show Google&rsquo;s maps without asking</p>
        <button
          type="button"
          role="switch"
          aria-checked={always}
          aria-label="Show Google's maps without asking"
          onClick={() => setAlways(!always)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors cursor-pointer ${always ? "bg-foreground" : "bg-muted"}`}
        >
          <span className={`inline-block h-4 w-4 rounded-full bg-background shadow transition-transform ${always ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
    </section>
  );
}

/** The round buttons at the edge of every page - the calendar's and the notes' - each shown or taken off, as asked. */
function FloatingButtonsSetting() {
  const [calendar, setCalendar] = useFloatingButton("calendar");
  const [notes, setNotes] = useFloatingButton("notes");
  const rows: [string, boolean, (v: boolean) => void][] = [
    ["Show the calendar button, at the top right", calendar, setCalendar],
    ["Show the notepad button, at the bottom right", notes, setNotes],
  ];
  return (
    <section aria-labelledby="floating-buttons" className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <CheckSquare size={20} weight="fill" className="text-secondary" />
        <h2 id="floating-buttons" className="text-base font-semibold font-sans text-foreground">
          Page buttons
        </h2>
      </div>
      <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
        The round buttons at the edge of every page. Take either off here, and turn it on here to bring it back. With the notepad
        button off, your notepad still opens from My Notes, and a note can still be written from a place's window, a comparison or
        My Notes. Saved in this browser.
      </p>
      <div className="flex flex-col gap-3">
        {rows.map(([label, on, set]) => (
          <div key={label} className="flex items-center justify-between gap-4">
            <p className="text-sm font-sans text-foreground">{label}</p>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={label}
              onClick={() => set(!on)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors cursor-pointer ${on ? "bg-foreground" : "bg-muted"}`}
            >
              <span className={`inline-block h-4 w-4 rounded-full bg-background shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Election season: whether the 2026 midterm counts are shown across the site, as asked. */
function ElectionSeasonSetting() {
  const [on, setOn] = useElectionSeason();
  return (
    <section aria-labelledby="election-season" className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <CheckSquare size={20} weight="fill" className="text-secondary" />
        <h2 id="election-season" className="text-base font-semibold font-sans text-foreground">
          Election season
        </h2>
      </div>
      <p className="text-xs text-muted-foreground font-sans mb-4 leading-relaxed">
        The 2026 midterms as the states count them: a bar at the head of every page with the balance of the Senate, the
        governors and the House and the states you follow, and each state in the colour of whoever leads its count on the
        map of the United States. Each count is the state's own, unofficial until it certifies. Off until you turn it on; saved in this browser.
      </p>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-sans text-foreground">Show the midterm counts across the site</p>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Show the midterm counts across the site"
          onClick={() => setOn(!on)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors cursor-pointer ${on ? "bg-foreground" : "bg-muted"}`}
        >
          <span className={`inline-block h-4 w-4 rounded-full bg-background shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
    </section>
  );
}
